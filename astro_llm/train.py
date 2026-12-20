"""Memory-bounded streaming pretraining for Astro.

The corpus is read directly. A bounded reservoir of token windows is kept in
RAM; no full-corpus token memmap or duplicate token cache is written to disk.
"""
from __future__ import annotations

import argparse
import json
import random
import time
from array import array
from pathlib import Path
from typing import Any, Iterator

import numpy as np
import torch

from .model import AstroConfig, AstroDecoder
from .tokenizer import AstroTokenizer


def jsonl_text(item: Any) -> str:
    if isinstance(item, str):
        return item.strip()
    if not isinstance(item, dict):
        return ""
    messages = item.get("messages")
    if isinstance(messages, list):
        parts = []
        for message in messages:
            if isinstance(message, dict):
                role = str(message.get("role", "user")).strip().lower()
                value = message.get("content", "")
                if isinstance(value, str) and value.strip():
                    parts.append(f"<|{role}|>\\n{value.strip()}")
        if parts:
            return "\\n".join(parts)
    prompt = item.get("input", item.get("prompt", item.get("instruction", "")))
    answer = item.get("output", item.get("completion", item.get("response", "")))
    if prompt or answer:
        return f"<|user|>\\n{prompt}\\n<|assistant|>\\n{answer}".strip()
    value = item.get("text", item.get("content", ""))
    return value.strip() if isinstance(value, str) else ""


def iter_documents(root: Path) -> Iterator[str]:
    if not root.exists():
        raise SystemExit(f"Dataset path does not exist: {root}")
    files = [root] if root.is_file() else sorted(
        p for p in root.rglob("*")
        if p.is_file() and p.suffix.lower() in {".txt", ".md", ".jsonl"}
        and not any(part.startswith(".") for part in p.relative_to(root).parts)
    )
    for file in files:
        if file.suffix.lower() == ".jsonl":
            with file.open("r", encoding="utf-8", errors="replace") as stream:
                for line_no, line in enumerate(stream, 1):
                    if not line.strip():
                        continue
                    try:
                        value = jsonl_text(json.loads(line))
                    except json.JSONDecodeError:
                        print(f"warning: invalid JSON skipped: {file}:{line_no}", flush=True)
                        continue
                    if value:
                        yield value
        else:
            with file.open("r", encoding="utf-8", errors="replace") as stream:
                carry = ""
                while True:
                    chunk = stream.read(256 * 1024)
                    if not chunk:
                        break
                    carry += chunk
                    pieces = carry.split("\\n\\n")
                    carry = pieces.pop()
                    for piece in pieces:
                        if piece.strip():
                            yield piece.strip()
                if carry.strip():
                    yield carry.strip()


def build_reservoir(data: Path, tokenizer: AstroTokenizer, seq_len: int,
                    capacity: int, seed: int) -> tuple[np.ndarray, int, int]:
    """One-pass uniform reservoir over document windows; bounded by capacity."""
    rng = random.Random(seed)
    windows: list[np.ndarray] = []
    seen = documents = 0
    for document in iter_documents(data):
        ids = tokenizer.encode(document)
        if len(ids) < seq_len + 1:
            continue
        documents += 1
        # Several evenly spread windows per document; avoid favoring only document starts.
        count = min(8, max(1, len(ids) // (seq_len + 1)))
        for part in range(count):
            span = len(ids) - seq_len
            start = (span * part // max(1, count - 1)) if count > 1 else rng.randrange(span + 1)
            if part and count > 1:
                start = min(span, max(0, start + rng.randint(-seq_len // 2, seq_len // 2)))
            window = np.asarray(ids[start:start + seq_len + 1], dtype=np.int64)
            seen += 1
            if len(windows) < capacity:
                windows.append(window)
            else:
                slot = rng.randrange(seen)
                if slot < capacity:
                    windows[slot] = window
        if documents % 10000 == 0:
            print(f"reservoir_documents={documents} windows_seen={seen} retained={len(windows)}", flush=True)
    if not windows:
        raise SystemExit("No usable training windows. Add more text or lower --seq-len.")
    return np.stack(windows), documents, seen


def main() -> None:
    p = argparse.ArgumentParser(description="Stream Astro pretraining without a token-cache disk copy.")
    p.add_argument("--data", required=True)
    p.add_argument("--output", default="checkpoints/astro-small.pt")
    p.add_argument("--steps", type=int, default=5000)
    p.add_argument("--batch-size", type=int, default=1)
    p.add_argument("--grad-accum", type=int, default=1)
    p.add_argument("--seq-len", type=int, default=256)
    p.add_argument("--d-model", type=int, default=128)
    p.add_argument("--layers", type=int, default=4)
    p.add_argument("--heads", type=int, default=4)
    p.add_argument("--kv-heads", type=int, default=2)
    p.add_argument("--lr", type=float, default=3e-4)
    p.add_argument("--weight-decay", type=float, default=0.1)
    p.add_argument("--val-fraction", type=float, default=0.02)
    p.add_argument("--eval-every", type=int, default=250)
    p.add_argument("--eval-batches", type=int, default=5)
    p.add_argument("--save-every", type=int, default=250)
    p.add_argument("--resume", action="store_true")
    p.add_argument("--device", default="auto", choices=["auto", "cpu", "cuda", "mps"])
    p.add_argument("--threads", type=int, default=2)
    p.add_argument("--reservoir-windows", type=int, default=50000)
    p.add_argument("--seed", type=int, default=42)
    a = p.parse_args()
    if min(a.steps, a.batch_size, a.grad_accum, a.seq_len, a.eval_every,
           a.eval_batches, a.save_every, a.threads, a.reservoir_windows) < 1:
        raise SystemExit("Training numeric settings must be positive.")
    if a.seq_len < 8 or not 0 < a.val_fraction < 0.5:
        raise SystemExit("seq-len must be >= 8 and val-fraction must be between 0 and 0.5.")

    random.seed(a.seed)
    np.random.seed(a.seed)
    torch.manual_seed(a.seed)
    torch.set_num_threads(a.threads)
    device = a.device
    if device == "auto":
        device = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    if device == "cuda" and not torch.cuda.is_available():
        raise SystemExit("CUDA requested but unavailable.")
    if device == "mps" and not torch.backends.mps.is_available():
        raise SystemExit("MPS requested but unavailable.")

    tokenizer = AstroTokenizer()
    print("stage=1/3 scanning corpus and building bounded RAM reservoir; no token cache is written", flush=True)
    windows, documents, windows_seen = build_reservoir(
        Path(a.data), tokenizer, a.seq_len, a.reservoir_windows, a.seed
    )
    rng = np.random.default_rng(a.seed)
    order = rng.permutation(len(windows))
    split = max(1, min(len(windows) - 1, int(len(windows) * (1 - a.val_fraction)))) if len(windows) > 1 else 1
    train_data = windows[order[:split]]
    val_data = windows[order[split:]] if len(windows) > 1 else windows

    cfg = AstroConfig(max_seq_len=a.seq_len, d_model=a.d_model, n_layers=a.layers,
                      n_heads=a.heads, n_kv_heads=a.kv_heads)
    model = AstroDecoder(cfg).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=a.lr, betas=(0.9, 0.95),
                                  weight_decay=a.weight_decay)
    output = Path(a.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    start_step = 0
    if a.resume:
        if not output.is_file():
            raise SystemExit(f"Cannot resume; checkpoint does not exist: {output}")
        payload = torch.load(output, map_location="cpu", weights_only=False)
        if payload.get("format") != "astro-llm-v1" or payload.get("config") != model.config_dict():
            raise SystemExit("Cannot resume: checkpoint format or model architecture differs.")
        model.load_state_dict(payload["model"])
        if payload.get("optimizer"):
            optimizer.load_state_dict(payload["optimizer"])
        start_step = int(payload.get("step", 0))
        print(f"resume_step={start_step}", flush=True)

    def sample(source: np.ndarray) -> tuple[torch.Tensor, torch.Tensor]:
        indices = np.random.randint(0, len(source), size=a.batch_size)
        batch = source[indices]
        return torch.from_numpy(batch[:, :-1].copy()).to(device), torch.from_numpy(batch[:, 1:].copy()).to(device)

    @torch.no_grad()
    def evaluate() -> float:
        model.eval()
        values = []
        for _ in range(a.eval_batches):
            x, y = sample(val_data)
            _, loss = model(x, y)
            values.append(float(loss))
        model.train()
        return sum(values) / len(values)

    def save(step: int, train_loss: float) -> None:
        validation_loss = evaluate()
        temporary = output.with_suffix(output.suffix + ".tmp")
        torch.save({
            "format": "astro-llm-v1", "config": model.config_dict(),
            "model": model.state_dict(), "optimizer": optimizer.state_dict(),
            "step": step, "train_loss": train_loss, "validation_loss": validation_loss,
            "tokenizer": "utf8-byte-v1", "dataset_documents": documents,
            "windows_seen": windows_seen, "reservoir_windows": len(windows),
        }, temporary)
        temporary.replace(output)
        print(f"saved={output} step={step} train_loss={train_loss:.4f} validation_loss={validation_loss:.4f}", flush=True)

    model.train()
    print(f"device={device} documents={documents} windows_seen={windows_seen} "
          f"reservoir={len(windows)} parameters={sum(x.numel() for x in model.parameters()):,}", flush=True)
    last_loss = float("nan")
    for step in range(start_step + 1, a.steps + 1):
        optimizer.zero_grad(set_to_none=True)
        total = 0.0
        for _ in range(a.grad_accum):
            x, y = sample(train_data)
            _, loss = model(x, y)
            (loss / a.grad_accum).backward()
            total += float(loss.detach()) / a.grad_accum
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        last_loss = total
        if step == start_step + 1 or step % 25 == 0:
            print(f"step={step}/{a.steps} train_loss={last_loss:.4f}", flush=True)
        if step % a.eval_every == 0:
            print(f"step={step} validation_loss={evaluate():.4f}", flush=True)
        if step % a.save_every == 0 or step == a.steps:
            save(step, last_loss)
    print(f"training_complete=true checkpoint={output}", flush=True)


if __name__ == "__main__":
    main()

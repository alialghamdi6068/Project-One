"""Memory-bounded streaming pretraining for Astro's byte-level decoder.

Reads JSONL/TXT/Markdown incrementally and stores token IDs in temporary uint16
memmaps. It never loads the complete corpus or token stream into RAM.
"""
from __future__ import annotations

import argparse
import json
import random
import tempfile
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
                    parts.append(f"<|{role}|>\n{value.strip()}")
        if parts:
            return "\n".join(parts)
    prompt = item.get("input", item.get("prompt", item.get("instruction", "")))
    answer = item.get("output", item.get("completion", item.get("response", "")))
    if prompt or answer:
        return f"<|user|>\n{prompt}\n<|assistant|>\n{answer}".strip()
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
            # Read large text files in bounded chunks, retaining overlap at paragraph boundaries.
            with file.open("r", encoding="utf-8", errors="replace") as stream:
                carry = ""
                while True:
                    chunk = stream.read(256 * 1024)
                    if not chunk:
                        break
                    carry += chunk
                    pieces = carry.split("\n\n")
                    carry = pieces.pop()
                    for piece in pieces:
                        if piece.strip():
                            yield piece.strip()
                if carry.strip():
                    yield carry.strip()


def main() -> None:
    p = argparse.ArgumentParser(description="Stream and pretrain the Astro decoder on CPU or GPU.")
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
    p.add_argument("--seed", type=int, default=42)
    a = p.parse_args()

    if min(a.steps, a.batch_size, a.grad_accum, a.seq_len, a.eval_every,
           a.eval_batches, a.save_every, a.threads) < 1:
        raise SystemExit("Training numeric settings must be positive.")
    if a.seq_len < 8 or not 0 < a.val_fraction < 0.5:
        raise SystemExit("seq-len must be >= 8 and val-fraction must be between 0 and 0.5.")

    random.seed(a.seed)
    np.random.seed(a.seed)
    torch.manual_seed(a.seed)
    torch.set_num_threads(a.threads)
    if a.device == "auto":
        device = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    else:
        device = a.device
    if device == "cuda" and not torch.cuda.is_available():
        raise SystemExit("CUDA requested but unavailable.")
    if device == "mps" and not torch.backends.mps.is_available():
        raise SystemExit("MPS requested but unavailable.")

    tokenizer = AstroTokenizer()
    output = Path(a.output)
    output.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="astro-token-cache-") as temp_dir:
        train_path = Path(temp_dir) / "train.u16"
        val_path = Path(temp_dir) / "validation.u16"
        train_count = val_count = documents = 0
        # Document-level deterministic split; each document is streamed once.
        with train_path.open("wb") as train_file, val_path.open("wb") as val_file:
            for index, document in enumerate(iter_documents(Path(a.data))):
                ids = array("H", tokenizer.encode(document))
                if len(ids) < a.seq_len + 1:
                    continue
                is_validation = (random.Random(a.seed + index).random() < a.val_fraction)
                target = val_file if is_validation else train_file
                target.write(ids.tobytes())
                if is_validation:
                    val_count += len(ids)
                else:
                    train_count += len(ids)
                documents += 1
                if documents % 10000 == 0:
                    print(f"indexed_documents={documents} train_tokens={train_count} validation_tokens={val_count}", flush=True)

        if train_count < a.seq_len + 1 or val_count < a.seq_len + 1:
            raise SystemExit(
                f"Not enough streamed tokens: train={train_count}, validation={val_count}. "
                "Add more documents or lower --seq-len."
            )
        train_data = np.memmap(train_path, dtype=np.uint16, mode="r", shape=(train_count,))
        val_data = np.memmap(val_path, dtype=np.uint16, mode="r", shape=(val_count,))

        cfg = AstroConfig(max_seq_len=a.seq_len, d_model=a.d_model, n_layers=a.layers,
                          n_heads=a.heads, n_kv_heads=a.kv_heads)
        model = AstroDecoder(cfg).to(device)
        optimizer = torch.optim.AdamW(model.parameters(), lr=a.lr, betas=(0.9, 0.95),
                                      weight_decay=a.weight_decay)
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

        def sample(source: np.memmap) -> tuple[torch.Tensor, torch.Tensor]:
            starts = np.random.randint(0, len(source) - a.seq_len, size=a.batch_size)
            x = np.stack([np.asarray(source[i:i + a.seq_len], dtype=np.int64) for i in starts])
            y = np.stack([np.asarray(source[i + 1:i + a.seq_len + 1], dtype=np.int64) for i in starts])
            return torch.from_numpy(x).to(device), torch.from_numpy(y).to(device)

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
                "train_tokens": train_count, "validation_tokens": val_count,
            }, temporary)
            temporary.replace(output)
            print(f"saved={output} step={step} train_loss={train_loss:.4f} validation_loss={validation_loss:.4f}", flush=True)

        model.train()
        print(f"device={device} documents={documents} train_tokens={train_count} "
              f"validation_tokens={val_count} parameters={sum(x.numel() for x in model.parameters()):,}", flush=True)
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

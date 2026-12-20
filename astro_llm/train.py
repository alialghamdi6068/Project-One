"""Train Astro from licensed TXT, Markdown, or JSONL documents.

Documents are split before tokenization to keep validation documents out of training.
Checkpoints remain compatible with astro_llm.server and can resume optimizer state.
"""
from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Any

import torch

from .model import AstroConfig, AstroDecoder
from .tokenizer import AstroTokenizer


def _jsonl_text(item: Any) -> str:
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
                content = message.get("content", "")
                if isinstance(content, str) and content.strip():
                    parts.append(f"<|{role}|>\n{content.strip()}")
        return "\n".join(parts)
    prompt = item.get("input", item.get("prompt", item.get("instruction", "")))
    answer = item.get("output", item.get("completion", item.get("response", "")))
    if prompt or answer:
        return f"<|user|>\n{prompt}\n<|assistant|>\n{answer}".strip()
    value = item.get("text", item.get("content", ""))
    return value.strip() if isinstance(value, str) else ""


def collect_text(path: Path) -> list[str]:
    if not path.exists():
        raise SystemExit(f"Dataset path does not exist: {path}")
    files = [path] if path.is_file() else sorted(
        p for p in path.rglob("*")
        if p.is_file() and p.suffix.lower() in {".txt", ".md", ".jsonl"}
        and not any(part.startswith(".") for part in p.relative_to(path).parts)
    )
    documents: list[str] = []
    seen: set[str] = set()
    for file in files:
        if file.suffix.lower() == ".jsonl":
            for line_no, line in enumerate(file.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
                if not line.strip():
                    continue
                try:
                    value = _jsonl_text(json.loads(line))
                except json.JSONDecodeError:
                    print(f"warning: invalid JSON skipped: {file}:{line_no}", flush=True)
                    continue
                if value:
                    key = str(hash(value))
                    if key not in seen:
                        seen.add(key)
                        documents.append(value)
        else:
            value = file.read_text(encoding="utf-8", errors="replace").strip()
            if value:
                key = str(hash(value))
                if key not in seen:
                    seen.add(key)
                    documents.append(value)
    return documents


def main() -> None:
    parser = argparse.ArgumentParser(description="Pretrain the Astro decoder-only language model.")
    parser.add_argument("--data", required=True, help="TXT/MD/JSONL file or directory")
    parser.add_argument("--output", default="checkpoints/astro-small.pt")
    parser.add_argument("--steps", type=int, default=5000, help="Total optimizer steps, including resumed steps")
    parser.add_argument("--batch-size", type=int, default=2)
    parser.add_argument("--grad-accum", type=int, default=1)
    parser.add_argument("--seq-len", type=int, default=256)
    parser.add_argument("--d-model", type=int, default=128)
    parser.add_argument("--layers", type=int, default=4)
    parser.add_argument("--heads", type=int, default=4)
    parser.add_argument("--kv-heads", type=int, default=2)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--weight-decay", type=float, default=0.1)
    parser.add_argument("--val-fraction", type=float, default=0.02)
    parser.add_argument("--eval-every", type=int, default=250)
    parser.add_argument("--eval-batches", type=int, default=10)
    parser.add_argument("--save-every", type=int, default=500)
    parser.add_argument("--resume", action="store_true", help="Resume model and optimizer from --output")
    parser.add_argument("--device", default="auto", choices=["auto", "cpu", "cuda", "mps"])
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    if args.steps < 1 or args.batch_size < 1 or args.grad_accum < 1:
        raise SystemExit("steps, batch-size, and grad-accum must be positive.")
    if args.seq_len < 8 or args.eval_every < 1 or args.save_every < 1:
        raise SystemExit("seq-len must be >= 8; eval-every and save-every must be positive.")
    if not 0.0 < args.val_fraction < 0.5:
        raise SystemExit("val-fraction must be between 0 and 0.5.")

    random.seed(args.seed)
    torch.manual_seed(args.seed)
    if args.device == "auto":
        device = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    else:
        device = args.device
    if device == "cuda" and not torch.cuda.is_available():
        raise SystemExit("CUDA requested but unavailable.")
    if device == "mps" and not torch.backends.mps.is_available():
        raise SystemExit("MPS requested but unavailable.")

    tokenizer = AstroTokenizer()
    documents = collect_text(Path(args.data))
    if len(documents) < 2:
        raise SystemExit("At least two non-empty documents are required for a document-level train/validation split.")
    random.shuffle(documents)
    val_count = max(1, int(len(documents) * args.val_fraction))
    val_docs, train_docs = documents[:val_count], documents[val_count:]
    train_ids = [token for doc in train_docs for token in tokenizer.encode(doc)]
    val_ids = [token for doc in val_docs for token in tokenizer.encode(doc)]
    if len(train_ids) < args.seq_len + 1 or len(val_ids) < args.seq_len + 1:
        raise SystemExit(
            f"Not enough tokens for seq-len={args.seq_len}: train={len(train_ids)}, validation={len(val_ids)}. "
            "Add more documents or lower --seq-len."
        )
    train_data = torch.tensor(train_ids, dtype=torch.long)
    val_data = torch.tensor(val_ids, dtype=torch.long)

    cfg = AstroConfig(max_seq_len=args.seq_len, d_model=args.d_model, n_layers=args.layers,
                      n_heads=args.heads, n_kv_heads=args.kv_heads)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    model = AstroDecoder(cfg).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, betas=(0.9, 0.95),
                                  weight_decay=args.weight_decay)
    start_step = 0
    if args.resume:
        if not output.is_file():
            raise SystemExit(f"Cannot resume; checkpoint does not exist: {output}")
        payload = torch.load(output, map_location="cpu", weights_only=False)
        if payload.get("format") != "astro-llm-v1":
            raise SystemExit("Cannot resume: unsupported checkpoint format.")
        if payload.get("config") != model.config_dict():
            raise SystemExit("Cannot resume: checkpoint model config differs from current arguments.")
        model.load_state_dict(payload["model"])
        if payload.get("optimizer"):
            optimizer.load_state_dict(payload["optimizer"])
        start_step = int(payload.get("step", 0))
        print(f"Resuming from step {start_step}", flush=True)

    def sample(source: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        starts = torch.randint(0, len(source) - args.seq_len, (args.batch_size,))
        x = torch.stack([source[i:i + args.seq_len] for i in starts]).to(device)
        y = torch.stack([source[i + 1:i + args.seq_len + 1] for i in starts]).to(device)
        return x, y

    @torch.no_grad()
    def evaluate() -> float:
        model.eval()
        losses = []
        for _ in range(args.eval_batches):
            x, y = sample(val_data)
            _, loss = model(x, y)
            losses.append(float(loss))
        model.train()
        return sum(losses) / len(losses)

    def save(step: int, train_loss: float) -> None:
        validation_loss = evaluate()
        temporary = output.with_suffix(output.suffix + ".tmp")
        torch.save({
            "format": "astro-llm-v1",
            "config": model.config_dict(),
            "model": model.state_dict(),
            "optimizer": optimizer.state_dict(),
            "step": step,
            "train_loss": train_loss,
            "validation_loss": validation_loss,
            "tokenizer": "utf8-byte-v1",
            "dataset_documents": len(documents),
            "train_tokens": len(train_ids),
            "validation_tokens": len(val_ids),
        }, temporary)
        temporary.replace(output)
        print(f"saved={output} step={step} train_loss={train_loss:.4f} validation_loss={validation_loss:.4f}", flush=True)

    model.train()
    last_loss = float("nan")
    print(f"device={device} documents={len(documents)} train_tokens={len(train_ids)} "
          f"validation_tokens={len(val_ids)} parameters={sum(p.numel() for p in model.parameters()):,}", flush=True)
    for step in range(start_step + 1, args.steps + 1):
        optimizer.zero_grad(set_to_none=True)
        accumulated = 0.0
        for _ in range(args.grad_accum):
            x, y = sample(train_data)
            _, loss = model(x, y)
            (loss / args.grad_accum).backward()
            accumulated += float(loss.detach()) / args.grad_accum
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        last_loss = accumulated
        if step == start_step + 1 or step % 50 == 0:
            print(f"step={step}/{args.steps} train_loss={last_loss:.4f}", flush=True)
        if step % args.eval_every == 0:
            print(f"step={step} validation_loss={evaluate():.4f}", flush=True)
        if step % args.save_every == 0 or step == args.steps:
            save(step, last_loss)
    print(f"training_complete=true checkpoint={output} device={device}", flush=True)


if __name__ == "__main__":
    main()

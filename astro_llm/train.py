"""Pretrain Astro LLM from plain text, Markdown, or JSONL corpora."""
from __future__ import annotations
import argparse, json, random
from pathlib import Path
import torch
from .model import AstroConfig, AstroDecoder
from .tokenizer import AstroTokenizer

def collect_text(path: Path) -> list[str]:
    files = [path] if path.is_file() else sorted(p for p in path.rglob("*") if p.is_file() and p.name.lower() != "readme.md" and p.suffix.lower() in {".txt", ".md", ".jsonl"})
    rows = []
    for file in files:
        if file.suffix.lower() == ".jsonl":
            for line in file.read_text(encoding="utf-8", errors="replace").splitlines():
                try: item = json.loads(line)
                except json.JSONDecodeError: continue
                if isinstance(item, dict):
                    if isinstance(item.get("messages"), list):
                        text = "\n".join("<|" + str(m.get("role", "user")) + "|>\n" + str(m.get("content", "")) for m in item["messages"] if isinstance(m, dict))
                    else:
                        prompt = item.get("input", item.get("prompt", item.get("instruction", "")))
                        answer = item.get("output", item.get("completion", item.get("response", "")))
                        text = ("<|user|>\n" + str(prompt) + "\n<|assistant|>\n" + str(answer)) if prompt or answer else str(item.get("text", item.get("content", "")))
                    if text.strip(): rows.append(text.strip())
                elif isinstance(item, str) and item.strip(): rows.append(item.strip())
        else:
            content = file.read_text(encoding="utf-8", errors="replace").strip()
            if content: rows.append(content)
    return rows

def main():
    p = argparse.ArgumentParser(description="Train the original Astro Decoder language model.")
    p.add_argument("--data", required=True, help="A .txt/.md/.jsonl file or a directory containing them")
    p.add_argument("--output", default="checkpoints/astro-small.pt")
    p.add_argument("--steps", type=int, default=5000)
    p.add_argument("--batch-size", type=int, default=2)
    p.add_argument("--seq-len", type=int, default=256)
    p.add_argument("--d-model", type=int, default=128)
    p.add_argument("--layers", type=int, default=4)
    p.add_argument("--heads", type=int, default=4)
    p.add_argument("--kv-heads", type=int, default=2)
    p.add_argument("--lr", type=float, default=3e-4)
    p.add_argument("--device", default="auto", choices=["auto", "cpu", "cuda", "mps"])
    p.add_argument("--save-every", type=int, default=500)
    p.add_argument("--seed", type=int, default=42)
    args = p.parse_args()
    random.seed(args.seed); torch.manual_seed(args.seed)
    if args.device == "auto":
        device = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    else: device = args.device
    if device == "cuda" and not torch.cuda.is_available(): raise SystemExit("CUDA requested but unavailable")
    if device == "mps" and not torch.backends.mps.is_available(): raise SystemExit("MPS requested but unavailable")
    tokenizer = AstroTokenizer()
    texts = collect_text(Path(args.data))
    if not texts: raise SystemExit("No usable training text found. Add non-empty .txt, .md, or .jsonl data.")
    stream = []
    for text in texts: stream.extend(tokenizer.encode(text))
    data = torch.tensor(stream, dtype=torch.long)
    if len(data) < args.seq_len + 2: raise SystemExit(f"Corpus is too small: {len(data)} tokens; need at least {args.seq_len + 2}.")
    split = min(len(data), max(args.seq_len + 1, int(len(data) * 0.98)))
    train_data, val_data = data[:split], data[split:]
    if len(val_data) < args.seq_len + 2: val_data = train_data[-(args.seq_len + 2):]
    cfg = AstroConfig(max_seq_len=args.seq_len, d_model=args.d_model, n_layers=args.layers, n_heads=args.heads, n_kv_heads=args.kv_heads)
    model = AstroDecoder(cfg).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, betas=(0.9, 0.95), weight_decay=0.1)
    def batch(source):
        starts = torch.randint(0, len(source) - args.seq_len, (args.batch_size,))
        x = torch.stack([source[i:i + args.seq_len] for i in starts]).to(device)
        y = torch.stack([source[i + 1:i + args.seq_len + 1] for i in starts]).to(device)
        return x, y
    def evaluate():
        model.eval(); vals=[]
        with torch.no_grad():
            for _ in range(10):
                x,y=batch(val_data); _,loss=model(x,y); vals.append(float(loss))
        model.train(); return sum(vals)/len(vals)
    out = Path(args.output); out.parent.mkdir(parents=True, exist_ok=True)
    model.train()
    for step in range(1, args.steps + 1):
        x,y=batch(train_data)
        optimizer.zero_grad(set_to_none=True)
        _,loss=model(x,y)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        if step == 1 or step % 50 == 0:
            print(f"step={step}/{args.steps} train_loss={loss.item():.4f}", flush=True)
        if step % args.save_every == 0 or step == args.steps:
            val_loss=evaluate()
            torch.save({"format":"astro-llm-v1","config":model.config_dict(),"model":model.state_dict(),"step":step,"train_loss":float(loss),"validation_loss":val_loss,"tokenizer":"utf8-byte-v1"}, out)
            print(f"saved={out} step={step} validation_loss={val_loss:.4f}", flush=True)
    print(f"Training complete. Device: {device}. Corpus tokens: {len(data)}. Documents: {len(texts)}.")

if __name__ == "__main__": main()

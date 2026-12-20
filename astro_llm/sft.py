"""Memory-bounded supervised fine-tuning for an existing Astro checkpoint."""
from __future__ import annotations

import argparse
import json
import random
import time
from pathlib import Path
from typing import Any

import psutil
import torch

from .model import AstroConfig, AstroDecoder
from .tokenizer import AstroTokenizer


def pair_from_item(item: Any) -> tuple[str, str] | None:
    if not isinstance(item, dict):
        return None
    prompt = item.get("instruction", item.get("prompt", item.get("input", "")))
    answer = item.get("output", item.get("response", item.get("completion", "")))
    if isinstance(prompt, str) and isinstance(answer, str) and prompt.strip() and answer.strip():
        return prompt.strip(), answer.strip()
    messages = item.get("messages")
    if isinstance(messages, list):
        users = [m.get("content", "") for m in messages if isinstance(m, dict) and m.get("role") == "user"]
        assistants = [m.get("content", "") for m in messages if isinstance(m, dict) and m.get("role") == "assistant"]
        if users and assistants and isinstance(users[-1], str) and isinstance(assistants[-1], str):
            if users[-1].strip() and assistants[-1].strip():
                return users[-1].strip(), assistants[-1].strip()
    return None


def main() -> None:
    p = argparse.ArgumentParser(description="Fine-tune a pretrained Astro checkpoint on instruction data.")
    p.add_argument("--data", required=True)
    p.add_argument("--base-checkpoint", required=True)
    p.add_argument("--output", default="checkpoints/astro-sft.pt")
    p.add_argument("--steps", type=int, default=1000)
    p.add_argument("--batch-size", type=int, default=1)
    p.add_argument("--seq-len", type=int, default=256)
    p.add_argument("--lr", type=float, default=1e-4)
    p.add_argument("--save-every", type=int, default=100)
    p.add_argument("--threads", type=int, default=2)
    p.add_argument("--max-ram-percent", type=float, default=88)
    p.add_argument("--max-cpu-percent", type=float, default=95)
    p.add_argument("--resume", action="store_true")
    p.add_argument("--seed", type=int, default=42)
    a = p.parse_args()

    if min(a.steps, a.batch_size, a.seq_len, a.save_every, a.threads) < 1:
        raise SystemExit("Numeric settings must be positive.")
    data_path = Path(a.data)
    if not data_path.is_file():
        raise SystemExit(f"JSONL dataset not found: {data_path}")
    base_path = Path(a.base_checkpoint)
    if not base_path.is_file():
        raise SystemExit(f"Base checkpoint not found: {base_path}. Pretraining must finish first.")

    random.seed(a.seed)
    torch.manual_seed(a.seed)
    torch.set_num_threads(a.threads)
    tokenizer = AstroTokenizer()
    offsets: list[int] = []
    with data_path.open("rb") as stream:
        while True:
            offset = stream.tell()
            line = stream.readline()
            if not line:
                break
            if line.strip():
                offsets.append(offset)
    if len(offsets) < 2:
        raise SystemExit("Need at least two non-empty JSONL records.")

    cfg = AstroConfig(max_seq_len=a.seq_len, d_model=128, n_layers=4, n_heads=4, n_kv_heads=2)
    model = AstroDecoder(cfg)
    base = torch.load(base_path, map_location="cpu", weights_only=False)
    if base.get("format") != "astro-llm-v1" or base.get("config") != model.config_dict():
        raise SystemExit("Base checkpoint architecture/format mismatch; expected Astro 128/4/4/2 pretraining.")
    model.load_state_dict(base["model"])
    optimizer = torch.optim.AdamW(model.parameters(), lr=a.lr)
    output = Path(a.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    start_step = 0
    if a.resume:
        if not output.is_file():
            raise SystemExit("No SFT checkpoint exists to resume.")
        saved = torch.load(output, map_location="cpu", weights_only=False)
        if saved.get("config") != model.config_dict():
            raise SystemExit("SFT checkpoint architecture mismatch.")
        model.load_state_dict(saved["model"])
        optimizer.load_state_dict(saved["optimizer"])
        start_step = int(saved.get("step", 0))

    def encode_record(stream, offset: int):
        stream.seek(offset)
        try:
            item = json.loads(stream.readline())
        except (json.JSONDecodeError, UnicodeDecodeError):
            return None
        pair = pair_from_item(item)
        if not pair:
            return None
        prompt, answer = pair
        target = tokenizer.encode(answer, add_special_tokens=False) + [tokenizer.EOS]
        if len(target) < 2 or len(target) > a.seq_len:
            return None
        prefix = tokenizer.encode("User:\n" + prompt + "\nAssistant:\n", add_special_tokens=False)
        prefix_budget = max(0, a.seq_len - len(target))
        prefix = prefix[-prefix_budget:] if prefix_budget else []
        ids = [tokenizer.BOS] + prefix + target
        answer_start = 1 + len(prefix)
        x = ids[:-1]
        labels = [-100 if i < answer_start - 1 else token for i, token in enumerate(ids[1:])]
        return x, labels

    def save(step: int, loss: float) -> None:
        temp = output.with_suffix(output.suffix + ".tmp")
        torch.save({
            "format": "astro-sft-v1", "config": model.config_dict(),
            "model": model.state_dict(), "optimizer": optimizer.state_dict(),
            "step": step, "loss": loss, "tokenizer": "utf8-byte-v1",
            "dataset_records": len(offsets),
        }, temp)
        temp.replace(output)
        print(f"checkpoint={output} step={step} loss={loss:.4f}", flush=True)

    model.train()
    with data_path.open("rb") as stream:
        step = start_step
        while step < a.steps:
            ram = psutil.virtual_memory().percent
            cpu = psutil.cpu_percent(interval=0.2)
            if ram >= a.max_ram_percent or cpu >= a.max_cpu_percent:
                print(f"paused_for_resources cpu={cpu:.1f}% ram={ram:.1f}%", flush=True)
                time.sleep(10)
                continue
            batch = []
            attempts = 0
            while len(batch) < a.batch_size and attempts < a.batch_size * 20:
                attempts += 1
                example = encode_record(stream, random.choice(offsets))
                if example:
                    batch.append(example)
            if not batch:
                raise SystemExit("No usable instruction/response records found in the dataset.")
            width = max(len(x) for x, _ in batch)
            xs = torch.full((len(batch), width), tokenizer.PAD, dtype=torch.long)
            ys = torch.full((len(batch), width), -100, dtype=torch.long)
            for index, (x, y) in enumerate(batch):
                xs[index, :len(x)] = torch.tensor(x)
                ys[index, :len(y)] = torch.tensor(y)
            optimizer.zero_grad(set_to_none=True)
            _, loss = model(xs, ys)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            step += 1
            if step == start_step + 1 or step % 25 == 0:
                print(f"step={step}/{a.steps} loss={loss.item():.4f}", flush=True)
            if step % a.save_every == 0 or step == a.steps:
                save(step, float(loss.detach()))
    print(f"sft_complete=true checkpoint={output}", flush=True)


if __name__ == "__main__":
    main()

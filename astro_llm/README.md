# Astro LLM training guide

This folder contains Astro's decoder-only Transformer, UTF-8 byte tokenizer,
streaming corpus preparation, pretraining, supervised fine-tuning and inference.

## Build a 10GB licensed corpus

Keep source datasets outside Git. Add every source and its verified license,
revision and URL to `datasets/corpus/sources.json`. The manifest is a license
ledger; it does not claim that 10GB has already been downloaded.

```bash
python -m astro_llm.build_corpus --input datasets/sft/instar.jsonl --input datasets/extra --output datasets/corpus/cleaned.jsonl --target-gb 10
```

The builder normalizes text, filters invalid/oversized records, removes exact
duplicates using a persistent SQLite SHA-256 index, and writes a report with
the actual output size. For a continued build, use `--resume` with the same
output and dedupe database. Without `--resume`, it rebuilds from scratch.

Only ingest datasets whose terms permit model training. Do not use private
Discord conversations, credentials, or personal data without proper consent.
The known InstAr source is Apache-2.0:
https://huggingface.co/datasets/ClusterlabAi/InstAr-500k

## Train in stages

1. Pretraining: next-byte prediction on the cleaned mixed corpus.
2. SFT: instruction tuning on the InstAr JSONL.
3. Evaluation: use a separate held-out JSONL file that was never used in either
   training stage; compare validation loss and manually test Arabic, English,
   coding, reasoning and conversational continuity.

```bash
python -m astro_llm.train --data datasets/corpus/cleaned.jsonl --steps 5000 --seq-len 256 --reservoir-windows 50000 --threads 2
python -m astro_llm.sft --data datasets/sft/instar.jsonl --base-checkpoint checkpoints/astro-small.pt --output checkpoints/astro-sft.pt --steps 1500 --threads 2
python -m astro_llm.evaluate --data datasets/eval/heldout.jsonl --checkpoint checkpoints/astro-sft.pt
```

Resume pretraining using the same architecture and data settings. `--steps`
is the final total step, not additional steps:

```bash
python -m astro_llm.train --data datasets/corpus/cleaned.jsonl --resume --steps 10000
```

## Disk and compute

The trainer no longer writes a full token memmap. It scans the source corpus
once and keeps a bounded reservoir in RAM (default 50,000 windows). This avoids
a second tokenized copy that could have consumed roughly 2x the source size.
The corpus, dedupe SQLite index, checkpoints, bot and Python environment still
need disk space; the previously described 20GB host may not fit all of them
alongside a 10GB corpus. Use a separate persistent data volume or expand disk.

The current 259-token byte vocabulary is inefficient for Arabic and English;
a 256-token context covers little text. Moving to BPE/SentencePiece requires a
new vocabulary and a fresh checkpoint. CPU-only training is slow. A 10GB
corpus does not make this small model equivalent to ChatGPT, and falling loss
does not establish factual accuracy or conversational quality.

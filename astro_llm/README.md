# Astro LLM training guide

This folder contains Astro's decoder-only Transformer, UTF-8 byte tokenizer, memory-bounded pretraining, supervised fine-tuning, and local inference API.

## Run the complete local training pipeline

After the dataset has downloaded and the Python environment is installed, run:

```bash
npm run llm:train:full
```

Or directly:

```bash
bash scripts/train-astro.sh
```

The pipeline performs two stages in order:

1. **Pretraining from random initialization** using next-byte prediction. It writes resumable base weights to `checkpoints/astro-small.pt`.
2. **Supervised fine-tuning** on instruction/response records from the same JSONL corpus. It writes `checkpoints/astro-sft.pt`.

Default settings are intentionally conservative for a CPU-only host: 128 hidden width, 4 layers, sequence length 256, batch size 1, and 2 CPU threads. Configure the run with environment variables:

- `ASTRO_TRAIN_DATA` — input JSONL path (default `datasets/sft/instar.jsonl`).
- `ASTRO_PRETRAIN_STEPS` — pretraining optimizer steps (default `5000`).
- `ASTRO_SFT_STEPS` — supervised fine-tuning steps (default `1500`).
- `ASTRO_TRAIN_SEQ_LEN` — sequence length (default `256`).
- `ASTRO_TRAIN_THREADS` — PyTorch CPU threads (default `2`).
- `ASTRO_TRAIN_RESUME=1` — resume pretraining from the existing base checkpoint.
- `ASTRO_SFT_RESUME=1` — resume SFT from the existing SFT checkpoint.

The training command is deliberately separate from `npm start`: the bot will not unexpectedly consume CPU/RAM training on every restart. Run training during maintenance/low traffic. Checkpoints are written atomically and stay on the host; they are not committed to Git.

## Memory-bounded data handling

`astro_llm.train` streams JSONL, TXT, and Markdown records and writes token IDs to temporary uint16 memory-mapped files. It does not load the full 1+ GB JSONL dataset or all token IDs into RAM. Training samples are read from the memory maps. The temporary token cache is removed when the process exits.

`astro_llm.sft` indexes JSONL byte offsets, then reads selected records on demand instead of loading all instruction pairs into memory. It requires a completed compatible base checkpoint; it cannot fine-tune random weights as if they were pretrained.

## Dataset

Astro's startup downloader obtains **ClusterlabAi/InstAr-500k**, published under Apache-2.0:

`https://huggingface.co/datasets/ClusterlabAi/InstAr-500k`

The complete decoded dataset is about 1.09 GB. It is stored at `datasets/sft/instar.jsonl`, not in Git. The downloader is data preparation only; the explicit training command above performs the actual optimizer updates.

Use only data you own or are licensed to train on. Review the dataset card, retain attribution, and do not add private Discord messages, credentials, or personal data without appropriate consent.

## Checkpoints and inference

The base checkpoint is `checkpoints/astro-small.pt`. The SFT checkpoint is `checkpoints/astro-sft.pt`. The training script does not automatically switch the running inference server to the SFT checkpoint; evaluate it first, then set `ASTRO_LLM_CHECKPOINT` to the selected checkpoint when launching the server.

## What this training can and cannot achieve

The current architecture is a small research model with a 259-token byte vocabulary. It is not a pretrained billion-parameter foundation model. Byte-level tokenization makes Arabic and English sequences much longer than modern subword tokenizers, and 12 GB RAM with CPU-only compute places a strict limit on training speed and achievable quality.

Running this pipeline creates genuinely trained weights and can teach the prototype patterns present in its corpus. It does **not** make Astro equivalent to ChatGPT, and a falling loss does not prove factual accuracy, fluent conversation, or reliable code generation. Those require held-out evaluations and substantially more compute/data/model capacity. No external AI API is used by these training stages.

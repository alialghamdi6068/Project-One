# Astro LLM training guide

This folder contains Astro's decoder-only Transformer, byte tokenizer, training loop, and inference API.

## What training actually does

The model starts with random weights. Training predicts the next UTF-8 byte from preceding bytes. The existing tokenizer has 259 IDs (3 special IDs plus 256 byte values); this is not a word vocabulary and it makes sequences much longer than modern subword tokenizers. A small run validates the pipeline, not assistant-quality intelligence.

## 1. Prepare a lawful corpus

Create a directory such as `datasets/` and add:
- `.txt` and `.md` documents.
- `.jsonl` records with `text` or `content`.
- Instruction records with `instruction` + `output`, `prompt` + `completion`, or `input` + `output`.
- Conversation records with `messages: [{"role":"user","content":"..."},{"role":"assistant","content":"..."}]`.

Build a balanced corpus containing Saudi/Gulf Arabic, Modern Standard Arabic, English, programming languages, technical explanations, and natural dialogue. Keep source/license metadata alongside the dataset. Use only data you own or are licensed to train on. Remove credentials, personal data, and private Discord messages unless every affected person has explicitly consented.

Do not download an enormous dataset directly onto the 20 GB bot host. Prepare and inspect data on a machine with enough storage. Keep a separate untouched evaluation set; the trainer also reserves whole documents from the supplied folder for validation.

## 2. Install

Python 3.11+ is recommended.

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements-astro-llm.txt
```

For GPU training, install the PyTorch build matching the machine's CUDA version from the official PyTorch selector, then install the remaining requirements. Check `python -c "import torch; print(torch.cuda.is_available())"` before selecting CUDA.

## 3. Smoke test first

```bash
python -m astro_llm.train --data ./datasets --output ./checkpoints/astro-small.pt --steps 100 --batch-size 1 --seq-len 128 --d-model 128 --layers 4 --heads 4 --kv-heads 2 --device cpu --eval-every 25 --save-every 100
```

If this succeeds and produces a checkpoint, scale up gradually on a GPU machine. The bot's 12 GB CPU host is intended for inference, not serious from-scratch training.

## 4. Longer training and resume

```bash
python -m astro_llm.train --data ./datasets --output ./checkpoints/astro-small.pt --steps 20000 --batch-size 8 --grad-accum 4 --seq-len 512 --d-model 256 --layers 6 --heads 8 --kv-heads 4 --lr 0.0003 --device cuda --eval-every 250 --save-every 500
```

Resume from the latest saved checkpoint with the same architecture arguments and add `--resume`. `--steps` is the target total optimizer step, not additional steps. Checkpoints are atomically replaced and preserve optimizer state. If you change the architecture, start a new output checkpoint instead.

## 5. Read the metrics

- `train_loss`: next-byte prediction loss on training data.
- `validation_loss`: loss on held-out documents.
- Both should trend down. A widening gap can indicate overfitting.
- Lower loss does not prove factual accuracy, instruction following, safe behavior, or good code. Create a separate benchmark of questions and expected behaviors, then evaluate generations manually and automatically.

## 6. Serve the checkpoint

```bash
export ASTRO_LLM_CHECKPOINT=./checkpoints/astro-small.pt
python -m astro_llm.server
```

The checkpoint format remains compatible with `astro_llm.server`. The API returns HTTP 503 until a trained checkpoint exists. Do not commit large checkpoints or private datasets to Git; transfer the checkpoint securely to the inference host and configure `ASTRO_LLM_CHECKPOINT`.

## Limits

Astro is a small research prototype, not a billion-parameter model. A few thousand steps on a tiny corpus will not create a powerful assistant. Meaningful general-purpose quality requires a much larger model, many billions of clean licensed tokens, GPU clusters, tokenizer/model improvements, supervised instruction tuning, preference/safety tuning, and rigorous evaluation. The current training script implements next-token pretraining only; it does not yet implement a separate SFT or preference-optimization stage.

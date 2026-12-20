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

Do not download an enormous dataset directly onto the 20 GB bot host. The `datasets` package is an optional data-loading tool, not a dataset itself. Download only a small, inspected corpus that fits the available disk and RAM. Keep a separate untouched evaluation set; the trainer also reserves whole documents from the supplied folder for validation.

## 2. Install

Python 3.11+ is recommended. On the CPU-only Pterodactyl host, run the repository installer so PyTorch is installed from its CPU wheel index and the other dependencies are installed:

```bash
bash scripts/install-astro-llm.sh
```

The dependency list is maintained in `requirements-astro-llm.txt`: PyTorch, FastAPI/Uvicorn, NumPy, Hugging Face Tokenizers and Datasets, SentencePiece, Safetensors, psutil, and orjson.

For a manual installation, use a CPU-compatible PyTorch wheel first, then install the remaining requirements. Do not install a CUDA build on this CPU-only host.

## 3. CPU smoke test

Start with a tiny dataset and conservative settings to check that the training pipeline works without exhausting the host:

```bash
.venv/bin/python -m astro_llm.train --data ./datasets --output ./checkpoints/astro-small.pt --steps 100 --batch-size 1 --seq-len 128 --d-model 128 --layers 4 --heads 4 --kv-heads 2 --device cpu --eval-every 25 --save-every 100
```

This is a pipeline test, not meaningful large-scale training. CPU training can be very slow and will compete with the Discord bot for RAM and CPU. Run it during low traffic, monitor resource usage, and stop it if the bot becomes unstable. Keep the corpus small enough for the 20 GB disk allocation.

## 4. Longer CPU training and resume

Increase training gradually only after the smoke test succeeds. Keep batch size and sequence length small on this host. Resume from the latest saved checkpoint with the same architecture arguments and add `--resume`. `--steps` is the target total optimizer step, not additional steps. Checkpoints are atomically replaced and preserve optimizer state. If you change the architecture, start a new output checkpoint instead.

## 5. Read the metrics

- `train_loss`: next-byte prediction loss on training data.
- `validation_loss`: loss on held-out documents.
- Both should trend down. A widening gap can indicate overfitting.
- Lower loss does not prove factual accuracy, instruction following, safe behavior, or good code. Create a separate benchmark of questions and expected behaviors, then evaluate generations manually and automatically.

## 6. Serve the checkpoint

```bash
export ASTRO_LLM_CHECKPOINT=./checkpoints/astro-small.pt
.venv/bin/python -m astro_llm.server
```

The checkpoint format remains compatible with `astro_llm.server`. The API returns HTTP 503 until a trained checkpoint exists. Do not commit large checkpoints or private datasets to Git; keep them on the host and back them up separately.

## Limits

Astro is a small research prototype, not a billion-parameter model. A few thousand steps on a tiny corpus will not create a powerful assistant. Training from scratch on a 12 GB CPU host is suitable only for small experiments and will be slow; it cannot realistically produce ChatGPT-scale quality. The current training script implements next-token pretraining only; it does not yet implement a separate SFT or preference-optimization stage.


## 7. Download a small Arabic instruction dataset

The repository includes a bounded downloader for **ClusterlabAi/InstAr-500k** (Apache-2.0). Its dataset card describes roughly 481k Arabic instruction/response rows. Start with only 10,000 rows on this 20 GB host:

```bash
.venv/bin/python -m astro_llm.download_instar --rows 10000 --output ./datasets/sft/instar.jsonl
```

Dataset page: https://huggingface.co/datasets/ClusterlabAi/InstAr-500k

Check the dataset card and retain attribution before use. The download is data preparation, not model training.

## 8. Supervised fine-tuning (SFT)

SFT is a second stage and requires an already-trained Astro checkpoint with the matching small architecture (d_model=128, layers=4, heads=4, kv_heads=2). It cannot turn random weights into a capable assistant by itself.

```bash
.venv/bin/python -m astro_llm.sft --data ./datasets/sft/instar.jsonl --base-checkpoint ./checkpoints/astro-small.pt --output ./checkpoints/astro-sft.pt --steps 500 --batch-size 1 --seq-len 256 --threads 2 --save-every 50
```

Resume SFT by adding `--resume` with the same arguments. The trainer checks CPU and RAM pressure and pauses briefly when configured thresholds are exceeded. Run it only during low traffic; resource checks do not guarantee the Discord bot will remain responsive. The SFT checkpoint is a separate artifact and must be selected explicitly for inference after evaluation.


## Full Arabic dataset (automatic on first startup)

Astro downloads the complete public `ClusterlabAi/InstAr-500k` dataset automatically on the first `npm start` through `src/start-with-llm.js`. It streams the 481,281 rows into `datasets/sft/instar.jsonl`, preserves useful metadata, writes to a temporary file, then atomically renames it when complete. Later restarts skip the download if the final file exists.

- Dataset card: https://huggingface.co/datasets/ClusterlabAi/InstAr-500k
- License declared by the dataset publisher: Apache-2.0
- Published download size: about 375 MB; decoded dataset size: about 1.09 GB.
- Set `ASTRO_AUTO_DOWNLOAD_DATASET=0` to disable automatic download.
- Manual download: `.venv/bin/python -m astro_llm.download_instar`
- To replace an existing dataset: add `--force`.

The dataset binary is deliberately **not committed to GitHub**: it is about 375 MB and is stored as a runtime data artifact on the server, not source code. GitHub repository storage is not an appropriate place for this corpus. The download is data preparation only; it does not train model weights.

SFT still requires a compatible pretrained Astro checkpoint. The current project does not yet contain proof of a trained base checkpoint, so the downloaded corpus alone will not make the bot a trained assistant.

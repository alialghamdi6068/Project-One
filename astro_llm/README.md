# Astro LLM

Astro is an independently implemented decoder-only language model. It does not download or wrap Gemini, Groq, or another model checkpoint. The initial architecture is a byte-level multilingual Transformer with RoPE, grouped-query attention, RMSNorm, SwiGLU, tied token embeddings, a pretraining loop, and an OpenAI-compatible inference API.

## Architecture research

- [karpathy/nanoGPT](https://github.com/karpathy/nanoGPT): studied its compact decoder-only Transformer layout and transparent training loop. Astro uses its own model implementation and configuration.
- [Lightning-AI/lit-llama](https://github.com/Lightning-AI/lit-llama): studied the LLaMA-style use of rotary positions, RMS normalization, and efficient attention patterns. Astro implements its own RoPE and grouped-query attention modules.
- [ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp): studied its focus on memory-efficient inference across local and cloud hardware. Quantized inference and a KV cache are future Astro engineering tasks, not claimed features in this release.
- These projects are research references; Astro does not bundle their model weights or copy their source files.
## Important status

The repository contains model architecture and training/inference code, not pretrained weights or a magical billion-example corpus. A fresh checkpoint does not exist until you provide a lawful, high-quality dataset and run training on suitable compute. The API deliberately returns HTTP 503 while no trained checkpoint is present; it never pretends random weights are a trained assistant.

The byte tokenizer maps UTF-8 bytes directly, so Arabic, English, code, and other Unicode text work without downloading a tokenizer vocabulary. This first version favors correctness and transparency over throughput. Byte sequences are longer than subword-tokenized sequences and inference currently recomputes the context at each generated token; optimize/cache before serving substantial traffic.

## Install

Python 3.11+ recommended.

    python -m venv .venv
    source .venv/bin/activate
    python -m pip install --upgrade pip
    python -m pip install -r requirements-astro-llm.txt

For GPU training, install the PyTorch build matching the machine's CUDA version from pytorch.org/get-started/locally before installing the remaining requirements.

## Install Astro beside the Discord bot (CPU server)

The Node start command now launches the Astro API and Discord bot together. It does not install Python packages automatically and it does not create trained weights.

On a Linux server with Python 3.11+:

    cd Project-One
    python3 -m venv .venv
    . .venv/bin/activate
    python -m pip install --upgrade pip
    python -m pip install -r requirements-astro-llm.txt
    npm install

If your host runs the bot with a panel, set the startup command to:

    npm start

The launcher uses Python 3 on Linux and starts the model API on 127.0.0.1:8090 before the Discord bot. Set ASTRO_PYTHON if your virtual environment's Python executable is elsewhere, for example:

    ASTRO_PYTHON=/home/container/Project-One/.venv/bin/python

For a 12 GB RAM CPU-only host, begin with the small CPU preset rather than increasing model size. The default training preset is batch size 2, sequence length 256, width 128, 4 layers, and 4 attention heads. Set OMP_NUM_THREADS and MKL_NUM_THREADS to tune CPU use. Do not run training while hosting the bot if CPU capacity is limited.

This small configuration is only a pipeline smoke-sized research model, not a capable general assistant. CPU-only training from random initialization will be very slow and will not produce high-quality reasoning without a large, clean, licensed corpus and substantial compute. The server cannot be remotely installed on your hosting account by a GitHub commit; the commands above install its dependencies on that machine.

## Prepare data

Use text you own or are licensed to use. Supported inputs:
- TXT and Markdown: plain text documents.
- JSONL: one JSON object per line with text/content, input + output, prompt + completion, or instruction + output; messages arrays with role and content are also accepted.

Keep evaluation/test data separate from training data for trustworthy evaluation. Remove private information, credentials, and personal data. Mix Arabic (including Saudi dialect), English, programming examples, explanations, and dialogue only when the dataset license permits it.

## Train a small prototype

    python -m astro_llm.train --data ./datasets --output ./checkpoints/astro-small.pt --steps 5000 --batch-size 8 --seq-len 512 --d-model 256 --layers 6 --heads 8 --kv-heads 4 --device auto

Start with a small experiment to validate data and hardware. Increasing layers, width, context, and training tokens increases compute and memory requirements sharply. The prototype is not a billion-parameter model and its quality depends on actual training tokens, data quality, and evaluation.

## Serve

    export ASTRO_LLM_CHECKPOINT=./checkpoints/astro-small.pt
    export ASTRO_LLM_API_KEY='replace-with-a-long-random-secret'
    python -m astro_llm.server

Windows PowerShell uses $env:ASTRO_LLM_CHECKPOINT and $env:ASTRO_LLM_API_KEY. The server binds to localhost by default; a non-local bind is refused unless ASTRO_LLM_API_KEY is configured.

- Health: GET /health
- Models: GET /v1/models
- Chat: POST /v1/chat/completions
- Reload after replacing a checkpoint: POST /admin/reload

Do not expose the service directly to the public internet without HTTPS, authentication, rate limits, request-size limits, and monitoring. For cloud use, run this service on a GPU host and set the Discord bot localModel.baseUrl to its HTTPS /v1 base URL and localModel.apiKey to the same secret.

## Current limitations

- No pretrained weights or included training corpus.
- No claims of billions of examples or production-level reasoning.
- No KV cache yet; generation is a research prototype and can be slow.
- The API accepts function schemas and can parse schema-limited JSON tool calls when the model generates the expected format. This behavior must be represented in training data and evaluated; it is not guaranteed by random or lightly trained weights. Discord permission checks remain in the bot layer.
- The API currently supports text-only chat completions.
- Train, validate, and benchmark before relying on the model. Never put private Discord messages into a shared training corpus without informed consent.

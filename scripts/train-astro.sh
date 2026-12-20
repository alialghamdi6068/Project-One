#!/usr/bin/env bash
set -Eeuo pipefail

cd "$(dirname "$0")/.."
PYTHON="${ASTRO_PYTHON:-.venv/bin/python}"
DATA="${ASTRO_TRAIN_DATA:-datasets/sft/instar.jsonl}"
BASE="${ASTRO_BASE_CHECKPOINT:-checkpoints/astro-small.pt}"
FINAL="${ASTRO_SFT_CHECKPOINT:-checkpoints/astro-sft.pt}"

if [[ ! -x "$PYTHON" ]]; then
  echo "Python environment not found: $PYTHON" >&2
  echo "Run scripts/install-astro-llm.sh first." >&2
  exit 1
fi
if [[ ! -s "$DATA" ]]; then
  echo "Training data not found: $DATA" >&2
  echo "Download it first with: $PYTHON -m astro_llm.download_instar --output $DATA" >&2
  exit 1
fi

mkdir -p checkpoints
THREADS="${ASTRO_TRAIN_THREADS:-2}"
PRETRAIN_STEPS="${ASTRO_PRETRAIN_STEPS:-5000}"
SFT_STEPS="${ASTRO_SFT_STEPS:-1500}"
SEQ_LEN="${ASTRO_TRAIN_SEQ_LEN:-256}"

echo "[Astro Training] Stage 1/2: byte-level language-model pretraining"
"$PYTHON" -m astro_llm.train \
  --data "$DATA" \
  --output "$BASE" \
  --steps "$PRETRAIN_STEPS" \
  --batch-size 1 \
  --grad-accum 1 \
  --seq-len "$SEQ_LEN" \
  --d-model 128 --layers 4 --heads 4 --kv-heads 2 \
  --device cpu --threads "$THREADS" \
  --eval-every 250 --save-every 250 \
  ${ASTRO_TRAIN_RESUME:+--resume}

echo "[Astro Training] Stage 2/2: supervised instruction fine-tuning"
"$PYTHON" -m astro_llm.sft \
  --data "$DATA" \
  --base-checkpoint "$BASE" \
  --output "$FINAL" \
  --steps "$SFT_STEPS" \
  --batch-size 1 --seq-len "$SEQ_LEN" \
  --threads "$THREADS" --save-every 100 \
  ${ASTRO_SFT_RESUME:+--resume}

echo "[Astro Training] Complete. Evaluate the checkpoint before selecting it for inference."
echo "SFT checkpoint: $FINAL"

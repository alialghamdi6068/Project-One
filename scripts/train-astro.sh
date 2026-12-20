#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")/.."
PYTHON="${ASTRO_PYTHON:-.venv/bin/python}"
SFT_DATA="${ASTRO_SFT_DATA:-datasets/sft/instar.jsonl}"
CORPUS="${ASTRO_CORPUS_DATA:-datasets/corpus/cleaned.jsonl}"
BASE="${ASTRO_BASE_CHECKPOINT:-checkpoints/astro-small.pt}"
FINAL="${ASTRO_SFT_CHECKPOINT:-checkpoints/astro-sft.pt}"
[[ -x "$PYTHON" ]] || { echo "Python environment not found: $PYTHON" >&2; exit 1; }
[[ -s "$CORPUS" ]] || { echo "Cleaned pretraining corpus missing: $CORPUS" >&2; echo "Build it with npm run llm:corpus -- --input <source> --target-gb 10" >&2; exit 1; }
[[ -s "$SFT_DATA" ]] || { echo "SFT dataset missing: $SFT_DATA" >&2; exit 1; }
mkdir -p checkpoints
THREADS="${ASTRO_TRAIN_THREADS:-2}"
PRETRAIN_STEPS="${ASTRO_PRETRAIN_STEPS:-5000}"
SFT_STEPS="${ASTRO_SFT_STEPS:-1500}"
SEQ_LEN="${ASTRO_TRAIN_SEQ_LEN:-256}"
RESERVOIR="${ASTRO_RESERVOIR_WINDOWS:-50000}"
echo "[Astro] Stage 1/3: streaming pretraining"
RESUME_ARGS=()
[[ "${ASTRO_TRAIN_RESUME:-0}" == "1" ]] && RESUME_ARGS+=(--resume)
"$PYTHON" -m astro_llm.train --data "$CORPUS" --output "$BASE" --steps "$PRETRAIN_STEPS" \
  --batch-size 1 --grad-accum 1 --seq-len "$SEQ_LEN" --reservoir-windows "$RESERVOIR" \
  --d-model 128 --layers 4 --heads 4 --kv-heads 2 --device cpu --threads "$THREADS" \
  --eval-every 250 --save-every 250 "${RESUME_ARGS[@]}"
echo "[Astro] Stage 2/3: supervised fine-tuning"
SFT_RESUME_ARGS=()
[[ "${ASTRO_SFT_RESUME:-0}" == "1" ]] && SFT_RESUME_ARGS+=(--resume)
"$PYTHON" -m astro_llm.sft --data "$SFT_DATA" --base-checkpoint "$BASE" --output "$FINAL" \
  --steps "$SFT_STEPS" --batch-size 1 --seq-len "$SEQ_LEN" --threads "$THREADS" \
  --save-every 100 "${SFT_RESUME_ARGS[@]}"
echo "[Astro] Stage 3/3: evaluation is a separate held-out-data step"
echo "Run: $PYTHON -m astro_llm.evaluate --data datasets/eval/heldout.jsonl --checkpoint $FINAL"
echo "Checkpoint: $FINAL"

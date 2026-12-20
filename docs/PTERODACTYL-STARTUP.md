# Pterodactyl startup

Paste the startup command below into the server's Startup Command field. Keep secrets in the panel's environment-variable list; do not paste real tokens into this command or commit them.

```bash
set -e
cd /home/container

if [ -d .git ]; then
  git pull --ff-only
fi

if [ -n "${NODE_PACKAGES:-}" ]; then
  /usr/local/bin/npm install ${NODE_PACKAGES}
fi
if [ -n "${UNNODE_PACKAGES:-}" ]; then
  /usr/local/bin/npm uninstall ${UNNODE_PACKAGES}
fi

if [ ! -x .venv/bin/python ]; then
  python3 -m venv .venv
fi

if [ ! -f .venv/.astro-llm-requirements ] || ! cmp -s requirements-astro-llm.txt .venv/.astro-llm-requirements; then
  .venv/bin/python -m pip install --disable-pip-version-check --upgrade pip
  .venv/bin/python -m pip install --disable-pip-version-check --index-url https://download.pytorch.org/whl/cpu 'torch>=2.3.0'
  .venv/bin/python -m pip install --disable-pip-version-check 'fastapi>=0.115.0' 'uvicorn[standard]>=0.30.0'
  cp requirements-astro-llm.txt .venv/.astro-llm-requirements
fi

if [ -f /home/container/package.json ]; then
  /usr/local/bin/npm install --no-audit --no-fund
fi

export ASTRO_PYTHON="/home/container/.venv/bin/python"
export ASTRO_LLM_HOST="${ASTRO_LLM_HOST:-127.0.0.1}"
export ASTRO_LLM_PORT="${ASTRO_LLM_PORT:-8090}"
export ASTRO_LLM_CHECKPOINT="${ASTRO_LLM_CHECKPOINT:-/home/container/checkpoints/astro-small.pt}"
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-4}"
export MKL_NUM_THREADS="${MKL_NUM_THREADS:-4}"
export OPENBLAS_NUM_THREADS="${OPENBLAS_NUM_THREADS:-4}"
export ASTRO_LLM_API_KEY="${ASTRO_LLM_API_KEY:-${ASTRO_LOCAL_MODEL_API_KEY:-}}"

if [[ "${MAIN_FILE}" == *.js ]]; then
  exec /usr/local/bin/node "/home/container/${MAIN_FILE}" ${NODE_ARGS}
else
  exec /usr/local/bin/ts-node --esm "/home/container/${MAIN_FILE}" ${NODE_ARGS}
fi
```

## Environment variables

Add these to the panel's Startup / Variables list. Set the values in the panel, not in Git:

| Variable | Value |
| --- | --- |
| `MAIN_FILE` | `src/start-with-llm.js` |
| `NODE_ARGS` | leave empty |
| `NODE_PACKAGES` | leave empty |
| `UNNODE_PACKAGES` | leave empty |
| `ASTRO_DISCORD_TOKEN` | Discord bot token |
| `ASTRO_DISCORD_CLIENT_ID` | Discord application/client ID |
| `ASTRO_LOCAL_MODEL_ENABLED` | `true` |
| `ASTRO_LOCAL_MODEL_URL` | `http://127.0.0.1:8090/v1` |
| `ASTRO_LOCAL_MODEL_NAME` | `astro-llm` |
| `ASTRO_LOCAL_MODEL_API_KEY` | optional; use the same value as `ASTRO_LLM_API_KEY` if authentication is enabled |
| `ASTRO_LOCAL_MODEL_MAX_TOKENS` | `512` |
| `ASTRO_LOCAL_MODEL_TEMPERATURE` | `0.55` |
| `ASTRO_LLM_API_KEY` | optional while API binds to localhost |
| `ASTRO_LLM_CHECKPOINT` | `/home/container/checkpoints/astro-small.pt` |
| `ASTRO_LLM_HOST` | `127.0.0.1` |
| `ASTRO_LLM_PORT` | `8090` |
| `OMP_NUM_THREADS` | `4` |
| `MKL_NUM_THREADS` | `4` |
| `OPENBLAS_NUM_THREADS` | `4` |

Other optional bot variables already supported by `config.js`: `ASTRO_GEMINI_API_KEY`, `ASTRO_GEMINI_MODEL`, `ASTRO_GEMINI_FALLBACK_MODELS`, `ASTRO_GROQ_API_KEY`, `ASTRO_GROQ_MODEL`, `ASTRO_GITHUB_TOKEN`, `ASTRO_PRESENCE_ENABLED`, `ASTRO_PRESENCE_STATUS`, `ASTRO_PRESENCE_TYPE`, `ASTRO_PRESENCE_TEXT`, `ASTRO_BEHAVIOR_OWNER_REPORTS`, `ASTRO_BEHAVIOR_MAX_HISTORY_MESSAGES`, `ASTRO_BEHAVIOR_AI_RATE_LIMIT_WINDOW_MS`, `ASTRO_BEHAVIOR_AI_RATE_LIMIT_MAX_REQUESTS`, `ASTRO_LOCAL_MODEL_TIMEOUT_MS`, and `ASTRO_LOCAL_MODEL_MAX_PROMPT_CHARS`.

## Persistence and model status

- The command pulls the latest GitHub code on each restart and installs Node/Python dependencies. Python dependencies are reinstalled only when `requirements-astro-llm.txt` changes.
- It does not run `npm ci`, delete directories, clear the database, or reset `data/`. The existing data directory is preserved.
- The Astro LLM source and CPU PyTorch runtime are installed automatically. This does **not** create trained model weights. The API returns HTTP 503 until a real checkpoint exists at `ASTRO_LLM_CHECKPOINT`.
- Do not set an auto-training command on every restart: training from random weights without a licensed dataset would waste CPU and would not create a useful assistant.
- The checkpoint directory is Git-ignored and persists on the server across restarts. Back it up separately if you later train a model.

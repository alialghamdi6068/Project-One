#!/usr/bin/env bash
set -Eeuo pipefail

MODEL="${ASTRO_MODEL:-qwen3:8b}"
COMPOSE_FILE="${ASTRO_OLLAMA_COMPOSE_FILE:-docker-compose.ollama.yml}"

if ! command -v docker >/dev/null 2>&1; then echo "Docker is required." >&2; exit 1; fi
if ! docker compose version >/dev/null 2>&1; then echo "Docker Compose plugin is required." >&2; exit 1; fi
if [[ ! -f "$COMPOSE_FILE" ]]; then echo "Run this script from the ASTRO repository root." >&2; exit 1; fi

echo "[ASTRO] Starting private Ollama service..."
docker compose -f "$COMPOSE_FILE" up -d
echo "[ASTRO] Waiting for Ollama API..."
for attempt in $(seq 1 60); do
  if curl --silent --fail http://127.0.0.1:11434/api/tags >/dev/null; then break; fi
  sleep 2
done
if ! curl --silent --fail http://127.0.0.1:11434/api/tags >/dev/null; then echo "Ollama did not become ready. Check: docker logs astro-ollama" >&2; exit 1; fi

echo "[ASTRO] Downloading $MODEL (this can take several minutes)..."
docker exec astro-ollama ollama pull "$MODEL"
echo "Model is ready. Preserve your existing config.local.js credentials and merge this section:"
cat <<'CONFIG'
localModel: {
  enabled: true,
  baseUrl: "http://127.0.0.1:11434/v1",
  model: "qwen3:8b",
  apiKey: "",
  timeoutMs: 120000,
  maxTokens: 1024,
  maxPromptChars: 18000,
  temperature: 0.55
}
CONFIG
echo "Restart ASTRO. Do not expose port 11434 publicly."

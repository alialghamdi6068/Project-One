# ASTRO local language model

ASTRO supports a locally hosted, OpenAI-compatible chat-completions endpoint. Model weights are not committed to GitHub; they are downloaded on the host that runs inference.

For a ready-to-use 12 GB RAM deployment using Ollama and Qwen 3 8B, follow [12 GB host setup](./12GB-HOST-SETUP.md).

## Supported runtimes

- Ollama OpenAI-compatible API: `http://127.0.0.1:11434/v1`
- llama.cpp server: `http://127.0.0.1:8080/v1`
- vLLM OpenAI-compatible API: use its local `/v1` endpoint

The configured model name must match the model name exposed by that server.

## Enable a local model

Copy `config.example.js` to the private `config.local.js` if you have not already done so. Preserve existing credentials and data settings. Merge the `localModel` section from the example config; never replace your complete private config with the example.

The 12 GB profile uses `qwen3:8b`, one concurrent model request, and a bounded prompt. If the host is under memory pressure, switch to `qwen3:4b`.

## Important behavior

- ASTRO uses the local pretrained model when its deterministic hybrid layer cannot confidently answer or route an action.
- Local model use is independent of Gemini/Groq cloud fallback.
- Cloud fallback remains disabled unless `apiFallback.enabled` is explicitly enabled.
- The local endpoint must support OpenAI-compatible `/chat/completions`.
- Function calling depends on the selected model and inference runtime supporting tool calls. ASTRO still validates Discord permissions and role hierarchy before any server action.
- Owner memories, retrieval, and curated training provide context; they do not train or replace the underlying foundation-model weights.

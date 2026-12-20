# ASTRO local language model

ASTRO can use a locally hosted, OpenAI-compatible chat-completions server. Model weights are intentionally not committed to GitHub: they are large binary files and must be installed on the machine that runs ASTRO.

## Supported runtimes

- Ollama OpenAI-compatible API: `http://127.0.0.1:11434/v1`
- llama.cpp server: `http://127.0.0.1:8080/v1`
- vLLM OpenAI-compatible API: use its local `/v1` endpoint

The configured model name must match the model name exposed by that server.

## Enable a local model

Copy `config.example.js` to the private `config.local.js` if you have not already done so. Preserve your existing Discord token, application ID, owner ID, and all current data settings. Change only the `localModel` section after the model server is ready:

```js
localModel: {
  enabled: true,
  baseUrl: "http://127.0.0.1:11434/v1",
  model: "qwen3:8b",
  apiKey: "",
  timeoutMs: 90000,
  maxTokens: 2048,
  maxPromptChars: 60000,
  temperature: 0.65
}
```

For Ollama, install Ollama on the same host (or a trusted private network host), pull a model supported by your hardware, and make sure its API is reachable before starting ASTRO. For llama.cpp or vLLM, use that server's OpenAI-compatible endpoint and exact served model alias.

## Model sizing

The example model name is a starting configuration, not a promise that it fits every host. Larger parameter counts and higher context windows need more RAM/VRAM and can reduce throughput. Choose the largest quantized model that leaves enough resources for Node.js, Discord.js, the operating system, and peak concurrent requests. Do not expose a model server's unauthenticated port to the public internet.

## Important behavior

- Local model use is independent of Gemini/Groq cloud fallback.
- Cloud fallback remains disabled unless `apiFallback.enabled` is explicitly enabled.
- The local endpoint must support OpenAI-compatible `/chat/completions`.
- Function calling depends on the selected model and inference runtime supporting tool calls. ASTRO still validates Discord permissions and role hierarchy before any server action.
- ASTRO does not train a multi-billion-parameter foundation model from chat messages. Owner memories and curated training are retrieval/context features; they do not change the model's underlying weights.

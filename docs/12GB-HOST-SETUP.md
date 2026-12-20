# ASTRO on a 12 GB RAM host

This profile runs ASTRO with a real pretrained model through Ollama. It does not train foundation-model weights from chat examples.

## Recommended starting point

- Model: `qwen3:8b` (Ollama's default quantized build).
- Context target: 8K tokens.
- Ollama parallel requests: 1, to avoid loading multiple model contexts into RAM.
- Keep-alive: 10 minutes.
- Ollama container memory limit: 8 GB, leaving memory for the OS, Node.js, Discord.js, and other services.
- Local model request: 120 seconds, 1,024 output tokens, 18,000-character prompt cap.

This is a CPU-compatible starting profile. Actual speed depends on CPU cores, memory bandwidth, and available GPU/VRAM. Twelve GB of system RAM does not guarantee fast inference. If the host starts swapping or the bot becomes unstable, use a smaller quantized model such as `qwen3:4b`, reduce the context, or move inference to a separate machine.

## Install

From the repository root on a Linux host with Docker Engine, Docker Compose, and curl:

```bash
chmod +x scripts/setup-ollama.sh
./scripts/setup-ollama.sh
```

The script starts Ollama bound to loopback only and downloads `qwen3:8b`. It does not modify or overwrite `config.local.js`.

## Enable ASTRO

Preserve the existing Discord token, application ID, owner ID, and all other private settings in `config.local.js`. Merge this local model section into the existing exported config object:

```js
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
```

If ASTRO itself runs inside a different Docker container, `127.0.0.1` points to that ASTRO container, not Ollama. Put both services on a private Docker network and use the Ollama service name as the host instead.

Restart ASTRO. Its startup diagnostics checks the configured `/models` endpoint. You can also check manually:

```bash
curl --fail http://127.0.0.1:11434/v1/models
```

## Security and data

- Port 11434 is published only on `127.0.0.1`; do not bind it to `0.0.0.0` or expose it to the public internet.
- Keep `config.local.js`, Discord tokens, API keys, and `data/` out of Git.
- Model weights live in the Docker volume `astro_ollama`, not in the repository.
- Local inference is independent of Gemini/Groq. Cloud fallback remains controlled by `apiFallback.enabled`.
- ASTRO's retrieval memories and training examples add context; they do not update Qwen's pretrained weights.
- The current local model interface is text-oriented. It does not make a text-only endpoint capable of understanding image pixels.

## Troubleshooting

```bash
docker logs --tail 100 astro-ollama
docker exec astro-ollama ollama list
docker exec astro-ollama ollama ps
```

If the model is too slow or memory pressure is high, change both the Ollama model pulled and `localModel.model` to `qwen3:4b`. Do not run multiple large models concurrently on a 12 GB host.

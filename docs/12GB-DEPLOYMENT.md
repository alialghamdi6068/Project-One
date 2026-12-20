# ASTRO deployment profile: 12 GB RAM

This profile targets a host with **12 GB system RAM** and no assumed dedicated GPU. It uses Qwen3 8B in Ollama's Q4_K_M quantization as the first local foundation model. The model file is approximately 5 GB; runtime memory also includes the KV cache, Ollama, Node.js, Discord.js, and the operating system. Actual speed depends heavily on CPU and memory bandwidth.

## 1. Install Ollama and download the model

Install Ollama from the official installer for your operating system, then run:

```bash
ollama pull qwen3:8b
ollama show qwen3:8b
```

The model must be downloaded on the same machine as ASTRO, or on a trusted private machine reachable by ASTRO.

## 2. Limit memory pressure

Start Ollama with one loaded model, one parallel request, and an 8K context window.

Linux:
```bash
OLLAMA_CONTEXT_LENGTH=8192 OLLAMA_NUM_PARALLEL=1 OLLAMA_MAX_LOADED_MODELS=1 ollama serve
```

Windows PowerShell (in the Ollama service environment, then restart Ollama):
```powershell
[Environment]::SetEnvironmentVariable("OLLAMA_CONTEXT_LENGTH", "8192", "User")
[Environment]::SetEnvironmentVariable("OLLAMA_NUM_PARALLEL", "1", "User")
[Environment]::SetEnvironmentVariable("OLLAMA_MAX_LOADED_MODELS", "1", "User")
```

If Ollama runs as a service, restart that service after changing environment variables. Keep at least 2–3 GB available for ASTRO and the operating system. If the host starts swapping or the model is repeatedly unloaded, reduce the context to 4096 or use a smaller model such as `qwen3:4b`.

## 3. Enable the model in ASTRO

Preserve the existing secrets and all current data in `config.local.js`. Change only the `localModel` section:

```js
localModel: {
  enabled: true,
  baseUrl: "http://127.0.0.1:11434/v1",
  model: "qwen3:8b",
  apiKey: "",
  timeoutMs: 90000,
  maxTokens: 1024,
  maxPromptChars: 24000,
  temperature: 0.65
}
```

Alternatively set these environment variables:

```bash
ASTRO_LOCAL_MODEL_ENABLED=true
ASTRO_LOCAL_MODEL_URL=http://127.0.0.1:11434/v1
ASTRO_LOCAL_MODEL_NAME=qwen3:8b
ASTRO_LOCAL_MODEL_TIMEOUT_MS=90000
ASTRO_LOCAL_MODEL_MAX_TOKENS=1024
ASTRO_LOCAL_MODEL_MAX_PROMPT_CHARS=24000
```

Then restart ASTRO. Check that Ollama responds before starting the bot:

```bash
ollama list
```

The model endpoint should remain bound to localhost or a private authenticated network. Do not expose port 11434 publicly.

## 4. What the model can and cannot do

- Qwen3 is the pretrained language model; ASTRO's owner memory, curated examples, and training records provide retrieval/context, not billions of newly trained parameters.
- The configured model can answer in Arabic and English and can assist with programming. Quality varies by prompt, quantization, CPU, and tool-call support.
- ASTRO's code-runner is a separate owner-only Docker feature. It requires Docker and the two images to be pulled before use; model installation does not install Docker.
- The local text endpoint does not inspect image payloads. ASTRO must not claim it has understood an image sent to this endpoint.
- Static audits catch syntax, missing relative imports, required-file problems, and malformed JSON; they cannot prove arbitrary business logic is correct.
- No model weights are stored in GitHub, and ASTRO does not train a foundation model from ordinary Discord messages.

## 5. Verify after setup

Run these commands from the repository root:

```bash
npm run check
npm test
npm start
```

These commands are instructions only; they have not been run as part of this repository update. Review the startup report and send the exact error text if anything fails.

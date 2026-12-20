# ASTRO local CPU model

ASTRO can use a local GGUF model through the OpenAI-compatible `/v1/chat/completions` endpoint exposed by llama.cpp. This keeps inference on the same machine and does not require a GPU or cloud AI API.

## Hardware profile

For a host with 12 GB RAM and roughly two CPU cores of quota, start with a 3B–4B instruction model in Q4 GGUF quantization. Use one model process, one parallel request, two CPU threads, and an 8K context. Actual speed depends heavily on the host CPU and memory bandwidth; this is not expected to match frontier hosted models.

Do not run stress tests or concurrent model workers on shared hosting. Confirm the provider permits long-running CPU inference.

## Start llama.cpp

Install/build the CPU-only llama.cpp server for the host OS, then place a compatible instruction-tuned GGUF model in `models/`. Example command (adjust the model filename):

```bash
./llama-server \
  --model ./models/astro-instruct-q4.gguf \
  --host 127.0.0.1 \
  --port 8080 \
  --ctx-size 8192 \
  --threads 2 \
  --threads-batch 2 \
  --parallel 1 \
  --n-gpu-layers 0
```

Keep the endpoint bound to `127.0.0.1`; do not expose it publicly without authentication and a firewall. Check that `http://127.0.0.1:8080/v1/models` responds before starting ASTRO.

## Enable ASTRO local inference

In the private `config.local.js` file, set:

```js
localModel: {
  enabled: true,
  baseUrl: "http://127.0.0.1:8080/v1",
  model: "astro-local",
  apiKey: "",
  timeoutMs: 45000,
  maxTokens: 1024,
  temperature: 0.65
}
```

When `enabled: true`, ASTRO uses the local model directly instead of Gemini or Groq. When disabled, the local model is available as a fallback after configured cloud providers fail. Restart ASTRO after changing the setting.

The local adapter supports text chat and OpenAI-compatible function/tool calls, so supported Discord actions can still be selected by the model. Image payloads are not supported by this text-only adapter; ASTRO is instructed not to claim it inspected an image.

## Training curriculum

On startup, ASTRO imports 10,000 deterministic synthetic Arabic examples across language, reasoning, programming, debugging, Discord, security, Git, data, writing, and operations. The earlier curated curriculum also retains English examples; the new synthetic expansion is focused on Saudi/Arabic phrasing and technical topics.

These examples enrich ASTRO's local associative memory and lightweight feature weights. They do not fine-tune the GGUF model's transformer weights. To fine-tune those weights, prepare a proper instruction dataset and run a supported LoRA/QLoRA training workflow on suitable hardware; the current CPU-only host should be used for inference, not a large fine-tuning job.

The first startup after this update performs the one-time curriculum migration and can use noticeable CPU while it saves the local memory file. Later starts skip examples whose IDs are already present.

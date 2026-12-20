# ASTRO Native Hybrid Core

ASTRO's default response path is the in-repository hybrid core. It does not load a hosted model, call Gemini/Groq, or load the optional local-model endpoint unless the owner explicitly enables the fallback in repository configuration.

## Local architecture

- **Neural feature layer:** sparse token hashing, trainable local weights, and associative retrieval.
- **Memory:** persisted owner examples and the 10,000-example synthetic curriculum.
- **Planning and routing:** deterministic intent handling and guarded Discord action parsing.
- **Tools:** existing Discord inspection and moderation handlers execute actions only after their normal permission checks.
- **Skills and training:** existing local training entries and Markdown skills remain part of the assistant's local context.
- **Learning:** owner-provided examples are retained locally. Generic "not enough local knowledge" responses are never stored as training labels.

This is a custom symbolic/retrieval hybrid core, not a pretrained transformer or a general-purpose LLM. It can answer supported intents and retrieve relevant local examples. Open-ended generation remains limited until a real language-generation model is trained; ASTRO must not pretend otherwise.

## CPU-only capacity profile

The default profile is 1,024 active cells, 4,096 sparse input features per cell, and a hard ceiling of 10,000 cells. The theoretical ceiling is 40,960,000 weights. At eight bytes per JavaScript numeric weight, the raw weight payload at the ceiling is approximately 312.5 MiB, excluding array/object/runtime overhead and memories.

Growth is incremental (8 cells per 100 newly learned examples). The 10,000 figure is a configured upper bound, not a measured throughput guarantee. Two CPU cores constrain training and inference speed; no GPU is required. Existing persisted cells and learned examples are preserved during the version migration.

## Optional API fallback — disabled by default

No provider is initialized while `apiFallback.enabled` is false. Monitoring classification and web search are also not sent to an external model in this mode.

To explicitly opt in, edit the existing `config.local.js` in the repository and add:

```js
apiFallback: {
  enabled: true
}
```

Set it back to `false` to disable Gemini/Groq fallback. The optional llama.cpp-compatible endpoint is also gated behind this opt-in and its own `localModel.enabled` setting.

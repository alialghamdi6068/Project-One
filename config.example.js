/**
 * Copy this file to config.local.js and fill in your private values.
 * config.local.js is ignored by Git. Never commit real tokens or API keys.
 */
export default {
  discord: {
    token: "PUT_DISCORD_BOT_TOKEN_HERE",
    clientId: "PUT_DISCORD_APPLICATION_ID_HERE",
    ownerId: "1293157778030071920"
  },
  gemini: {
    apiKey: "PUT_GEMINI_API_KEY_HERE",
    model: "gemini-3.8-flash",
    fallbackModels: [
      "gemini-3.6-flash",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite"
    ]
  },
  groq: {
    apiKey: "PUT_GROQ_API_KEY_HERE",
    model: "openai/gpt-oss-120b"
  },
  apiFallback: {
    // Cloud Gemini is ASTRO's primary conversation engine.
    // Set true in config.local.js too if that file overrides this example.
    enabled: true
  },
  localModel: {
    enabled: false,
    // Optional fallback only. Cloud Gemini is the primary conversation model.
    // OpenAI-compatible local inference: Ollama (11434/v1), llama.cpp (8080/v1), or vLLM.
    // Keep disabled until the selected model server is installed and reachable.
    baseUrl: "http://127.0.0.1:11434/v1",
    model: "qwen3:8b",
    apiKey: "",
    timeoutMs: 120000,
    maxTokens: 1024,
    maxPromptChars: 18000,
    temperature: 0.55
  },
  github: {
    token: "PUT_GITHUB_TOKEN_HERE"
  },
  presence: {
    enabled: true,
    status: "dnd",
    type: "Watching",
    text: "ASTRO • AI Assistant"
  },
  neuralNetwork: {
    cells: 1024,
    maxCells: 10000,
    inputs: 4096,
    maxMemories: 12000,
    growthEvery: 100,
    growthBatch: 8,
    learningRate: 0.015
  },
  behavior: {
    maxHistoryMessages: 20,
    aiRateLimitWindowMs: 30000,
    aiRateLimitMaxRequests: 5,
    ownerReports: true,
    googleSearchEnabled: true
  }
};

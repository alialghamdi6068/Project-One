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
    fallbackModels: ["gemini-3.5-flash-lite"]
  },
  ollama: {
    enabled: true,
    baseUrl: "http://127.0.0.1:11434",
    model: "qwen2.5:3b",
    timeoutMs: 120000
  },
  presence: {
    enabled: true,
    status: "dnd",
    type: "Watching",
    text: "ASTRO • AI Assistant"
  },
  behavior: {
    maxHistoryMessages: 12,
    aiRateLimitWindowMs: 30000,
    aiRateLimitMaxRequests: 5,
    ownerReports: true
  }
};

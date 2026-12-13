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
    model: "gemini-2.5-flash"
  },
  presence: {
    enabled: true,
    status: "online",
    type: "Watching",
    text: "ASTRO • AI Assistant"
  },
  desktopPresence: {
    enabled: false,
    applicationId: "PUT_DISCORD_APPLICATION_ID_HERE",
    details: "Ali Studio",
    state: "Astro",
    largeImageKey: "ali-studio-large",
    largeImageText: "Ali Studio",
    smallImageKey: "ali-studio-small",
    smallImageText: "Developer",
    buttons: []
  },
  codeRunner: {
    endpoint: "",
    apiKey: ""
  },
  behavior: {
    maxHistoryMessages: 12,
    aiRateLimitWindowMs: 30000,
    aiRateLimitMaxRequests: 5,
    ownerReports: true
  }
};

/**
 * ASTRO Discord AI configuration.
 * Fill in the Discord bot token and Gemini API key. No .env file is used.
 * Never publish real credentials.
 */
export default {
  discord: {
    token: "PUT_DISCORD_BOT_TOKEN_HERE",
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
  behavior: {
    maxHistoryMessages: 12
  }
};

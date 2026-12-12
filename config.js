/**
 * ASTRO Discord AI configuration.
 * Fill in all required values manually. No .env file is used.
 * Never publish real tokens or API keys.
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
  // Optional Windows Rich Presence companion for your personal Discord desktop app.
  // This is separate from the bot and must never use a personal account token.
  desktopPresence: {
    enabled: false,
    applicationId: "PUT_DISCORD_APPLICATION_ID_HERE",
    details: "Ali Studio",
    state: "Building something great",
    largeImageKey: "ali-studio-large",
    largeImageText: "Ali Studio",
    smallImageKey: "ali-studio-small",
    smallImageText: "Developer",
    buttons: []
  },
  behavior: {
    maxHistoryMessages: 12
  }
};

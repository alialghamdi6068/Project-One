/**
 * Mohammed + Ali Studio configuration.
 * Fill in the values below. Never share or publish real tokens/API keys.
 */
export default {
  discord: {
    token: "PUT_DISCORD_BOT_TOKEN_HERE",
    ownerId: "1293157778030071920",
    aiChannelId: "1581076409273688104",
    guildId: "1401494245726093312",
    prefix: "!م"
  },
  gemini: {
    apiKey: "PUT_GEMINI_API_KEY_HERE",
    model: "gemini-2.5-flash"
  },
  // Normal bot presence. Discord does not allow custom Rich Presence images on bot accounts.
  presence: {
    enabled: true,
    status: "online", // online | idle | dnd | invisible
    type: "Watching", // Playing | Watching | Listening | Competing
    text: "Ali Studio"
  },
  // Personal-account Rich Presence. Run "npm run presence" on your Windows PC
  // while the official Discord desktop app is open and signed into your account.
  desktopPresence: {
    enabled: true,
    applicationId: "PUT_DISCORD_APPLICATION_ID_HERE",
    details: "Ali Studio",
    state: "Building something great",
    largeImageKey: "ali-studio-large",
    largeImageText: "Ali Studio",
    smallImageKey: "ali-studio-small",
    smallImageText: "Developer",
    buttons: [
      // Discord allows up to 2 buttons. Example: { label: "Website", url: "https://example.com" }
    ]
  },
  moderation: {
    notifyOwnerOnProfanity: true,
    notifyChannelId: "",
    blockedWords: ["يا غبي", "كلب", "حمار"],
    blacklistReply: "انقلع، تراك بالقائمة السوداء يا سبك."
  },
  behavior: {
    replyOnlyWhenMentionedOutsideAiChannel: true,
    ignoreBots: true,
    maxHistoryMessages: 12,
    ownerDmOnly: true
  }
};

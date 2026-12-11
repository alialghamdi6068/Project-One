/**
 * Mohammed configuration.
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
  presence: {
    enabled: true,
    status: "online", // online | idle | dnd | invisible
    type: "Watching", // Playing | Watching | Listening | Competing
    text: "Ali Studio"
  },
  moderation: {
    notifyOwnerOnProfanity: true,
    notifyChannelId: "", // Optional; empty means send a DM to the owner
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
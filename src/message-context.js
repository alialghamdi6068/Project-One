function clean(value, max = 1200) {
  return String(value ?? "").replace(/\u0000/g, "").slice(0, max);
}

export function isMessageAddressedToBot({ mentionsBot = false, repliedToBot = false, inAiChannel = false } = {}) {
  return Boolean(mentionsBot || repliedToBot || inAiChannel);
}

export function serializeDiscordEmbed(embed) {
  if (!embed) return "";
  const parts = [];
  if (embed.author?.name) parts.push("Author: " + clean(embed.author.name, 256));
  if (embed.title) parts.push("Title: " + clean(embed.title, 256));
  if (embed.description) parts.push("Description: " + clean(embed.description, 1800));
  for (const field of (embed.fields ?? []).slice(0, 20)) {
    parts.push(clean(field.name, 256) + ": " + clean(field.value, 700));
  }
  if (embed.footer?.text) parts.push("Footer: " + clean(embed.footer.text, 256));
  if (embed.url) parts.push("URL: " + clean(embed.url, 500));
  if (embed.image?.url) parts.push("Image URL: " + clean(embed.image.url, 500));
  if (embed.thumbnail?.url) parts.push("Thumbnail URL: " + clean(embed.thumbnail.url, 500));
  if (embed.video?.url) parts.push("Video URL: " + clean(embed.video.url, 500));
  return parts.join("\n");
}

export function buildDiscordProfileContext({ user, member, label = "person speaking to ASTRO" } = {}) {
  if (!user) return "";
  const roles = member?.roles?.cache
    ? [...member.roles.cache.values()].map(role => role.name).filter(Boolean).slice(0, 30)
    : [];
  const lines = [
    "Discord profile for " + clean(label, 100) + ":",
    "Username: " + clean(user.username, 100),
    user.globalName ? "Display name: " + clean(user.globalName, 100) : "",
    "User ID: " + clean(user.id, 30),
    "Account type: " + (user.bot ? "Bot" : "Human"),
    user.createdAt instanceof Date ? "Account created: " + user.createdAt.toISOString() : "",
    member?.displayName ? "Server nickname: " + clean(member.displayName, 100) : "",
    member?.joinedAt instanceof Date ? "Joined this server: " + member.joinedAt.toISOString() : "",
    roles.length ? "Visible server roles: " + roles.join(", ") : "",
    typeof user.avatarURL === "function" && user.avatarURL() ? "Avatar URL: " + clean(user.avatarURL(), 500) : "",
    typeof user.bannerURL === "function" && user.bannerURL() ? "Profile banner URL: " + clean(user.bannerURL(), 500) : ""
  ].filter(Boolean);
  return lines.join("\n");
}

export function buildDiscordMessageContext({ message, referencedMessage } = {}) {
  const sections = [];
  if (referencedMessage) {
    sections.push("[MESSAGE BEING REPLIED TO]");
    sections.push("Author: " + clean(referencedMessage.author?.tag || referencedMessage.author?.username || "Unknown", 120));
    if (referencedMessage.content) sections.push("Text: " + clean(referencedMessage.content, 2500));
    for (const embed of (referencedMessage.embeds ?? []).slice(0, 5)) {
      const rendered = serializeDiscordEmbed(embed);
      if (rendered) sections.push("[EMBED]\n" + rendered);
    }
    sections.push("[END REPLIED MESSAGE]");
  }
  for (const embed of (message?.embeds ?? []).slice(0, 5)) {
    const rendered = serializeDiscordEmbed(embed);
    if (rendered) sections.push("[EMBED ATTACHED TO CURRENT MESSAGE]\n" + rendered);
  }
  return sections.join("\n");
}

export function getDiscordEmbedImageUrls(messages = []) {
  const allowedHosts = new Set(["cdn.discordapp.com", "media.discordapp.net"]);
  const urls = [];
  for (const message of messages.filter(Boolean)) {
    for (const embed of (message.embeds ?? []).slice(0, 5)) {
      for (const url of [embed.image?.url, embed.thumbnail?.url]) {
        if (!url) continue;
        try {
          const parsed = new URL(url);
          if (parsed.protocol === "https:" && allowedHosts.has(parsed.hostname)) urls.push(parsed.href);
        } catch {}
      }
    }
  }
  return [...new Set(urls)].slice(0, 4);
}

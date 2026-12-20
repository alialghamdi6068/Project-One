import { PermissionsBitField, ChannelType } from "discord.js";

const clean = (value, max = 500) => String(value ?? "").replace(/[\r\n]+/g, " ").slice(0, max);
const permissionNames = permissions => {
  try { return new PermissionsBitField(permissions).toArray().join(", ") || "none"; }
  catch { return "unavailable"; }
};

async function fetchResource(label, operation, fallback = []) {
  try { return await operation(); }
  catch (error) {
    return { unavailable: true, label, error: clean(error.message, 180) };
  }
}

export async function inspectDiscordServer(guild, { scope = "all", query = "" } = {}) {
  if (!guild) throw new Error("This tool requires a Discord server.");
  const needle = clean(query, 120).toLocaleLowerCase();
  const matches = value => !needle || String(value ?? "").toLocaleLowerCase().includes(needle);
  const wants = key => scope === "all" || scope === key;
  const sections = [];
  const push = (title, rows) => {
    if (rows?.unavailable) sections.push(title + ": unavailable (" + rows.error + ")");
    else if (rows?.length) sections.push(title + " (" + rows.length + "):\n" + rows.join("\n"));
    else sections.push(title + ": none or not visible to ASTRO.");
  };

  sections.push("[DISCORD SERVER LIVE INSPECTION]");
  sections.push("Guild: " + clean(guild.name) + " | ID: " + guild.id + " | Owner: " + guild.ownerId);
  sections.push("Members: " + guild.memberCount + " | Verification: " + guild.verificationLevel +
    " | Content filter: " + guild.explicitContentFilter + " | Notifications: " + guild.defaultMessageNotifications);
  sections.push("Features: " + (guild.features.join(", ") || "none"));
  sections.push("ASTRO permissions: " + permissionNames(guild.members.me?.permissions?.bitfield));

  if (wants("roles")) {
    const roles = await fetchResource("roles", () => guild.roles.fetch());
    push("ROLES", roles.unavailable ? roles : [...roles.values()]
      .filter(role => role.id !== guild.id && matches(role.name + " " + role.id))
      .sort((a,b) => b.position-a.position)
      .map(role => "- " + role.name + " | id=" + role.id + " | position=" + role.position +
        " | color=" + role.hexColor + " | hoist=" + role.hoist + " | mentionable=" + role.mentionable +
        " | managed=" + role.managed + " | permissions=" + permissionNames(role.permissions.bitfield)));
  }
  if (wants("channels")) {
    const channels = await fetchResource("channels", () => guild.channels.fetch());
    push("CHANNELS", channels.unavailable ? channels : [...channels.values()].filter(Boolean)
      .filter(channel => matches(channel.name + " " + channel.id))
      .sort((a,b) => (a.rawPosition ?? 0)-(b.rawPosition ?? 0))
      .map(channel => {
        const overwrites = channel.permissionOverwrites?.cache?.map(overwrite =>
          overwrite.id + ": allow[" + permissionNames(overwrite.allow.bitfield) + "] deny[" +
          permissionNames(overwrite.deny.bitfield) + "]").join("; ") || "none";
        return "- " + (channel.name || "unnamed") + " | type=" + ChannelType[channel.type] +
          " | id=" + channel.id + " | parent=" + (channel.parent?.name || "none") +
          " | nsfw=" + Boolean(channel.nsfw) + " | topic=" + clean(channel.topic, 250) +
          " | slowmode=" + (channel.rateLimitPerUser ?? 0) + " | overwrites=" + clean(overwrites, 700);
      }));
  }
  if (wants("members")) {
    const members = await fetchResource("members", () => guild.members.fetch());
    push("MEMBERS", members.unavailable ? members : [...members.values()]
      .filter(member => matches(member.user.tag + " " + member.displayName + " " + member.id))
      .map(member => "- " + member.user.tag + " | display=" + member.displayName + " | id=" + member.id +
        " | bot=" + member.user.bot + " | joined=" + (member.joinedAt?.toISOString() || "unknown") +
        " | roles=" + member.roles.cache.filter(role => role.id !== guild.id).map(role => role.name).join(", ") +
        " | voice=" + (member.voice.channel?.name || "not connected")));
  }
  if (wants("expressions")) {
    const [emojis, stickers] = await Promise.all([
      fetchResource("emojis", () => guild.emojis.fetch()),
      fetchResource("stickers", () => guild.stickers.fetch())
    ]);
    push("EMOJIS", emojis.unavailable ? emojis : [...emojis.values()].filter(item => matches(item.name + " " + item.id))
      .map(item => "- " + item.name + " | id=" + item.id + " | animated=" + item.animated + " | managed=" + item.managed));
    push("STICKERS", stickers.unavailable ? stickers : [...stickers.values()].filter(item => matches(item.name + " " + item.id))
      .map(item => "- " + item.name + " | id=" + item.id + " | format=" + item.format));
  }
  if (wants("events")) {
    const events = await fetchResource("events", () => guild.scheduledEvents.fetch());
    push("SCHEDULED EVENTS", events.unavailable ? events : [...events.values()].filter(item => matches(item.name + " " + item.id))
      .map(item => "- " + item.name + " | id=" + item.id + " | status=" + item.status + " | type=" + item.entityType +
        " | starts=" + (item.scheduledStartAt?.toISOString() || "unknown") + " | channel=" + (item.channel?.name || "external/none")));
  }
  if (wants("automod")) {
    const rules = await fetchResource("automod", () => guild.autoModerationRules.fetch());
    push("AUTO MODERATION RULES", rules.unavailable ? rules : [...rules.values()].filter(item => matches(item.name + " " + item.id))
      .map(item => "- " + item.name + " | id=" + item.id + " | enabled=" + item.enabled +
        " | event=" + item.eventType + " | trigger=" + item.triggerType + " | actions=" + item.actions.map(action => action.type).join(", ")));
  }
  if (wants("bans")) {
    const botCan = guild.members.me?.permissions?.has(PermissionsBitField.Flags.BanMembers);
    if (!botCan) sections.push("BANS: unavailable (ASTRO lacks BanMembers).");
    else {
      const bans = await fetchResource("bans", () => guild.bans.fetch());
      push("BANS", bans.unavailable ? bans : [...bans.values()].filter(item => matches(item.user.tag + " " + item.user.id))
        .map(item => "- " + item.user.tag + " | id=" + item.user.id + " | reason=" + clean(item.reason, 180)));
    }
  }
  if (wants("webhooks")) {
    const hooks = await fetchResource("webhooks", () => guild.fetchWebhooks());
    push("WEBHOOKS", hooks.unavailable ? hooks : [...hooks.values()].filter(item => matches(item.name + " " + item.id + " " + item.channel?.name)).map(item => "- " + clean(item.name) + " | id=" + item.id + " | channel=" + (item.channel?.name || item.channelId || "unknown") + " | creator=" + (item.owner?.tag || item.owner?.id || "unknown")));
  }
  if (wants("integrations")) {
    const integrations = await fetchResource("integrations", () => guild.fetchIntegrations());
    push("INTEGRATIONS", integrations.unavailable ? integrations : [...integrations.values()].filter(item => matches(item.name + " " + item.id + " " + item.type)).map(item => "- " + clean(item.name) + " | id=" + item.id + " | type=" + item.type + " | enabled=" + item.enabled + " | syncing=" + item.syncing));
  }
  if (wants("audit")) {
    if (!guild.members.me?.permissions?.has(PermissionsBitField.Flags.ViewAuditLog)) sections.push("AUDIT LOG: unavailable (ASTRO lacks ViewAuditLog).");
    else {
      const audit = await fetchResource("audit", () => guild.fetchAuditLogs({ limit: 100 }));
      push("RECENT AUDIT LOG", audit.unavailable ? audit : [...audit.entries.values()].filter(item => matches(item.executor?.tag + " " + item.target?.name + " " + item.reason)).map(item => "- action=" + item.action + " | executor=" + (item.executor?.tag || item.executorId) + " | target=" + (item.target?.name || item.targetId || "none") + " | reason=" + clean(item.reason, 180)));
    }
  }
  if (wants("community")) {
    const welcome = await fetchResource("welcome screen", () => guild.fetchWelcomeScreen());
    if (welcome.unavailable) sections.push("WELCOME SCREEN: unavailable (" + welcome.error + ");");
    else sections.push("WELCOME SCREEN: enabled=" + welcome.enabled + " | description=" + clean(welcome.description, 500) + " | channels=" + (welcome.welcomeChannels?.map(item => item.channel?.name + ": " + item.description).join("; ") || "none"));
    const widget = await fetchResource("widget", () => guild.fetchWidget());
    if (widget.unavailable) sections.push("SERVER WIDGET: unavailable (" + widget.error + ")");
    else sections.push("SERVER WIDGET: enabled=" + widget.enabled + " | channel=" + (widget.channel?.name || "default"));
    const onboarding = await fetchResource("onboarding", () => guild.fetchOnboarding());
    if (onboarding.unavailable) sections.push("ONBOARDING: unavailable (" + onboarding.error + ")");
    else sections.push("ONBOARDING: enabled=" + onboarding.enabled + " | mode=" + onboarding.mode + " | prompts=" + (onboarding.prompts?.map(item => item.title + " (" + item.options?.length + " options)").join("; ") || "none"));
  }
  if (wants("threads")) {
    const channels = await fetchResource("channels for threads", () => guild.channels.fetch());
    if (channels.unavailable) sections.push("THREADS: unavailable (" + channels.error + ")");
    else {
      const parents = [...channels.values()].filter(channel => channel?.threads?.fetchActive);
      const results = await Promise.all(parents.map(channel => fetchResource("active threads", () => channel.threads.fetchActive())));
      const threads = results.filter(result => !result.unavailable).flatMap(result => [...result.threads.values()]).filter(item => matches(item.name + " " + item.id));
      push("ACTIVE THREADS", threads.map(item => "- " + item.name + " | id=" + item.id + " | parent=" + (item.parent?.name || item.parentId) + " | archived=" + item.archived + " | locked=" + item.locked));
    }
  }
  if (wants("voice")) {
    const states = [...guild.voiceStates.cache.values()].filter(item => item.channelId && matches(item.member?.displayName + " " + item.channel?.name));
    push("VOICE STATES", states.map(item => "- " + (item.member?.user?.tag || item.id) + " | channel=" + (item.channel?.name || item.channelId) + " | serverMute=" + item.serverMute + " | serverDeaf=" + item.serverDeaf + " | streaming=" + item.streaming + " | video=" + item.selfVideo));
    const stages = await fetchResource("stage instances", () => guild.stageInstances.fetch());
    push("STAGE INSTANCES", stages.unavailable ? stages : [...stages.values()].filter(item => matches(item.topic + " " + item.id)).map(item => "- " + clean(item.topic) + " | id=" + item.id + " | channel=" + (item.channel?.name || item.channelId)));
  }
  if (wants("templates")) {
    const templates = await fetchResource("templates", () => guild.fetchTemplates());
    push("SERVER TEMPLATES", templates.unavailable ? templates : templates.filter(item => matches(item.name + " " + item.code)).map(item => "- " + clean(item.name) + " | code=" + item.code + " | usage=" + item.usageCount));
  }
  if (wants("invites")) {
    const botCan = guild.members.me?.permissions?.has(PermissionsBitField.Flags.ManageGuild);
    if (!botCan) sections.push("INVITES: unavailable (ASTRO lacks ManageGuild).");
    else {
      const invites = await fetchResource("invites", () => guild.invites.fetch());
      push("INVITES", invites.unavailable ? invites : [...invites.values()].filter(item => matches(item.code + " " + item.channel?.name))
        .map(item => "- " + item.url + " | uses=" + item.uses + " | maxUses=" + item.maxUses + " | channel=" + item.channel?.name));
    }
  }
  sections.push("[END DISCORD SERVER LIVE INSPECTION]");
  return sections.join("\n\n").slice(0, 48000);
}

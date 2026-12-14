function clean(value, maxLength) {
  return String(value ?? "").replace(/\u0000/g, "").slice(0, maxLength);
}

export function createOwnerReporter({ enabled = true, notify } = {}) {
  if (typeof notify !== "function") throw new TypeError("notify must be a function.");

  return async (title, description) => {
    if (!enabled) return false;
    try {
      const delivered = await notify(clean(title, 256), clean(description, 3800));
      return delivered !== false;
    } catch {
      return false;
    }
  };
}

export function registerGuildReports(client, report) {
  if (!client || typeof client.on !== "function") throw new TypeError("client must support event listeners.");
  if (typeof report !== "function") throw new TypeError("report must be a function.");

  const send = (title, description) => {
    void Promise.resolve(report(title, description)).catch(() => {});
  };
  const server = guild => guild
    ? "Server: " + clean(guild.name, 100) + " (" + clean(guild.id, 24) + ")"
    : "Server details unavailable.";

  client.on("guildCreate", guild => {
    send("ASTRO joined a server", server(guild));
  });

  client.on("guildDelete", guild => {
    if (guild?.available === false) return;
    send("ASTRO left a server", server(guild));
  });

  client.on("guildUpdate", (oldGuild, newGuild) => {
    if (oldGuild?.name !== newGuild?.name) {
      send("Server name changed", server(newGuild) + "\nPrevious name: " + clean(oldGuild?.name, 100));
    }
  });

  client.on("channelCreate", channel => {
    if (!channel?.guild) return;
    send("Channel created", server(channel.guild) + "\nChannel: #" + clean(channel.name, 100) + " (" + clean(channel.id, 24) + ")");
  });

  client.on("channelDelete", channel => {
    if (!channel?.guild) return;
    send("Channel deleted", server(channel.guild) + "\nChannel: #" + clean(channel.name, 100) + " (" + clean(channel.id, 24) + ")");
  });

  client.on("channelUpdate", (oldChannel, newChannel) => {
    if (!newChannel?.guild || oldChannel?.name === newChannel?.name) return;
    send("Channel renamed", server(newChannel.guild) + "\nPrevious: #" + clean(oldChannel?.name, 100) + "\nCurrent: #" + clean(newChannel.name, 100) + " (" + clean(newChannel.id, 24) + ")");
  });

  client.on("roleCreate", role => {
    if (!role?.guild) return;
    send("Role created", server(role.guild) + "\nRole: " + clean(role.name, 100) + " (" + clean(role.id, 24) + ")");
  });

  client.on("roleDelete", role => {
    if (!role?.guild) return;
    send("Role deleted", server(role.guild) + "\nRole: " + clean(role.name, 100) + " (" + clean(role.id, 24) + ")");
  });

  client.on("roleUpdate", (oldRole, newRole) => {
    if (!newRole?.guild) return;
    const changes = [];
    if (oldRole?.name !== newRole.name) changes.push("Name: " + clean(oldRole?.name, 100) + " → " + clean(newRole.name, 100));
    if (oldRole?.hexColor !== newRole.hexColor) changes.push("Color: " + clean(oldRole?.hexColor, 16) + " → " + clean(newRole.hexColor, 16));
    if (oldRole?.permissions?.bitfield !== newRole.permissions?.bitfield) changes.push("Permissions: changed");
    if (changes.length) send("Role updated", server(newRole.guild) + "\nRole: " + clean(newRole.name, 100) + " (" + clean(newRole.id, 24) + ")\n" + changes.join("\n"));
  });

  client.on("guildMemberAdd", member => {
    if (!member?.guild) return;
    send("Member joined", server(member.guild) + "\nMember: " + clean(member.user?.tag ?? member.id, 100) + " (" + clean(member.id, 24) + ")");
  });

  client.on("guildMemberRemove", member => {
    if (!member?.guild) return;
    send("Member left", server(member.guild) + "\nMember: " + clean(member.user?.tag ?? member.id, 100) + " (" + clean(member.id, 24) + ")");
  });

  client.on("guildBanAdd", ban => {
    if (!ban?.guild) return;
    send("Member banned", server(ban.guild) + "\nMember: " + clean(ban.user?.tag ?? ban.user?.id, 100) + " (" + clean(ban.user?.id, 24) + ")");
  });

  client.on("guildBanRemove", ban => {
    if (!ban?.guild) return;
    send("Member unbanned", server(ban.guild) + "\nMember: " + clean(ban.user?.tag ?? ban.user?.id, 100) + " (" + clean(ban.user?.id, 24) + ")");
  });
}

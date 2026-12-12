import { SlashCommandBuilder } from "discord.js";

const duration = subcommand => subcommand.addStringOption(option => option
  .setName("duration")
  .setDescription("10m, 2h, 7d. Leave empty for permanent.")
  .setRequired(false)
  .setMaxLength(16));

export const commandDefinitions = [
  new SlashCommandBuilder().setName("setroom").setDescription("Set ASTRO's AI channel")
    .addChannelOption(o => o.setName("channel").setDescription("AI text channel").setRequired(true)),
  new SlashCommandBuilder().setName("ban").setDescription("Ban a member from this server")
    .addUserOption(o => o.setName("user").setDescription("Member to ban").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason for the ban").setRequired(false).setMaxLength(512)),
  new SlashCommandBuilder().setName("language").setDescription("Set this server's command language")
    .addSubcommand(s => s.setName("set").setDescription("Choose Arabic or English")
      .addStringOption(o => o.setName("language").setDescription("Command interface language").setRequired(true)
        .addChoices({ name: "English", value: "en" }, { name: "العربية", value: "ar" }))),
  (() => {
    const c = new SlashCommandBuilder().setName("blacklist").setDescription("Owner-only user blacklist");
    c.addSubcommand(s => duration(s.setName("add").setDescription("Blacklist a user")
      .addUserOption(o => o.setName("user").setDescription("Target user").setRequired(true))));
    c.addSubcommand(s => s.setName("remove").setDescription("Remove a user")
      .addUserOption(o => o.setName("user").setDescription("Target user").setRequired(true)));
    c.addSubcommand(s => s.setName("list").setDescription("Show blacklisted users"));
    return c;
  })(),
  (() => {
    const c = new SlashCommandBuilder().setName("serverblacklist").setDescription("Owner-only server blacklist");
    c.addSubcommand(s => duration(s.setName("add").setDescription("Blacklist a server and make ASTRO leave")
      .addStringOption(o => o.setName("server_id").setDescription("Discord server ID").setRequired(true))));
    c.addSubcommand(s => s.setName("remove").setDescription("Unblock a server")
      .addStringOption(o => o.setName("server_id").setDescription("Discord server ID").setRequired(true)));
    c.addSubcommand(s => s.setName("list").setDescription("Show blacklisted servers"));
    return c;
  })(),
  new SlashCommandBuilder().setName("servers").setDescription("List ASTRO servers (owner only)")
];

export const commandsJson = commandDefinitions.map(c => c.toJSON());

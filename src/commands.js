import { SlashCommandBuilder, PermissionsBitField } from "discord.js";

const duration = subcommand => subcommand.addStringOption(option => option
  .setName("duration")
  .setDescription("10m, 2h, 7d. Leave empty for permanent.")
  .setRequired(false)
  .setMaxLength(16));

export const commandDefinitions = [
  new SlashCommandBuilder().setName("setroom").setDescription("Set ASTRO's AI channel")
    .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
    .addChannelOption(o => o.setName("channel").setDescription("AI text channel").setRequired(true)),
  new SlashCommandBuilder().setName("language").setDescription("Set this server's command language")
    .addSubcommand(s => s.setName("set").setDescription("Choose Arabic or English")
      .addStringOption(o => o.setName("language").setDescription("Command interface language").setRequired(true)
        .addChoices({ name: "English", value: "en" }, { name: "العربية", value: "ar" }))),
  (() => {
    const c = new SlashCommandBuilder().setName("blacklist").setDescription("Manage ASTRO user blacklist");
    c.addSubcommand(s => duration(s.setName("add").setDescription("Blacklist a user")
      .addUserOption(o => o.setName("user").setDescription("Target user").setRequired(true))));
    c.addSubcommand(s => s.setName("remove").setDescription("Remove a user")
      .addUserOption(o => o.setName("user").setDescription("Target user").setRequired(true)));
    c.addSubcommand(s => s.setName("list").setDescription("Show blacklisted users"));
    return c;
  })(),
  (() => {
    const c = new SlashCommandBuilder().setName("serverblacklist").setDescription("Manage ASTRO server blacklist");
    c.addSubcommand(s => duration(s.setName("add").setDescription("Blacklist a server and make ASTRO leave")
      .addStringOption(o => o.setName("server_id").setDescription("Discord server ID").setRequired(true))));
    c.addSubcommand(s => s.setName("remove").setDescription("Unblock a server")
      .addStringOption(o => o.setName("server_id").setDescription("Discord server ID").setRequired(true)));
    c.addSubcommand(s => s.setName("list").setDescription("Show blacklisted servers"));
    return c;
  })(),
  new SlashCommandBuilder().setName("servers").setDescription("List ASTRO servers (owner only)"),
  (()=>{const c=new SlashCommandBuilder().setName("presence").setDescription("Change ASTRO bot presence (owner only)");c.addSubcommand(s=>s.setName("set").setDescription("Set custom activity and status").addStringOption(o=>o.setName("type").setDescription("Activity type").setRequired(true).addChoices({name:"Watching",value:"Watching"},{name:"Playing",value:"Playing"},{name:"Listening",value:"Listening"},{name:"Competing",value:"Competing"})).addStringOption(o=>o.setName("text").setDescription("Custom activity text").setRequired(true).setMaxLength(128)).addStringOption(o=>o.setName("status").setDescription("Bot online status").setRequired(true).addChoices({name:"Online",value:"online"},{name:"Idle",value:"idle"},{name:"Do Not Disturb",value:"dnd"},{name:"Invisible",value:"invisible"})));c.addSubcommand(s=>s.setName("clear").setDescription("Restore default presence"));return c;})(),
  new SlashCommandBuilder().setName("diagnostics").setDescription("Send the owner a project file issue report (owner only)"),
  (() => {
    const c = new SlashCommandBuilder().setName("botmanager").setDescription("Owner-only ASTRO bot manager access");
    c.addSubcommand(s => s.setName("add").setDescription("Add a bot manager")
      .addUserOption(o => o.setName("user").setDescription("Discord user").setRequired(true)));
    c.addSubcommand(s => s.setName("remove").setDescription("Remove a bot manager")
      .addUserOption(o => o.setName("user").setDescription("Discord user").setRequired(true)));
    c.addSubcommand(s => s.setName("list").setDescription("List bot managers"));
    return c;
  })(),
  (() => {
    const c = new SlashCommandBuilder().setName("serveradmin").setDescription("Manage this server's ASTRO Server Admin list");
    c.addSubcommand(s => s.setName("add").setDescription("Appoint a Server Admin")
      .addUserOption(o => o.setName("user").setDescription("Server member").setRequired(true)));
    c.addSubcommand(s => s.setName("remove").setDescription("Remove a Server Admin")
      .addUserOption(o => o.setName("user").setDescription("Server member").setRequired(true)));
    c.addSubcommand(s => s.setName("list").setDescription("List Server Admins"));
    return c;
  })(),
  (() => {
    const c = new SlashCommandBuilder().setName("servermanager").setDescription("Manage this server's Server Managers");
    c.addSubcommand(s => s.setName("add").setDescription("Appoint a Server Manager")
      .addUserOption(o => o.setName("user").setDescription("Server member").setRequired(true)));
    c.addSubcommand(s => s.setName("remove").setDescription("Remove a Server Manager")
      .addUserOption(o => o.setName("user").setDescription("Server member").setRequired(true)));
    c.addSubcommand(s => s.setName("list").setDescription("List Server Managers"));
    return c;
  })(),
  (() => {
    const c = new SlashCommandBuilder().setName("train").setDescription("Teach ASTRO knowledge and response style");
    c.addSubcommand(s => s.setName("add").setDescription("Add or update a training entry")
      .addStringOption(o => o.setName("name").setDescription("Training title").setRequired(true).setMaxLength(80))
      .addStringOption(o => o.setName("category").setDescription("Knowledge or response style").setRequired(true)
        .addChoices({ name: "Knowledge", value: "knowledge" }, { name: "Programming", value: "programming" }, { name: "Style", value: "style" }))
      .addStringOption(o => o.setName("content").setDescription("Paste training text (up to 4,000 characters)").setRequired(false).setMaxLength(4000))
      .addAttachmentOption(o => o.setName("file").setDescription("Upload a UTF-8 .txt or .md file for long training").setRequired(false))
      .addUserOption(o => o.setName("user").setDescription("Optional: apply this style only to one user").setRequired(false)));
    c.addSubcommand(s => s.setName("remove").setDescription("Remove a training entry")
      .addStringOption(o => o.setName("name").setDescription("Training title").setRequired(true).setMaxLength(80)));
    c.addSubcommand(s => s.setName("list").setDescription("List saved training entries"));
    return c;
  })(),
  (() => {
    const c = new SlashCommandBuilder().setName("maintenance").setDescription("Control ASTRO maintenance mode");
    c.addSubcommand(s => s.setName("enable").setDescription("Enable maintenance mode")
      .addStringOption(o => o.setName("reason").setDescription("Optional maintenance notice").setRequired(false).setMaxLength(300)));
    c.addSubcommand(s => s.setName("disable").setDescription("Disable maintenance mode"));
    c.addSubcommand(s => s.setName("status").setDescription("Show maintenance status"));
    return c;
  })(),
  (() => {
    const c = new SlashCommandBuilder().setName("botadmin").setDescription("Owner-only ASTRO Bot Admin management");
    c.addSubcommand(s => s.setName("add").setDescription("Add a bot admin")
      .addUserOption(o => o.setName("user").setDescription("Discord user").setRequired(true)));
    c.addSubcommand(s => s.setName("remove").setDescription("Remove a bot admin")
      .addUserOption(o => o.setName("user").setDescription("Discord user").setRequired(true)));
    c.addSubcommand(s => s.setName("list").setDescription("List bot admins"));
    return c;
  })(),
  (() => {
    const c = new SlashCommandBuilder().setName("plugin").setDescription("Manage Claude-style Markdown skills");
    c.addSubcommand(s => s.setName("add").setDescription("Import a .md skill from a direct HTTPS URL")
      .addStringOption(o => o.setName("url").setDescription("Direct raw .md URL").setRequired(true).setMaxLength(500)));
    c.addSubcommand(s => s.setName("remove").setDescription("Remove an imported Markdown skill")
      .addStringOption(o => o.setName("name").setDescription("Skill name").setRequired(true).setMaxLength(48)));
    c.addSubcommand(s => s.setName("list").setDescription("List imported Markdown skills"));
    return c;
  })(),

 ];

export const commandsJson = commandDefinitions.map(c => c.toJSON());

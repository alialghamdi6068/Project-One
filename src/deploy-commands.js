import { REST, Routes } from "discord.js";
import config from "../config.js";
import { commandsJson } from "./commands.js";
import { loadPlugins } from "./plugin-registry.js";

if (!config.discord.token || config.discord.token === "PUT_DISCORD_BOT_TOKEN_HERE") {
  throw new Error("Fill discord.token in config.local.js first.");
}
if (!config.discord.clientId || config.discord.clientId === "PUT_DISCORD_APPLICATION_ID_HERE") {
  throw new Error("Fill discord.clientId with your Discord Application ID.");
}

const rest = new REST({ version: "10" }).setToken(config.discord.token);
const plugins = await loadPlugins({
  reservedCommandNames: commandsJson.map(command => command.name),
  ownerId: config.discord.ownerId,
  logger: console
});

const allCommands = [...commandsJson, ...plugins.commands].map(command => ({
  ...command,
  integration_types: [0, 1],
  contexts: [0, 1, 2]
}));

await rest.put(Routes.applicationCommands(config.discord.clientId), { body: allCommands });
console.log("Registered " + allCommands.length + " ASTRO slash commands for servers and DMs (" + plugins.commands.length + " from plugins).");

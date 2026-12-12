import { REST, Routes } from "discord.js";
import config from "../config.js";
import { commandsJson } from "./commands.js";

if (!config.discord.token || config.discord.token === "PUT_DISCORD_BOT_TOKEN_HERE") {
  throw new Error("Fill discord.token in config.local.js first.");
}
if (!config.discord.clientId || config.discord.clientId === "PUT_DISCORD_APPLICATION_ID_HERE") {
  throw new Error("Fill discord.clientId with your Discord Application ID.");
}

const rest = new REST({ version: "10" }).setToken(config.discord.token);
await rest.put(Routes.applicationCommands(config.discord.clientId), { body: commandsJson });
console.log("Registered " + commandsJson.length + " ASTRO slash commands.");

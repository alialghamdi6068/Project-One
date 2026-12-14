import assert from "node:assert/strict";
import config from "../config.js";
import { commandsJson } from "../src/commands.js";

assert.equal(config.discord.ownerId, "1293157778030071920");
assert.equal(config.behavior.ownerReports, true);
assert.equal(config.behavior.aiRateLimitMaxRequests, 5);
assert.equal(config.gemini.model, "gemini-3.8-flash");
assert.equal(config.ollama.enabled, true);
assert.equal(config.ollama.baseUrl, "http://127.0.0.1:11434");
assert.equal(config.ollama.model, "qwen2.5:3b");
assert.deepEqual(config.gemini.fallbackModels, ["gemini-3.5-flash-lite"]);
assert.equal(config.presence.text, "ASTRO • AI Assistant");
assert.equal(config.presence.type, "Watching");
assert.equal(config.desktopPresence, undefined);
assert.equal(config.astroApi, undefined);
assert.equal(config.presence.status, "dnd");

const names = commandsJson.map(command => command.name).sort();
assert.deepEqual(names, ["blacklist", "botadmin", "botmanager", "diagnostics", "language", "maintenance", "plugin", "presence", "serveradmin", "serverblacklist", "servermanager", "servers", "setroom", "train"]);

const setRoom = commandsJson.find(command => command.name === "setroom");
assert.equal(setRoom.default_member_permissions, "8");

const userBlacklist = commandsJson.find(command => command.name === "blacklist");
assert.deepEqual(userBlacklist.options.map(option => option.name), ["add", "remove", "list"]);

const serverBlacklist = commandsJson.find(command => command.name === "serverblacklist");
assert.deepEqual(serverBlacklist.options.map(option => option.name), ["add", "remove", "list"]);

const language = commandsJson.find(command => command.name === "language");
const choices = language.options[0].options[0].choices.map(choice => choice.value);
assert.deepEqual(choices.sort(), ["ar", "en"]);

const presence=commandsJson.find(command=>command.name==="presence");assert.deepEqual(presence.options.map(option=>option.name),["set","clear"]);
console.log("ASTRO smoke tests passed.");

const train = commandsJson.find(command => command.name === "train");
assert.deepEqual(train.options.map(option => option.name), ["add", "remove", "list"]);
const maintenance = commandsJson.find(command => command.name === "maintenance");
assert.deepEqual(maintenance.options.map(option => option.name), ["enable", "disable", "status"]);

const plugin = commandsJson.find(command => command.name === "plugin");
assert.deepEqual(plugin.options.map(option => option.name), ["add", "remove", "list"]);


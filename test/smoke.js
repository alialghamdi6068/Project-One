import assert from "node:assert/strict";
import config from "../config.js";
import { commandsJson } from "../src/commands.js";

assert.equal(config.discord.ownerId, "1293157778030071920");
assert.equal(config.behavior.ownerReports, true);
assert.equal(config.behavior.aiRateLimitMaxRequests, 5);
assert.equal(config.gemini.model, "gemini-2.5-flash");
assert.equal(config.presence.text, "ASTRO • AI Assistant");

const names = commandsJson.map(command => command.name).sort();
assert.deepEqual(names, ["ban", "blacklist", "language", "serverblacklist", "servers", "setroom"]);

const ban = commandsJson.find(command => command.name === "ban");
assert.deepEqual(ban.options.map(option => option.name), ["user", "reason"]);
assert.equal(ban.options[0].required, true);
assert.equal(ban.options[1].required, false);

const userBlacklist = commandsJson.find(command => command.name === "blacklist");
assert.deepEqual(userBlacklist.options.map(option => option.name), ["add", "remove", "list"]);

const serverBlacklist = commandsJson.find(command => command.name === "serverblacklist");
assert.deepEqual(serverBlacklist.options.map(option => option.name), ["add", "remove", "list"]);

const language = commandsJson.find(command => command.name === "language");
const choices = language.options[0].options[0].choices.map(choice => choice.value);
assert.deepEqual(choices.sort(), ["ar", "en"]);

console.log("ASTRO smoke tests passed.");

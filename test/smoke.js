import config from "../config.js";
import assert from "node:assert/strict";

assert.equal(config.discord.ownerId, "1293157778030071920");
assert.equal(config.presence.type, "Watching");
assert.equal(config.presence.text, "Ali Studio");
assert.ok(["online", "idle", "dnd", "invisible"].includes(config.presence.status));
assert.ok(Array.isArray(config.moderation.blockedWords));
console.log("Smoke tests passed.");
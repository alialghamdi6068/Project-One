import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createOwnerReporter, registerGuildReports } from "../src/owner-reports.js";

test("owner reporter forwards explicitly requested notifications when enabled", async () => {
  const sent = [];
  const report = createOwnerReporter({
    enabled: true,
    notify: async (title, description) => sent.push({ title, description })
  });

  assert.equal(await report("ASTRO error", "Example error"), true);
  assert.deepEqual(sent, [{ title: "ASTRO error", description: "Example error" }]);
});

test("owner reporter can be disabled without sending a DM", async () => {
  let calls = 0;
  const report = createOwnerReporter({
    enabled: false,
    notify: async () => { calls += 1; }
  });

  assert.equal(await report("ASTRO error", "Example error"), false);
  assert.equal(calls, 0);
});

test("owner reporter safely contains notification delivery errors", async () => {
  const report = createOwnerReporter({
    enabled: true,
    notify: async () => { throw new Error("DM unavailable"); }
  });

  assert.equal(await report("ASTRO error", "Example error"), false);
});

test("automatic Discord server activity reports are disabled", () => {
  const client = new EventEmitter();
  const sent = [];
  assert.equal(registerGuildReports(client, async (...args) => sent.push(args)), false);

  const guild = { id: "12345678901234567", name: "Example", available: true };
  client.emit("guildCreate", guild);
  client.emit("guildDelete", guild);
  client.emit("channelCreate", { guild, id: "22345678901234567", name: "general" });
  client.emit("guildMemberAdd", { guild, id: "32345678901234567" });
  client.emit("guildBanAdd", { guild, user: { id: "42345678901234567" } });

  assert.deepEqual(sent, []);
});

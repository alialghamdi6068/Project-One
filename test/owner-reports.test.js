import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createOwnerReporter, registerGuildReports } from "../src/owner-reports.js";

test("owner reporter forwards event title and description when enabled", async () => {
  const sent = [];
  const report = createOwnerReporter({
    enabled: true,
    notify: async (title, description) => sent.push({ title, description })
  });

  assert.equal(await report("Server joined", "Example server (123)"), true);
  assert.deepEqual(sent, [{ title: "Server joined", description: "Example server (123)" }]);
});

test("owner reporter can be disabled without sending a DM", async () => {
  let calls = 0;
  const report = createOwnerReporter({
    enabled: false,
    notify: async () => { calls += 1; }
  });

  assert.equal(await report("Server joined", "Example server"), false);
  assert.equal(calls, 0);
});

test("owner reporter safely contains notification delivery errors", async () => {
  const report = createOwnerReporter({
    enabled: true,
    notify: async () => { throw new Error("DM unavailable"); }
  });

  assert.equal(await report("Server joined", "Example server"), false);
});

test("guild event reports include server, channel, member, and ban metadata", () => {
  const client = new EventEmitter();
  const sent = [];
  registerGuildReports(client, async (title, description) => sent.push({ title, description }));

  const guild = { id: "12345678901234567", name: "VoidFlame", available: true };
  client.emit("guildCreate", guild);
  client.emit("channelCreate", { guild, id: "22345678901234567", name: "general" });
  client.emit("guildMemberAdd", { guild, user: { id: "32345678901234567", tag: "Player#0001" } });
  client.emit("guildBanAdd", { guild, user: { id: "42345678901234567", tag: "BadActor#0001" } });
  client.emit("roleUpdate",
    { guild, id: "52345678901234567", name: "Moderator", hexColor: "#000000", permissions: { bitfield: 1n } },
    { guild, id: "52345678901234567", name: "Moderator", hexColor: "#000000", permissions: { bitfield: 3n } }
  );

  assert.equal(sent.length, 5);
  assert.match(sent[0].description, /VoidFlame/);
  assert.match(sent[0].description, /12345678901234567/);
  assert.match(sent[1].description, /#general/);
  assert.match(sent[2].description, /Player#0001/);
  assert.match(sent[3].description, /BadActor#0001/);
  assert.equal(sent[4].title, "Role updated");
  assert.match(sent[4].description, /Permissions: changed/);
});

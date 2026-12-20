import test from "node:test";
import assert from "node:assert/strict";
import { inspectDiscordServer } from "../src/discord-server-intelligence.js";

test("server inspection discovers webhooks and integrations without fixed item limits", async () => {
  const hooks = new Map(Array.from({ length: 125 }, (_, i) => ["h" + i, {
    id: "h" + i, name: "hook-" + i, channelId: "channel-1", owner: { tag: "owner#0001" }
  }]));
  const integrations = new Map([["i1", { id: "i1", name: "Twitch", type: "twitch", enabled: true, syncing: false }]]);
  const guild = {
    id: "guild-1", name: "Test", ownerId: "owner-1", memberCount: 10,
    verificationLevel: 0, explicitContentFilter: 0, defaultMessageNotifications: 0,
    features: ["COMMUNITY"],
    members: { me: { permissions: { bitfield: 0n } } },
    fetchWebhooks: async () => hooks,
    fetchIntegrations: async () => integrations
  };
  const result = await inspectDiscordServer(guild, { scope: "webhooks" });
  assert.match(result, /hook-124/);
  assert.match(result, /125/);
  const integrationResult = await inspectDiscordServer(guild, { scope: "integrations" });
  assert.match(integrationResult, /Twitch/);
});

test("server inspection reports unavailable resources instead of inventing empty results", async () => {
  const guild = {
    id: "guild-2", name: "Restricted", ownerId: "owner-2", memberCount: 1,
    verificationLevel: 0, explicitContentFilter: 0, defaultMessageNotifications: 0,
    features: [], members: { me: { permissions: { bitfield: 0n } } },
    fetchWebhooks: async () => { throw new Error("Missing Access"); }
  };
  const result = await inspectDiscordServer(guild, { scope: "webhooks" });
  assert.match(result, /unavailable/);
  assert.match(result, /Missing Access/);
});

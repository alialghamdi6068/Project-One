import test from "node:test";
import assert from "node:assert/strict";
import { parseServerAction, permissionForAction, hasStrictlyHigherRole } from "../src/server-actions.js";
import { PermissionsBitField } from "discord.js";

test("parses conversational moderation and requires a mention", () => {
  assert.deepEqual(parseServerAction("بند <@12345678901234567>"), { action: "ban", targetId: "12345678901234567" });
  assert.equal(parseServerAction("بند فلان"), null);
  assert.deepEqual(parseServerAction("احذف آخر 25 رسالة"), { action: "purge", count: 25 });
  assert.deepEqual(parseServerAction("احذف الرسالة", "12345678901234567", [], "12345678901234569"), {
    action: "messageDelete", messageId: "12345678901234569"
  });
  assert.equal(parseServerAction("احذف الرسالة", "12345678901234567"), null);
});

test("parses channel and role administration from natural language", () => {
  assert.deepEqual(parseServerAction("أنشئ روم announcements"), { action: "channelCreate", name: "announcements", channelType: "text" });
  assert.deepEqual(parseServerAction("اقفل الروم", "12345678901234567"), { action: "channelLock", channelId: "12345678901234567" });
  assert.deepEqual(parseServerAction("عط <@12345678901234567> رتبة <@&12345678901234568>"), {
    action: "roleAdd", targetId: "12345678901234567", roleId: "12345678901234568"
  });
});

test("maps every action to a Discord permission", () => {
  assert.equal(permissionForAction("ban"), PermissionsBitField.Flags.BanMembers);
  assert.equal(permissionForAction("channelCreate"), PermissionsBitField.Flags.ManageChannels);
  assert.equal(permissionForAction("messageDelete"), PermissionsBitField.Flags.ManageMessages);
  assert.equal(permissionForAction("sendMessage"), PermissionsBitField.Flags.SendMessages);
  assert.equal(permissionForAction("monitorMessages"), PermissionsBitField.Flags.ManageGuild);
  assert.equal(permissionForAction("roleAdd"), PermissionsBitField.Flags.ManageRoles);
  assert.equal(permissionForAction("unknown"), null);
});

test("requires a strictly higher role for hierarchy-sensitive actions", () => {
  const actor = { roles: { highest: { comparePositionTo: () => 1 } } };
  const target = { roles: { highest: {} } };
  assert.equal(hasStrictlyHigherRole(actor, target), true);
  assert.equal(hasStrictlyHigherRole({ roles: { highest: { comparePositionTo: () => 0 } } }, target), false);
});

test("server owner has authority over member hierarchy", async () => {
  const { hasStrictlyHigherRole } = await import("../src/server-actions.js");
  const owner = { id: "owner", roles: { highest: { comparePositionTo: () => -1 } } };
  const target = { id: "member", roles: { highest: {} } };
  assert.equal(hasStrictlyHigherRole(owner, target, "owner"), true);
});
test("parses room names introduced by 'its name is'", () => {
  assert.deepEqual(parseServerAction("أنشئ روم اسمه chat"), { action: "channelCreate", name: "chat", channelType: "text" });
});

test("ignores ASTRO mention and extracts the actual mentioned target", () => {
  assert.deepEqual(parseServerAction("بند <@99999999999999999> <@12345678901234567>", "12345678901234568", ["99999999999999999"]), {
    action: "ban", targetId: "12345678901234567"
  });
});

test("parses unban and timeout removal", () => {
  assert.deepEqual(parseServerAction("فك باند <@12345678901234567>"), { action: "unban", targetId: "12345678901234567" });
  assert.deepEqual(parseServerAction("فك التايم اوت عن <@12345678901234567>"), { action: "timeoutRemove", targetId: "12345678901234567" });
});
test("parses category creation", () => {
  assert.deepEqual(parseServerAction("أنشئ كاتيجوري اسمه staff"), { action: "channelCreate", name: "staff", channelType: "category" });
});

test("parses role names and nicknames with spaces", () => {
  assert.deepEqual(parseServerAction("أنشئ رتبة اسمها VIP"), { action: "roleCreate", name: "VIP" });
  assert.deepEqual(parseServerAction("غير لقب <@12345678901234567> إلى Ali Alghamdi"), {
    action: "nickname", targetId: "12345678901234567", name: "Ali Alghamdi"
  });
});

test("does not parse explicitly negated Arabic administration requests", () => {
  assert.equal(parseServerAction("لا تبند <@12345678901234567>"), null);
  assert.equal(parseServerAction("لا تسوي باند <@12345678901234567>"), null);
});
test("channel locking requires ManageRoles permission", () => {
  assert.equal(permissionForAction("channelLock"), PermissionsBitField.Flags.ManageRoles);
  assert.equal(permissionForAction("channelUnlock"), PermissionsBitField.Flags.ManageRoles);
});

test("distinguishes lock and unlock phrases", () => {
  assert.deepEqual(parseServerAction("فك القفل", "12345678901234567"), { action: "channelUnlock", channelId: "12345678901234567" });
  assert.deepEqual(parseServerAction("unlock", "12345678901234567"), { action: "channelUnlock", channelId: "12345678901234567" });
  assert.deepEqual(parseServerAction("اقفل الروم", "12345678901234567"), { action: "channelLock", channelId: "12345678901234567" });
});

test("does not execute negated actions when ASTRO is mentioned first", () => {
  const target = "<@12345678901234567>";
  const bot = "<@99999999999999999>";
  assert.equal(parseServerAction(bot + " لا تبند " + target, "12345678901234568", ["99999999999999999"]), null);
  assert.equal(parseServerAction("يا ASTRO لا تحظر " + target, "12345678901234568"), null);
  assert.equal(parseServerAction("please don't ban " + target), null);
  assert.equal(parseServerAction(bot + " لا تسوي باند " + target, "12345678901234568", ["99999999999999999"]), null);
  assert.equal(parseServerAction(bot + " لا تحذف 25 رسالة", "12345678901234568", ["99999999999999999"]), null);
});

test("blocks negated channel, role, and timeout actions with indirect wording", () => {
  const target = "<@12345678901234567>";
  assert.equal(parseServerAction("يا ASTRO لا تسوي روم announcements", "12345678901234568"), null);
  assert.equal(parseServerAction("يا ASTRO لا تسوي رتبة VIP", "12345678901234568"), null);
  assert.equal(parseServerAction("يا ASTRO لا تعطيه تايم اوت 10m " + target, "12345678901234568"), null);
  assert.equal(parseServerAction("يا ASTRO لا تسوي له باند " + target, "12345678901234568"), null);
});

test("recognizes negation followed by punctuation", () => {
  assert.equal(parseServerAction("يا ASTRO لا تحظر، <@12345678901234567>"), null);
  assert.equal(parseServerAction("please don't ban, <@12345678901234567>"), null);
});


test("Discord Administrator satisfies every required server-action permission", async () => {
  const { canPerformServerAction } = await import("../src/server-actions.js");
  const administrator = {
    id: "admin",
    permissions: new PermissionsBitField(PermissionsBitField.Flags.Administrator)
  };
  assert.equal(canPerformServerAction(administrator, PermissionsBitField.Flags.BanMembers), true);
  assert.equal(canPerformServerAction(administrator, PermissionsBitField.Flags.ManageChannels), true);
});

test("server actions require the matching Discord permission or server ownership", async () => {
  const { canPerformServerAction } = await import("../src/server-actions.js");
  const moderator = {
    id: "moderator",
    permissions: new PermissionsBitField(PermissionsBitField.Flags.BanMembers)
  };
  assert.equal(canPerformServerAction(moderator, PermissionsBitField.Flags.BanMembers), true);
  assert.equal(canPerformServerAction(moderator, PermissionsBitField.Flags.ManageChannels), false);
  assert.equal(canPerformServerAction({ id: "owner", permissions: new PermissionsBitField(0n) }, PermissionsBitField.Flags.ManageChannels, "owner"), true);
  assert.equal(canPerformServerAction(null, PermissionsBitField.Flags.ManageChannels), false);
});

test("does not treat a missing requester and owner ID as a matching server owner", async () => {
  const { canPerformServerAction } = await import("../src/server-actions.js");
  assert.equal(canPerformServerAction({ permissions: new PermissionsBitField(0n) }, PermissionsBitField.Flags.ManageChannels), false);
});

test("parses casual Saudi Arabic role creation requests", () => {
  assert.deepEqual(parseServerAction("سوي لي رتبه اسمها VIP"), { action: "roleCreate", name: "VIP" });
  assert.deepEqual(parseServerAction("ابي تسوي لي رتبة اسمها High Staff"), { action: "roleCreate", name: "High-Staff" });
  assert.deepEqual(parseServerAction("سو رتبة Gamer"), { action: "roleCreate", name: "Gamer" });
  assert.deepEqual(parseServerAction("أنشئ رتبة VIP"), { action: "roleCreate", name: "VIP" });
  assert.deepEqual(parseServerAction("يا ASTRO <@99999999999999999> سوي لي رتبه اسمها VIP", null, ["99999999999999999"]), { action: "roleCreate", name: "VIP" });
});


test("maps expanded Discord server settings, channel, role, thread and voice actions to permissions", async () => {
  const { permissionForAction } = await import("../src/server-actions.js");
  const flags = PermissionsBitField.Flags;
  assert.equal(permissionForAction("guildEdit"), flags.ManageGuild);
  assert.equal(permissionForAction("channelTopic"), flags.ManageChannels);
  assert.equal(permissionForAction("channelParent"), flags.ManageChannels);
  assert.equal(permissionForAction("channelNSFW"), flags.ManageChannels);
  assert.equal(permissionForAction("roleEdit"), flags.ManageRoles);
  assert.equal(permissionForAction("rolePermissions"), flags.ManageRoles);
  assert.equal(permissionForAction("channelPermission"), flags.ManageRoles);
  assert.equal(permissionForAction("threadCreate"), flags.CreatePublicThreads);
  assert.equal(permissionForAction("threadArchive"), flags.ManageThreads);
  assert.equal(permissionForAction("threadLock"), flags.ManageThreads);
  assert.equal(permissionForAction("createInvite"), flags.CreateInstantInvite);
  assert.equal(permissionForAction("voiceMute"), flags.MuteMembers);
  assert.equal(permissionForAction("voiceDeafen"), flags.DeafenMembers);
  assert.equal(permissionForAction("voiceMove"), flags.MoveMembers);
  assert.equal(permissionForAction("voiceDisconnect"), flags.MoveMembers);
});

import test from "node:test";
import assert from "node:assert/strict";
import { addBotAccess, removeBotAccess, hasBotAccess } from "../src/bot-access.js";

const owner = "1293157778030071920";
const manager = "1293157778030071921";
const admin = "1293157778030071922";

test("only owner-controlled manager assignment is protected from replacing owner", () => {
  const result = addBotAccess({}, "manager", owner, owner);
  assert.equal(result.changed, false);
  assert.equal(hasBotAccess(result.access, "manager", owner), false);
});

test("bot manager and bot admin access are separate", () => {
  let access = addBotAccess({}, "manager", manager, owner).access;
  access = addBotAccess(access, "admin", admin, owner).access;
  assert.equal(hasBotAccess(access, "manager", manager), true);
  assert.equal(hasBotAccess(access, "admin", manager), false);
  assert.equal(hasBotAccess(access, "admin", admin), true);
});

test("promoting admin to manager removes duplicate lower access", () => {
  let access = addBotAccess({}, "admin", admin, owner).access;
  access = addBotAccess(access, "manager", admin, owner).access;
  assert.equal(hasBotAccess(access, "manager", admin), true);
  assert.equal(hasBotAccess(access, "admin", admin), false);
});

test("remove only affects selected bot role", () => {
  const access = { managers: [manager], admins: [admin] };
  const result = removeBotAccess(access, "admin", admin);
  assert.equal(result.changed, true);
  assert.deepEqual(result.access, { managers: [manager], admins: [] });
});

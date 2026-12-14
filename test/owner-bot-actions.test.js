import test from "node:test";
import assert from "node:assert/strict";
import { parseOwnerBotAction } from "../src/owner-bot-actions.js";

const user = "12345678901234567";

test("parses the owner's Arabic private blacklist add command", () => {
  assert.deepEqual(parseOwnerBotAction("حطه بلاك ليست <@" + user + ">"), {
    action: "addBlacklist",
    targetId: user
  });
});

test("parses blacklist removal and list commands", () => {
  assert.deepEqual(parseOwnerBotAction("شيله من البلاك ليست <@" + user + ">"), {
    action: "removeBlacklist",
    targetId: user
  });
  assert.deepEqual(parseOwnerBotAction("ورني البلاك ليست"), { action: "listBlacklist" });
});

test("does not treat unrelated owner DMs as bot commands", () => {
  assert.equal(parseOwnerBotAction("وش اخبارك يا ASTRO؟"), null);
});

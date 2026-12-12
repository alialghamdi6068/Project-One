import test from "node:test";
import assert from "node:assert/strict";
import { parseBanRequest, isModerationConfirmation, isModerationCancellation } from "../src/moderation.js";

test("recognizes an Arabic ban request with a mentioned target", () => {
  assert.deepEqual(parseBanRequest("يا ASTRO احظر <@12345678901234567>"), {
    action: "ban",
    targetId: "12345678901234567"
  });
});

test("recognizes an English ban request with a raw target ID", () => {
  assert.deepEqual(parseBanRequest("ban 12345678901234567"), {
    action: "ban",
    targetId: "12345678901234567"
  });
});

test("does not interpret negated or target-less text as a ban request", () => {
  assert.equal(parseBanRequest("لا تحظر <@12345678901234567>"), null);
  assert.equal(parseBanRequest("احظر هذا الشخص"), null);
  assert.equal(parseBanRequest("وش يعني ban؟"), null);
});

test("confirmation and cancellation require an exact standalone response", () => {
  assert.equal(isModerationConfirmation("أكد"), true);
  assert.equal(isModerationConfirmation("CONFIRM"), true);
  assert.equal(isModerationConfirmation("أكيد احظره"), false);
  assert.equal(isModerationCancellation("الغاء"), true);
  assert.equal(isModerationCancellation("cancel"), true);
  assert.equal(isModerationCancellation("لا خلاص يمكن"), false);
});

test("ignores the bot mention and selects the actual moderation target", () => {
  assert.deepEqual(parseBanRequest("<@11111111111111111> احظر <@22222222222222222>", ["11111111111111111"]), {
    action: "ban",
    targetId: "22222222222222222"
  });
});

import { parseModerationRequest } from "../src/moderation.js";

test("parses kick and timeout requests with a mentioned member", () => {
  assert.deepEqual(parseModerationRequest("اطرد <@12345678901234567>", ["11111111111111111"]), {
    action: "kick", targetId: "12345678901234567"
  });
  assert.deepEqual(parseModerationRequest("عطه تايم اوت 15m <@12345678901234567>", []), {
    action: "timeout", targetId: "12345678901234567", durationMs: 900000
  });
});

test("parses message deletion count and rejects unsafe or ambiguous requests", () => {
  assert.deepEqual(parseModerationRequest("احذف 25 رسالة", []), {
    action: "purge", count: 25
  });
  assert.equal(parseModerationRequest("احذف الرسائل كلها", []), null);
  assert.equal(parseModerationRequest("لا تحذف 25 رسالة", []), null);
  assert.deepEqual(parseModerationRequest("احظر <@12345678901234567>", []), { action: "ban", targetId: "12345678901234567" });
  assert.equal(parseModerationRequest("تايم اوت <@12345678901234567>", []), null);
  assert.equal(parseModerationRequest("احذف 200 رسالة", []), null);
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  getBotStaffRole,
  parsePrivateNavigationRequest,
  buildBotStaffIdentity
} from "../src/bot-navigation.js";

const owner = "1293157778030071920";
const manager = "12345678901234567";
const admin = "22345678901234567";

test("recognizes global bot owner, managers and admins", () => {
  const access = { managers: [manager], admins: [admin] };
  assert.equal(getBotStaffRole(owner, owner, access), "owner");
  assert.equal(getBotStaffRole(manager, owner, access), "manager");
  assert.equal(getBotStaffRole(admin, owner, access), "admin");
  assert.equal(getBotStaffRole("32345678901234567", owner, access), "user");
});

test("parses private conversation requests in Saudi Arabic", () => {
  assert.deepEqual(parsePrivateNavigationRequest("تعال خاص"), { action: "openRequesterDm" });
  assert.deepEqual(parsePrivateNavigationRequest("يا استرو كلمني بالخاص"), { action: "openRequesterDm" });
  assert.deepEqual(parsePrivateNavigationRequest("تعال عندي على الخاص"), { action: "openRequesterDm" });
});

test("only returns a target when a specific Discord user is mentioned", () => {
  assert.deepEqual(parsePrivateNavigationRequest("روح عند <@" + manager + "> خاص"), {
    action: "dmStaff", targetId: manager
  });
  assert.deepEqual(parsePrivateNavigationRequest("روح خاص مع <@" + manager + ">"), {
    action: "dmStaff", targetId: manager
  });
  assert.deepEqual(parsePrivateNavigationRequest("ادخل الخاص عند <@" + manager + ">"), {
    action: "dmStaff", targetId: manager
  });
  assert.equal(parsePrivateNavigationRequest("روح عند واحد منهم خاص"), null);
  assert.deepEqual(parsePrivateNavigationRequest("روح لخاص مورق قوله الله يزوجك"), {
    action: "dmStaff", targetName: "مورق", messageText: "الله يزوجك"
  });
  assert.deepEqual(parsePrivateNavigationRequest("روح عند <@" + manager + "> خاص قوله الله يزوجك"), {
    action: "dmStaff", targetId: manager, messageText: "الله يزوجك"
  });
});

test("builds accurate role context for Gemini", () => {
  assert.match(buildBotStaffIdentity(manager, owner, { managers: [manager] }), /Bot Manager/);
});

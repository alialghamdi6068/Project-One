import test from "node:test";
import assert from "node:assert/strict";
import {
  addServerAccess,
  removeServerAccess,
  normalizeServerAccess,
  canManageServerAdminList,
  canUseServerAdministration
} from "../src/server-access.js";

const owner = "12345678901234567";
const manager = "22345678901234567";
const admin = "32345678901234567";
const outsider = "42345678901234567";

test("normalizes per-server admins and managers", () => {
  assert.deepEqual(normalizeServerAccess({
    admins: [admin, admin, "bad"],
    managers: [manager, manager, "bad"]
  }), { admins: [admin], managers: [manager] });
});

test("server owner can appoint and remove Server Admins", () => {
  const added = addServerAccess({}, "admin", admin, owner);
  assert.equal(added.changed, true);
  assert.deepEqual(added.access.admins, [admin]);
  const removed = removeServerAccess(added.access, "admin", admin);
  assert.equal(removed.changed, true);
  assert.deepEqual(removed.access.admins, []);
});

test("only server owner can appoint Server Managers; managers can manage the admin list", () => {
  const added = addServerAccess({}, "manager", manager, owner);
  assert.equal(added.changed, true);
  assert.equal(canManageServerAdminList(added.access, manager, owner), true);
  assert.equal(canManageServerAdminList(added.access, outsider, owner), false);
});

test("only server owner and appointed Server Admins are authorized for server actions", () => {
  const access = { admins: [admin], managers: [manager] };
  assert.equal(canUseServerAdministration(access, owner, owner), true);
  assert.equal(canUseServerAdministration(access, admin, owner), true);
  assert.equal(canUseServerAdministration(access, manager, owner), false);
  assert.equal(canUseServerAdministration(access, outsider, owner), false);
});

test("a server owner cannot be removed or replaced by an assigned staff entry", () => {
  assert.equal(addServerAccess({}, "admin", owner, owner).changed, false);
  assert.equal(addServerAccess({}, "manager", owner, owner).changed, false);
});

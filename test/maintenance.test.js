import test from "node:test";
import assert from "node:assert/strict";
import { canUseDuringMaintenance, normalizeMaintenance } from "../src/maintenance.js";

const owner = "1293157778030071920";
const manager = "1293157778030071921";
const admin = "1293157778030071923";
const user = "1293157778030071922";

test("maintenance allows owner, bot managers and bot admins", () => {
  const state = normalizeMaintenance({ enabled: true, reason: "Updating" });
  assert.equal(canUseDuringMaintenance(state, owner, owner, [manager]), true);
  assert.equal(canUseDuringMaintenance(state, manager, owner, [manager]), true);
  assert.equal(canUseDuringMaintenance(state, admin, owner, [manager], [admin]), true);
  assert.equal(canUseDuringMaintenance(state, user, owner, [manager], [admin]), false);
});

test("maintenance is disabled by default and normalizes invalid values", () => {
  assert.deepEqual(normalizeMaintenance(), { enabled: false, reason: "" });
  assert.deepEqual(normalizeMaintenance({ enabled: "yes", reason: 7 }), { enabled: false, reason: "" });
});

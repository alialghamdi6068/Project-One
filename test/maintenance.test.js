import test from "node:test";
import assert from "node:assert/strict";
import { canUseDuringMaintenance, normalizeMaintenance } from "../src/maintenance.js";

const owner = "1293157778030071920";
const manager = "1293157778030071921";
const user = "1293157778030071922";

test("maintenance allows only owner and bot managers", () => {
  const state = normalizeMaintenance({ enabled: true, reason: "Updating" });
  assert.equal(canUseDuringMaintenance(state, owner, owner, [manager]), true);
  assert.equal(canUseDuringMaintenance(state, manager, owner, [manager]), true);
  assert.equal(canUseDuringMaintenance(state, user, owner, [manager]), false);
});

test("maintenance is disabled by default and normalizes invalid values", () => {
  assert.deepEqual(normalizeMaintenance(), { enabled: false, reason: "" });
  assert.deepEqual(normalizeMaintenance({ enabled: "yes", reason: 7 }), { enabled: false, reason: "" });
});

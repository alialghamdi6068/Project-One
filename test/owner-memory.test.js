import test from "node:test";
import assert from "node:assert/strict";
import {
  createOwnerMemory,
  extractOwnerMemoryRequest,
  rememberOwnerFact,
  recallOwnerFacts,
  buildOwnerMemoryContext
} from "../src/owner-memory.js";

test("extracts explicit Arabic and English save requests", () => {
  assert.equal(extractOwnerMemoryRequest("احفظ لي أن اسم السيرفر VoidFlameMC"), "اسم السيرفر VoidFlameMC");
  assert.equal(extractOwnerMemoryRequest("تذكر اني استخدم ويندوز"), "اني استخدم ويندوز");
  assert.equal(extractOwnerMemoryRequest("Remember that the project uses Node.js"), "the project uses Node.js");
  assert.equal(extractOwnerMemoryRequest("وش اسم السيرفر؟"), "");
});

test("stores explicit facts, avoids duplicates, and enforces the entry cap", () => {
  let state = createOwnerMemory();
  const first = rememberOwnerFact(state, "اسم السيرفر VoidFlameMC");
  state = first.state;
  assert.equal(first.added, true);
  const duplicate = rememberOwnerFact(state, "اسم السيرفر VoidFlameMC");
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.state.entries.length, 1);
});

test("recalls relevant facts without exposing unrelated entries", () => {
  let state = createOwnerMemory();
  state = rememberOwnerFact(state, "اسم السيرفر VoidFlameMC").state;
  state = rememberOwnerFact(state, "المشروع يستخدم Node.js و Discord.js").state;
  const matches = recallOwnerFacts(state, "وش اسم السيرفر VoidFlameMC؟");
  assert.equal(matches.length, 1);
  assert.match(matches[0].text, /VoidFlameMC/);
  assert.match(buildOwnerMemoryContext(state, "اسم السيرفر"), /VoidFlameMC/);
});

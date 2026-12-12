import test from "node:test";
import assert from "node:assert/strict";
import { addTraining, removeTraining, buildTrainingContext } from "../src/training.js";

test("training entries are stored by name and category", () => {
  const result = addTraining({}, { name: "Saudi Arabic", category: "style", content: "Use natural Saudi Arabic." });
  assert.equal(result.changed, true);
  assert.equal(result.entries["saudi-arabic"].category, "style");
  assert.match(buildTrainingContext(result.entries), /Use natural Saudi Arabic/);
});

test("training text is bounded and empty training is rejected", () => {
  assert.throws(() => addTraining({}, { name: "empty", category: "knowledge", content: "  " }));
  assert.throws(() => addTraining({}, { name: "huge", category: "knowledge", content: "x".repeat(50001) }));
});

test("training can be removed without changing other entries", () => {
  const one = addTraining({}, { name: "A", category: "knowledge", content: "Fact A" }).entries;
  const two = addTraining(one, { name: "B", category: "style", content: "Style B" }).entries;
  const result = removeTraining(two, "a");
  assert.equal(result.changed, true);
  assert.deepEqual(Object.keys(result.entries), ["b"]);
});

test("training context separates knowledge from style guidance", () => {
  const entries = {
    lexicon: { name: "Lexicon", category: "knowledge", content: "Preferred term: hello." },
    tone: { name: "Tone", category: "style", content: "Be calm and respectful." }
  };
  const context = buildTrainingContext(entries);
  assert.match(context, /KNOWLEDGE/);
  assert.match(context, /STYLE/);
});

test("user-scoped style training applies only to the selected person", () => {
  const entries = {
    one: { name: "Formal Ali", category: "style", userId: "111", content: "Use formal language." },
    two: { name: "Global", category: "style", content: "Be friendly." }
  };
  assert.match(buildTrainingContext(entries, "111"), /Use formal language/);
  assert.doesNotMatch(buildTrainingContext(entries, "222"), /Use formal language/);
  assert.match(buildTrainingContext(entries, "222"), /Be friendly/);
});

test("addTraining stores a valid optional Discord user scope", () => {
  const result = addTraining({}, {
    name: "Only for Ali",
    category: "style",
    content: "Be extra formal.",
    userId: "1293157778030071920"
  });
  assert.equal(result.entries["only-for-ali"].userId, "1293157778030071920");
});

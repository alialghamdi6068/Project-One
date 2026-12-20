import test from "node:test";
import assert from "node:assert/strict";
import { inspectTrainingExample, iterateTrainingBatches } from "../src/training-pipeline.js";
const example = (id, input = "How does JavaScript work?", output = "JavaScript executes code in a runtime.") => ({ id, category: "programming", input, output });
test("training validator accepts useful stable examples and rejects malformed records", () => {
  assert.equal(inspectTrainingExample(example("one")).accepted, true);
  assert.equal(inspectTrainingExample({ ...example(""), id: "" }).reason, "missing-id");
  assert.equal(inspectTrainingExample({ ...example("two"), output: "x" }).reason, "low-information");
  assert.equal(inspectTrainingExample({ ...example("empty"), input: " " }).reason, "low-information");
  assert.equal(inspectTrainingExample({ ...example("three"), output: example("three").input }).reason, "echo-pair");
});
test("training batches are bounded and duplicate IDs and prompts are skipped", () => {
  const records = [example("one"), example("two", "Explain Rust ownership", "Rust ownership controls how values are moved and borrowed."), example("one", "A different prompt", "This duplicate ID must be ignored."), example("three", "How does JavaScript work?", "JavaScript executes code in a runtime."), example("four", "Explain SQL indexes", "Indexes speed up selected database lookups.")];
  const batches = [...iterateTrainingBatches([records], { batchSize: 2, recentLimit: 100 })];
  assert.deepEqual(batches.map(batch => batch.length), [2, 1]);
  assert.deepEqual(batches.flat().map(item => item.id), ["one", "two", "four"]);
});
test("training pipeline consumes lazy iterable sources and honors maxExamples", () => {
  function* source() { for (let i = 0; i < 10; i++) yield example("item-" + i, "Question number " + i, "A sufficiently detailed answer number " + i + "."); }
  const batches = [...iterateTrainingBatches(source(), { batchSize: 3, maxExamples: 5 })];
  assert.deepEqual(batches.map(batch => batch.length), [3, 2]);
});

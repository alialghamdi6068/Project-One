import test from "node:test";
import assert from "node:assert/strict";
import { createNeuralState, learnNeuralMemory, recallNeuralMemories, getNeuralStats } from "../src/neural-network.js";

test("neural cells learn owner examples and recall related memories", () => {
  let state = createNeuralState();
  state = learnNeuralMemory(state, { input: "How do I debug a Discord.js bot?", output: "Check the event handler and logs." });
  state = learnNeuralMemory(state, { input: "How do I fix a Discord.js interaction?", output: "Check the interaction handler and permissions." });
  const recalled = recallNeuralMemories(state, "Discord.js interaction handler");
  assert.ok(recalled.length > 0);
  assert.match(recalled[0].text, /Discord\.js/);
  assert.equal(getNeuralStats(state).memories, 2);
});

test("neural memory is bounded and ignores empty examples", () => {
  const state = createNeuralState();
  assert.equal(learnNeuralMemory(state, { input: "", output: "answer" }), state);
  let learned = state;
  for (let i = 0; i < 510; i++) learned = learnNeuralMemory(learned, { input: "input " + i, output: "output " + i });
  assert.equal(getNeuralStats(learned).memories, 500);
});

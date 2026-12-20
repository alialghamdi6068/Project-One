import test from "node:test";
import assert from "node:assert/strict";
import {
  createNeuralState,
  learnNeuralMemory,
  recallNeuralMemories,
  getNeuralStats,
  processNeuralInput
} from "../src/neural-network.js";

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
  const state = createNeuralState({ maxMemories: 500 });
  assert.equal(learnNeuralMemory(state, { input: "", output: "answer" }), state);
  let learned = state;
  for (let i = 0; i < 510; i++) learned = learnNeuralMemory(learned, { input: "input " + i, output: "output " + i });
  assert.equal(getNeuralStats(learned).memories, 500);
});

test("strong cells use 4096 features and grow gradually within the configured ceiling", () => {
  let state = createNeuralState({ cells: 8, maxCells: 16, inputs: 4096, growthEvery: 2, growthBatch: 2 });
  let stats = getNeuralStats(state);
  assert.equal(stats.cells, 8);
  assert.equal(stats.inputsPerCell, 4096);
  assert.equal(stats.synapses, 8 * 4096);

  state = learnNeuralMemory(state, { input: "first learning example", output: "first response" });
  assert.equal(getNeuralStats(state).cells, 8);
  state = learnNeuralMemory(state, { input: "second learning example", output: "second response" });
  stats = getNeuralStats(state);
  assert.equal(stats.cells, 10);
  assert.equal(stats.maxCells, 16);
  assert.equal(stats.synapses, 10 * 4096);
});

test("legacy 24-cell state is upgraded without losing learned examples", () => {
  const legacy = {
    version: 1,
    learningRate: 0.025,
    learnedExamples: 7,
    cells: Array.from({ length: 24 }, (_, id) => ({ id, bias: 0, weights: Array(96).fill(0) })),
    memories: [{
      vector: Array(96).fill(0),
      text: "Owner example — request: legacy memory | response: legacy answer",
      createdAt: 1
    }]
  };
  const stats = getNeuralStats(legacy);
  assert.equal(stats.learnedExamples, 7);
  assert.equal(stats.memories, 1);
  assert.equal(stats.inputsPerCell, 4096);
  assert.ok(stats.cells >= 24);
});


test("ordinary member messages are processed but never used as training data", () => {
  let state = createNeuralState({ cells: 8, maxCells: 8, inputs: 256 });
  const before = state.cells.map(cell => cell.weights.slice());
  state = processNeuralInput(state, "a private member message");
  const stats = getNeuralStats(state);
  assert.equal(stats.processedMessages, 1);
  assert.equal(stats.cells, 8);
  assert.equal(stats.memories, 0);
  assert.deepEqual(state.cells.map(cell => cell.weights), before);
  assert.equal(JSON.stringify(state).includes("a private member message"), false);
});


test("neural growth happens only after supervised examples, not ordinary chat", () => {
  let state = createNeuralState({ cells: 8, maxCells: 24, inputs: 256, growthEvery: 2, growthBatch: 4 });
  state = processNeuralInput(state, "first member message");
  state = processNeuralInput(state, "second member message");
  assert.equal(getNeuralStats(state).cells, 8);
  state = learnNeuralMemory(state, { input: "first trusted example", output: "first answer" });
  assert.equal(getNeuralStats(state).cells, 8);
  state = learnNeuralMemory(state, { input: "second trusted example", output: "second answer" });
  assert.equal(getNeuralStats(state).cells, 12);
});

import { NEURAL_CURRICULUM, trainNeuralCurriculum } from "../src/neural-curriculum.js";
import { buildNeuralCurriculumContext } from "../src/neural-network.js";

test("language and programming curriculum trains once and is queryable for every user", () => {
  let state = createNeuralState({ cells: 8, maxCells: 16, inputs: 512 });
  state = trainNeuralCurriculum(state);
  assert.equal(getNeuralStats(state).curriculumExamples, NEURAL_CURRICULUM.length);
  const again = trainNeuralCurriculum(state);
  assert.equal(getNeuralStats(again).curriculumExamples, NEURAL_CURRICULUM.length);
  const context = buildNeuralCurriculumContext(again, "كيف أصلح slash commands في Discord.js؟");
  assert.match(context, /Discord\.js|slash commands/i);
  assert.match(context, /Curriculum example/);
});

test("version 6 migration removes synthetic classifier memories and preserves owner memories", () => {
  let ownerState = createNeuralState({ cells: 8, maxCells: 16, inputs: 256 });
  ownerState = learnNeuralMemory(ownerState, { input: "my preference", output: "keep replies short", source: "owner", id: "owner-01" });
  const legacy = createNeuralState({ cells: 8, maxCells: 16, inputs: 256 });
  legacy.version = 6;
  legacy.learnedExamples = 2;
  legacy.memories = [
    { vector: [[1, 1]], text: "Curriculum example — request: synthetic question | response: المجال: language", source: "curriculum", id: "synthetic-language-01" },
    ownerState.memories[0]
  ];
  const stats = getNeuralStats(legacy);
  assert.equal(stats.curriculumExamples, 0);
  assert.equal(stats.memories, 1);
  assert.equal(stats.learnedExamples, 1);
  const preserved = recallNeuralMemories(legacy, "my preference", 5, "owner");
  assert.equal(preserved.length, 1);
  assert.match(preserved[0].text, /keep replies short/);
  assert.equal(recallNeuralMemories(legacy, "synthetic question", 5, "curriculum").length, 0);
});

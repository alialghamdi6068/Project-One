import test from "node:test";
import assert from "node:assert/strict";
import { createLocalLanguageModel, trainLocalLanguageModel, getLocalLanguageModelStats } from "../src/local-language-model.js";
test("local n-gram model trains on more than 1,500 distinct examples", () => {
  const examples = Array.from({ length: 1600 }, (_, index) => ({
    id: "expanded-" + index,
    input: "Question about topic " + index + " with unique context",
    output: "A detailed answer for the unique topic number " + index + " with useful information."
  }));
  const trained = trainLocalLanguageModel(createLocalLanguageModel(), examples);
  assert.equal(getLocalLanguageModelStats(trained).trainedExamples, 1600);
});

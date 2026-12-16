import test from "node:test";
import assert from "node:assert/strict";
import { validateRepositoryWrite, writeRepositoryFile } from "../src/github-repository.js";

test("repository writes are limited to safe project paths", () => {
  assert.equal(validateRepositoryWrite("src/new-feature.js"), "src/new-feature.js");
  assert.equal(validateRepositoryWrite("plugins/example.js"), "plugins/example.js");
  for (const path of ["../secret", ".github/workflows/ci.yml", "src/index.js", "src/bot-access.js", "config.local.js", "data/neural-network.json", "package.json"]) {
    assert.throws(() => validateRepositoryWrite(path));
  }
});

test("repository write rejects oversized or empty content before network access", async () => {
  await assert.rejects(() => writeRepositoryFile({ token: "token", path: "src/example.js", content: "", authorizedUserId: "1293157778030071920" }), /empty/i);
  await assert.rejects(() => writeRepositoryFile({ token: "token", path: "src/example.js", content: "x".repeat(60001), authorizedUserId: "1293157778030071920" }), /60,000/);
});

test("repository write requires a token and owner authorization", async () => {
  await assert.rejects(() => writeRepositoryFile({ token: "", path: "src/example.js", content: "export {};", authorizedUserId: "1293157778030071920" }), /GitHub token/i);
  await assert.rejects(() => writeRepositoryFile({ token: "token", path: "src/example.js", content: "export {};", authorizedUserId: "123" }), /Bot Owner/i);
});

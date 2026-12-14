import test from "node:test";
import assert from "node:assert/strict";
import { listProjectFiles, readProjectFile } from "../src/file-manager.js";

test("project file manager lists allowed root files", () => {
  const entries = listProjectFiles();
  assert.ok(entries.some(entry => entry.name === "src" && entry.type === "directory"));
});

test("project file manager reads an allowed project file", () => {
  const content = readProjectFile("package.json");
  assert.match(content, /astro-discord-ai/);
});

test("project file manager can read safe example config and test files", () => {
  assert.match(readProjectFile("config.example.js"), /PUT_DISCORD_BOT_TOKEN_HERE/);
  assert.match(readProjectFile("test/file-manager.test.js"), /project file manager/);
  assert.match(readProjectFile("README.md"), /ASTRO/);
});

test("project file manager blocks secrets and traversal", () => {
  assert.throws(() => readProjectFile("config.local.js"));
  assert.throws(() => readProjectFile("../package.json"));
  assert.throws(() => readProjectFile(".env"));
});

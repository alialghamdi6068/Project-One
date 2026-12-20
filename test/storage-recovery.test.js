import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readJson, saveJson } from "../src/storage.js";

test("recovers invalid JSON from the newest valid backup and preserves the damaged file", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astro-storage-"));
  try {
    const dataFile = path.join(root, "state.json");
    const snapshot = path.join(root, "backups", "2026-12-20T10-00-00-000Z-test");
    fs.mkdirSync(snapshot, { recursive: true });
    fs.writeFileSync(path.join(snapshot, "state.json"), JSON.stringify({ preserved: true }), "utf8");
    fs.writeFileSync(dataFile, "{broken json", "utf8");

    assert.deepEqual(readJson(dataFile, {}), { preserved: true });
    assert.deepEqual(JSON.parse(fs.readFileSync(dataFile, "utf8")), { preserved: true });
    const recovery = path.join(root, "backups", "recovery");
    assert.equal(fs.readdirSync(recovery).some(name => name.endsWith(".corrupt")), true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("keeps valid JSON data unchanged", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astro-storage-valid-"));
  try {
    const file = path.join(root, "state.json");
    saveJson(file, { count: 7 });
    assert.deepEqual(readJson(file, {}), { count: 7 });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readJson, saveJson, withKeyLock } from "../src/storage.js";

test("readJson returns a fresh fallback only when the file does not exist", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "astro-store-"));
  try {
    const file = path.join(dir, "missing.json");
    const fallback = { entries: [] };
    const first = readJson(file, fallback);
    first.entries.push("changed");
    assert.deepEqual(readJson(file, fallback), { entries: [] });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("readJson refuses to hide corrupt JSON", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "astro-store-"));
  try {
    const file = path.join(dir, "broken.json");
    fs.writeFileSync(file, "{broken", "utf8");
    assert.throws(() => readJson(file, {}), /invalid JSON/);
    assert.equal(fs.readFileSync(file, "utf8"), "{broken");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("saveJson writes valid object data that can be read back", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "astro-store-"));
  try {
    const file = path.join(dir, "nested", "data.json");
    saveJson(file, { user: { expiresAt: null } });
    assert.deepEqual(readJson(file), { user: { expiresAt: null } });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("withKeyLock serializes tasks for the same key", async () => {
  const order = [];
  await Promise.all([
    withKeyLock("same", async () => {
      order.push("first-start");
      await new Promise(resolve => setTimeout(resolve, 15));
      order.push("first-end");
    }),
    withKeyLock("same", async () => {
      order.push("second-start");
      order.push("second-end");
    })
  ]);
  assert.deepEqual(order, ["first-start", "first-end", "second-start", "second-end"]);
});

test("withKeyLock allows different keys to run independently", async () => {
  let active = 0;
  let maximum = 0;
  await Promise.all(["a", "b"].map(key => withKeyLock(key, async () => {
    active += 1;
    maximum = Math.max(maximum, active);
    await new Promise(resolve => setTimeout(resolve, 10));
    active -= 1;
  })));
  assert.equal(maximum, 2);
});

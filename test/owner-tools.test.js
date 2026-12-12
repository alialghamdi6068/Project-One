import test from "node:test";
import assert from "node:assert/strict";
import { parseOwnerFileRequest } from "../src/owner-tools.js";

test("owner can ask ASTRO to list project files", () => {
  assert.deepEqual(parseOwnerFileRequest("ورني ملفات المشروع"), { action: "list" });
});

test("owner can request a nested source file", () => {
  assert.deepEqual(parseOwnerFileRequest("اقرأ src/index.js"), {
    action: "read",
    path: "src/index.js"
  });
});

test("owner can inspect test files and safe example config", () => {
  assert.deepEqual(parseOwnerFileRequest("read test/file-manager.test.js"), {
    action: "read",
    path: "test/file-manager.test.js"
  });
  assert.deepEqual(parseOwnerFileRequest("read config.example.js"), {
    action: "read",
    path: "config.example.js"
  });
});

test("owner file requests cannot access secrets or escape the project", () => {
  assert.equal(parseOwnerFileRequest("read config.local.js"), null);
  assert.equal(parseOwnerFileRequest("read ../package.json"), null);
});

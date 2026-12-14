import test from "node:test";
import assert from "node:assert/strict";
import { parseOwnerFileRequest } from "../src/owner-tools.js";

test("owner can ask ASTRO to list project files in Saudi Arabic", () => {
  assert.deepEqual(parseOwnerFileRequest("ورني ملفات المشروع"), { action: "list" });
  assert.deepEqual(parseOwnerFileRequest("طلع لي هيكل المشروع"), { action: "list" });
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

test("owner project audit intent understands natural Saudi phrasing and typos", () => {
  for (const phrase of [
    "عطني تقرير شامل عن مشروعك ووش المشاكل الموجوده فيه",
    "يا استرو شف ملفاتك وطلع المشاكل",
    "شيك على الكود وعلمني وش فيه اخطاء",
    "راجع المشروع وقل لي العيوب",
    "وش المشاكل الموجوده في مشروعك؟",
    "يا استرووو شففف ملفاتك وطلععع المشاكل",
    "audit the project and report bugs"
  ]) {
    assert.deepEqual(parseOwnerFileRequest(phrase), { action: "audit" }, phrase);
  }
});

test("owner file requests cannot access secrets or escape the project", () => {
  assert.equal(parseOwnerFileRequest("read config.local.js"), null);
  assert.equal(parseOwnerFileRequest("read ../package.json"), null);
});

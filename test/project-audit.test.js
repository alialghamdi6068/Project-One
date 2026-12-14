import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { auditProject, buildAuditContext, formatAuditReport } from "../src/project-audit.js";

test("reports JavaScript syntax errors while excluding local secrets", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astro-audit-"));
  try {
    fs.mkdirSync(path.join(root, "src"));
    fs.writeFileSync(path.join(root, "package.json"), JSON.stringify({ dependencies: { "discord.js": "1", "@google/genai": "1", "@babel/parser": "1" } }));
    for (const file of ["config.example.js", "src/index.js", "src/commands.js", "src/training.js"]) fs.writeFileSync(path.join(root, file), "export const ok = true;");
    fs.writeFileSync(path.join(root, "src/broken.js"), "const = ;");
    fs.writeFileSync(path.join(root, "config.local.js"), "secret = ;");
    const report = auditProject(root);
    assert.equal(report.counts.errors, 1);
    assert.equal(report.issues[0].file, "src/broken.js");
    assert.ok(!formatAuditReport(report).includes("config.local.js"));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("builds a line-numbered review context from actual source files", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astro-source-review-"));
  try {
    fs.mkdirSync(path.join(root, "src"));
    fs.mkdirSync(path.join(root, "data"));
    fs.writeFileSync(path.join(root, "package.json"), JSON.stringify({ name: "test-project" }));
    fs.writeFileSync(path.join(root, "src/index.js"), "const first = true;\nconst second = false;");
    fs.writeFileSync(path.join(root, "data/private.json"), JSON.stringify({ private: "must not appear" }));
    fs.writeFileSync(path.join(root, "config.local.js"), "secret = 'must not appear';");
    const context = buildAuditContext(root);
    assert.match(context, /SOURCE FILE: src\/index\.js/);
    assert.match(context, /1 \| const first = true/);
    assert.match(context, /2 \| const second = false/);
    assert.doesNotMatch(context, /must not appear/);
    assert.doesNotMatch(context, /config\.local\.js/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

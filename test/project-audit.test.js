import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { auditProject, formatAuditReport } from "../src/project-audit.js";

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

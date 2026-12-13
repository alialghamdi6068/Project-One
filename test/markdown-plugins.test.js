import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdownSkill, importMarkdownSkill } from "../src/markdown-plugins.js";

test("parses Claude-style Markdown skill frontmatter and instructions", () => {
  const skill = parseMarkdownSkill("---\nname: javascript-helper\ndescription: JavaScript support\n---\n\nReview code and explain bugs.", "fallback.md");
  assert.equal(skill.name, "javascript-helper");
  assert.equal(skill.description, "JavaScript support");
  assert.match(skill.content, /Review code/);
});

test("rejects empty Markdown skills", () => {
  assert.throws(() => parseMarkdownSkill("---\nname: empty\n---\n", "empty.md"), /ما يحتوي تعليمات/);
});

test("rejects non-HTTPS and non-Markdown plugin URLs", async () => {
  await assert.rejects(importMarkdownSkill("http://example.com/skill.md"), /HTTPS/);
  await assert.rejects(importMarkdownSkill("https://example.com/skill.txt"), /ملف .md/);
});

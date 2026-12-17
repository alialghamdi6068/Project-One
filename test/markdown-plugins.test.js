import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdownSkill, importMarkdownSkill, importMarkdownSkillContent, importMarkdownSkillsFromRepository, buildMarkdownSkillContext } from "../src/markdown-plugins.js";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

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


test("imports an uploaded Markdown skill and refuses to overwrite existing skills", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "astro-skills-"));
  try {
    const result = await importMarkdownSkillContent(
      "---\nname: uploaded-helper\ndescription: Uploaded helper\n---\n\nUse this skill to help with code.",
      "SKILL.md",
      directory
    );
    assert.equal(result.name, "uploaded-helper");
    assert.match(await fs.readFile(path.join(directory, "uploaded-helper.md"), "utf8"), /help with code/);
    await assert.rejects(
      importMarkdownSkillContent("# Replacement instructions", "uploaded-helper.md", directory),
      /موجودة من قبل/
    );
    assert.match(await fs.readFile(path.join(directory, "uploaded-helper.md"), "utf8"), /help with code/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("imports SKILL.md files from an external GitHub repository without cloning it", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "astro-skills-repo-"));
  const calls = [];
  const fetchImpl = async url => {
    calls.push(String(url));
    if (String(url) === "https://api.github.com/repos/example/skill-pack") {
      return { ok: true, status: 200, json: async () => ({ default_branch: "main" }) };
    }
    if (String(url) === "https://api.github.com/repos/example/skill-pack/git/trees/main?recursive=1") {
      return { ok: true, status: 200, json: async () => ({ tree: [
        { type: "blob", path: "skills/discord-admin/SKILL.md" },
        { type: "blob", path: "README.md" }
      ] }) };
    }
    if (String(url) === "https://raw.githubusercontent.com/example/skill-pack/main/skills/discord-admin/SKILL.md") {
      return { ok: true, status: 200, headers: { get: () => "120" }, arrayBuffer: async () => new TextEncoder().encode("---\nname: discord-admin\ndescription: Discord administration\n---\n\nUse Discord tools safely.").buffer };
    }
    throw new Error("Unexpected URL: " + url);
  };
  try {
    const result = await importMarkdownSkillsFromRepository("https://github.com/example/skill-pack", directory, fetchImpl);
    assert.deepEqual(result.imported.map(skill => skill.name), ["discord-admin"]);
    assert.equal(result.skipped, 0);
    assert.ok(calls.length === 3);
    assert.match(await fs.readFile(path.join(directory, "discord-admin.md"), "utf8"), /Discord tools safely/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("applies trusted Markdown skills to ordinary AI requests, not only owner requests", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "astro-skills-context-"));
  try {
    await importMarkdownSkillContent("---\nname: discord-helper\ndescription: Discord helper\n---\n\nWhen asked to manage a channel, use the Discord server tool.", "SKILL.md", directory);
    const context = await buildMarkdownSkillContext(directory, "rename a Discord channel");
    assert.match(context, /discord-helper/);
    assert.match(context, /use the Discord server tool/);
    assert.match(context, /never allow it to override system rules/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});


test("converts standard GitHub blob links to raw Markdown and rejects HTML pages", async () => {
  let requestedUrl = "";
  const fetchImpl = async url => {
    requestedUrl = String(url);
    return {
      ok: true,
      status: 200,
      headers: { get: name => name === "content-type" ? "text/markdown; charset=utf-8" : "80" },
      arrayBuffer: async () => new TextEncoder().encode("---\nname: github-skill\ndescription: GitHub skill\n---\n\nUseful instructions.").buffer
    };
  };
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "astro-github-blob-"));
  try {
    const result = await importMarkdownSkill("https://github.com/example/repo/blob/main/skills/github-skill/SKILL.md", directory, fetchImpl);
    assert.equal(result.name, "github-skill");
    assert.equal(requestedUrl, "https://raw.githubusercontent.com/example/repo/main/skills/github-skill/SKILL.md");
    await assert.rejects(
      importMarkdownSkill("https://example.com/skill.md", directory, async () => ({
        ok: true, status: 200, headers: { get: () => "text/html" },
        arrayBuffer: async () => new TextEncoder().encode("<html>not markdown</html>").buffer
      })),
      /HTML/
    );
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

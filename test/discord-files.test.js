import test from "node:test";
import assert from "node:assert/strict";
import { buildDiscordFileAttachment } from "../src/discord-files.js";
test("Discord file attachment builds a UTF-8 Buffer for supported files", () => {
  const file = buildDiscordFileAttachment({ filename: "notes.md", content: "# ASTRO\nمرحبا" });
  assert.equal(file.name, "notes.md");
  assert.equal(file.attachment.toString("utf8"), "# ASTRO\nمرحبا");
});
test("Discord file attachment strips directory components and unsafe filename characters", () => {
  const file = buildDiscordFileAttachment({ filename: "../../my report?.txt", content: "content" });
  assert.equal(file.name, "my report_.txt");
});
test("Discord file attachment rejects unsupported extensions and empty content", () => {
  assert.throws(() => buildDiscordFileAttachment({ filename: "payload.exe", content: "x" }), /امتداد/);
  assert.throws(() => buildDiscordFileAttachment({ filename: "empty.txt", content: "  " }), /فاضي/);
});
test("Discord file attachment enforces the upload size limit", () => {
  assert.throws(() => buildDiscordFileAttachment({ filename: "large.txt", content: "x".repeat(7.5 * 1024 * 1024 + 1) }), /7.5 MiB/);
});

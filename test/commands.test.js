import test from "node:test";
import assert from "node:assert/strict";
import { commandDefinitions } from "../src/commands.js";

test("exposes skills instead of the old plugin command with the same skill actions", () => {
  const skills = commandDefinitions.find(command => command.name === "skills");
  assert.ok(skills);
  assert.equal(commandDefinitions.some(command => command.name === "plugin"), false);
  assert.deepEqual(skills.options.map(option => option.name), ["add", "remove", "list"]);
});

test("exposes an invite command so members can open the bot installation link", () => {
  assert.ok(commandDefinitions.some(command => command.name === "invite"));
});


test("skills add accepts one uploaded Markdown file, direct URL, or GitHub repository", () => {
  const skills = commandDefinitions.find(command => command.name === "skills");
  const add = skills.options.find(option => option.name === "add");
  assert.deepEqual(add.options.map(option => option.name), ["url", "repository", "file"]);
  assert.ok(add.options.every(option => option.required === false));
  assert.equal(add.options.find(option => option.name === "file").type, 11);
});

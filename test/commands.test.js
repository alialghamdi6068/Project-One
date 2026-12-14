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

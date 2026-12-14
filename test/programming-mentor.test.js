import test from "node:test";
import assert from "node:assert/strict";
import { PROGRAMMING_MENTOR_INSTRUCTIONS, getProgrammingMentorContext } from "../src/programming-mentor.js";

test("built-in programming mentor covers practical engineering disciplines", () => {
  for (const topic of [
    "JavaScript", "TypeScript", "Python", "Java", "C#", "C++", "Rust", "Go",
    "HTML", "CSS", "SQL", "Git", "testing", "debugging", "security",
    "APIs", "databases", "Discord.js", "Minecraft", "Paper"
  ]) assert.match(PROGRAMMING_MENTOR_INSTRUCTIONS, new RegExp(topic.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
});

test("mentor instructions require a safe engineering workflow and honest verification", () => {
  assert.match(PROGRAMMING_MENTOR_INSTRUCTIONS, /reproduce the problem/i);
  assert.match(PROGRAMMING_MENTOR_INSTRUCTIONS, /tests?/i);
  assert.match(PROGRAMMING_MENTOR_INSTRUCTIONS, /never claim you ran code/i);
  assert.match(PROGRAMMING_MENTOR_INSTRUCTIONS, /secrets/i);
});

test("programming context adds a concise curriculum and can adapt to user requests", () => {
  const context = getProgrammingMentorContext("I am building a Discord bot with Node.js");
  assert.match(context, /PROGRAMMING MENTOR CURRICULUM/);
  assert.match(context, /Discord bot/i);
  assert.ok(context.length > 1000);
});

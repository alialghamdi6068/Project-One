import test from "node:test";
import assert from "node:assert/strict";
import { generateWithProviderFallback, safeErrorMessage, generateOllamaChat } from "../src/ai-providers.js";

test("uses Ollama first and does not call Gemini when Ollama succeeds", async () => {
  const calls = [];
  const result = await generateWithProviderFallback({
    generateOllama: async () => { calls.push("ollama"); return { text: "local" }; },
    generateGemini: async () => { calls.push("gemini"); return { text: "cloud" }; },
    logger: { info() {}, warn() {}, error() {} }
  });
  assert.deepEqual(calls, ["ollama"]);
  assert.equal(result.provider, "ollama");
  assert.equal(result.text, "local");
});

test("falls back to Gemini and logs the provider failure", async () => {
  const logs = [];
  const result = await generateWithProviderFallback({
    generateOllama: async () => { throw new Error("connection refused"); },
    generateGemini: async () => ({ text: "cloud" }),
    logger: { info: value => logs.push(value), warn: value => logs.push(value), error: value => logs.push(value) }
  });
  assert.equal(result.provider, "gemini");
  assert.equal(result.text, "cloud");
  assert.ok(logs.some(line => line.includes("switching to Gemini")));
});

test("redacts credentials from provider logs", () => {
  assert.equal(safeErrorMessage(new Error("api_key=supersecret")), "api_key=[redacted]");
});

test("uses the official Ollama SDK client for non-streaming chat", async () => {
  let request;
  const client = {
    chat: async options => {
      request = options;
      return { model: "qwen2.5:3b", message: { content: "hello" } };
    }
  };
  const result = await generateOllamaChat({
    baseUrl: "http://ollama.internal:11434/",
    model: "qwen2.5:3b",
    messages: [{ role: "user", content: "hi" }],
    client
  });
  assert.deepEqual(request, {
    model: "qwen2.5:3b",
    messages: [{ role: "user", content: "hi" }],
    stream: false
  });
  assert.equal(result.text, "hello");
  assert.equal(result.model, "qwen2.5:3b");
});

test("reports an empty SDK response as a provider failure", async () => {
  await assert.rejects(
    generateOllamaChat({
      baseUrl: "http://ollama.internal:11434",
      model: "qwen2.5:3b",
      messages: [],
      client: { chat: async () => ({ message: { content: " " } }) }
    }),
    /empty response/
  );
});

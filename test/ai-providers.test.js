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

test("sends a non-streaming Ollama chat request and returns its response", async () => {
  let request;
  const result = await generateOllamaChat({
    baseUrl: "http://127.0.0.1:11434/",
    model: "qwen2.5:3b",
    messages: [{ role: "user", content: "hi" }],
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ model: "qwen2.5:3b", message: { content: "hello" } }) };
    }
  });
  assert.equal(request.url, "http://127.0.0.1:11434/api/chat");
  assert.equal(JSON.parse(request.options.body).stream, false);
  assert.equal(result.text, "hello");
});

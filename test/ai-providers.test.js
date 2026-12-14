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

test("applies a bounded timeout to Ollama SDK fetch requests", async () => {
  const { createTimeoutFetch } = await import("../src/ai-providers.js");
  let observedSignal;
  const fetchWithTimeout = createTimeoutFetch(1000, (_url, init) => {
    observedSignal = init.signal;
    return new Promise((resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(init.signal.reason), { once: true });
    });
  });
  await assert.rejects(fetchWithTimeout("http://ollama.internal/api/chat"), error => error.name === "TimeoutError");
  assert.equal(observedSignal.aborted, true);
});

test("preserves an upstream abort signal when adding the Ollama timeout", async () => {
  const { createTimeoutFetch } = await import("../src/ai-providers.js");
  const controller = new AbortController();
  let observedSignal;
  const fetchWithTimeout = createTimeoutFetch(10000, (_url, init) => {
    observedSignal = init.signal;
    return Promise.resolve(new Response("ok"));
  });
  await fetchWithTimeout("http://ollama.internal/api/chat", { signal: controller.signal });
  assert.ok(observedSignal);
  controller.abort();
  assert.equal(observedSignal.aborted, true);
});

test("official Ollama SDK sends a real chat request through an injected transport", async () => {
  let requestedUrl;
  let requestBody;
  const result = await generateOllamaChat({
    baseUrl: "http://ollama.test:11434/",
    model: "qwen2.5:3b",
    messages: [{ role: "user", content: "hello SDK" }],
    fetchImpl: async (url, init) => {
      requestedUrl = String(url);
      requestBody = JSON.parse(init.body);
      return new Response(JSON.stringify({
        model: "qwen2.5:3b",
        message: { role: "assistant", content: "SDK works" },
        done: true
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });

  assert.equal(requestedUrl, "http://ollama.test:11434/api/chat");
  assert.equal(requestBody.model, "qwen2.5:3b");
  assert.deepEqual(requestBody.messages, [{ role: "user", content: "hello SDK" }]);
  assert.equal(requestBody.stream, false);
  assert.deepEqual(result, { text: "SDK works", model: "qwen2.5:3b" });
});

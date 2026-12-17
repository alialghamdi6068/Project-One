import test from "node:test";
import assert from "node:assert/strict";
import { createAiRecoveryTracker, generateWithFallback, isQuotaExhaustedAiError, isTemporaryAiError, mergeGeminiFallbackModels, generateWithProviderFallback } from "../src/ai-resilience.js";

test("retries temporary Gemini 503 responses and succeeds on the next attempt", async () => {
  let calls = 0;
  const result = await generateWithFallback({
    primaryModel: "gemini-3.8-flash",
    fallbackModels: [],
    request: { contents: [] },
    attemptsPerModel: 3,
    delayMs: 0,
    sleep: async () => {},
    generateContent: async ({ model }) => {
      calls += 1;
      if (calls < 3) {
        const error = new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}');
        error.status = 503;
        throw error;
      }
      return { text: "recovered", model };
    }
  });
  assert.equal(calls, 3);
  assert.equal(result.model, "gemini-3.8-flash");
  assert.equal(result.response.text, "recovered");
});

test("uses the fallback model when the primary model stays unavailable", async () => {
  const attempted = [];
  const result = await generateWithFallback({
    primaryModel: "primary",
    fallbackModels: ["fallback"],
    request: { contents: [] },
    attemptsPerModel: 2,
    delayMs: 0,
    sleep: async () => {},
    generateContent: async ({ model }) => {
      attempted.push(model);
      if (model === "primary") {
        const error = new Error("service unavailable");
        error.status = 503;
        throw error;
      }
      return { text: "fallback answer" };
    }
  });
  assert.deepEqual(attempted, ["primary", "primary", "fallback"]);
  assert.equal(result.model, "fallback");
  assert.equal(result.response.text, "fallback answer");
});

test("does not retry permanent client errors", async () => {
  let calls = 0;
  await assert.rejects(() => generateWithFallback({
    primaryModel: "primary",
    fallbackModels: ["fallback"],
    request: {},
    attemptsPerModel: 3,
    delayMs: 0,
    sleep: async () => {},
    generateContent: async () => {
      calls += 1;
      const error = new Error("bad request");
      error.status = 400;
      throw error;
    }
  }), /bad request/);
  assert.equal(calls, 1);
});

test("skips a genuinely exhausted quota without retrying and succeeds with a different model", async () => {
  const error = new Error('ApiError: {"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details.","status":"RESOURCE_EXHAUSTED"}}');
  assert.equal(isQuotaExhaustedAiError(error), true);
  const attempted = [];
  const result = await generateWithFallback({
    generateContent: async ({ model }) => {
      attempted.push(model);
      if (model === "gemini-primary") throw error;
      return { text: "fallback answer" };
    },
    primaryModel: "gemini-primary",
    fallbackModels: ["gemini-fallback"],
    request: {},
    attemptsPerModel: 3,
    sleep: async () => { throw new Error("Exhausted quotas must not be retried."); }
  });
  assert.deepEqual(attempted, ["gemini-primary", "gemini-fallback"]);
  assert.equal(result.model, "gemini-fallback");
  assert.equal(result.response.text, "fallback answer");
});

test("reports quota exhaustion when every configured model is exhausted", async () => {
  const error = new Error('ApiError: {"error":{"code":429,"message":"You exceeded your current quota","status":"RESOURCE_EXHAUSTED"}}');
  let calls = 0;
  await assert.rejects(() => generateWithFallback({
    generateContent: async () => { calls += 1; throw error; },
    primaryModel: "gemini-primary",
    fallbackModels: ["gemini-fallback"],
    request: {},
    attemptsPerModel: 3,
    sleep: async () => { throw new Error("Exhausted quotas must not be retried."); }
  }), received => received === error);
  assert.equal(calls, 2);
});

test("treats RESOURCE_EXHAUSTED per-minute throttling as temporary, not exhausted quota", async () => {
  const error = new Error('ApiError: {"error":{"code":429,"message":"Quota exceeded for metric GenerateRequestsPerMinutePerProjectPerModel. Retry in 20 seconds.","status":"RESOURCE_EXHAUSTED"}}');
  assert.equal(isQuotaExhaustedAiError(error), false);
  assert.equal(isTemporaryAiError(error), true);

  let calls = 0;
  const result = await generateWithFallback({
    generateContent: async () => {
      calls += 1;
      if (calls === 1) throw error;
      return { text: "recovered after throttling" };
    },
    primaryModel: "gemini-primary",
    fallbackModels: [],
    request: {},
    attemptsPerModel: 2,
    delayMs: 0,
    sleep: async () => {}
  });
  assert.equal(calls, 2);
  assert.equal(result.response.text, "recovered after throttling");
});


test("detects quota exhaustion from the RESOURCE_EXHAUSTED SDK code", () => {
  const error = Object.assign(new Error("Google AI request failed"), { code: "RESOURCE_EXHAUSTED" });
  assert.equal(isQuotaExhaustedAiError(error), true);
});

test("ordinary temporary rate limits remain retryable", async () => {
  const error = Object.assign(new Error("Too many requests"), { status: 429 });
  assert.equal(isQuotaExhaustedAiError(error), false);
  assert.equal(isTemporaryAiError(error), true);
});


test("clears the AI failure state and announces recovery after the next successful response", async () => {
  const recoveryEvents = [];
  let shouldFail = true;
  const tracked = createAiRecoveryTracker({
    generate: async () => {
      if (shouldFail) {
        const error = Object.assign(new Error("Gemini temporarily unavailable"), { status: 503 });
        throw error;
      }
      return { response: { text: "I'm back" } };
    },
    onRecovery: async event => recoveryEvents.push(event.recoveredAfter.type)
  });

  await assert.rejects(() => tracked({}), /temporarily unavailable/);
  shouldFail = false;
  const result = await tracked({});
  assert.equal(result.response.text, "I'm back");
  assert.deepEqual(recoveryEvents, ["temporary"]);

  await tracked({});
  assert.deepEqual(recoveryEvents, ["temporary"]);
});

test("does not announce recovery when the AI had no recorded failure", async () => {
  let recoveries = 0;
  const tracked = createAiRecoveryTracker({
    generate: async () => ({ response: { text: "ok" } }),
    onRecovery: async () => { recoveries += 1; }
  });
  await tracked({});
  assert.equal(recoveries, 0);
});

test("merges configured and recommended fallback models without duplicates or the primary", async () => {
  assert.deepEqual(
    mergeGeminiFallbackModels(
      "gemini-3.8-flash",
      ["custom-model", "gemini-3.6-flash"],
      ["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
    ),
    ["custom-model", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
  );
});

test("walks through every configured model after each model quota is exhausted", async () => {
  const attempted = [];
  const quotaError = new Error('ApiError: {"error":{"code":429,"message":"You exceeded your current quota","status":"RESOURCE_EXHAUSTED"}}');
  const result = await generateWithFallback({
    generateContent: async ({ model }) => {
      attempted.push(model);
      if (model !== "gemini-last-resort") throw quotaError;
      return { text: "last-resort answer" };
    },
    primaryModel: "gemini-primary",
    fallbackModels: ["gemini-fallback-one", "gemini-fallback-two", "gemini-last-resort"],
    request: {},
    attemptsPerModel: 3,
    sleep: async () => { throw new Error("Quota exhaustion must skip retries."); }
  });

  assert.deepEqual(attempted, [
    "gemini-primary",
    "gemini-fallback-one",
    "gemini-fallback-two",
    "gemini-last-resort"
  ]);
  assert.equal(result.model, "gemini-last-resort");
  assert.equal(result.response.text, "last-resort answer");
});

test("uses the secondary provider after all Gemini models exhaust their quota", async () => {
  const calls = [];
  const quotaError = new Error('ApiError: {"error":{"code":429,"message":"You exceeded your current quota","status":"RESOURCE_EXHAUSTED"}}');
  const result = await generateWithProviderFallback({
    generateContent: async ({ model }) => {
      calls.push(model);
      throw quotaError;
    },
    primaryModel: "gemini-main",
    fallbackModels: ["gemini-backup"],
    request: { contents: [{ role: "user", parts: [{ text: "hello" }] }] },
    attemptsPerModel: 3,
    sleep: async () => { throw new Error("Quota exhaustion must skip retries."); },
    fallbackProvider: async ({ error, request }) => {
      assert.equal(error, quotaError);
      assert.equal(request.contents[0].parts[0].text, "hello");
      return { provider: "Groq", response: { text: "Groq answer" } };
    }
  });
  assert.deepEqual(calls, ["gemini-main", "gemini-backup"]);
  assert.equal(result.provider, "Groq");
  assert.equal(result.response.text, "Groq answer");
});

test("does not call the secondary provider for permanent Gemini request errors", async () => {
  let backupCalls = 0;
  const error = Object.assign(new Error("invalid request"), { status: 400 });
  await assert.rejects(() => generateWithProviderFallback({
    generateContent: async () => { throw error; },
    primaryModel: "gemini-main",
    fallbackModels: ["gemini-backup"],
    request: {},
    fallbackProvider: async () => { backupCalls += 1; }
  }), received => received === error);
  assert.equal(backupCalls, 0);
});

test("uses the secondary provider when a Gemini model is missing or unavailable", async () => {
  let backupCalls = 0;
  const error = Object.assign(new Error("model not found"), { status: 404 });
  const result = await generateWithProviderFallback({
    generateContent: async () => { throw error; },
    primaryModel: "retired-model",
    fallbackModels: [],
    request: {},
    fallbackProvider: async () => { backupCalls += 1; return { provider: "Groq" }; }
  });
  assert.equal(backupCalls, 1);
  assert.equal(result.provider, "Groq");
});


test("fails over to the secondary provider when Gemini never settles", async () => {
  let backupCalls = 0;
  const result = await generateWithProviderFallback({
    generateContent: () => new Promise(() => {}),
    primaryModel: "gemini-main",
    fallbackModels: ["gemini-backup"],
    request: {},
    geminiTimeoutMs: 10,
    fallbackProvider: async ({ error }) => {
      backupCalls += 1;
      assert.equal(error.status, 504);
      assert.match(error.message, /timed out/i);
      return { provider: "Groq", response: { text: "Groq answered" } };
    }
  });

  assert.equal(backupCalls, 1);
  assert.equal(result.provider, "Groq");
  assert.equal(result.response.text, "Groq answered");
});

test("clears the Gemini timeout after a successful response", async () => {
  const result = await generateWithProviderFallback({
    generateContent: async () => ({ text: "Gemini answered" }),
    primaryModel: "gemini-main",
    fallbackModels: [],
    request: {},
    geminiTimeoutMs: 100,
    fallbackProvider: async () => {
      throw new Error("Fallback must not run after Gemini succeeds.");
    }
  });

  assert.equal(result.response.text, "Gemini answered");
});

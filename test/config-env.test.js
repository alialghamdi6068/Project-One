import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

function loadConfig(extraEnv = {}) {
  const script = 'import config from "./config.js"; console.log(JSON.stringify(config));';
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, ...extraEnv }
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout.trim());
}

test("startup environment variables override private config defaults", () => {
  const config = loadConfig({
    ASTRO_DISCORD_TOKEN: "discord-token",
    ASTRO_DISCORD_CLIENT_ID: "123456789",
    ASTRO_GEMINI_API_KEY: "gemini-secret",
    ASTRO_GEMINI_MODEL: "gemini-custom",
    ASTRO_GEMINI_FALLBACK_MODELS: "model-a, model-b",
    ASTRO_OLLAMA_ENABLED: "false",
    ASTRO_OLLAMA_BASE_URL: "http://ollama:11434",
    ASTRO_OLLAMA_MODEL: "qwen-custom",
    ASTRO_OLLAMA_TIMEOUT_MS: "45000",
    ASTRO_PRESENCE_ENABLED: "false",
    ASTRO_PRESENCE_STATUS: "online",
    ASTRO_PRESENCE_TYPE: "Playing",
    ASTRO_PRESENCE_TEXT: "Testing",
    ASTRO_BEHAVIOR_MAX_HISTORY_MESSAGES: "8",
    ASTRO_BEHAVIOR_AI_RATE_LIMIT_WINDOW_MS: "60000",
    ASTRO_BEHAVIOR_AI_RATE_LIMIT_MAX_REQUESTS: "9",
    ASTRO_BEHAVIOR_OWNER_REPORTS: "false"
  });

  assert.equal(config.discord.token, "discord-token");
  assert.equal(config.discord.clientId, "123456789");
  assert.equal(config.gemini.apiKey, "gemini-secret");
  assert.equal(config.gemini.model, "gemini-custom");
  assert.deepEqual(config.gemini.fallbackModels, ["model-a", "model-b"]);
  assert.equal(config.ollama.enabled, false);
  assert.equal(config.ollama.baseUrl, "http://ollama:11434");
  assert.equal(config.ollama.model, "qwen-custom");
  assert.equal(config.ollama.timeoutMs, 45000);
  assert.equal(config.presence.enabled, false);
  assert.equal(config.presence.status, "online");
  assert.equal(config.presence.type, "Playing");
  assert.equal(config.presence.text, "Testing");
  assert.equal(config.behavior.maxHistoryMessages, 8);
  assert.equal(config.behavior.aiRateLimitWindowMs, 60000);
  assert.equal(config.behavior.aiRateLimitMaxRequests, 9);
  assert.equal(config.behavior.ownerReports, false);
  assert.equal(config.discord.ownerId, "1293157778030071920");
});

test("unset startup variables keep the existing defaults", () => {
  const env = Object.fromEntries(Object.keys(process.env)
    .filter(key => key.startsWith("ASTRO_"))
    .map(key => [key, ""]));
  const config = loadConfig(env);
  assert.equal(config.ollama.enabled, true);
  assert.equal(config.ollama.model, "qwen2.5:3b");
  assert.equal(config.behavior.maxHistoryMessages, 12);
});

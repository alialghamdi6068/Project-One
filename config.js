import exampleConfig from "./config.example.js";
import { mergeGeminiFallbackModels } from "./src/ai-resilience.js";

let localConfig = {};
try {
  localConfig = (await import("./config.local.js")).default ?? {};
} catch (error) {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
}

function mergeConfig(base, override) {
  const merged = { ...base };
  for (const [key, value] of Object.entries(override ?? {})) {
    if (value && typeof value === "object" && !Array.isArray(value) &&
        base[key] && typeof base[key] === "object" && !Array.isArray(base[key])) {
      merged[key] = mergeConfig(base[key], value);
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

function applyEnvironmentConfig(config, env = process.env) {
  const stringVariables = {
    ASTRO_DISCORD_TOKEN: ["discord", "token"],
    ASTRO_DISCORD_CLIENT_ID: ["discord", "clientId"],
    ASTRO_GEMINI_API_KEY: ["gemini", "apiKey"],
    ASTRO_GROQ_API_KEY: ["groq", "apiKey"],
    ASTRO_GROQ_MODEL: ["groq", "model"],
    ASTRO_GITHUB_TOKEN: ["github", "token"],
    ASTRO_LOCAL_MODEL_URL: ["localModel", "baseUrl"],
    ASTRO_LOCAL_MODEL_NAME: ["localModel", "model"],
    ASTRO_LOCAL_MODEL_API_KEY: ["localModel", "apiKey"],
    ASTRO_LOCAL_MODEL_TEMPERATURE: ["localModel", "temperature"],
    ASTRO_GEMINI_MODEL: ["gemini", "model"],
    ASTRO_PRESENCE_STATUS: ["presence", "status"],
    ASTRO_PRESENCE_TYPE: ["presence", "type"],
    ASTRO_PRESENCE_TEXT: ["presence", "text"]
  };

  for (const [variable, [section, key]] of Object.entries(stringVariables)) {
    const value = env[variable];
    if (typeof value === "string" && value.trim()) config[section][key] = value.trim();
  }

  const booleanVariables = {
    ASTRO_PRESENCE_ENABLED: ["presence", "enabled"],
    ASTRO_BEHAVIOR_OWNER_REPORTS: ["behavior", "ownerReports"],
    ASTRO_LOCAL_MODEL_ENABLED: ["localModel", "enabled"]
  };
  for (const [variable, [section, key]] of Object.entries(booleanVariables)) {
    const value = env[variable];
    if (typeof value !== "string" || !value.trim()) continue;
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) config[section][key] = true;
    else if (["false", "0", "no", "off"].includes(normalized)) config[section][key] = false;
  }

  const numberVariables = {
    ASTRO_BEHAVIOR_MAX_HISTORY_MESSAGES: ["behavior", "maxHistoryMessages"],
    ASTRO_BEHAVIOR_AI_RATE_LIMIT_WINDOW_MS: ["behavior", "aiRateLimitWindowMs"],
    ASTRO_BEHAVIOR_AI_RATE_LIMIT_MAX_REQUESTS: ["behavior", "aiRateLimitMaxRequests"],
    ASTRO_LOCAL_MODEL_TIMEOUT_MS: ["localModel", "timeoutMs"],
    ASTRO_LOCAL_MODEL_MAX_TOKENS: ["localModel", "maxTokens"],
    ASTRO_LOCAL_MODEL_MAX_PROMPT_CHARS: ["localModel", "maxPromptChars"]
  };
  for (const [variable, [section, key]] of Object.entries(numberVariables)) {
    const value = env[variable];
    if (typeof value !== "string" || !value.trim()) continue;
    const parsed = Number(value);
    if (Number.isFinite(parsed)) config[section][key] = parsed;
  }

  const fallbackModels = env.ASTRO_GEMINI_FALLBACK_MODELS;
  if (typeof fallbackModels === "string" && fallbackModels.trim()) {
    config.gemini.fallbackModels = fallbackModels.split(",").map(model => model.trim()).filter(Boolean);
  }

  // This identity is intentionally fixed to the verified ASTRO owner.
  config.discord.ownerId = "1293157778030071920";
  return config;
}

const config = applyEnvironmentConfig(mergeConfig(exampleConfig, localConfig));

// Keep the known application ID as the default when an older local config
// still contains the untouched example placeholder.
if (!config.discord.clientId || config.discord.clientId === "PUT_DISCORD_APPLICATION_ID_HERE") {
  config.discord.clientId = "1582784681580044420";
}

// Gemini 2.5 Flash was retired from the Developer API in December 2026.
// Migrate older local config files automatically so existing hosts keep working.
if (["gemini-2.5-flash", "gemini-2.5-flash-lite"].includes(config.gemini.model)) {
  config.gemini.model = exampleConfig.gemini.model;
}

const recommendedFallbackModels = [
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite"
];
const hasExplicitFallbackEnvironment = typeof process.env.ASTRO_GEMINI_FALLBACK_MODELS === "string" &&
  process.env.ASTRO_GEMINI_FALLBACK_MODELS.trim().length > 0;
config.gemini.fallbackModels = mergeGeminiFallbackModels(
  config.gemini.model,
  config.gemini.fallbackModels,
  hasExplicitFallbackEnvironment ? [] : recommendedFallbackModels
);

export default config;

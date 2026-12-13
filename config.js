import exampleConfig from "./config.example.js";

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

const config = mergeConfig(exampleConfig, localConfig);

// Gemini 2.5 Flash was retired from the Developer API in December 2026.
// Migrate older local config files automatically so existing hosts keep working.
if (["gemini-2.5-flash", "gemini-2.5-flash-lite"].includes(config.gemini.model)) {
  config.gemini.model = exampleConfig.gemini.model;
}
if (!Array.isArray(config.gemini.fallbackModels)) {
  config.gemini.fallbackModels = [...exampleConfig.gemini.fallbackModels];
}

export default config;

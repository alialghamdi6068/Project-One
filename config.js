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

export default mergeConfig(exampleConfig, localConfig);

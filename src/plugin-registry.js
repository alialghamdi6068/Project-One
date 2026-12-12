import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const PLUGIN_DIR = path.resolve(process.cwd(), "plugins");
const SAFE_NAME = /^[a-z0-9][a-z0-9_-]{1,47}$/;

export async function loadApprovedPlugins(api, approved = []) {
  fs.mkdirSync(PLUGIN_DIR, { recursive: true });
  const enabled = new Set(approved);
  const loaded = [];
  for (const name of enabled) {
    if (!SAFE_NAME.test(name)) continue;
    const entry = path.join(PLUGIN_DIR, name, "index.js");
    if (!fs.existsSync(entry)) continue;
    const real = fs.realpathSync(entry);
    if (!real.startsWith(PLUGIN_DIR + path.sep)) continue;
    const module = await import(pathToFileURL(real).href + "?v=" + fs.statSync(real).mtimeMs);
    if (typeof module.register !== "function") continue;
    await module.register(Object.freeze(api));
    loaded.push(name);
  }
  return loaded;
}

export function validatePluginName(name) {
  return SAFE_NAME.test(String(name ?? ""));
}

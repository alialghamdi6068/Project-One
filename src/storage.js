import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function recoverFromBackup(file) {
  const dataDir = path.dirname(path.resolve(file));
  const backupRoot = path.join(dataDir, "backups");
  let entries = [];
  try {
    entries = fs.readdirSync(backupRoot, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && entry.name !== "recovery")
      .map(entry => entry.name)
      .sort()
      .reverse();
  } catch {
    return null;
  }

  for (const entry of entries) {
    const backupFile = path.join(backupRoot, entry, path.basename(file));
    try {
      const value = JSON.parse(fs.readFileSync(backupFile, "utf8"));
      if (!isRecord(value)) continue;
      const recoveryDir = path.join(backupRoot, "recovery");
      fs.mkdirSync(recoveryDir, { recursive: true });
      const original = path.resolve(file);
      if (fs.existsSync(original)) {
        const preserved = path.join(recoveryDir, path.basename(file) + "." + Date.now() + ".corrupt");
        fs.copyFileSync(original, preserved, fs.constants.COPYFILE_EXCL);
      }
      saveJson(original, value);
      console.warn("[ASTRO STORAGE] Recovered " + path.basename(file) + " from backup " + entry + "; the corrupt original was preserved when possible.");
      return value;
    } catch {
      continue;
    }
  }
  return null;
}

export function readJson(file, fallback = {}) {
  let raw;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return structuredClone(fallback);
    throw new Error(`Could not read data file ${file}: ${error.message}`, { cause: error });
  }

  let value;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    const recovered = recoverFromBackup(file);
    if (recovered) return recovered;
    throw new Error(`Data file ${file} contains invalid JSON. It was not overwritten: ${error.message}`, { cause: error });
  }

  if (!isRecord(value)) {
    const recovered = recoverFromBackup(file);
    if (recovered) return recovered;
    throw new Error(`Data file ${file} must contain a JSON object. It was not overwritten.`);
  }
  return value;
}

export function saveJson(file, value) {
  if (!isRecord(value)) throw new TypeError("JSON store values must be plain objects.");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${randomUUID()}.tmp`;
  try {
    const fd = fs.openSync(temp, "wx", 0o600);
    try {
      fs.writeFileSync(fd, JSON.stringify(value, null, 2), "utf8");
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(temp, file);
  } catch (error) {
    try { fs.unlinkSync(temp); } catch {}
    throw new Error(`Could not safely save data file ${file}: ${error.message}`, { cause: error });
  }
}

const locks = new Map();

export async function withKeyLock(key, task) {
  const previous = locks.get(key) ?? Promise.resolve();
  let release;
  const current = new Promise(resolve => { release = resolve; });
  locks.set(key, current);
  await previous;
  try {
    return await task();
  } finally {
    release();
    if (locks.get(key) === current) locks.delete(key);
  }
}

export { isRecord };

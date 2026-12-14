import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const ROOT = path.resolve(process.cwd());
const ALLOWED_ROOT_FILES = new Set(["README.md", "package.json", "config.example.js"]);
const ALLOWED_DIRS = new Set(["src", "plugins", "data", "test"]);
const DENIED_NAMES = new Set([".git", "node_modules", ".env", "config.js", "config.local.js"]);

function assertSafeRelativePath(input) {
  const value = String(input ?? "").trim().replace(/\\/g, "/");
  if (!value || value.includes("\0") || path.posix.isAbsolute(value)) {
    throw new Error("مسار الملف غير صالح.");
  }
  const parts = value.split("/");
  if (parts.some(part => !part || part === "." || part === ".." || DENIED_NAMES.has(part))) {
    throw new Error("المسار مرفوض أو يحاول الخروج من مجلد المشروع.");
  }
  const first = parts[0];
  if (!(ALLOWED_DIRS.has(first) || (parts.length === 1 && ALLOWED_ROOT_FILES.has(first)))) {
    throw new Error("الوصول مسموح فقط إلى src وplugins وdata وtest وملفات README.md وpackage.json وconfig.example.js.");
  }
  return parts.join(path.sep);
}

function resolveProjectPath(relativePath, { mustExist = false } = {}) {
  const safe = assertSafeRelativePath(relativePath);
  const full = path.resolve(ROOT, safe);
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) {
    throw new Error("المسار خارج مجلد المشروع.");
  }
  let cursor = full;
  while (cursor !== ROOT) {
    try {
      const stat = fs.lstatSync(cursor);
      if (stat.isSymbolicLink()) throw new Error("الروابط الرمزية غير مسموحة.");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    cursor = path.dirname(cursor);
  }
  if (mustExist && !fs.existsSync(full)) throw new Error("الملف غير موجود.");
  return full;
}

export function listProjectFiles(relativeDir = "") {
  const base = relativeDir ? resolveProjectPath(relativeDir, { mustExist: true }) : ROOT;
  const stat = fs.statSync(base);
  if (!stat.isDirectory()) throw new Error("المسار المحدد مو مجلد.");
  const entries = fs.readdirSync(base, { withFileTypes: true });
  return entries
    .filter(entry => !DENIED_NAMES.has(entry.name) && !entry.name.startsWith("."))
    .map(entry => ({ name: entry.name, type: entry.isDirectory() ? "directory" : "file" }))
    .slice(0, 200);
}

export function readProjectFile(relativePath, maxBytes = 60000) {
  const full = resolveProjectPath(relativePath, { mustExist: true });
  const stat = fs.statSync(full);
  if (!stat.isFile()) throw new Error("المسار مو ملف.");
  if (stat.size > maxBytes) throw new Error("الملف كبير؛ اطلب جزءاً محدداً منه.");
  return fs.readFileSync(full, "utf8");
}

function backupPath(fullPath) {
  const relative = path.relative(ROOT, fullPath);
  const persistentDataDir = path.resolve(process.env.ASTRO_DATA_DIR || path.join(ROOT, "data"));
  const destination = path.join(persistentDataDir, "file-backups", Date.now() + "-" + randomUUID(), relative);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  return destination;
}

export function writeProjectFile(relativePath, content) {
  const full = resolveProjectPath(relativePath);
  const parent = path.dirname(full);
  fs.mkdirSync(parent, { recursive: true });
  if (fs.existsSync(full)) {
    if (!fs.statSync(full).isFile()) throw new Error("ما أقدر أستبدل مجلد بملف.");
    const backup = backupPath(full);
    fs.copyFileSync(full, backup, fs.constants.COPYFILE_EXCL);
  }
  const temp = full + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(temp, String(content), { encoding: "utf8", flag: "wx", mode: 0o600 });
    fs.renameSync(temp, full);
  } catch (error) {
    try { fs.unlinkSync(temp); } catch {}
    throw error;
  }
  return { path: relativePath, bytes: Buffer.byteLength(String(content)), backedUp: true };
}

export function quarantineProjectFile(relativePath) {
  const full = resolveProjectPath(relativePath, { mustExist: true });
  if (!fs.statSync(full).isFile()) throw new Error("الحذف مسموح للملفات فقط، مو للمجلدات.");
  const destination = backupPath(full);
  fs.renameSync(full, destination);
  return { path: relativePath, backup: path.relative(ROOT, destination) };
}

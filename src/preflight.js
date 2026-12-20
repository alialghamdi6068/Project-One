import fs from "node:fs";
import path from "node:path";
import { parse } from "@babel/parser";

const OWNER_ID = "1293157778030071920";
const SKIP = new Set(["node_modules", ".git", ".venv", ".tmp", ".pip-cache", "checkpoints", "data", "backups", "coverage", "dist", "build"]);
const REQUIRED = ["package.json", "config.js", "src/index.js", "src/commands.js"];
const issues = [];

function add(severity, file, message, line = null) {
  issues.push({ severity, file, message, line });
}

function resolveRelativeImports(ast, absolute, relative) {
  const imports = [];
  const visit = node => {
    if (!node || typeof node !== "object") return;
    if ((node.type === "ImportDeclaration" ||
         node.type === "ExportNamedDeclaration" ||
         node.type === "ExportAllDeclaration") &&
        node.source?.type === "StringLiteral") {
      imports.push(node.source.value);
    } else if (node.type === "ImportExpression" && node.source?.type === "StringLiteral") {
      imports.push(node.source.value);
    } else if (node.type === "CallExpression" &&
        (node.callee?.type === "Import" ||
         (node.callee?.type === "Identifier" && node.callee.name === "require")) &&
        node.arguments?.[0]?.type === "StringLiteral") {
      imports.push(node.arguments[0].value);
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === "object") visit(value);
    }
  };
  visit(ast);

  for (const specifier of imports) {
    if (!specifier.startsWith("./") && !specifier.startsWith("../")) continue;
    if (["./config.local.js", "../config.local.js"].includes(specifier) &&
        !fs.existsSync(path.resolve(path.dirname(absolute), specifier))) continue;
    const target = path.resolve(path.dirname(absolute), specifier);
    const candidates = [target, target + ".js", target + ".mjs", target + ".cjs",
      target + ".json", path.join(target, "index.js")];
    if (!candidates.some(candidate => fs.existsSync(candidate))) {
      add("error", relative, "Unresolved relative import: " + specifier);
    }
  }
}
function scanDirectory(directory, root) {
  let entries = [];
  try { entries = fs.readdirSync(directory, { withFileTypes: true }); }
  catch (error) {
    add("warning", path.relative(root, directory) || ".", "Could not inspect directory: " + error.message);
    return;
  }
  for (const entry of entries) {
    if (SKIP.has(entry.name) || entry.name === "config.local.js" || entry.name.startsWith(".env") || entry.isSymbolicLink()) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      scanDirectory(absolute, root);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
    const relative = path.relative(root, absolute).replace(/\\/g, "/");
    try {
      const source = fs.readFileSync(absolute, "utf8");
      const ast = parse(source, { sourceType: "unambiguous", plugins: ["jsx"] });
      resolveRelativeImports(ast, absolute, relative);
    } catch (error) {
      add("error", relative, "JavaScript syntax error: " + String(error.message || error).split("\n")[0], error.loc?.line ?? null);
    }
  }
}

function restoreDataBackup(file) {
  const dataRoot = path.dirname(file);
  const backupRoot = path.join(dataRoot, "backups");
  let snapshots = [];
  try {
    snapshots = fs.readdirSync(backupRoot, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && entry.name !== "recovery")
      .map(entry => entry.name)
      .sort()
      .reverse();
  } catch { return null; }

  for (const snapshot of snapshots) {
    const backupFile = path.join(backupRoot, snapshot, path.basename(file));
    try {
      const value = JSON.parse(fs.readFileSync(backupFile, "utf8"));
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const recoveryDir = path.join(backupRoot, "recovery");
      fs.mkdirSync(recoveryDir, { recursive: true });
      fs.copyFileSync(file, path.join(recoveryDir, path.basename(file) + "." + Date.now() + ".corrupt"));
      const temporary = file + "." + process.pid + ".restore.tmp";
      fs.copyFileSync(backupFile, temporary);
      fs.renameSync(temporary, file);
      return snapshot;
    } catch {
      continue;
    }
  }
  return null;
}

function scanData(root) {
  const directory = path.join(root, "data");
  if (!fs.existsSync(directory)) return;
  const visit = current => {
    let entries = [];
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (entry.name === "backups" || entry.name.startsWith(".") || entry.isSymbolicLink()) continue;
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) visit(absolute);
      else if (entry.isFile() && entry.name.endsWith(".json")) {
        const relative = path.relative(root, absolute).replace(/\\/g, "/");
        try {
          const value = JSON.parse(fs.readFileSync(absolute, "utf8"));
          if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a JSON object.");
        } catch (error) {
          const restoredFrom = restoreDataBackup(absolute);
          if (restoredFrom) add("warning", relative, "Invalid JSON was restored from backup " + restoredFrom + "; the damaged copy was preserved.");
          else add("error", relative, "Persistent JSON data is invalid and no valid backup was found: " + error.message);
        }
      }
    }
  };
  visit(directory);
}

async function notifyOwner(token, report) {
  if (!token || token === "PUT_DISCORD_BOT_TOKEN_HERE") return false;
  try {
    const headers = { authorization: "Bot " + token, "content-type": "application/json" };
    const channelResponse = await fetch("https://discord.com/api/v10/users/@me/channels", {
      method: "POST", headers, body: JSON.stringify({ recipient_id: OWNER_ID }), signal: AbortSignal.timeout(8000)
    });
    if (!channelResponse.ok) throw new Error("Discord DM channel request failed with HTTP " + channelResponse.status);
    const channel = await channelResponse.json();
    const messageResponse = await fetch("https://discord.com/api/v10/channels/" + channel.id + "/messages", {
      method: "POST", headers,
      body: JSON.stringify({ content: "```text\n" + report.slice(0, 1870) + "\n```", allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(8000)
    });
    if (!messageResponse.ok) throw new Error("Discord DM send failed with HTTP " + messageResponse.status);
    return true;
  } catch (error) {
    console.error("[ASTRO PREFLIGHT] Could not DM the owner:", error.message);
    return false;
  }
}

const root = process.cwd();
for (const file of REQUIRED) {
  if (!fs.existsSync(path.join(root, file))) add("error", file, "Required project file is missing.");
}

let packageJson = {};
try { packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")); }
catch (error) { add("error", "package.json", "Invalid package.json: " + error.message); }

scanDirectory(root, root);
scanData(root);

const errors = issues.filter(issue => issue.severity === "error");
const warnings = issues.filter(issue => issue.severity === "warning");
const lines = [
  "ASTRO PRE-START CODE CHECK",
  "Time: " + new Date().toISOString(),
  "Errors: " + errors.length + " | Warnings: " + warnings.length,
  "",
  ...(issues.length ? issues.slice(0, 28).map(issue =>
    "[" + issue.severity.toUpperCase() + "] " + issue.file + (issue.line ? ":" + issue.line : "") + "\n" + issue.message
  ) : ["No syntax, import, required-file, or persistent JSON errors were detected."])
];
if (issues.length > 28) lines.push("Additional issues omitted: " + (issues.length - 28));
const report = lines.join("\n");
console.info("[ASTRO PREFLIGHT] " + errors.length + " error(s), " + warnings.length + " warning(s).");
if (issues.length) {
  for (const issue of issues) {
    console.error("[ASTRO PREFLIGHT] [" + issue.severity.toUpperCase() + "] " + issue.file + (issue.line ? ":" + issue.line : "") + " — " + issue.message);
  }
}

let token = process.env.ASTRO_DISCORD_TOKEN || process.env.DISCORD_TOKEN || "";
try {
  const configModule = await import("../config.js");
  token = configModule.default?.discord?.token || token;
} catch (error) {
  try {
    const localConfig = await import("../config.local.js");
    token = localConfig.default?.discord?.token || token;
  } catch {}
  if (!token) console.error("[ASTRO PREFLIGHT] Could not load Discord configuration:", error.message);
}

if (issues.length) await notifyOwner(token, report);
if (errors.length) {
  console.error("[ASTRO PREFLIGHT] Startup blocked because project errors were found.");
  process.exitCode = 1;
} else {
  console.info("[ASTRO PREFLIGHT] Startup may continue.");
}

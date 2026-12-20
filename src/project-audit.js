import fs from "node:fs";
import path from "node:path";
import { parse } from "@babel/parser";

const SKIP = new Set(["node_modules", ".git", "data", "astro-data", "coverage", "dist", "build"]);
const REQUIRED = ["package.json", "config.example.js", "src/index.js", "src/commands.js", "src/training.js"];
const SOURCE_DIRS = ["src", "plugins", "test"];
const ROOT_SOURCE_FILES = new Set(["README.md", "package.json", "config.example.js"]);

export function auditProject(root = process.cwd()) {
  const issues = [];
  const add = (severity, file, message, line = null) => issues.push({ severity, file, message, line });
  for (const relative of REQUIRED) {
    if (!fs.existsSync(path.join(root, relative))) add("error", relative, "Required project file is missing.");
  }

  const packagePath = path.join(root, "package.json");
  let packageJson = {};
  try {
    packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
  } catch (error) {
    add("error", "package.json", "Invalid package.json: " + error.message);
  }

  const visit = directory => {
    let entries = [];
    try { entries = fs.readdirSync(directory, { withFileTypes: true }); }
    catch (error) {
      add("warning", path.relative(root, directory) || ".", "Could not inspect directory: " + error.message);
      return;
    }
    for (const entry of entries) {
      if (SKIP.has(entry.name) || entry.name === "config.local.js" || entry.name.startsWith(".env") || entry.isSymbolicLink()) continue;
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) { visit(absolute); continue; }
      if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
      const relative = path.relative(root, absolute).replace(/\\/g, "/");
      try {
        const source = fs.readFileSync(absolute, "utf8");
        parse(source, { sourceType: "unambiguous", plugins: ["jsx"] });
        const importPatterns = [
          /\bfrom\s*["'](\.{1,2}\/[^"']+)["']/g,
          /\bimport\s*["'](\.{1,2}\/[^"']+)["']/g,
          /\bimport\s*\(\s*["'](\.{1,2}\/[^"']+)["']/g,
          /\brequire\s*\(\s*["'](\.{1,2}\/[^"']+)["']/g
        ];
        for (const pattern of importPatterns) {
          for (const match of source.matchAll(pattern)) {
            const specifier = match[1];
            if (["./config.local.js", "../config.local.js"].includes(specifier) && !fs.existsSync(path.resolve(path.dirname(absolute), specifier))) continue;
            const target = path.resolve(path.dirname(absolute), specifier);
            const candidates = [target, target + ".js", target + ".mjs", target + ".cjs", target + ".json", path.join(target, "index.js")];
            if (!candidates.some(candidate => fs.existsSync(candidate))) {
              add("error", relative, "Unresolved relative import: " + specifier);
            }
          }
        }
      } catch (error) {
        add("error", relative, "JavaScript syntax error: " + String(error.message || error).split("\n")[0], error.loc?.line ?? null);
      }
    }
  };
  visit(root);

  const dataRoot = path.join(root, "data");
  const inspectData = directory => {
    let entries = [];
    try { entries = fs.readdirSync(directory, { withFileTypes: true }); }
    catch (error) {
      add("warning", path.relative(root, directory) || "data", "Could not inspect persistent data: " + error.message);
      return;
    }
    for (const entry of entries) {
      if (entry.name === "backups" || entry.name.startsWith("." ) || entry.isSymbolicLink()) continue;
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) inspectData(absolute);
      else if (entry.isFile() && entry.name.endsWith(".json")) {
        const relative = path.relative(root, absolute).replace(/\\/g, "/");
        try { JSON.parse(fs.readFileSync(absolute, "utf8")); }
        catch (error) { add("error", relative, "Persistent JSON data is invalid; it was not modified: " + error.message); }
      }
    }
  };
  if (fs.existsSync(dataRoot)) inspectData(dataRoot);

  if (!packageJson.scripts?.start) add("warning", "package.json", "Missing npm start script.");
  if (!packageJson.scripts?.test) add("warning", "package.json", "Missing npm test script.");
  if (!packageJson.scripts?.check) add("warning", "package.json", "Missing npm check script.");

  for (const dependency of ["discord.js", "@google/genai", "@babel/parser"]) {
    if (!packageJson.dependencies?.[dependency] && !packageJson.devDependencies?.[dependency]) {
      add("warning", "package.json", "Expected dependency is not declared: " + dependency);
    }
  }
  const counts = {
    errors: issues.filter(item => item.severity === "error").length,
    warnings: issues.filter(item => item.severity === "warning").length
  };
  return { issues: issues.slice(0, 80), counts, scannedAt: new Date().toISOString() };
}

export function buildAuditContext(root = process.cwd(), options = {}) {
  const maxFiles = Math.max(1, Math.min(60, Number(options.maxFiles) || 32));
  const maxChars = Math.max(8000, Math.min(90000, Number(options.maxChars) || 62000));
  const files = [];
  const skipped = [];
  const addFile = relative => {
    if (files.length >= maxFiles) { skipped.push(relative); return; }
    const absolute = path.join(root, relative);
    try {
      const stat = fs.lstatSync(absolute);
      if (!stat.isFile() || stat.isSymbolicLink()) return;
      const content = fs.readFileSync(absolute, "utf8");
      if (content.includes("\u0000")) return;
      files.push({ path: relative.replace(/\\/g, "/"), content });
    } catch {}
  };

  for (const name of ROOT_SOURCE_FILES) {
    if (fs.existsSync(path.join(root, name))) addFile(name);
  }

  const walk = (relativeDir, depth = 0) => {
    if (depth > 8 || files.length >= maxFiles) return;
    const absoluteDir = path.join(root, relativeDir);
    let entries = [];
    try { entries = fs.readdirSync(absoluteDir, { withFileTypes: true }); }
    catch { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (files.length >= maxFiles) { skipped.push(relativeDir + "/" + entry.name); continue; }
      if (entry.name.startsWith(".") || SKIP.has(entry.name) || entry.name === "config.local.js" || entry.name.startsWith(".env") || entry.isSymbolicLink()) continue;
      const relative = relativeDir + "/" + entry.name;
      if (entry.isDirectory()) walk(relative, depth + 1);
      else if (entry.isFile() && /\.(?:js|md)$/i.test(entry.name)) addFile(relative);
    }
  };
  for (const directory of SOURCE_DIRS) {
    if (fs.existsSync(path.join(root, directory))) walk(directory);
  }

  let remaining = maxChars;
  const sections = [];
  for (const file of files) {
    if (remaining <= 0) { skipped.push(file.path); continue; }
    const numbered = file.content.split("\n").map((line, index) => String(index + 1).padStart(4, " ") + " | " + line).join("\n");
    const header = "\n\n===== SOURCE FILE: " + file.path + " =====\n";
    const allowance = Math.max(0, remaining - header.length - 80);
    if (!allowance) { skipped.push(file.path); continue; }
    const body = numbered.length > allowance ? numbered.slice(0, allowance) + "\n[FILE TRUNCATED FOR CONTEXT LIMIT]" : numbered;
    const section = header + body;
    sections.push(section);
    remaining -= section.length;
    if (numbered.length > allowance) skipped.push(file.path + " (truncated)");
  }

  return [
    "[OWNER PROJECT SOURCE REVIEW]",
    "The following are actual files read from the running project. Line numbers are included. Files under data/, astro-data/, node_modules/, .git/, and local secret config files are excluded.",
    "Files included: " + sections.length + ". Files omitted or truncated: " + skipped.length + ".",
    ...sections,
    skipped.length ? "\n\n[NOT INCLUDED OR TRUNCATED]\n" + skipped.slice(0, 40).join("\n") : "",
    "\n[END OWNER PROJECT SOURCE REVIEW]"
  ].join("");
}

export function formatAuditReport(report) {
  const lines = [
    "ASTRO Project Diagnostics",
    "Scanned: " + report.scannedAt,
    "Errors: " + report.counts.errors + " | Warnings: " + report.counts.warnings,
    ""
  ];
  if (!report.issues.length) lines.push("No project file issues were detected by the static audit.");
  else {
    for (const item of report.issues) {
      lines.push("[" + item.severity.toUpperCase() + "] " + item.file +
        (item.line ? ":" + item.line : "") + " — " + item.message);
    }
  }
  lines.push("", "Scope: project JavaScript syntax, required files, and selected dependencies. Secrets and local config files are intentionally excluded.");
  return lines.join("\n").slice(0, 1800);
}

import fs from "node:fs";
import path from "node:path";
import { parse } from "@babel/parser";

const SKIP = new Set(["node_modules", ".git", "data", "coverage", "dist", "build"]);
const REQUIRED = ["package.json", "config.example.js", "src/index.js", "src/commands.js", "src/training.js"];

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
      if (SKIP.has(entry.name) || entry.name === "config.local.js" || entry.name.startsWith(".env")) continue;
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) { visit(absolute); continue; }
      if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
      const relative = path.relative(root, absolute).replace(/\\/g, "/");
      try {
        const source = fs.readFileSync(absolute, "utf8");
        parse(source, { sourceType: "unambiguous", plugins: ["jsx"] });
      } catch (error) {
        add("error", relative, "JavaScript syntax error: " + String(error.message || error).split("\n")[0], error.loc?.line ?? null);
      }
    }
  };
  visit(root);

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

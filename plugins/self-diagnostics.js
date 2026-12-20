import os from "node:os";
import fs from "node:fs/promises";
import path from "node:path";
import config from "../config.js";
import { auditProject } from "../src/project-audit.js";

const OWNER_ID = "1293157778030071920";
const MAX_MESSAGE = 1850;
const REPORT_COOLDOWN_MS = 60_000;

function redact(value) {
  return String(value ?? "")
    .replace(/(discord(?:app)?\.com\/api\/webhooks\/\d+\/)[^\s"'<>]+/gi, "$1[REDACTED]")
    .replace(/\b(mfa\.[\w-]{20,}|[\w-]{23,}\.[\w-]{6,}\.[\w-]{20,})\b/g, "[DISCORD_TOKEN_REDACTED]")
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/((?:api[_-]?key|token|secret|password)\s*[:=]\s*)["']?[^\s"';,]+/gi, "$1[REDACTED]");
}

function shorten(value, limit = 900) {
  const text = redact(value);
  return text.length > limit ? text.slice(0, limit) + "\n…[truncated]" : text;
}

function formatIssue(issue) {
  return [
    "[" + String(issue.severity).toUpperCase() + "] " + issue.file +
      (issue.line ? ":" + issue.line : ""),
    issue.message
  ].join("\n");
}

export default {
  name: "self-diagnostics",
  version: "1.0.0",
  description: "Startup code audit and private owner error reports",

  async setup(api) {
    let client = null;
    const recent = new Map();
    let fatalInProgress = false;

    async function writeStructuredLog(title, body) {
      const dataRoot = path.resolve(process.env.ASTRO_DATA_DIR || path.join(process.cwd(), "data"));
      const logDir = path.join(dataRoot, "logs");
      const logFile = path.join(logDir, "diagnostics.jsonl");
      await fs.mkdir(logDir, { recursive: true });
      try {
        const stat = await fs.stat(logFile);
        if (stat.size > 5 * 1024 * 1024) {
          for (let index = 4; index >= 1; index--) {
            const source = logFile + "." + index;
            const target = logFile + "." + (index + 1);
            try { await fs.rename(source, target); } catch {}
          }
          await fs.rename(logFile, logFile + ".1");
        }
      } catch {}
      const entry = {
        timestamp: new Date().toISOString(),
        level: /error|failed|exception|unavailable/i.test(title) ? "error" : "info",
        title: shorten(title, 180),
        details: shorten(body, 3500)
      };
      await fs.appendFile(logFile, JSON.stringify(entry) + "\\n", { encoding: "utf8", mode: 0o600 });
    }

    async function sendOwnerReport(title, body, dedupeKey = title + ":" + body.slice(0, 180)) {
      const now = Date.now();
      const previous = recent.get(dedupeKey) ?? 0;
      if (now - previous < REPORT_COOLDOWN_MS) return;
      recent.set(dedupeKey, now);
      if (recent.size > 200) {
        for (const [key, timestamp] of recent) {
          if (now - timestamp > REPORT_COOLDOWN_MS) recent.delete(key);
        }
      }

      const report = [
        "ASTRO — " + title,
        "Time: " + new Date().toISOString(),
        "Node: " + process.version + " | Platform: " + process.platform + "/" + os.arch(),
        "",
        body
      ].join("\n");
      const safe = shorten(report, MAX_MESSAGE - 20);
      try {
        await writeStructuredLog(title, body);
      } catch (error) {
        api.logger.error("Could not write structured diagnostics log:", redact(error?.message ?? error));
      }
      try {
        const owner = await client.users.fetch(OWNER_ID);
        await owner.send({ content: "```text\n" + safe + "\n```", allowedMentions: { parse: [] } });
      } catch (error) {
        api.logger.error("Could not DM the owner diagnostic report:", redact(error?.message ?? error));
        process.stderr.write("[ASTRO DIAGNOSTICS] Owner DM failed: " + redact(error?.message ?? error) + "\n");
      }
    }

    function describeError(error) {
      if (error instanceof Error) return shorten(error.stack || error.message, 1200);
      if (typeof error === "string") return shorten(error, 1200);
      try { return shorten(JSON.stringify(error), 1200); }
      catch { return "Unserializable error value"; }
    }

    api.on("ready", async readyClient => {
      client = readyClient;
      try {
        const report = auditProject(process.cwd());
        const lines = [
          "Startup source audit finished.",
          "Project: " + path.basename(process.cwd()),
          "Files checked: JavaScript syntax, relative imports, required root files, selected dependencies, and persistent JSON data (backups excluded).",
          "Errors: " + report.counts.errors + " | Warnings: " + report.counts.warnings,
          ""
        ];
        if (config.localModel?.enabled === true) {
          const baseUrl = String(config.localModel.baseUrl || "").trim().replace(/\/+$/, "");
          try {
            const headers = config.localModel.apiKey ? { authorization: "Bearer " + config.localModel.apiKey } : {};
            const response = await fetch(baseUrl + "/models", { headers, signal: AbortSignal.timeout(5000) });
            if (!response.ok) throw new Error("HTTP " + response.status);
            const payload = await response.json();
            const models = Array.isArray(payload?.data) ? payload.data.map(item => item.id).filter(Boolean).slice(0, 8) : [];
            lines.push("Local model endpoint: reachable" + (models.length ? " | models: " + models.join(", ") : "") + ".");
          } catch (error) {
            lines.push("Local model endpoint: unavailable — " + String(error?.message || error).slice(0, 180));
          }
        } else {
          lines.push("Local model endpoint: disabled in config.localModel.enabled.");
        }
        const dataRoot = path.resolve(process.env.ASTRO_DATA_DIR || path.join(process.cwd(), "data"));
        const recoveryDir = path.join(dataRoot, "backups", "recovery");
        try {
          const preserved = (await fs.readdir(recoveryDir)).filter(name => name.endsWith(".corrupt")).slice(-12);
          if (preserved.length) lines.push("Preserved damaged data copies: " + preserved.join(", "));
        } catch {}
        if (report.issues.length) {
          lines.push(...report.issues.slice(0, 24).map(formatIssue));
          if (report.issues.length > 24) lines.push("Additional issues omitted: " + (report.issues.length - 24));
        } else {
          lines.push("No syntax, required-file, or selected dependency problems were detected.");
        }
        await sendOwnerReport(
          report.counts.errors ? "Startup check found errors" : report.counts.warnings ? "Startup check found warnings" : "Startup check passed",
          lines.join("\n"),
          "startup:" + report.scannedAt.slice(0, 10) + ":" + report.counts.errors + ":" + report.counts.warnings
        );
      } catch (error) {
        await sendOwnerReport("Startup diagnostic failed", describeError(error));
      }
    });

    api.on("error", error => {
      void sendOwnerReport("Discord client error", describeError(error), "client-error:" + describeError(error).slice(0, 140));
    });
    api.on("shardError", error => {
      void sendOwnerReport("Discord gateway shard error", describeError(error), "shard-error:" + describeError(error).slice(0, 140));
    });

    process.on("unhandledRejection", reason => {
      void sendOwnerReport("Unhandled promise rejection", describeError(reason), "unhandled-rejection:" + describeError(reason).slice(0, 140));
    });
    process.on("warning", warning => {
      void sendOwnerReport("Node.js runtime warning", describeError(warning), "node-warning:" + describeError(warning).slice(0, 140));
    });
    process.on("uncaughtException", error => {
      if (fatalInProgress) return;
      fatalInProgress = true;
      process.stderr.write("[ASTRO FATAL] " + describeError(error) + "\n");
      const report = sendOwnerReport("Fatal uncaught exception — process will exit", describeError(error), "fatal:" + describeError(error).slice(0, 140));
      const timeout = new Promise(resolve => setTimeout(resolve, 1800));
      void Promise.race([report, timeout]).finally(() => process.exit(1));
    });

    api.logger.info("Startup diagnostics enabled; owner reports are sent by DM.");
  }
};

import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const OWNER_ID = "1293157778030071920";
const INTERVAL_MS = 30 * 60_000;
const RETAIN = 10;
const MAX_FILES = 600;
const MAX_FILE_BYTES = 12 * 1024 * 1024;

async function collectFiles(directory, root = directory, output = []) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === "backups" || entry.name.startsWith(".")) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) await collectFiles(absolute, root, output);
    else if (entry.isFile() && output.length < MAX_FILES) {
      const relative = path.relative(root, absolute);
      const stat = await fs.stat(absolute);
      if (stat.size <= MAX_FILE_BYTES && (entry.name.endsWith(".json") || relative.startsWith("skills" + path.sep))) {
        output.push({ absolute, relative });
      }
    }
  }
  return output;
}

export default {
  name: "data-backups",
  version: "1.0.0",
  description: "Creates rolling backups of ASTRO JSON data and saved skills",

  async setup(api) {
    let client = null;
    let running = false;
    const dataDir = path.resolve(process.env.ASTRO_DATA_DIR || path.join(process.cwd(), "data"));
    const backupRoot = path.join(dataDir, "backups");

    async function backup() {
      if (running) return;
      running = true;
      try {
        await fs.mkdir(backupRoot, { recursive: true });
        const files = await collectFiles(dataDir);
        if (!files.length) {
          api.logger.info("Backup skipped: no persistent data files exist yet.");
          return;
        }
        const stamp = new Date().toISOString().replace(/[:.]/g, "-");
        const destination = path.join(backupRoot, stamp + "-" + randomUUID().slice(0, 8));
        await fs.mkdir(destination, { recursive: true });
        let copied = 0;
        for (const file of files) {
          const target = path.join(destination, file.relative);
          await fs.mkdir(path.dirname(target), { recursive: true });
          await fs.copyFile(file.absolute, target);
          copied++;
        }
        await fs.writeFile(path.join(destination, "backup-manifest.json"), JSON.stringify({
          createdAt: new Date().toISOString(),
          files: copied,
          source: path.basename(dataDir)
        }, null, 2), { flag: "wx", mode: 0o600 });

        const entries = (await fs.readdir(backupRoot, { withFileTypes: true }))
          .filter(entry => entry.isDirectory())
          .map(entry => entry.name)
          .sort()
          .reverse();
        for (const old of entries.slice(RETAIN)) {
          await fs.rm(path.join(backupRoot, old), { recursive: true, force: true });
        }
        api.logger.info("Created data backup: " + path.basename(destination) + " (" + copied + " files).");
      } catch (error) {
        api.logger.error("Data backup failed:", error);
        try {
          const owner = client && await client.users.fetch(OWNER_ID);
          await owner?.send({
            content: "ASTRO DATA BACKUP FAILED\n" + String(error?.stack || error).slice(0, 1600),
            allowedMentions: { parse: [] }
          });
        } catch (deliveryError) {
          api.logger.error("Backup failure report could not be delivered:", deliveryError?.message ?? deliveryError);
        }
      } finally {
        running = false;
      }
    }

    api.on("ready", readyClient => {
      client = readyClient;
      void backup();
      const timer = setInterval(() => void backup(), INTERVAL_MS);
      timer.unref?.();
      api.logger.info("Rolling data backups enabled (30-minute interval, 10 retained).");
    });
  }
};

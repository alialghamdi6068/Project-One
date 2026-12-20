import os from "node:os";

const OWNER_ID = "1293157778030071920";
const INTERVAL_MS = 5 * 60_000;
const ALERT_COOLDOWN_MS = 30 * 60_000;
const RSS_LIMIT = 0.82;
const HEAP_LIMIT = 0.92;
const LOAD_LIMIT = 1.75;

export default {
  name: "runtime-monitor",
  version: "1.0.0",
  description: "Monitors ASTRO process health and privately alerts the owner",

  async setup(api) {
    let client = null;
    let lastAlertAt = 0;

    async function checkRuntime() {
      if (!client?.isReady?.()) return;
      const memory = process.memoryUsage();
      const totalMemory = os.totalmem();
      const cpuCount = Math.max(1, os.cpus().length);
      const load = os.loadavg?.()[0] ?? 0;
      const rssRatio = memory.rss / Math.max(1, totalMemory);
      const heapRatio = memory.heapUsed / Math.max(1, memory.heapTotal);
      const issues = [];
      if (rssRatio >= RSS_LIMIT) issues.push("Process RSS is " + (rssRatio * 100).toFixed(1) + "% of system RAM.");
      if (heapRatio >= HEAP_LIMIT) issues.push("V8 heap usage is " + (heapRatio * 100).toFixed(1) + "% of allocated heap.");
      if (load > cpuCount * LOAD_LIMIT) issues.push("1-minute system load is " + load.toFixed(2) + " across " + cpuCount + " CPU cores.");
      if (!issues.length || Date.now() - lastAlertAt < ALERT_COOLDOWN_MS) return;
      lastAlertAt = Date.now();
      const report = [
        "ASTRO runtime warning",
        "Time: " + new Date().toISOString(),
        "RSS: " + (memory.rss / 1048576).toFixed(1) + " MB",
        "Heap: " + (memory.heapUsed / 1048576).toFixed(1) + " / " + (memory.heapTotal / 1048576).toFixed(1) + " MB",
        "System RAM: " + (os.freemem() / 1048576).toFixed(0) + " MB free / " + (totalMemory / 1048576).toFixed(0) + " MB total",
        "CPU load (1m): " + load.toFixed(2) + " / " + cpuCount + " cores",
        "",
        ...issues
      ].join("\n");
      try {
        const owner = await client.users.fetch(OWNER_ID);
        await owner.send({ content: "ASTRO RUNTIME WARNING\n" + report.slice(0, 1700), allowedMentions: { parse: [] } });
      } catch (error) {
        api.logger.error("Runtime alert could not be delivered:", error?.message ?? error);
      }
    }

    api.on("ready", readyClient => {
      client = readyClient;
      void checkRuntime();
      const timer = setInterval(() => void checkRuntime(), INTERVAL_MS);
      timer.unref?.();
      api.logger.info("Runtime resource monitoring enabled (5-minute interval).");
    });
  }
};

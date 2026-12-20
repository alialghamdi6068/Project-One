import { spawn } from "node:child_process";
import process from "node:process";
import path from "node:path";
import { existsSync } from "node:fs";

const localPython = path.resolve(".venv", "bin", "python");
const python = process.env.ASTRO_PYTHON ||
  (process.platform !== "win32" && existsSync(localPython) ? localPython :
    (process.platform === "win32" ? "python" : "python3"));
const env = {
  ...process.env,
  ASTRO_LLM_HOST: process.env.ASTRO_LLM_HOST || "127.0.0.1",
  ASTRO_LLM_PORT: process.env.ASTRO_LLM_PORT || "8090",
  ASTRO_LLM_CHECKPOINT: process.env.ASTRO_LLM_CHECKPOINT || "checkpoints/astro-small.pt",
  OMP_NUM_THREADS: process.env.OMP_NUM_THREADS || "4",
  MKL_NUM_THREADS: process.env.MKL_NUM_THREADS || "4",
  OPENBLAS_NUM_THREADS: process.env.OPENBLAS_NUM_THREADS || "4"
};

let shuttingDown = false;
const children = [];
function stop(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(code), 1500).unref();
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));

const llm = spawn(python, ["-m", "astro_llm.server"], { stdio:"inherit", env });
children.push(llm);
llm.on("error", error => {
  console.error("[Astro LLM] Could not start Python server:", error.message);
  console.error("[Astro LLM] The startup command must create .venv and install requirements-astro-llm.txt.");
  stop(1);
});
llm.on("exit", code => {
  if (!shuttingDown) {
    console.error("[Astro LLM] Server stopped unexpectedly.");
    stop(code || 1);
  }
});

const bot = spawn(process.execPath, ["src/preflight.js"], { stdio:"inherit", env });
children.push(bot);
bot.on("error", error => {
  console.error("[Astro] Could not start preflight:", error.message);
  stop(1);
});
bot.on("exit", code => {
  if (shuttingDown) return;
  if (code !== 0) {
    console.error("[Astro] Preflight failed; bot startup cancelled.");
    stop(code || 1);
    return;
  }
  const main = spawn(process.execPath, ["src/index.js"], { stdio:"inherit", env });
  children.push(main);
  main.on("error", error => {
    console.error("[Astro] Could not start Discord bot:", error.message);
    stop(1);
  });
  main.on("exit", mainCode => stop(mainCode || 0));
});

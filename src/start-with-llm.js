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
  OMP_NUM_THREADS: process.env.OMP_NUM_THREADS || "2",
  MKL_NUM_THREADS: process.env.MKL_NUM_THREADS || "2",
  OPENBLAS_NUM_THREADS: process.env.OPENBLAS_NUM_THREADS || "2"
};

let shuttingDown = false;
const children = [];
function stop(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child && !child.killed) child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(code), 1500).unref();
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));

function run(command, args, label) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env });
    children.push(child);
    child.once("error", reject);
    child.once("exit", code => code === 0 ? resolve() : reject(new Error(label + " exited with code " + code)));
  });
}

async function prepareDataset() {
  if (env.ASTRO_AUTO_DOWNLOAD_DATASET === "0") return;
  const datasetPath = path.resolve("datasets/sft/instar.jsonl");
  if (existsSync(datasetPath)) {
    console.log("[Astro Data] Full Arabic dataset already exists; skipping download.");
    return;
  }
  console.log("[Astro Data] First startup: downloading the full InstAr-500k Arabic dataset. This is about 375 MB compressed and may take time.");
  await run(python, ["-m", "astro_llm.download_instar", "--output", datasetPath], "Arabic dataset download");
}

async function start() {
  try {
    await prepareDataset();
    if (shuttingDown) return;
    const llm = spawn(python, ["-m", "astro_llm.server"], { stdio: "inherit", env });
    children.push(llm);
    llm.once("error", error => {
      console.error("[Astro LLM] Could not start Python server:", error.message);
      stop(1);
    });
    llm.once("exit", code => {
      if (!shuttingDown) {
        console.error("[Astro LLM] Server stopped unexpectedly.");
        stop(code || 1);
      }
    });
    await run(process.execPath, ["src/preflight.js"], "Astro preflight");
    if (shuttingDown) return;
    await run(process.execPath, ["src/index.js"], "Discord bot");
    stop(0);
  } catch (error) {
    console.error("[Astro Startup]", error.message);
    stop(1);
  }
}
start();

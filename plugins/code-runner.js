import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

const TIMEOUT_MS = 8000;
const MAX_OUTPUT = 4500;
const IMAGES = Object.freeze({
  python: { image: "python:3.12-alpine", command: ["python", "-I", "-B", "-"] },
  javascript: { image: "node:22-alpine", command: ["node", "--input-type=module", "-"] }
});

function runInDocker(language, source) {
  return new Promise((resolve, reject) => {
    const selected = IMAGES[language];
    if (!selected) return reject(new Error("Unsupported language."));
    const containerName = "astro-code-" + randomUUID();
    const stopContainer = () => {
      const stopper = spawn("docker", ["kill", containerName], { stdio: "ignore", windowsHide: true });
      stopper.on("error", () => {});
      stopper.unref?.();
    };
    const args = [
      "run", "--rm", "--pull=never", "--name", containerName,
      "--network", "none",
      "--memory=256m", "--cpus=0.5", "--pids-limit=32",
      "--read-only",
      "--tmpfs", "/tmp:rw,noexec,nosuid,size=16m",
      "--user", "65534:65534",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--log-driver=none",
      selected.image,
      ...selected.command
    ];
    const child = spawn("docker", args, { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let stdout = "";
    let stderr = "";
    let finished = false;
    const finish = (error, result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(result);
    };
    const timer = setTimeout(() => {
      stopContainer();
      child.kill("SIGKILL");
      finish(null, { timedOut: true, stdout, stderr });
    }, TIMEOUT_MS);
    timer.unref?.();

    child.stdout.on("data", chunk => {
      stdout += chunk.toString("utf8");
      if (stdout.length + stderr.length > MAX_OUTPUT) {
        stopContainer();
        child.kill("SIGKILL");
        finish(null, { outputLimited: true, stdout: stdout.slice(0, MAX_OUTPUT), stderr: stderr.slice(0, MAX_OUTPUT) });
      }
    });
    child.stderr.on("data", chunk => {
      stderr += chunk.toString("utf8");
      if (stdout.length + stderr.length > MAX_OUTPUT) {
        stopContainer();
        child.kill("SIGKILL");
        finish(null, { outputLimited: true, stdout: stdout.slice(0, MAX_OUTPUT), stderr: stderr.slice(0, MAX_OUTPUT) });
      }
    });
    child.once("error", error => finish(new Error(
      error.code === "ENOENT"
        ? "Docker is not installed or is not available in PATH. No code was executed."
        : "Could not start the isolated Docker runner: " + error.message
    )));
    child.once("close", (code, signal) => finish(null, { code, signal, stdout, stderr }));
    child.stdin.on("error", () => {});
    child.stdin.end(source, "utf8");
  });
}

export default {
  name: "code-runner",
  version: "1.0.0",
  description: "Runs short Python or JavaScript snippets in isolated Docker containers",

  async setup(api) {
    api.registerCommand({
      name: "code-run",
      description: "Run Python or JavaScript in a restricted offline container",
      options: [
        {
          type: 3,
          name: "language",
          description: "Programming language",
          required: true,
          choices: [
            { name: "Python", value: "python" },
            { name: "JavaScript", value: "javascript" }
          ]
        },
        {
          type: 3,
          name: "code",
          description: "Code to execute (maximum 4,000 characters)",
          required: true,
          max_length: 4000
        }
      ]
    }, async interaction => {
      if (!api.isBotOwner(interaction.user.id)) {
        return interaction.reply({ content: "This command is restricted to ASTRO's owner.", ephemeral: true });
      }
      const language = interaction.options.getString("language", true);
      const source = interaction.options.getString("code", true);
      if (!source.trim() || source.length > 4000) {
        return interaction.reply({ content: "Provide code between 1 and 4,000 characters.", ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });
      try {
        const result = await runInDocker(language, source);
        const output = [
          "Language: " + language,
          "Exit code: " + (result.code ?? (result.timedOut ? "TIMEOUT" : "terminated")),
          result.timedOut ? "Execution stopped after 8 seconds." : "",
          result.outputLimited ? "Output was capped." : "",
          "",
          "STDOUT:",
          result.stdout || "(empty)",
          "",
          "STDERR:",
          result.stderr || "(empty)"
        ].filter(Boolean).join("\n").slice(0, 1850);
        await interaction.editReply({ content: output });
      } catch (error) {
        await interaction.editReply({ content: "Isolated execution unavailable.\n" + String(error?.message || error).slice(0, 1700) });
      }
    });
    api.logger.info("Owner-only Docker code runner registered. Docker images must be preloaded locally.");
  }
};

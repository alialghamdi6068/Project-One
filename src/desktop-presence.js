import net from "node:net";
import os from "node:os";
import { randomUUID } from "node:crypto";
import config from "../config.js";

const settings = config.desktopPresence;
const placeholder = "PUT_DISCORD_APPLICATION_ID_HERE";

if (!settings?.enabled) {
  console.log("Desktop Rich Presence is disabled in config.js.");
  process.exit(0);
}

if (!settings.applicationId || settings.applicationId === placeholder || !/^\d{17,20}$/.test(settings.applicationId)) {
  console.error("Fill desktopPresence.applicationId in config.js with your Discord Application ID.");
  process.exit(1);
}

if (os.platform() !== "win32") {
  console.error("This starter currently targets Windows. Run it on the same Windows PC as Discord Desktop.");
  process.exit(1);
}

const MAX_FRAME_SIZE = 1024 * 1024;
let socket;
let buffer = Buffer.alloc(0);
let ready = false;
let closing = false;

function frame(opcode, payload) {
  const body = Buffer.from(JSON.stringify(payload), "utf8");
  const header = Buffer.alloc(8);
  header.writeUInt32LE(opcode, 0);
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

function send(opcode, payload) {
  if (!socket || socket.destroyed) throw new Error("Discord IPC is not connected.");
  socket.write(frame(opcode, payload));
}

function buildActivity() {
  const activity = {
    details: String(settings.details || "Ali Studio").slice(0, 128),
    state: String(settings.state || "").slice(0, 128),
    assets: {}
  };

  if (settings.largeImageKey) activity.assets.large_image = settings.largeImageKey;
  if (settings.largeImageText) activity.assets.large_text = String(settings.largeImageText).slice(0, 128);
  if (settings.smallImageKey) activity.assets.small_image = settings.smallImageKey;
  if (settings.smallImageText) activity.assets.small_text = String(settings.smallImageText).slice(0, 128);

  const buttons = Array.isArray(settings.buttons)
    ? settings.buttons.filter(button =>
        button &&
        typeof button.label === "string" &&
        typeof button.url === "string" &&
        /^https?:\/\//i.test(button.url)
      ).slice(0, 2).map(button => ({
        label: button.label.slice(0, 32),
        url: button.url
      }))
    : [];

  if (buttons.length) activity.buttons = buttons;
  return activity;
}

function handlePacket(opcode, payload) {
  if (opcode !== 1 || !payload) return;
  if (payload.evt === "ERROR") {
    console.error("Discord RPC error:", payload.data?.message || "Unknown error");
    return;
  }
  if (payload.evt === "READY" && !ready) {
    ready = true;
    send(1, {
      cmd: "SET_ACTIVITY",
      args: { pid: process.pid, activity: buildActivity() },
      nonce: randomUUID()
    });
    console.log("Ali Studio Rich Presence is active on your personal Discord account.");
  }
}

function onData(chunk) {
  buffer = Buffer.concat([buffer, chunk]);
  while (buffer.length >= 8) {
    const opcode = buffer.readUInt32LE(0);
    const length = buffer.readUInt32LE(4);
    if (length > MAX_FRAME_SIZE) {
      console.error("Discord IPC sent an oversized packet; closing connection.");
      socket.destroy();
      return;
    }
    if (buffer.length < 8 + length) return;
    const body = buffer.subarray(8, 8 + length).toString("utf8");
    buffer = buffer.subarray(8 + length);
    try {
      handlePacket(opcode, JSON.parse(body));
    } catch (error) {
      console.error("Could not process Discord IPC packet:", error.message);
    }
  }
}

function connectPipe(index) {
  if (index > 9) {
    console.error("Could not find Discord Desktop IPC. Open the official Discord desktop app, sign in, then run this command again.");
    process.exitCode = 1;
    return;
  }

  const pipePath = "\\\\?\\pipe\\discord-ipc-" + index;
  const candidate = net.createConnection(pipePath);
  const onConnectError = () => {
    candidate.destroy();
    connectPipe(index + 1);
  };
  candidate.once("error", onConnectError);

  candidate.once("connect", () => {
    candidate.removeListener("error", onConnectError);
    socket = candidate;
    socket.on("data", onData);
    socket.on("error", error => {
      if (!closing) console.error("Discord IPC connection error:", error.message);
    });
    socket.on("close", () => {
      if (!closing) console.log("Discord IPC disconnected.");
    });
    send(0, { v: 1, client_id: settings.applicationId });
  });

  candidate.once("error", () => {
    candidate.destroy();
    connectPipe(index + 1);
  });
}

function shutdown() {
  closing = true;
  if (socket && !socket.destroyed) {
    try {
      send(1, { cmd: "SET_ACTIVITY", args: { pid: process.pid, activity: null }, nonce: randomUUID() });
    } catch {}
    socket.end();
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

console.log("Connecting to Discord Desktop Rich Presence...");
connectPipe(0);

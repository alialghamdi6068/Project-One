import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";

const ACTIVITY_TYPES = new Set(["Playing", "Watching", "Listening", "Competing"]);
const MAX_BODY_BYTES = 8192;

function send(response, status, payload) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  response.end(JSON.stringify(payload));
}

function authorized(header, token) {
  const match = String(header ?? "").match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  const supplied = Buffer.from(match[1], "utf8");
  const expected = Buffer.from(token, "utf8");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("Request body is too large.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must be valid JSON.");
    error.statusCode = 400;
    throw error;
  }
}

export function createPresenceServer({ token, onUpdate, logger = console } = {}) {
  const secret = String(token ?? "");
  if (secret.length < 16 || secret === "PUT_A_LONG_RANDOM_TOKEN_HERE") {
    throw new Error("ASTRO presence API requires a private token with at least 16 characters.");
  }
  if (typeof onUpdate !== "function") throw new TypeError("onUpdate must be a function.");

  return createServer(async (request, response) => {
    const pathname = new URL(request.url || "/", "http://localhost").pathname;
    if (request.method === "GET" && pathname === "/health") {
      return send(response, 200, { status: "ok" });
    }
    if (pathname !== "/api/astro/presence") return send(response, 404, { message: "Not found." });
    if (request.method !== "POST") {
      response.setHeader("allow", "POST");
      return send(response, 405, { message: "Method not allowed." });
    }
    if (!authorized(request.headers.authorization, secret)) {
      return send(response, 401, { message: "Unauthorized." });
    }
    if (!String(request.headers["content-type"] ?? "").toLowerCase().includes("application/json")) {
      return send(response, 415, { message: "Content-Type must be application/json." });
    }

    let body;
    try {
      body = await readBody(request);
    } catch (error) {
      return send(response, error.statusCode || 400, { message: error.message });
    }

    const enabled = body?.enabled;
    const type = String(body?.type ?? "");
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const details = typeof body?.details === "string" ? body.details.trim() : "";
    if (typeof enabled !== "boolean" || !ACTIVITY_TYPES.has(type) ||
        name.length > 128 || (enabled && !name) || details.length > 128) {
      return send(response, 400, { message: "Invalid presence settings." });
    }

    const settings = { enabled, type, name, details };
    try {
      await onUpdate(settings);
      return send(response, 200, { ok: true, message: "ASTRO presence updated." });
    } catch (error) {
      logger.error?.("[ASTRO Presence API] Update failed:", error);
      return send(response, 500, { message: "Could not update ASTRO presence." });
    }
  });
}

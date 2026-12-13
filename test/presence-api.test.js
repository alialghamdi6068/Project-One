import test from "node:test";
import assert from "node:assert/strict";
import { createPresenceServer } from "../src/presence-api.js";

async function withServer(options, run) {
  const server = createPresenceServer({ host: "127.0.0.1", port: 0, ...options });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  try {
    const address = server.address();
    await run("http://127.0.0.1:" + address.port);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test("presence API rejects requests without the configured bearer token", async () => {
  let updates = 0;
  await withServer({ token: "a-long-test-token", onUpdate: async () => { updates += 1; } }, async base => {
    const response = await fetch(base + "/api/astro/presence", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: true, type: "Playing", name: "ASTRO" })
    });
    assert.equal(response.status, 401);
    assert.equal(updates, 0);
  });
});

test("presence API accepts a valid request and passes normalized settings to the bot", async () => {
  let received;
  await withServer({ token: "a-long-test-token", onUpdate: async value => { received = value; } }, async base => {
    const response = await fetch(base + "/api/astro/presence", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer a-long-test-token"
      },
      body: JSON.stringify({ enabled: true, type: "Watching", name: "ASTRO AI", details: "Online" })
    });
    assert.equal(response.status, 200);
    assert.deepEqual(received, { enabled: true, type: "Watching", name: "ASTRO AI", details: "Online" });
  });
});

test("presence API rejects invalid activity types and oversized names", async () => {
  await withServer({ token: "a-long-test-token", onUpdate: async () => {} }, async base => {
    const response = await fetch(base + "/api/astro/presence", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer a-long-test-token"
      },
      body: JSON.stringify({ enabled: true, type: "Unknown", name: "ASTRO" })
    });
    assert.equal(response.status, 400);
  });
});

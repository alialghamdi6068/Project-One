import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadPlugins } from "../src/plugin-registry.js";

async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "astro-plugins-"));
  return {
    root,
    write: (name, source) => fs.writeFile(path.join(root, name), source, "utf8"),
    cleanup: () => fs.rm(root, { recursive: true, force: true })
  };
}

test("loads top-level JavaScript plugins and registers commands and events", async () => {
  const dir = await fixture();
  try {
    await dir.write("hello.js", `
      export default {
        name: "hello",
        version: "1.0.0",
        description: "Test plugin",
        setup(api) {
          api.on("ready", () => { globalThis.__astroPluginEvent = true; });
          api.registerCommand(
            { name: "pluginhello", description: "Hello from a plugin", type: 1 },
            async interaction => interaction.reply({ content: "hello", ephemeral: true })
          );
        }
      };
    `);
    const client = new EventEmitter();
    const registry = await loadPlugins({
      pluginDir: dir.root,
      client,
      reservedCommandNames: ["help"],
      logger: { info() {}, warn() {}, error() {} }
    });
    assert.deepEqual(registry.loaded, ["hello"]);
    assert.equal(registry.commands.length, 1);
    assert.equal(registry.commands[0].name, "pluginhello");
    let replyContent;
    const handled = await registry.dispatchCommand({
      commandName: "pluginhello",
      reply: async payload => { replyContent = payload.content; }
    });
    assert.equal(handled, true);
    assert.equal(replyContent, "hello");
    client.emit("ready");
    assert.equal(globalThis.__astroPluginEvent, true);
    delete globalThis.__astroPluginEvent;
  } finally {
    await dir.cleanup();
  }
});

test("isolates a broken plugin and continues loading valid plugins", async () => {
  const dir = await fixture();
  try {
    await dir.write("broken.js", "export default { name: 'broken', setup() { throw new Error('boom'); } };");
    await dir.write("working.js", "export default { name: 'working', setup(api) { api.registerCommand({ name: 'working', description: 'Works', type: 1 }, async () => 'ok'); } };");
    const registry = await loadPlugins({
      pluginDir: dir.root,
      logger: { info() {}, warn() {}, error() {} }
    });
    assert.deepEqual(registry.loaded, ["working"]);
    assert.equal(registry.commands.length, 1);
  } finally {
    await dir.cleanup();
  }
});

test("rejects duplicate, reserved, invalid, and non-JavaScript plugin commands", async () => {
  const dir = await fixture();
  try {
    await dir.write("first.js", "export default { name: 'first', setup(api) { api.registerCommand({ name: 'taken', description: 'One', type: 1 }, async () => {}); } };");
    await dir.write("second.js", "export default { name: 'second', setup(api) { api.registerCommand({ name: 'taken', description: 'Two', type: 1 }, async () => {}); } };");
    await dir.write("reserved.js", "export default { name: 'reserved', setup(api) { api.registerCommand({ name: 'help', description: 'Reserved', type: 1 }, async () => {}); } };");
    await dir.write("notes.txt", "not a plugin");
    const registry = await loadPlugins({
      pluginDir: dir.root,
      reservedCommandNames: ["help"],
      logger: { info() {}, warn() {}, error() {} }
    });
    assert.deepEqual(registry.loaded, ["first"]);
    assert.deepEqual(registry.commands.map(command => command.name), ["taken"]);
  } finally {
    await dir.cleanup();
  }
});

test("does not expose bot owner privileges to bot managers or bot admins", async () => {
  const dir = await fixture();
  try {
    await dir.write("roles.js", "export default { name: 'roles', setup(api) { globalThis.__astroRoleChecks = [api.isBotOwner('1293157778030071920'), api.isBotOwner('1293157778030071921'), api.isBotManager('1293157778030071921'), api.isBotAdmin('1293157778030071922'), api.isBotManager('1293157778030071922')]; } };");
    const registry = await loadPlugins({
      pluginDir: dir.root,
      ownerId: "1293157778030071920",
      botAccess: { managers: ["1293157778030071921"], admins: ["1293157778030071922"] },
      logger: { info() {}, warn() {}, error() {} }
    });
    assert.deepEqual(globalThis.__astroRoleChecks, [true, false, true, true, false]);
    delete globalThis.__astroRoleChecks;
    assert.deepEqual(registry.loaded, ["roles"]);
  } finally {
    await dir.cleanup();
  }
});

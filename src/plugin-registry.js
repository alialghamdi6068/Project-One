import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SAFE_NAME = /^[a-z0-9][a-z0-9_-]{1,47}$/;
const COMMAND_NAME = /^[a-z0-9_-]{1,32}$/;

function normalizeCommand(definition) {
  const command = typeof definition?.toJSON === "function" ? definition.toJSON() : definition;
  if (!command || typeof command !== "object" || Array.isArray(command)) {
    throw new TypeError("Plugin command must be a command object or SlashCommandBuilder.");
  }
  if (command.type !== undefined && command.type !== 1) {
    throw new TypeError("Plugins may register chat-input commands only.");
  }
  if (!COMMAND_NAME.test(String(command.name ?? ""))) {
    throw new TypeError("Plugin command name must be 1-32 lowercase letters, numbers, underscores, or hyphens.");
  }
  if (typeof command.description !== "string" || !command.description.trim() || command.description.length > 100) {
    throw new TypeError("Plugin commands need a description between 1 and 100 characters.");
  }
  return { ...command, type: 1 };
}

function makeLogger(logger, pluginName) {
  const write = (level, ...args) => {
    const method = typeof logger?.[level] === "function" ? logger[level].bind(logger) : console[level].bind(console);
    method("[ASTRO plugin:" + pluginName + "]", ...args);
  };
  return Object.freeze({
    info: (...args) => write("info", ...args),
    warn: (...args) => write("warn", ...args),
    error: (...args) => write("error", ...args)
  });
}

export async function loadPlugins(options = {}) {
  const pluginDir = path.resolve(options.pluginDir ?? path.resolve(process.cwd(), "plugins"));
  const client = options.client ?? null;
  const logger = options.logger ?? console;
  const ownerId = String(options.ownerId ?? "");
  const managers = new Set(Array.isArray(options.botAccess?.managers) ? options.botAccess.managers.map(String) : []);
  const admins = new Set(Array.isArray(options.botAccess?.admins) ? options.botAccess.admins.map(String) : []);
  const reserved = new Set((options.reservedCommandNames ?? []).map(String));
  const commandNames = new Set(reserved);
  const loaded = [];
  const failed = [];
  const commands = [];
  const commandHandlers = new Map();

  await fs.mkdir(pluginDir, { recursive: true });
  const realPluginDir = await fs.realpath(pluginDir);
  const entries = (await fs.readdir(realPluginDir, { withFileTypes: true }))
    .filter(entry => entry.isFile() && entry.name.endsWith(".js") && SAFE_NAME.test(entry.name.slice(0, -3)))
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const pluginName = entry.name.slice(0, -3);
    const filePath = path.join(realPluginDir, entry.name);
    let attachedListeners = [];
    try {
      const realFile = await fs.realpath(filePath);
      if (!realFile.startsWith(realPluginDir + path.sep)) {
        throw new Error("Plugin path escapes the plugins directory.");
      }
      const stat = await fs.stat(realFile);
      const moduleUrl = pathToFileURL(realFile);
      moduleUrl.searchParams.set("v", String(stat.mtimeMs));
      const module = await import(moduleUrl.href);
      const plugin = module.default;
      if (!plugin || typeof plugin !== "object" || plugin.name !== pluginName ||
          typeof plugin.setup !== "function" || !SAFE_NAME.test(pluginName)) {
        throw new TypeError("Plugin must default-export { name, version, description, setup(api) } and its name must match the filename.");
      }
      if (plugin.version !== undefined && (typeof plugin.version !== "string" || plugin.version.length > 32)) {
        throw new TypeError("Plugin version must be a string of at most 32 characters.");
      }

      const localListeners = [];
      const localCommands = [];
      const localHandlers = new Map();
      const localNames = new Set();
      const api = Object.freeze({
        logger: makeLogger(logger, pluginName),
        on(eventName, handler) {
          if (typeof eventName !== "string" || !eventName.trim() || eventName.length > 100 || typeof handler !== "function") {
            throw new TypeError("api.on requires an event name and a handler function.");
          }
          localListeners.push([eventName, handler]);
        },
        registerCommand(definition, handler) {
          if (typeof handler !== "function") throw new TypeError("Plugin command handler must be a function.");
          const command = normalizeCommand(definition);
          if (commandNames.has(command.name) || localNames.has(command.name)) {
            throw new Error("Command name is already registered: " + command.name);
          }
          localNames.add(command.name);
          localCommands.push(command);
          localHandlers.set(command.name, handler);
        },
        isBotOwner(userId) {
          return Boolean(ownerId && String(userId) === ownerId);
        },
        isBotManager(userId) {
          const id = String(userId);
          return Boolean(ownerId && id === ownerId) || managers.has(id);
        },
        isBotAdmin(userId) {
          const id = String(userId);
          return Boolean(ownerId && id === ownerId) || managers.has(id) || admins.has(id);
        }
      });

      await plugin.setup(api);
      for (const [eventName, handler] of localListeners) {
        if (client && typeof client.on === "function") {
          client.on(eventName, handler);
          attachedListeners.push([eventName, handler]);
        }
      }
      for (const command of localCommands) {
        commandNames.add(command.name);
        commands.push(command);
        commandHandlers.set(command.name, localHandlers.get(command.name));
      }
      loaded.push(pluginName);
      logger.info?.("[ASTRO] Loaded plugin " + pluginName + (plugin.version ? "@" + plugin.version : ""));
    } catch (error) {
      for (const [eventName, handler] of attachedListeners) client?.off?.(eventName, handler);
      failed.push({ name: pluginName, error: String(error?.message ?? error).slice(0, 300) });
      logger.error?.("[ASTRO] Plugin " + pluginName + " failed to load:", error);
    }
  }

  return Object.freeze({
    loaded: Object.freeze(loaded),
    failed: Object.freeze(failed),
    commands: Object.freeze(commands),
    async dispatchCommand(interaction) {
      const handler = commandHandlers.get(interaction?.commandName);
      if (!handler) return false;
      await handler(interaction);
      return true;
    }
  });
}

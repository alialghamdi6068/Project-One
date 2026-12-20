# ASTRO Plugins

ASTRO automatically loads every valid `.js` file placed directly in this folder when the bot starts. You do not need to edit `src/index.js` or register the filename anywhere.

## Add a plugin

1. Create a file such as `plugins/welcome.js`.
2. Export one default object. Its `name` must match the filename (without `.js`).
3. Put your setup code inside `setup(api)`.
4. Restart ASTRO. For slash commands, also run `npm run deploy` after adding or changing the command definition.

Example:

```js
export default {
  name: "welcome",
  version: "1.0.0",
  description: "My first ASTRO plugin",

  async setup(api) {
    api.on("guildMemberAdd", async member => {
      api.logger.info("New member:", member.user.tag);
    });

    api.registerCommand(
      { name: "welcome-test", description: "Test the welcome plugin" },
      async interaction => {
        await interaction.reply({ content: "Plugin is working!", ephemeral: true });
      }
    );
  }
};
```

## Plugin API

- `api.on(eventName, handler)` — subscribe to a Discord.js client event.
- `api.registerCommand(command, handler)` — register a Discord chat-input command. Accepts a JSON command object or a Discord.js `SlashCommandBuilder`.
- `api.logger.info(...args)`, `warn(...args)`, `error(...args)` — write tagged logs.
- `api.isBotOwner(userId)` — check the configured ASTRO owner.
- `api.isBotManager(userId)` — check the owner or a Bot Manager.
- `api.isBotAdmin(userId)` — check the owner, Bot Manager, or Bot Admin.

Built-in command names cannot be reused. Plugins that fail validation or throw during setup are logged and skipped; other plugins and ASTRO continue loading. Only top-level files ending in `.js` are discovered. Move a file out of this folder to disable it.

## Security

Plugins execute inside ASTRO's Node.js process with the same operating-system permissions as the bot. They are trusted code, not a sandbox. A plugin can access files, the network, and the process if its code chooses to do so. Install only code you wrote or have reviewed. ASTRO does not download plugins or install dependencies automatically. Never put bot tokens, API keys, or credentials in plugin files.

A plugin must enforce the appropriate Bot Owner / Bot Manager / Bot Admin checks before offering privileged commands. The helper methods above are checks only; they do not grant Discord permissions or bypass Discord role hierarchy.

## Built-in plugins

- `self-diagnostics.js` — startup source/import/data audit, rotating JSONL logs under `data/logs/`, and private owner error reports.
- `runtime-monitor.js` — periodic CPU-load and memory-pressure alerts.
- `data-backups.js` — JSON and saved-skill snapshots every 30 minutes, retaining the latest 10.
- `code-runner.js` — owner-only `/code-run` using isolated Docker containers. See [CODE-RUNNER.md](../docs/CODE-RUNNER.md); run `npm run deploy` after adding the plugin command.

# ASTRO plugins

Each plugin lives in its own folder and exports an async `register(api)` function from `index.js`.

Example:

```js
export async function register(api) {
  api.registerCommand("example", async context => {
    await context.reply("Hello from an ASTRO plugin.");
  });
}
```

Plugins run with the same Node.js process permissions as ASTRO. Only install or enable code you trust. ASTRO must ask its owner before adding, editing, deleting, installing, or enabling a plugin. Never put tokens, API keys, or credentials in plugin files.

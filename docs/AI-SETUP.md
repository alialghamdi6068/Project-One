# ASTRO Cloud AI Setup

ASTRO now uses Gemini as its primary conversation engine. The native hybrid/statistical model is a fallback, not the normal source of chat replies.

## 1. Get a Gemini API key

1. Open https://aistudio.google.com/app/apikey
2. Create an API key for your Google AI Studio project.
3. Copy the key privately. Never post it in Discord or commit it to GitHub.

## 2. Configure config.local.js

Keep your existing Discord token and application ID. Set these values in the private local config:

```js
gemini: {
  apiKey: "PASTE_YOUR_GEMINI_API_KEY_HERE",
  model: "gemini-3.8-flash",
  fallbackModels: [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite"
  ]
},
apiFallback: {
  enabled: true
},
localModel: {
  enabled: false
}
```

Merge these properties into the existing exported object; do not replace your Discord credentials or other settings. If `config.local.js` already defines these keys, update those values there because local config may override the example file.

## 3. Restart and verify

On startup, ASTRO should log that external API fallback is enabled. Send a normal conversational message in the configured AI channel or a DM. Gemini should generate the answer; the hybrid core is used only if cloud generation fails.

## Important

- API usage may incur charges and is subject to Google's quotas and availability.
- Keep the API key only in `config.local.js` or an environment secret. Do not commit it.
- If the API key is missing or invalid, ASTRO reports the provider error to its owner and attempts its local fallback.
- The repository changes do not install an API key or prove a live Discord response. Run the bot after configuring the key to verify the integration.

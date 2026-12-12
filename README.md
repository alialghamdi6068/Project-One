# Mohammed Discord AI + Ali Studio Rich Presence

This repository contains the Mohammed Discord bot and a Windows companion process for Rich Presence on the owner's personal Discord account. All settings are in \`config.js\`; no environment variables are required.

## Setup

1. Install Node.js 20.11+.
2. Run \`npm install\`.
3. Fill the Discord bot token and Gemini API key in \`config.js\`.
4. Enable **Message Content Intent** and **Server Members Intent** in the Discord Developer Portal.
5. Run the bot with \`npm start\`.

## Personal-account Rich Presence (Windows)

The desktop Rich Presence runs locally on the same Windows PC as the official Discord desktop app. It uses Discord's local IPC connection; it does not use your personal account token, a self-bot, or browser automation.

1. In the Discord Developer Portal, create or select an application named **Ali Studio**.
2. Copy its Application ID into \`desktopPresence.applicationId\` in \`config.js\`.
3. In that same application's Rich Presence / Art Assets section, upload your images. Use the exact asset keys configured in \`largeImageKey\` and \`smallImageKey\` (or change those keys in \`config.js\` to match your uploaded assets).
4. Open the official Discord desktop app and sign in to your personal account.
5. In a second terminal in this project folder, run \`npm run presence\`.

The personal account will show a Rich Presence activity for the **Ali Studio** application, including the configured details, state, and uploaded assets. Discord RPC activities appear as **Playing**; RPC does not provide the same Watching/Listening activity types as a normal bot presence. The application name comes from the Developer Portal application, not from the details field.

## Run both

Keep the bot and desktop presence in separate terminals:
- Terminal 1: \`npm start\`
- Terminal 2: \`npm run presence\`

The bot's own normal presence remains separately configurable in \`config.js\` under \`presence\`. Discord's normal Bot API does not support custom Rich Presence images for bot accounts, so the bot cannot display the personal-account Rich Presence artwork.

## Owner DM commands

Only Discord user \`1293157778030071920\` can use these commands, and only in a direct message with the bot:
- \`!مhelp\`
- \`!مstatus Watching Ali Studio\`
- \`!مstatus Playing Minecraft\`
- \`!مstatusmode online\`
- \`!مroom CHANNEL_ID\`
- \`!مblacklist add USER_ID\`
- \`!مblacklist remove USER_ID\`
- \`!مblacklist list\`
- \`!مguilds\`

## Security and limitations

- Never paste or commit real Discord or Gemini credentials into public repositories.
- The Rich Presence companion connects only to the local Discord desktop IPC socket and does not request your account token.
- The bot's normal status can be Playing, Watching, Listening, or Competing, but custom Rich Presence images are not available to bot accounts through the standard Bot API.
- The profanity list is a simple starter list, not a perfect Arabic profanity classifier.
- Blacklist data is stored locally in \`data/blacklist.json\`.
- Owner controls are allowlisted and run only in DMs; this starter does not execute arbitrary code or shell commands sent through Discord.

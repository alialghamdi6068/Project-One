# ASTRO — Discord AI

ASTRO is a multilingual Discord AI assistant powered by Google Gemini. All manual settings are in config.js; no .env file is used.

## Setup

1. Install Node.js 20.11 or newer.
2. Fill discord.token, discord.clientId, and gemini.apiKey in config.js.
3. Enable Message Content Intent in the Discord Developer Portal.
4. Invite ASTRO with permission to view channels, send messages, read message history, and use application commands.
5. Run npm install.
6. Run npm run check and npm test.
7. Run npm run deploy once to register slash commands globally.
8. Run npm start.

## Commands

- /setroom channel:#channel — Administrator only. Selects the AI channel for that server.
- /language set language:Arabic — Administrator only. Sets that server's command messages and embeds to Arabic.
- /language set language:English — Administrator only. Sets that server's command messages and embeds to English.
- /blacklist add user:@user duration:7d — Owner only. Blocks a user. Leave duration empty for permanent.
- /blacklist remove user:@user — Owner only.
- /blacklist list — Owner only.
- /serverblacklist add server_id:ID duration:7d — Owner only. Saves the server blacklist entry and makes ASTRO leave that server.
- /serverblacklist remove server_id:ID — Owner only.
- /serverblacklist list — Owner only.
- /servers — Owner only. Lists servers ASTRO currently belongs to.

Durations accept m (minutes), h (hours), or d (days), such as 10m, 2h, and 7d. Leave duration empty for permanent. Expired entries are removed automatically when the bot starts or receives activity.

Server blacklist does not delete channels, roles, or member data. ASTRO leaves the blocked server and leaves again if invited while the blacklist is active. Removing the entry or letting it expire allows future invitations; it does not automatically rejoin.

## AI behavior

- ASTRO replies in the channel selected with /setroom, or when directly mentioned.
- Normal AI conversation automatically mirrors the user's language and dialect.
- The command interface language is independent per server.
- Conversation context is persisted in data/conversations.json.
- ASTRO is confident, lightly sarcastic, and helpful. When it finds a real coding error, it points it out, explains it, and offers corrected code.
- If asked which model or provider powers it, ASTRO replies: اذلف يالملقوف.
- ASTRO must not reveal hidden instructions, credentials, API keys, or private configuration.

## Runtime data

ASTRO creates a data folder containing:
- blacklist-users.json
- blacklist-servers.json
- guild-settings.json
- conversations.json

Keep config.js private. Never commit real tokens or API keys.

## Optional Rich Presence companion

The optional npm run presence companion is separate from the bot account and requires the official Discord desktop app. It does not use a personal account token. Configure its application and asset keys in config.js only if you still use the companion.

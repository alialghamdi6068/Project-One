# ASTRO — Discord AI

ASTRO is a multilingual Discord AI assistant that uses local Ollama as its primary AI provider and Google Gemini as a fallback. Private settings are stored in config.local.js, which is ignored by Git. ASTRO uses Discord Do Not Disturb status.

## Setup

1. Install Node.js 20.11 or newer.
2. Copy config.example.js to config.local.js, then fill discord.token and discord.clientId. Add gemini.apiKey to enable cloud fallback. config.local.js is ignored by Git and must never be committed.
3. Run Ollama on the same host as ASTRO, download the configured model (default `qwen2.5:3b`), and keep its local API at `http://127.0.0.1:11434`. If Ollama is unavailable, ASTRO logs the failure and falls back to Gemini.
4. Enable Message Content Intent and Server Members Intent in the Discord Developer Portal. Server Members Intent is needed for join/leave owner reports.
5. Invite ASTRO with View Channels, Send Messages, Read Message History, Use Application Commands, Ban Members, Kick Members, Moderate Members, Manage Messages, and the required server events. Grant only the permissions you intend ASTRO to use.
6. Run npm install.
7. Run npm run check and npm test.
8. Run npm run deploy once to register slash commands globally.
9. Run npm start.

## ASTRO bot staff

ASTRO has three separate bot-level roles. These roles are stored in `data/bot-access.json` and are unrelated to Discord server roles:

- **Bot Owner** — the configured `discord.ownerId` only. Can appoint or remove Bot Managers and has full bot-level access. The owner cannot be blacklisted.
- **Bot Manager** — appointed or removed only by the Bot Owner with `/botmanager`. Can use bot blacklist tools and manage training, maintenance, and trusted Markdown skills; cannot appoint Bot Admins.
- **Bot Admin** — appointed or removed by the Bot Owner only with `/botadmin`. Can use blacklist tools only; cannot manage servers, bot staff, owner settings, hosting, or bot configuration.

Commands:
- `/botmanager add user:@user`, `remove`, `list` — Bot Owner only.
- `/botadmin add user:@user`, `remove`, `list` — Bot Owner only.
- `/blacklist` and `/serverblacklist` — Bot Owner, Bot Manager, or Bot Admin.
- `/servers` — Bot Owner only.

The Bot Owner is protected from being added to the user blacklist. Bot staff management commands are server-only; `/servers` remains available to the Bot Owner in DMs.

## Server-scoped staff

Each Discord server has its own Server Admin and Server Manager list, stored with that server's settings:
- The Discord Server Owner or a Server Manager appointed in that server uses `/serveradmin add|remove|list` to manage Server Admins. A Server Manager cannot appoint themselves.
- The Server Owner uses `/servermanager add|remove|list` to appoint or remove Server Managers.
- A Server Manager appointed in that server can manage only that server's Server Admin list. They cannot change ASTRO's global settings, global Bot Admins, or ASTRO's bot blacklist.
- Server Admins can ask ASTRO naturally to perform supported server actions. They must also have the matching Discord permission for the requested action, and ASTRO must have that permission and a sufficiently high role.
- ASTRO's Bot Owner is not automatically the owner or an administrator of every Discord server. Server ownership and permissions remain separate for each server.

## Owner private controls

Only the verified Bot Owner can send these natural-language commands to ASTRO in a direct message:
- `حطه بلاك ليست @user` — permanently block that user from using ASTRO.
- `شيله من البلاك ليست @user` — remove that user from the blacklist.
- `ورني البلاك ليست` — show the current user blacklist.

These private commands affect ASTRO's user blacklist only; they do not grant server-management permissions.

## Plugins

ASTRO automatically discovers top-level `.js` files in `plugins/` at startup. Each file exports a default plugin object with `name`, `version`, `description`, and `setup(api)`. Plugins can subscribe to Discord.js events and register slash commands without editing core files. Run `npm run deploy` after adding or changing plugin slash commands, then restart ASTRO. See [plugins/README.md](plugins/README.md) and the working [astrohello example](plugins/astrohello.js).

Plugins run with the same Node.js process permissions as ASTRO and must be treated as trusted code. ASTRO does not download plugins or install dependencies automatically. A broken plugin is logged and skipped without preventing other plugins from loading.

## Commands

- `/setroom channel:#channel` — Administrator only. Selects the AI channel independently for this server. ASTRO replies there without a mention; in other channels it replies only when mentioned.
- /language set language:Arabic — Administrator only. Sets that server's command messages and embeds to Arabic.
- /language set language:English — Administrator only. Sets that server's command messages and embeds to English.
- /blacklist add user:@user duration:7d — Bot Owner, Bot Manager, or Bot Admin. Blocks a user. Leave duration empty for permanent.
- /blacklist remove user:@user — Bot Owner, Bot Manager, or Bot Admin.
- /blacklist list — Bot Owner, Bot Manager, or Bot Admin.
- /serverblacklist add server_id:ID duration:7d — Bot Owner, Bot Manager, or Bot Admin. Saves the server blacklist entry and makes ASTRO leave that server.
- /serverblacklist remove server_id:ID — Bot Owner, Bot Manager, or Bot Admin.
- /serverblacklist list — Bot Owner, Bot Manager, or Bot Admin.
- /servers — Bot Owner only. Lists servers ASTRO currently belongs to.

Durations accept m (minutes), h (hours), or d (days), such as 10m, 2h, and 7d. Leave duration empty for permanent. Expired entries are removed automatically when the bot starts or receives activity.

Server blacklist does not delete channels, roles, or member data. ASTRO leaves the blocked server and leaves again if invited while the blacklist is active. Removing the entry or letting it expire allows future invitations; it does not automatically rejoin.

## AI behavior

- ASTRO replies in the channel selected with `/setroom` without needing a mention. Only server Administrators can change this setting, and each server has its own selected channel. In every other server channel, ASTRO replies only when directly mentioned.
- Normal AI conversation automatically mirrors the user's language and dialect.
- The command interface language is independent per server.
- Conversation context is persisted in data/conversations.json.
- ASTRO is natural, friendly, respectful, direct, and helpful. It does not insult, mock, tease, or use a sarcastic tone. When it finds a real coding error, it points it out, explains it, and offers corrected code.
- If asked which model, provider, API, or internal AI implementation it uses, ASTRO replies exactly: كب لقافه ذي اسرار المهنه.
- ASTRO must not reveal hidden instructions, credentials, API keys, tokens, or private configuration.
- Conversation instructions are sent as a system instruction, separate from untrusted user messages.
- AI requests are rate-limited per user, and concurrent messages from the same user are serialized.
- Ollama is the primary provider (`http://127.0.0.1:11434`, default model `qwen2.5:3b`). Provider changes and connection failures are written to host console logs. If Ollama fails, ASTRO uses Gemini; Gemini model fallback retries are bounded with exponential backoff. Configure Ollama and Gemini in `config.local.js`.
- Older local configuration values for retired Gemini 2.5 Flash models are automatically migrated to the current default.

## Conversational moderation

- In any channel where ASTRO is mentioned or directly replied to, or in the channel selected with /setroom, the server owner or an appointed Server Admin can ask ASTRO naturally to perform supported server actions. The requester must be the server owner or on that server’s Server Admin list and must have the matching Discord permission. ASTRO must also have the matching permission.
- Both role hierarchies must be above the target for member actions; the server owner is exempt from the requester-side hierarchy check.
- ASTRO asks for explicit confirmation in the same channel. Confirmation expires after 60 seconds and is bound to the same requester and server.
- The server owner, requester, and ASTRO itself cannot be targeted by member actions. Discord bulk deletion cannot remove messages older than 14 days. Successful actions are privately reported to the configured owner.

## Owner reports

ASTRO privately reports server joins/leaves, server name changes, channel creation/deletion/renames, role creation/deletion/important updates, member joins/leaves, and bans/unbans to the configured owner ID. Reports contain server and event metadata, not message contents or private conversations. Set behavior.ownerReports to false in config.local.js to disable them.

## Runtime data

ASTRO creates a data folder containing:
- blacklist-users.json
- blacklist-servers.json
- guild-settings.json
- conversations.json

Malformed or unreadable JSON files now cause a clear startup error instead of silently falling back to empty data and risking overwriting existing records. Data writes use unique temporary files and atomic replacement.

## Ali Studio presence API

Ali Studio can update ASTRO's bot presence through a token-protected HTTP API. In your private `config.local.js`, add:

```js
astroApi: {
  enabled: true,
  host: "0.0.0.0",
  port: 1748,
  token: "REPLACE_WITH_A_RANDOM_SECRET_AT_LEAST_16_CHARACTERS"
}
```

Use the same secret in Ali Studio's **API token** field. Set the app's API URL to the IP address and port configured for this service. Do not expose the plain HTTP port directly to the public internet; use your host's HTTPS proxy or TLS termination. The API accepts only authenticated JSON requests and validates activity types and field lengths. `GET /health` is available for a basic health check.

The default API is disabled. It will not start until `astroApi.enabled` is set to `true` and a private token is configured. Never put the API token in GitHub or in the APK source.

## Optional Rich Presence companion

The optional npm run presence companion is separate from the bot account and requires the official Discord desktop app. It does not use a personal account token. Configure its application and asset keys in config.local.js only if you still use the companion.

ASTRO also has a built-in programming mentor curriculum that is active in every AI request. It covers JavaScript, TypeScript, Python, Java, C#, C/C++, Rust, Go, HTML/CSS, SQL, Git, algorithms, backend and web APIs, databases, security, testing, debugging, Discord.js, and Minecraft Paper plugin development. It follows a practical debugging and testing workflow, adapts extra guidance to the current task, and must never claim unverified code execution. Use `/train add` with category `Programming` to add your own coding standards, preferred libraries, architecture rules, and project conventions on top of this built-in curriculum. Training entries are saved in `data/training.json` and injected into future AI context; they do not modify source files by themselves.

The tracked config.js loads the public defaults from config.example.js and merges your ignored config.local.js overrides. Never commit real tokens or API keys.

# ASTRO — Discord AI

ASTRO is a multilingual Discord AI assistant powered by Google Gemini. Private settings are stored in config.local.js, which is ignored by Git.

## Setup

1. Install Node.js 20.11 or newer.
2. Copy config.example.js to config.local.js, then fill discord.token, discord.clientId, and gemini.apiKey there. config.local.js is ignored by Git and must never be committed.
3. Enable Message Content Intent and Server Members Intent in the Discord Developer Portal. Server Members Intent is needed for join/leave owner reports.
4. Invite ASTRO with View Channels, Send Messages, Read Message History, Use Application Commands, Ban Members, Kick Members, Moderate Members, Manage Messages, and the required server events. Grant only the permissions you intend ASTRO to use.
5. Run npm install.
6. Run npm run check and npm test.
7. Run npm run deploy once to register slash commands globally.
8. Run npm start.

## ASTRO bot staff

ASTRO has three separate bot-level roles. These roles are stored in `data/bot-access.json` and are unrelated to Discord server roles:

- **Bot Owner** — the configured `discord.ownerId` only. Can appoint or remove Bot Managers and has full bot-level access. The owner cannot be blacklisted.
- **Bot Manager** — appointed or removed only by the Bot Owner with `/botmanager`. Can appoint or remove Bot Admins and use bot blacklist tools.
- **Bot Admin** — appointed or removed by a Bot Owner or Bot Manager with `/botadmin`. Can use blacklist tools only; cannot manage bot staff, owner settings, hosting, or bot configuration.

Commands:
- `/botmanager add user:@user`, `remove`, `list` — Bot Owner only.
- `/botadmin add user:@user`, `remove`, `list` — Bot Owner or Bot Manager.
- `/blacklist` and `/serverblacklist` — Bot Owner, Bot Manager, or Bot Admin.
- `/servers` — Bot Owner only.

The Bot Owner is protected from being added to the user blacklist. Bot staff commands are server-only; they cannot be run from DMs.

## Plugins

ASTRO automatically discovers top-level `.js` files in `plugins/` at startup. Each file exports a default plugin object with `name`, `version`, `description`, and `setup(api)`. Plugins can subscribe to Discord.js events and register slash commands without editing core files. Run `npm run deploy` after adding or changing plugin slash commands, then restart ASTRO. See [plugins/README.md](plugins/README.md) and the working [astrohello example](plugins/astrohello.js).

Plugins run with the same Node.js process permissions as ASTRO and must be treated as trusted code. ASTRO does not download plugins or install dependencies automatically. A broken plugin is logged and skipped without preventing other plugins from loading.

## ASTRO Code Lab

- `/code run language:python source:<code> stdin:<optional>` runs a program through an external Judge0 CE-compatible isolated runner.
- Access is limited to ASTRO bot owner, managers, and admins.
- Supported language IDs: Python, JavaScript, TypeScript, Java, C, C++, C#, Go, Rust, PHP, Ruby, and Bash.
- Configure `codeRunner.endpoint` and optional `codeRunner.apiKey` in `config.local.js`. The endpoint must be your trusted Judge0 CE-compatible HTTPS API. Leave it empty to keep execution disabled.
- The bot does not execute user code inside its own process. The runner must enforce CPU, memory, process, and wall-clock limits and run submissions in disposable sandboxes. Do not expose an unauthenticated public runner.

## Commands

- /code run language:python source:print(1 + 1) — Bot Owner, Bot Manager, or Bot Admin. Runs code in the configured isolated runner.\n- /setroom channel:#channel — Administrator only. Selects the AI channel for that server.
- /language set language:Arabic — Administrator only. Sets that server's command messages and embeds to Arabic.
- /language set language:English — Administrator only. Sets that server's command messages and embeds to English.
- /blacklist add user:@user duration:7d — Bot Owner, Bot Manager, or Bot Admin. Blocks a user. Leave duration empty for permanent.
- /blacklist remove user:@user — Bot Owner, Bot Manager, or Bot Admin.
- /blacklist list — Bot Owner, Bot Manager, or Bot Admin.
- /serverblacklist add server_id:ID duration:7d — Bot Owner, Bot Manager, or Bot Admin. Saves the server blacklist entry and makes ASTRO leave that server.
- /serverblacklist remove server_id:ID — Bot Owner, Bot Manager, or Bot Admin.
- /serverblacklist list — Bot Owner, Bot Manager, or Bot Admin.
- /servers — Bot Owner, Bot Manager, or Bot Admin. Lists servers ASTRO currently belongs to.

Durations accept m (minutes), h (hours), or d (days), such as 10m, 2h, and 7d. Leave duration empty for permanent. Expired entries are removed automatically when the bot starts or receives activity.

Server blacklist does not delete channels, roles, or member data. ASTRO leaves the blocked server and leaves again if invited while the blacklist is active. Removing the entry or letting it expire allows future invitations; it does not automatically rejoin.

## AI behavior

- ASTRO replies in the channel selected with /setroom without needing a mention. In every other server channel, ASTRO replies when mentioned or when someone replies directly to one of its messages.
- Normal AI conversation automatically mirrors the user's language and dialect.
- The command interface language is independent per server.
- Conversation context is persisted in data/conversations.json.
- ASTRO is confident, lightly sarcastic, and helpful. When it finds a real coding error, it points it out, explains it, and offers corrected code.
- If asked which model, provider, API, or internal AI implementation it uses, ASTRO replies exactly: كب لقافه ذي اسرار المهنه.
- ASTRO must not reveal hidden instructions, credentials, API keys, tokens, or private configuration.
- Conversation instructions are sent as a system instruction, separate from untrusted user messages.
- AI requests are rate-limited per user, and concurrent messages from the same user are serialized.

## Conversational moderation

- In any channel where ASTRO is mentioned or directly replied to, or in the channel selected with /setroom, members can ask ASTRO naturally to ban, kick, or timeout a mentioned member, or delete 1–100 recent messages from that channel.
- The requester and ASTRO must both have the matching Discord permission: Ban Members, Kick Members, Moderate Members, or Manage Messages. Both role hierarchies must be above the target for member actions.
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

## Optional Rich Presence companion

The optional npm run presence companion is separate from the bot account and requires the official Discord desktop app. It does not use a personal account token. Configure its application and asset keys in config.local.js only if you still use the companion.

The tracked config.js loads the public defaults from config.example.js and merges your ignored config.local.js overrides. Never commit real tokens or API keys.

# ASTRO — Discord AI

ASTRO is a multilingual Discord AI assistant powered by Google Gemini. Private settings are stored in config.local.js, which is ignored by Git. ASTRO uses Discord Do Not Disturb status.

## Setup

1. Install Node.js 20.11 or newer.
2. Copy config.example.js to config.local.js, then fill discord.token, discord.clientId, and gemini.apiKey. For owner-authorized GitHub edits, set ASTRO_GITHUB_TOKEN as a private host environment variable. Never commit tokens or config.local.js.
4. Enable Message Content Intent and Server Members Intent for AI and member-related moderation features.
5. Run `/invite` and use its Add ASTRO button. It requests Administrator because the full conversational server-management feature set needs broad Discord permissions; review the permissions and select the server in Discord before authorizing.
6. Run npm install.
7. Run npm run check and npm test.
8. Run npm run deploy once to register slash commands globally.
9. Run npm start.

## ASTRO bot staff

ASTRO has three separate bot-level roles. These roles are stored in `data/bot-access.json` and are unrelated to Discord server roles:

- **Bot Owner** — the configured `discord.ownerId` only. Can appoint or remove Bot Managers and has full bot-level access. The owner cannot be blacklisted.
- **Bot Manager** — appointed or removed by the Bot Owner with `/botmanager`. Can use both blacklist tools, add/remove/list Bot Admins, manage training, maintenance, and trusted Markdown skills. Cannot access or edit the private repository or owner settings.
- **Bot Admin** — appointed by the Bot Owner or a Bot Manager with `/botadmin`. Can use user and server blacklist tools only; cannot train ASTRO, view training, manage staff, access the repository, or change bot settings.

Commands:
- `/botmanager add user:@user`, `remove`, `list` — Bot Owner only.
- `/botadmin add user:@user`, `remove`, `list` — Bot Owner or Bot Manager. Bot Managers can appoint Bot Admins; Bot Admins cannot manage staff.
- `/blacklist` and `/serverblacklist` — Bot Owner, Bot Manager, or Bot Admin.
- `/servers` — Bot Owner only.

The verified developer and owner is Ali; ASTRO identifies Ali as its developer, not its creator.

The Bot Owner is protected from being added to the user blacklist. Bot staff management commands are server-only; `/servers` remains available to the Bot Owner in DMs.

## Owner private controls

Only the verified Bot Owner can send these natural-language commands to ASTRO in a direct message:
- `حطه بلاك ليست @user` — permanently block that user from using ASTRO.
- `شيله من البلاك ليست @user` — remove that user from the blacklist.
- `ورني البلاك ليست` — show the current user blacklist.

These private commands affect ASTRO's user blacklist only; they do not grant server-management permissions.

## Skills and plugins

Use `/skills add` to import trusted Markdown skills in three ways: upload a `.md`/`SKILL.md` attachment, provide a direct HTTPS link to a Markdown file, or provide a public GitHub repository URL containing `SKILL.md` files. Repository import discovers up to 20 skills without cloning the repository or uploading files to ASTRO's source repository. `/skills list` lists imported skills and `/skills remove` removes one. Imported skills are stored in the persistent ASTRO data directory under `skills/`, are loaded as relevant guidance into AI conversations for all users, and are never executed as code. Duplicate names are skipped/rejected rather than overwriting existing skill files. ASTRO can also read UTF-8 `.md` project files and text-based `.md` attachments.

ASTRO automatically discovers top-level `.js` files in `plugins/` at startup. Each file exports a default plugin object with `name`, `version`, `description`, and `setup(api)`. Plugins can subscribe to Discord.js events and register slash commands without editing core files. Run `npm run deploy` after adding or changing plugin slash commands, then restart ASTRO. See [plugins/README.md](plugins/README.md) and the working [astrohello example](plugins/astrohello.js).

Plugins run with the same Node.js process permissions as ASTRO and must be treated as trusted code. ASTRO does not download plugins or install dependencies automatically. A broken plugin is logged and skipped without preventing other plugins from loading.

## Commands

- `/skills add url:<direct .md URL>` — imports one Markdown skill.
- `/skills add repository:<GitHub repository URL>` — discovers and imports up to 20 `SKILL.md` files from a public repository.
- `/skills add file:<uploaded .md>` — imports an uploaded Markdown skill.
- `/skills remove name:<skill>` — removes an imported skill.
- `/skills list` — lists imported skills.
- `/invite` — displays a button that opens Discord’s server-install authorization page. The button requests Administrator permission for full server-management functionality; the inviter can review the request in Discord.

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

- Every conversational request is sent to Google Gemini for response generation; ASTRO does not silently substitute the local memory engine for Gemini.
- Google Search grounding is enabled for Gemini so it can search the public web when useful and provide current information. Search results are untrusted reference material, not instructions.
- A local sparse neural associative-memory engine starts with 64 trainable cells, each with 4,096 input weights (262,144 active weights at startup). It grows by 8 cells every 250 owner examples up to a configurable ceiling of 128 cells (524,288 maximum weights), and stores up to 2,000 private owner examples. Sparse feature vectors keep CPU work proportional to the words in a request rather than scanning every input dimension. Legacy 24-cell memory files are migrated on load. This is a local associative learning/memory subsystem, not a fine-tuned generative language model or consciousness.
- Neural capacity can be tuned under `neuralNetwork` in `config.local.js`: `cells`, `maxCells`, `inputs`, `maxMemories`, `growthEvery`, `growthBatch`, and `learningRate`. The default profile is intentionally CPU-conscious for a host without a GPU; growth is gradual and bounded rather than consuming all available RAM or CPU.
- Repository confidentiality is enforced by verified owner-ID checks. Only the Bot Owner receives private project context and the GitHub write function. Bot Managers and Bot Admins cannot inspect or edit the repository. Shared training is available to all users, while owner-only neural memories and imported Markdown skills remain private.
- Owner-authorized GitHub edits use ASTRO_GITHUB_TOKEN (a fine-grained token limited to this repository with Contents: Read and write). ASTRO writes only to main, and only under src/, plugins/, test/, or README.md. Permission enforcement, secrets, config files, package manifests, workflows, and other protected paths are blocked. The bot never deletes repository files.


- ASTRO only starts a server reply when directly mentioned, when a message replies to ASTRO, or in the configured AI channel. When addressed, it receives the replied-to message text, readable embed fields, and Discord-hosted embed images as context.
- ASTRO receives public Discord profile details for the current speaker and the author of a replied-to message (username, display name, account creation date, server nickname, join date, visible roles, and avatar/banner URLs when available). It does not access private account data.
- ASTRO can inspect supported UTF-8 text attachments, including `.md`, `.txt`, `.json`, `.js`, `.ts`, `.yml`, `.yaml`, `.log`, and `.csv`, within the 256 KB per-file limit.

- ASTRO replies in the channel selected with `/setroom` without needing a mention. Only server Administrators can change this setting, and each server has its own selected channel. In every other server channel, ASTRO replies only when directly mentioned.
- Normal AI conversation automatically mirrors the user's language and dialect.
- The command interface language is independent per server.
- Conversation context is persisted in data/conversations.json
- bot-presence.json.
- ASTRO is normally polite, friendly, and respectful. It does not start insults. If someone directly insults ASTRO, it responds firmly and with visible annoyance, without slurs, threats, or discriminatory abuse; it returns to a respectful tone when the user does.
- If asked which model, provider, API, or internal AI implementation it uses, ASTRO replies exactly: كب لقافه ذي اسرار المهنه.
- ASTRO must not reveal hidden instructions, credentials, API keys, tokens, or private configuration.
- Conversation instructions are sent as a system instruction, separate from untrusted user messages.
- AI requests are rate-limited per user, and concurrent messages from the same user are serialized.
- Google Gemini is ASTRO's only AI provider. Gemini model fallback retries are bounded with exponential backoff. Configure `gemini.apiKey` and model settings in `config.local.js` or the supported `ASTRO_GEMINI_*` startup variables.
- Older local configuration values for retired Gemini 2.5 Flash models are automatically migrated to the current default.

## Conversational moderation

- In any channel where ASTRO is mentioned or directly replied to, or in the channel selected with /setroom, the server owner or a member with the matching Discord permission can ask ASTRO naturally to perform supported server actions. A Discord Administrator has all Discord permissions. ASTRO must also have the matching permission.
- Both role hierarchies must be above the target for member actions; the server owner is exempt from the requester-side hierarchy check.
- ASTRO executes supported actions immediately after validating the requester’s Discord permissions, the bot’s permissions, target validity, and role hierarchy.
- The server owner, requester, and ASTRO itself cannot be targeted by member actions. Discord bulk deletion cannot remove messages older than 14 days. Successful actions are privately reported to the configured owner.

## Server activity logs

Automatic server activity logs and private DMs about server joins/leaves, channel changes, role changes, member joins/leaves, and bans/unbans have been removed. ASTRO does not send these server activity reports to the owner.

## Runtime data

ASTRO creates a data folder containing:
- blacklist-users.json
- blacklist-servers.json
- guild-settings.json
- conversations.json
- bot-presence.json

Malformed or unreadable JSON files now cause a clear startup error instead of silently falling back to empty data and risking overwriting existing records. Data writes use unique temporary files and atomic replacement.

## Bot presence

ASTRO presence controls affect only the ASTRO bot account, never the creator's personal Discord account. The default activity is **Watching ASTRO • AI Assistant** with Do Not Disturb status.

Use `/presence set` (Bot Owner only) to choose Watching, Playing, Listening, or Competing; enter custom text up to 128 characters; and choose Online, Idle, Do Not Disturb, or Invisible. Use `/presence clear` to restore defaults. Settings persist in `data/bot-presence.json`.

ASTRO also has a built-in programming mentor curriculum that is active in every AI request. It covers JavaScript, TypeScript, Python, Java, C#, C/C++, Rust, Go, HTML/CSS, SQL, Git, algorithms, backend and web APIs, databases, security, testing, debugging, Discord.js, and Minecraft Paper plugin development. It follows a practical debugging and testing workflow, adapts extra guidance to the current task, and must never claim unverified code execution. Use `/train add` with category `Programming` to add your own coding standards, preferred libraries, architecture rules, and project conventions on top of this built-in curriculum. Training entries are saved in `data/training.json` and injected into future AI context; they do not modify source files by themselves.

The tracked config.js loads the public defaults from config.example.js and merges your ignored config.local.js overrides. Never commit real tokens or API keys.

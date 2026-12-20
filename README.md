# Astro — Discord AI

Astro is a multilingual Discord AI assistant connected to its own independently implemented language model. Private settings are stored in config.local.js, which is ignored by Git. The bot uses Discord Do Not Disturb status.

## Setup

1. Install Node.js 20.11 or newer.
2. Copy config.example.js to config.local.js, then fill discord.token and discord.clientId. Install and train Astro LLM using astro_llm/README.md, then set localModel.baseUrl and localModel.apiKey if the model runs on a separate host. For owner-authorized GitHub edits, set ASTRO_GITHUB_TOKEN as a private host environment variable. Never commit tokens or config.local.js.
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

## Hosting startup

For the Pterodactyl startup command, automatic CPU-only Astro LLM dependency installation, and the complete environment-variable list, see [docs/PTERODACTYL-STARTUP.md](docs/PTERODACTYL-STARTUP.md). The startup process preserves the existing `data/` directory and does not reset bot data.

## Astro LLM

- Astro LLM is an independently implemented decoder-only Transformer in astro_llm/. It does not call Gemini, Groq, or another hosted LLM.
- Architecture: UTF-8 byte tokenizer, causal decoder blocks, Rotary Position Embeddings (RoPE), Grouped-Query Attention, RMSNorm, SwiGLU feed-forward layers, tied token embeddings, and an autoregressive training/inference pipeline.
- The Discord bot connects to the Astro inference API at http://127.0.0.1:8090/v1 by default. Set localModel.baseUrl and localModel.apiKey in config.local.js when hosting the model on a separate GPU server.
- Install Python dependencies: python -m pip install -r requirements-astro-llm.txt
- Training guide, smoke-test command, resume support, and dataset licensing checklist: see [astro_llm/README.md](astro_llm/README.md) and [astro_llm/DATASET_POLICY.md](astro_llm/DATASET_POLICY.md). The trainer reserves held-out documents for validation.
- Start the model API: set ASTRO_LLM_CHECKPOINT to the checkpoint path, optionally set ASTRO_LLM_API_KEY, then run python -m astro_llm.server.
- The API returns HTTP 503 until a trained checkpoint exists. Random initialization is never presented as a working trained model.
- No training corpus, pretrained weights, or billion-example dataset is included. Model quality depends on the actual licensed tokens, training compute, and evaluation. A GPU host is required for meaningful scaling.
- The first release is a research prototype: byte-level sequences are long and inference has no KV cache yet. The API accepts function schemas and can parse constrained JSON tool calls, but the model must learn that format from training examples. Discord server actions remain permission-checked in the bot layer.
- Do not train on private Discord conversations or personal data without informed consent. Keep held-out evaluation data separate from training data.
- Repository confidentiality and owner authorization remain enforced by the Discord bot's existing owner-ID checks. The model API key must be stored as a private host environment variable, never committed.
- The local sparse neural memory and existing curriculum are separate memory/training aids; they are not the Astro generative model and do not count as LLM training.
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

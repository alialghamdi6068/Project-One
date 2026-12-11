# Mohammed Discord AI

Discord.js bot with Gemini AI. All editable settings are in `config.js`.

## Setup
1. Install Node.js 20.11+.
2. Run `npm install`.
3. Fill the Discord bot token and Gemini API key in `config.js`.
4. Enable **Message Content Intent** and **Server Members Intent** in the Discord Developer Portal.
5. Invite the bot with the permissions it actually needs, including View Channels, Send Messages, Read Message History, and Use External Emojis if needed.
6. Run `npm start`.

## Owner DM commands
Only Discord user `1293157778030071920` can use these commands, and only in a direct message with the bot:
- `!مhelp`
- `!مstatus Watching Ali Studio`
- `!مstatus Playing Minecraft`
- `!مstatusmode online`
- `!مroom CHANNEL_ID`
- `!مblacklist add USER_ID`
- `!مblacklist remove USER_ID`
- `!مblacklist list`
- `!مguilds`

Presence activity types supported by Discord are Playing, Watching, Listening, and Competing. Discord displays the activity label itself; do not include the word "Watching" in the activity text if you want Discord to show it automatically.

## Important notes
- The bot avatar is uploaded separately in the Discord Developer Portal; a custom image cannot be attached to a Discord presence activity through the normal bot presence API.
- Do not commit real tokens or API keys. The repository config contains placeholders only.
- The profanity list is a simple starter list and must be customized in `config.js`; it is not a perfect Arabic profanity classifier.
- Blacklist data is stored locally in `data/blacklist.json`.
- This starter does not execute arbitrary code or shell commands sent through Discord. Owner controls are allowlisted and run only in DMs.
- Add only the permissions and intents needed by the features you enable.
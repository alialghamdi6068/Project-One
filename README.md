# Mohammed Discord AI + Ali Studio Rich Presence

All manually edited settings are in \`config.js\`. No environment variables are required.

## Install and run

1. Install Node.js 20.11 or later.
2. Run \`npm install\`.
3. Put the Discord bot token and Gemini API key in \`config.js\`.
4. Enable Message Content Intent and Server Members Intent in the Discord Developer Portal.
5. Invite Mohammed with only the permissions needed for the features you use.
6. Start the bot with \`npm start\`.

## Ali Studio Rich Presence on your personal account

The Windows companion uses the official Discord desktop IPC connection. It does not ask for your personal account token and does not automate your account as a self-bot.

1. Create an application named Ali Studio in the Discord Developer Portal.
2. Copy its Application ID into \`desktopPresence.applicationId\` in \`config.js\`.
3. Upload your large and small images under Rich Presence Art Assets. The asset keys must match \`largeImageKey\` and \`smallImageKey\` in \`config.js\`.
4. Open the official Discord desktop app and sign into your personal account.
5. Run \`npm run presence\` in a second terminal.

This companion shows Rich Presence on the personal account running the official desktop app. The application name is the Discord Developer Portal application's name. The RPC activity is shown as Playing.

## Mohammed bot presence

Mohammed's bot presence is controlled independently from \`config.js\` or by sending the owner-only DM commands. Discord's Gateway documentation restricts bot users to the activity fields \`name\`, \`state\`, \`type\`, and \`url\`; custom activity artwork is not available to bot users through the normal bot presence payload. See the official Gateway activity documentation: https://discord.com/developers/docs/events/gateway-events#activity-object-activity-structure

## Owner-only DM commands

Only Discord user \`1293157778030071920\` can use bot configuration and blacklist commands, and only in a direct message with Mohammed.

- \`!مhelp\`
- \`!مstatus Watching Ali Studio\`
- \`!مstatus Playing Minecraft\`
- \`!مstatusmode online\`
- \`!مroom CHANNEL_ID\`
- \`!مblacklist add USER_ID\`
- \`!مblacklist remove USER_ID\`
- \`!مblacklist list\`
- \`!مunblacklist USER_ID\`
- \`!مguilds\`

Blacklist data is saved in \`data/blacklist.json\`; runtime status and AI room changes are saved in \`data/runtime.json\`.

## Server administrator commands

These commands work in a server only when the person issuing them has Discord's **Administrator** permission. No special role ID is used. Mohammed also needs the corresponding permissions and must be above the target member/role in the role hierarchy.

- \`!مadminhelp\`
- \`!مsetroom #channel\`
- \`!مrename #channel new-name\`
- \`!مtopic #channel topic\`
- \`!مslowmode #channel seconds\`
- \`!مlock #channel\` / \`!مunlock #channel\`
- \`!مtimeout @member minutes [reason]\` / \`!مuntimeout @member\`
- \`!مkick @member [reason]\`
- \`!مban confirm @member [reason]\`
- \`!مroleadd @member @role\` / \`!مroleremove @member @role\`

The blacklist is deliberately excluded from server administrator commands. Only the owner ID above can add or remove users from it through DMs.

## Notes

- The profanity detector uses the editable starter word list in \`config.js\`; it is not a perfect language classifier.
- Do not commit real Discord or Gemini credentials to a public repository.
- The bot never executes arbitrary shell commands or arbitrary code sent in Discord messages.
- Mention parsing permits user and role mentions in bot replies, but does not permit @everyone or @here.

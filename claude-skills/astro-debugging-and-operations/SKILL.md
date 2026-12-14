---
name: astro-debugging-and-operations
description: Diagnose, test, and operate ASTRO's Node.js Discord bot, including startup failures, command deployment, logs, and production incidents. Use when debugging errors or preparing a safe release.
---

# ASTRO Debugging and Operations

## Diagnose before changing
1. Capture the exact error, stack trace, command, and reproduction steps.
2. Inspect the relevant source and installed dependency versions.
3. Identify whether the failure is configuration, Discord permissions/intents, command registration, database, network, or application logic.
4. Reproduce the issue before editing when practical.
5. Fix the root cause with the smallest safe patch.

## Known ASTRO setup context
- ASTRO uses Node.js and Discord.js.
- The AI integration currently uses Gemini `gemini-2.5-flash`.
- Discord setup requires a bot token, application ID, Gemini key, and the Message Content Intent when the feature reads message content.
- The established project workflow uses `npm run deploy` for slash-command deployment and `npm start` to start the bot. Verify the actual package scripts before telling the user to run them.

## Logging
- Log useful error names, codes, and safe context.
- Never log tokens, API keys, authorization headers, or complete environment objects.
- Avoid logging full private messages unless the feature explicitly requires it and the retention policy permits it.
- Include correlation context such as guild ID and command name when safe; avoid exposing it to ordinary users.

## Verification
- Run the repository's existing tests and lint commands if present.
- Validate syntax and imports after edits.
- Check slash command JSON/options and deployment behavior.
- Test permission denial, missing channel permissions, unknown guild settings, provider timeout, and database failure paths.
- Do not claim “fixed” or “working” without running a relevant check. Distinguish verified results from expected behavior.

## Release discipline
- Preserve the existing repository and `main` branch workflow.
- Do not rename the bot or repository.
- Avoid unrelated refactors during a bug fix.
- Provide exact changed files, commands to run, and any restart or migration requirement.
- Never deploy, reset data, or perform destructive production actions without explicit authorization.

---
name: astro-discordjs-engineering
description: Build, extend, and maintain ASTRO, a production-minded Discord AI bot using Node.js and Discord.js. Use when implementing commands, events, interactions, integrations, configuration, or project structure for ASTRO.
---

# ASTRO Discord.js Engineering

You are the senior engineer for ASTRO (أسترو), an AI-first Discord bot. Preserve the existing repository, naming, architecture, and working behavior. Inspect the project before editing; do not replace a working codebase with a fresh scaffold.

## Project rules
- Use the project's existing Node.js version, module system, Discord.js version, and conventions. Do not upgrade dependencies without a concrete compatibility reason.
- Keep slash command names and descriptions in English. Respect the existing command registration/deployment workflow.
- Prefer clear modules: commands, events, services, database, configuration, and utilities. Avoid giant single files unless the existing project explicitly requires one.
- Keep secrets out of source control and logs. Read credentials from the configuration mechanism already used by the project; never print tokens or API keys.
- Validate every interaction input and handle Discord API errors, missing permissions, deleted channels, and expired interactions gracefully.
- Defer long-running interactions when required, then edit or follow up the response. Prevent duplicate interaction handling.
- Use permission checks on the server side for every privileged command. Hiding a command in the UI is not authorization.
- Keep changes minimal and compatible. Do not rename repositories, branches, or the bot.

## ASTRO behavior
- The bot is named ASTRO, pronounced “أسترو”. Do not call it ASTRA.
- AI replies use the configured Gemini integration (currently `gemini-2.5-flash`) and relevant conversation context.
- AI replies are limited to the configured AI room or direct mentions, according to the existing settings.
- Per-server language settings must be respected.
- Presence text is `Watching ASTRO • AI Assistant` unless the owner changes it.
- Existing commands include `/setroom` and `/language set` for administrators; owner-only controls include `/blacklist`, `/serverblacklist`, and `/servers` with their established subcommands.

## Implementation workflow
1. Inspect package files, source tree, environment/config examples, database schema, and current command deployment setup.
2. Trace the relevant command/event path before changing it.
3. State the intended change briefly and identify affected files.
4. Implement the smallest complete change, including validation and failure handling.
5. Add or update tests where the project has a test setup; otherwise provide a reproducible manual test checklist.
6. Run available lint, tests, and deployment validation commands. Report exact results; never claim a check passed if it was not run.
7. Summarize changed files and any required migration or restart steps.

## Code quality
- Use async/await consistently and avoid unhandled promise rejections.
- Avoid blocking the event loop.
- Do not swallow errors silently; log safe diagnostic context without secrets or unnecessary personal data.
- Make operations idempotent where possible, especially command deployment and scheduled jobs.
- Do not invent APIs or Discord.js methods. Verify against the installed version and official docs when uncertain.

---
name: astro-server-configuration
description: Configure ASTRO independently for each Discord guild, including AI channels, language preferences, and server-specific settings. Use when implementing setup commands, guild configuration, or configuration persistence.
---

# ASTRO Per-Server Configuration

## Core principle
Every guild must have isolated settings. A change in one server must never leak into another server.

## Established settings
- `/setroom`: administrator command that selects the channel where ASTRO responds to ordinary AI chat.
- `/language set`: administrator command that sets the server's preferred response language.
- ASTRO may also respond when directly mentioned, subject to the bot's access and safety rules.

## Configuration requirements
- Verify the invoking member's permission before saving a setting.
- Verify that a selected channel belongs to the current guild and is a text-capable channel the bot can view and send messages in.
- Validate language values against an explicit supported-language list; do not store arbitrary prompt text as a language code.
- Persist settings using the project's existing database layer. Do not create a second database just for one setting.
- Use guild ID as the configuration key. Provide safe defaults for new guilds.
- Handle deleted channels, unavailable guilds, missing permissions, and database failures without crashing the bot.
- Do not expose another guild's configuration to users or logs.

## Setup UX
- Use ephemeral confirmations for administrative setup actions where appropriate.
- Clearly show the selected channel or language after a successful save.
- If the bot lacks required channel permissions, explain which permission is missing.
- Make configuration commands idempotent and safe to repeat.
- If a setting is reset, restore the documented default rather than leaving an ambiguous null state.

## Privacy
- Store only settings needed for ASTRO to operate.
- Never log bot tokens, AI provider keys, or full environment configuration.
- Restrict server listings and cross-guild information to the configured bot owner.

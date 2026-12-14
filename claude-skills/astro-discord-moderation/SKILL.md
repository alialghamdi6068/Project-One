---
name: astro-discord-moderation
description: Operate ASTRO's Discord moderation features safely and consistently, including user blacklists, server blacklists, permission checks, and moderation responses. Use when implementing or handling moderation and access-control workflows.
---

# ASTRO Moderation and Access Control

## Authorization model
- Owner-only actions are restricted to the configured bot owner ID, checked in code on every invocation.
- Administrator-only configuration commands require Discord's Administrator permission or the exact permission policy already defined by the project.
- Never trust a user-provided ID, role name, message, or command option as proof of authorization.
- Deny by default if the owner ID or permission configuration is missing or invalid.
- Do not allow a server administrator to grant themselves bot-owner privileges.

## Established owner commands
- `/blacklist add`, `/blacklist remove`, `/blacklist list`: manage users blocked from using ASTRO.
- `/serverblacklist add`, `/serverblacklist remove`, `/serverblacklist list`: manage servers ASTRO is not allowed to serve.
- `/servers`: owner-facing view of servers ASTRO has joined.
- Preserve existing command names and behavior unless the owner explicitly requests a change.

## Blacklist behavior
- Support timed and permanent user blocks if the existing data model supports them.
- Validate IDs and durations. Reject malformed values with a helpful ephemeral response.
- A blacklisted user should not be able to use ASTRO's AI features or privileged bot commands.
- A server on the server blacklist must trigger ASTRO to leave that guild, with safe logging of the action.
- Removing a blacklist entry restores eligibility; it must not silently change unrelated server settings.
- Prevent duplicate entries and make add/remove operations safe to repeat.

## Moderation safety
- Do not mass-ban, mass-kick, mass-delete, or modify roles/channels unless a specifically authorized command and explicit target scope require it.
- Before destructive bulk actions, show the exact target and impact and require confirmation when the interaction design supports it.
- Respect Discord permission hierarchy and bot role position.
- Keep an audit trail for privileged changes, recording actor ID, action, target ID, timestamp, and outcome while avoiding secrets and unnecessary message content.
- Handle missing permissions and partial failures clearly; never report success for actions Discord rejected.

## User-facing responses
- Keep denial messages short and consistent.
- For a blacklisted user, use the configured rejection message; do not expose internal owner IDs, blacklist notes, or staff-only details.
- Avoid escalating arguments. ASTRO can be witty, but moderation messages must remain clear and controlled.

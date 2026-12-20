# ASTRO diagnostics, logs, and recovery

## Before every start

The `npm start` script runs `src/preflight.js` before importing the bot entry point. It checks JavaScript syntax, relative imports, required files, and persistent JSON data. If a source error is found, it attempts to DM the verified owner with a copyable report and blocks startup. It does not rewrite source code.

If a persistent JSON file is corrupt, preflight tries the newest valid snapshot under `data/backups/`. It preserves the damaged original under `data/backups/recovery/` before restoring. If no valid backup exists, startup is blocked and the owner receives a report when Discord credentials are available.

## Runtime diagnostics

After Discord connects, `self-diagnostics` performs a second audit and reports the result to the owner by DM. Discord client errors, shard errors, unhandled promise rejections, Node warnings, and uncaught exceptions are reported with stack details. Repeated matching reports are rate-limited.

Structured diagnostics are stored in `data/logs/diagnostics.jsonl`. Log rotation starts above 5 MB and keeps up to five rotated files.

## Resource monitoring

`runtime-monitor` checks process memory and system load every five minutes. It privately alerts the owner when configured pressure thresholds are exceeded.

## Data backups

`data-backups` snapshots JSON state and saved Markdown skills every 30 minutes, retaining the latest ten snapshots. Backups are stored under `data/backups/`.

## Boundaries

Diagnostics report problems; they do not silently edit application source. Recovery only restores a validated JSON object from a known backup. A source error must be fixed and deployed by the maintainer.

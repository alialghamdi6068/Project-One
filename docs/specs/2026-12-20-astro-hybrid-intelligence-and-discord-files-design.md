# ASTRO Hybrid Intelligence and Discord File Delivery

**Implementation status:** Implemented in the 2026-12-20 main-branch update; CI verification pending.

## What changed

- Added a lazy curriculum pipeline that validates stable IDs, categories, prompt/response lengths, echo pairs and repeated-character noise.
- Added bounded recent deduplication and batches of 128 examples by default.
- Persisted associative-memory progress after each batch through the existing JSON store.
- Increased the n-gram model per-call/retained-example limit from 1,500 to 10,000 while preserving vocabulary and transition-table caps.
- Added an owner-only create_discord_file tool. It builds an in-memory UTF-8 Buffer and sends it as a Discord reply attachment; it does not save generated output to disk or GitHub.

## Existing architecture retained

- The optional local GGUF transformer remains the generative model when configured.
- Associative memory and the n-gram model remain bounded helpers; they do not fine-tune transformer weights.
- Arbitrary Discord member messages are not training labels.
- API fallback remains controlled by the existing opt-in configuration.

## Billion-example clarification

The repository does not contain a billion-example verified corpus. Streaming means larger iterable sources can be processed without loading the entire dataset into memory; it does not manufacture a billion high-quality independent examples. Any future corpus needs documented provenance, licensing, deduplication and quality review.

## Safety boundaries

- Preserve Project-One, main, and existing data.
- Generated Discord attachments are available only to the verified Bot Owner.
- Only text/code/document extensions are accepted, with a 7.5 MiB content limit.
- Secrets and configuration files are not attachment output targets.

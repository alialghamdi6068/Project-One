# ASTRO Training and Discord File Delivery — Implementation Notes

## Completed changes in the current commit

1. **Streaming training:** src/training-pipeline.js exports inspectTrainingExample and iterateTrainingBatches. The pipeline is lazy, validates records, bounds batches, and keeps a bounded recent deduplication window.
2. **Checkpointing:** trainNeuralCurriculum accepts onBatch; startup writes associative-memory state after every batch using the existing atomic JSON writer.
3. **N-gram ingestion:** src/local-language-model.js now accepts up to 10,000 examples per call. Vocabulary remains capped at 8,192 tokens and transition tables at 180,000 entries.
4. **Discord attachments:** src/discord-files.js validates filenames, extension allowlist, non-empty UTF-8 content and a 7.5 MiB maximum. src/index.js registers the action only for the verified Bot Owner.
5. **Tests:** Added training-pipeline, Discord attachment and 1,600-example n-gram regression tests. npm test discovers the new *.test.js files; npm run check checks both new source modules.

## Verification commands

```bash
npm run check
npm test
```

The GitHub Actions Verify workflow is the authoritative runtime check for this commit. Do not treat a queued or running workflow as a pass.

## Limits

- No billion-example corpus is bundled or trained.
- Streaming can consume iterable data in bounded batches; exact global deduplication across an arbitrarily large corpus requires a separate persistent index.
- The GGUF model is inference-only in this change. Transformer fine-tuning requires a suitable training dataset and GPU workflow.

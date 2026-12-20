# ASTRO native hybrid engine

ASTRO's default response path is local-first. External providers are only constructed when `apiFallback.enabled` is explicitly set to `true`.

## Local components
- **Associative memory:** sparse feature vectors retrieve owner-only examples and shared curriculum examples. Arbitrary member messages are not accepted as training labels.
- **Local language model:** a compact, word-tokenized, variable-order n-gram model trained from the curated curriculum. It stores token counts and predicts the next token from up to four preceding tokens. This is a real trainable statistical language model, but it is not a transformer or general-purpose LLM.
- **Task planner:** recognizes common build, debugging, refactoring and review requests and returns explicit execution stages and constraints.
- **Discord tools:** supported server actions continue through the existing permission-checked action handlers.

## Persistence
The language-model checkpoint is stored at `data/local-language-model.json`. It is trained idempotently by curriculum example ID at startup. Existing checkpoints are loaded and extended, not reset. Runtime data must not be committed.

## Limits
The model is intentionally small for CPU-only hosting. It can reproduce local language patterns when a prompt shares contexts with training examples. It may return no answer when context confidence is insufficient. It does not understand arbitrary facts, reason like a large transformer, or learn from every member message. The neural feature layer and n-gram language model are distinct components.

## API fallback
Gemini, Groq and the optional local OpenAI-compatible endpoint remain opt-in. The default configuration keeps `apiFallback.enabled` false. The native model does not make network calls.

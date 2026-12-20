# Local model manual checks

The repository owner will run the test suite. Suggested checks:
1. Start ASTRO with API fallback disabled and confirm the local checkpoint loads.
2. Restart and confirm curriculum IDs are not trained twice.
3. Ask a known curriculum question and confirm retrieval takes priority.
4. Ask an unseen question and confirm ASTRO does not invent an answer when context confidence is insufficient.
5. Confirm ordinary member messages do not mutate owner-only neural memory or shared curriculum weights.
6. Enable API fallback only in local configuration and verify it is the only route to external providers.

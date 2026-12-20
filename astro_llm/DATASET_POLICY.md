# Astro training data policy and dataset checklist

Use reputable, licensed sources and preserve each source's name, version, license, URL, retrieval date, and any attribution requirements in a local manifest. Do not assume public download means permission to train.

Suggested dataset categories:
- Arabic and Saudi/Gulf conversational text with explicit training rights.
- English and multilingual text with explicit training rights.
- Source code repositories whose licenses permit the intended use; preserve license notices and exclude secrets.
- Technical documentation, textbooks, and Q&A content with compatible licenses.
- Carefully authored instruction/response examples covering helpful answers, refusal boundaries, tool-call JSON, and programming tasks.

Before training:
1. Verify license and terms for every source.
2. Remove personal data, credentials, API keys, access tokens, and private conversations.
3. Deduplicate documents and remove low-quality, spam, and malformed records.
4. Balance languages and domains; don't let one giant source dominate.
5. Keep a separate evaluation corpus that is never included in training.
6. Record dataset hashes and the exact training command with each run.

Never describe a number of files, rows, or tokens as "examples learned" unless it was measured. Dataset size is not model capability. Do not use synthetic output from a weak/random checkpoint as ground-truth training data.

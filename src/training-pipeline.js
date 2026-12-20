const DEFAULT_BATCH_SIZE = 128;
const MAX_BATCH_SIZE = 1024;
const MAX_RECENT_KEYS = 50000;
const MAX_INPUT_CHARS = 1200;
const MAX_OUTPUT_CHARS = 1800;

function normalizeText(value, limit) {
  return String(value ?? "").normalize("NFKC").replace(/\u0000/g, "").replace(/\s+/g, " ").trim().slice(0, limit);
}

export function inspectTrainingExample(example, { minInputChars = 1, minOutputChars = 8 } = {}) {
  if (!example || typeof example !== "object" || Array.isArray(example)) return { accepted: false, reason: "invalid-record" };
  const id = normalizeText(example.id, 120);
  const category = normalizeText(example.category, 48);
  const input = normalizeText(example.input, MAX_INPUT_CHARS);
  const output = normalizeText(example.output, MAX_OUTPUT_CHARS);
  if (!id) return { accepted: false, reason: "missing-id" };
  if (!category) return { accepted: false, reason: "missing-category" };
  if (input.length < minInputChars || output.length < minOutputChars) return { accepted: false, reason: "low-information" };
  if (input.toLocaleLowerCase() === output.toLocaleLowerCase()) return { accepted: false, reason: "echo-pair" };
  if (/^(.)\1{7,}$/u.test(input) || /^(.)\1{7,}$/u.test(output)) return { accepted: false, reason: "repeated-character-noise" };
  return { accepted: true, example: { id, category, input, output } };
}

export function* iterateTrainingBatches(sources = [], options = {}) {
  const batchSize = Math.max(1, Math.min(MAX_BATCH_SIZE, Math.floor(Number(options.batchSize) || DEFAULT_BATCH_SIZE)));
  const maxExamples = options.maxExamples === undefined ? Number.MAX_SAFE_INTEGER : Math.max(0, Math.floor(Number(options.maxExamples) || 0));
  const recentLimit = Math.max(100, Math.min(MAX_RECENT_KEYS, Math.floor(Number(options.recentLimit) || MAX_RECENT_KEYS)));
  const recentIds = new Set(), recentPairs = new Set(), idQueue = [], pairQueue = [];
  let batch = [], accepted = 0;
  const sourceList = Array.isArray(sources) ? sources : [sources];
  for (const source of sourceList) {
    if (!source || typeof source[Symbol.iterator] !== "function") continue;
    for (const raw of source) {
      if (accepted >= maxExamples) break;
      const inspected = inspectTrainingExample(raw, options);
      if (!inspected.accepted) continue;
      const example = inspected.example;
      const pairKey = example.input.toLocaleLowerCase() + "\u0000" + example.output.toLocaleLowerCase();
      if (recentIds.has(example.id) || recentPairs.has(pairKey)) continue;
      recentIds.add(example.id); recentPairs.add(pairKey);
      idQueue.push(example.id); pairQueue.push(pairKey);
      while (idQueue.length > recentLimit) recentIds.delete(idQueue.shift());
      while (pairQueue.length > recentLimit) recentPairs.delete(pairQueue.shift());
      batch.push(example); accepted++;
      if (batch.length >= batchSize) { yield batch; batch = []; }
    }
    if (accepted >= maxExamples) break;
  }
  if (batch.length) yield batch;
}

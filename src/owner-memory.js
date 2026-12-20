const VERSION = 1;
const MAX_ENTRIES = 500;
const MAX_TEXT = 1200;
const STOP_WORDS = new Set([
  "هذا","هذي","هاذا","اللي","على","من","في","عن","مع","الى","إلى","ابي","ابغى","ودي",
  "the","and","for","that","this","with","from","have","will","your","you","are"
]);

function clean(value, limit = MAX_TEXT) {
  return String(value ?? "").replace(/\\s+/g, " ").trim().slice(0, limit);
}

function terms(value) {
  return clean(value, 3000).toLocaleLowerCase().match(/[\\p{L}\\p{N}]{2,}/gu) ?? [];
}

export function createOwnerMemory() {
  return { version: VERSION, entries: [] };
}

function normalize(input) {
  if (!input || input.version !== VERSION || !Array.isArray(input.entries)) return createOwnerMemory();
  return {
    version: VERSION,
    entries: input.entries.filter(item => item && typeof item.text === "string")
      .slice(-MAX_ENTRIES)
      .map(item => ({
        id: clean(item.id, 80),
        text: clean(item.text),
        createdAt: Number(item.createdAt) || 0,
        updatedAt: Number(item.updatedAt) || 0
      })).filter(item => item.text)
  };
}

export function extractOwnerMemoryRequest(value) {
  const text = clean(value);
  const patterns = [
    /^(?:احفظ|احفظ لي|سجل|خزن|تذكر|لا تنسى|لا تنس|خل ببالك)\\s*(?:أن|ان|إن|انه|إنه|إنّ|:)?\\s*([\\s\\S]+)$/iu,
    /^(?:remember|save|store|keep in mind)\\s+(?:that\\s+)?([\\s\\S]+)$/iu
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) return clean(match[1]);
  }
  return "";
}

export function rememberOwnerFact(input, text) {
  const state = normalize(input);
  const value = clean(text);
  if (value.length < 3) return { state, added: false, reason: "empty" };
  const existing = state.entries.find(item => item.text.toLocaleLowerCase() === value.toLocaleLowerCase());
  if (existing) {
    existing.updatedAt = Date.now();
    return { state, added: false, duplicate: true };
  }
  state.entries.push({ id: "owner-" + Date.now().toString(36), text: value, createdAt: Date.now(), updatedAt: Date.now() });
  if (state.entries.length > MAX_ENTRIES) state.entries.splice(0, state.entries.length - MAX_ENTRIES);
  return { state, added: true, duplicate: false };
}

export function recallOwnerFacts(input, query, limit = 5) {
  const state = normalize(input);
  const queryTerms = [...new Set(terms(query).filter(term => !STOP_WORDS.has(term)))];
  if (!queryTerms.length) return [];
  return state.entries.map(entry => {
    const textTerms = new Set(terms(entry.text));
    const matches = queryTerms.filter(term => textTerms.has(term) || [...textTerms].some(candidate =>
      candidate.length >= 4 && term.length >= 4 && (candidate.startsWith(term) || term.startsWith(candidate))
    ));
    const score = matches.length / Math.max(1, Math.sqrt(queryTerms.length));
    return { ...entry, score: Number(score.toFixed(3)) };
  }).filter(item => item.score >= 0.35)
    .sort((a, b) => b.score - a.score || b.updatedAt - a.updatedAt)
    .slice(0, Math.max(1, Math.min(10, Number(limit) || 5)));
}

export function buildOwnerMemoryContext(input, query) {
  const matches = recallOwnerFacts(input, query, 5);
  if (!matches.length) return "";
  return "[OWNER'S EXPLICIT LONG-TERM MEMORIES — private to the verified ASTRO owner]\\n" +
    matches.map((item, index) => (index + 1) + ". " + item.text).join("\\n") +
    "\\nUse these as remembered facts when relevant. If the current message corrects a memory, trust the current correction.";
}

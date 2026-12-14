const MAX_ENTRY_CHARS = 50000;
const MAX_CONTEXT_CHARS = 24000;

function slug(value) {
  return String(value ?? "").normalize("NFKC").trim().toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 64);
}

export function addTraining(entries = {}, input = {}) {
  const state = entries && typeof entries === "object" && !Array.isArray(entries) ? { ...entries } : {};
  const name = String(input.name ?? "").trim().slice(0, 80);
  const key = slug(name);
  const category = ["style", "knowledge", "programming"].includes(input.category) ? input.category : "";
  const content = String(input.content ?? "").trim();
  if (!key || !category || !content) throw new Error("Training name, category and content are required.");
  if (content.length > MAX_ENTRY_CHARS) throw new Error("Training content exceeds 50,000 characters.");
  state[key] = { name, category, content, userId: /^\d{17,20}$/.test(String(input.userId ?? "")) ? String(input.userId) : null, updatedAt: Date.now() };
  return { entries: state, key, changed: true };
}

export function removeTraining(entries = {}, name) {
  const state = entries && typeof entries === "object" && !Array.isArray(entries) ? { ...entries } : {};
  const key = slug(name);
  if (!key || !Object.hasOwn(state, key)) return { entries: state, changed: false };
  delete state[key];
  return { entries: state, changed: true };
}

export function buildTrainingContext(entries = {}, userId = null) {
  const values = Object.values(entries && typeof entries === "object" ? entries : {});
  const styles = values.filter(item => item?.category === "style" && (!item.userId || String(item.userId) === String(userId ?? "")));
  const knowledge = values.filter(item => item?.category === "knowledge");
  const programming = values.filter(item => item?.category === "programming");
  const sections = [];
  if (styles.length) sections.push("[OWNER TRAINING — STYLE]\n" + styles.map(item => "- " + item.name + ": " + item.content).join("\n"));
  if (knowledge.length) sections.push("[OWNER TRAINING — KNOWLEDGE]\n" + knowledge.map(item => "- " + item.name + ": " + item.content).join("\n"));
  if (programming.length) sections.push("[OWNER TRAINING — PROGRAMMING]\\n" + programming.map(item => "- " + item.name + ": " + item.content).join("\\n"));
  return sections.join("\n\n").slice(0, MAX_CONTEXT_CHARS);
}

const replacements = [
  [/إ|أ|آ/g, "ا"], [/ى/g, "ي"], [/ـ/g, ""], [/ؤ/g, "و"], [/ئ/g, "ي"]
];

export function normalizeArabic(text) {
  let value = String(text ?? "").normalize("NFKC");
  for (const [pattern, replacement] of replacements) value = value.replace(pattern, replacement);
  return value.replace(/[ًٌٍَُِّْ]/g, "").replace(/\s+/g, " ").trim();
}

export const saudiDialectGuidance = [
  "Use natural Saudi Arabic when the user speaks Arabic, especially everyday Najdi/Gulf Saudi phrasing.",
  "Prefer concise conversational wording such as وش تبي، أبشر، تم، ما عليك، خلني أشوف، مضبوط، مو كذا.",
  "Avoid stiff Modern Standard Arabic unless the user asks for formal Arabic.",
  "Do not force slang into every sentence; match the user's tone and keep technical terms accurate."
].join(" ");

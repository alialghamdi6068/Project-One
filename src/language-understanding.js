import { franc } from "franc-min";

const ARABIC_SCRIPT = /[\u0600-\u06FF]/u;
const ARABIZI_HINTS = /\b(?:wallah|walla|shlon|shlonak|shlonik|esh|eish|weish|wesh|abgha|abغى|abi|y3ni|3adi|mafi|mafi|mub|mob)\b/iu;

export function normalizeArabicForUnderstanding(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/هاذا/gu, "هذا")
    .replace(/هاذي/gu, "هذي")
    .replace(/المشكله/gu, "المشكلة")
    .replace(/الموجوده/gu, "الموجودة")
    .replace(/الاخطاء/gu, "الأخطاء")
    .replace(/([\p{L}])\1{2,}/gu, "$1$1")
    .replace(/[!?؟.,،؛:]{2,}/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectMessageLanguage(value) {
  const text = String(value ?? "").trim();
  if (!text) return "unknown";
  const hasArabic = ARABIC_SCRIPT.test(text);
  const hasLatin = /[A-Za-z]/.test(text);
  if (hasArabic && hasLatin) return "Arabic mixed with English";
  if (hasArabic) return "Arabic; infer the regional dialect from wording and context";
  if (ARABIZI_HINTS.test(text)) return "Arabizi (Arabic written with Latin characters/numbers)";
  try {
    const code = franc(text, { minLength: 10 });
    return code === "und" ? "unknown or mixed language" : "language code: " + code;
  } catch {
    return "unknown or mixed language";
  }
}

export function buildLanguageUnderstandingContext(value) {
  const original = String(value ?? "").trim();
  const normalized = normalizeArabicForUnderstanding(original);
  const language = detectMessageLanguage(original);
  return [
    "[LANGUAGE UNDERSTANDING HINT — ORIGINAL MESSAGE IS AUTHORITATIVE]",
    "Detected language style: " + language,
    "Original text: " + original,
    "Normalized spelling aid (not a replacement): " + normalized,
    "Interpret the original message using the conversation and reply target. The normalized line only helps with spelling and elongated letters; it is not a translation and may be imperfect.",
    "[END LANGUAGE UNDERSTANDING HINT]"
  ].join("\n");
}

import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeArabicForUnderstanding,
  detectMessageLanguage,
  buildLanguageUnderstandingContext
} from "../src/language-understanding.js";

test("normalizes stretched Saudi Arabic and common spelling slips without changing the original", () => {
  assert.equal(
    normalizeArabicForUnderstanding("يااا استروو هاذااا وش المشكله؟؟"),
    "ياا استروو هذاا وش المشكلة"
  );
});

test("detects Arabic, mixed Arabic-English, and Arabizi messages", () => {
  assert.match(detectMessageLanguage("وش تبي أسوي لك؟"), /Arabic/);
  assert.match(detectMessageLanguage("ASTRO وش السالفة؟"), /mixed/);
  assert.match(detectMessageLanguage("wallah shlonak"), /Arabizi/);
});

test("provides the original message and a separate spelling aid to the AI", () => {
  const context = buildLanguageUnderstandingContext("ابيك تشوف الكود يا استرو");
  assert.match(context, /Original text: ابيك تشوف الكود يا استرو/);
  assert.match(context, /Normalized spelling aid/);
  assert.match(context, /ORIGINAL MESSAGE IS AUTHORITATIVE/);
});

test("corrects common Saudi Arabic spelling slips while preserving negation", async () => {
  const { correctArabicSpelling } = await import("../src/language-understanding.js");
  const result = correctArabicSpelling("هاذا الي ابيه بس مابي تغيره");
  assert.equal(result.corrected, "هذا اللي ابيه بس مابي تغيره");
  assert.match(result.corrected, /مابي/);
});
test("normalizes elongated Saudi dialect words", async () => {
  const { correctArabicSpelling } = await import("../src/language-understanding.js");
  assert.equal(correctArabicSpelling("مرررره ابغاك تسويها").corrected, "مرة ابغاك تسويها");
});

const SAFE_PATH = /^(?:(?:src|plugins|data|test)\/[a-zA-Z0-9_./-]{1,180}|(?:README\.md|package\.json|config\.example\.js))$/;

function normalizeRequestText(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/([\p{L}])\1{2,}/gu, "$1$1")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function parseOwnerFileRequest(content) {
  const text = normalizeRequestText(content);
  if (!text) return null;

  if (
    /^(?:(?:اعرض|استعرض|ورني|طلع|عطني|هات|قائمة)\s+(?:لي\s+)?(?:كل\s+)?(?:ملفات(?:\s+المشروع)?|هيكل المشروع|شجرة الملفات)|(?:list|show)\s+(?:all\s+)?(?:project\s+)?files)$/iu.test(text) ||
    /(?:وش|ايش)\s+(?:ملفات|هيكل)\s+(?:مشروعك|المشروع)/iu.test(text)
  ) {
    return { action: "list" };
  }

  const auditIntent =
    /\b(?:audit|review|inspect|analy[sz]e|diagnose)\b/iu.test(text) ||
    /\b(?:report|check)\b.{0,50}\b(?:project|code|files|repo|bugs|issues|errors)\b/iu.test(text) ||
    /(?:راجع|افحص|افحصلي|شيك|شيكلي|حلل|دقق).{0,25}(?:مشروع|الكود|ملفات|بوت|كودك|مشروعك)/iu.test(text) ||
    /(?:تقرير شامل|فحص شامل|مراجعة شاملة|تحليل شامل)/iu.test(text) ||
    /تقرير.{0,55}(?:مشروع|كود|ملفات|برنامج|بوت|مشاكل|اخطاء|عيوب)/iu.test(text) ||
    /(?:وش|ايش|عطني|اعطني|طلع|ورني|قل لي|قولي).{0,55}(?:مشاكل|مشكلة|اخطاء|عيوب|bugs|issues)/iu.test(text) ||
    /(?:مشاكل|اخطاء|عيوب).{0,55}(?:مشروع|كود|ملفات|بوت|فيه|عنده)/iu.test(text) ||
    /(?:مشروعك|المشروع|الكود|ملفاتك).{0,45}(?:فيه|وش|مشاكل|اخطاء|عيوب)/iu.test(text);
  if (auditIntent) return { action: "audit" };

  const read = text.match(/^(?:اقرا|اقرأ|اعرض|افتح|read|show)\s+(?:ملف\s+)?([\s\S]+)$/iu);
  if (read && /\.(?:js|json|md|txt|yml|yaml)$/iu.test(read[1].trim())) {
    const target = read[1].trim().replace(/^\/+/, "");
    return SAFE_PATH.test(target) ? { action: "read", path: target } : null;
  }

  const remove = text.match(/^(?:احذف|امسح|delete)\s+(?:ملف\s+)?([\s\S]+)$/iu);
  if (remove) {
    const target = remove[1].trim().replace(/^\/+/, "");
    return SAFE_PATH.test(target) ? { action: "delete", path: target } : null;
  }
  return null;
}

export function parseChannelCreationRequest(content) {
  const text = String(content ?? "").trim();
  const match = text.match(/(?:انشئ|أنشئ|سو|سوي|افتح|create)\s+(?:(?:روم|قناة|channel)\s+)?(?:كتابي|كتابة|نصي|text\s+)?([\p{L}\p{N}_-]{2,90})/iu);
  if (!match || !/(?:انشئ|أنشئ|سو|سوي|افتح|create)\s+(?:روم|قناة|channel)/iu.test(text)) return null;
  const name = match[1].toLowerCase().replace(/[^\p{L}\p{N}_-]/gu, "-").replace(/-+/g, "-").slice(0, 90);
  if (!name) return null;
  const type = /(?:صوتي|فويس|voice)/iu.test(text) ? "voice" : "text";
  return { action: "createChannel", name, type };
}

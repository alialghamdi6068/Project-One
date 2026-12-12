const SAFE_PATH = /^(?:(?:src|plugins|data|test)\/[a-zA-Z0-9_./-]{1,180}|(?:README\.md|package\.json|config\.example\.js))$/;

export function parseOwnerFileRequest(content) {
  const text = String(content ?? "").trim();
  if (/^(?:اعرض|استعرض|ورني|قائمة)\s+(?:كل\s+)?(?:ملفات|ملفات المشروع)|^(?:list|show)\s+(?:project\s+)?files$/iu.test(text)) {
    return { action: "list" };
  }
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

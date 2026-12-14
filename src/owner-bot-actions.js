export function parseOwnerBotAction(content) {
  const text = String(content ?? "").trim();
  if (!text) return null;

  if (/(?:اعرض|ورني|أرني|قائمة|list|show)\s*(?:(?:ال)?بلاك\s*ليست|blacklist)|(?:(?:ال)?بلاك\s*ليست|blacklist)\s*(?:list|قائمة)/iu.test(text)) {
    return { action: "listBlacklist" };
  }

  const mentions = [...text.matchAll(/<@!?(\d{17,20})>/g)].map(match => match[1]);
  const targetId = mentions[0] ?? text.match(/(?:^|\s)(\d{17,20})(?=$|\s)/)?.[1] ?? null;

  if (/(?:شيله|شيل|احذفه|أحذفه|فكه|فك|ازله|أزله|remove|unblacklist)\s*(?:من\s*)?(?:(?:ال)?بلاك\s*ليست|blacklist)|(?:remove|unblacklist)\s+.*(?:blacklist)/iu.test(text)) {
    return { action: "removeBlacklist", targetId };
  }

  if (/(?:حطه|حط|ضيفه|ضفه|أضفه|اضفه|اضيفه|add)\s*(?:في\s*|ب\s*|الى\s*|إلى\s*)?(?:(?:ال)?بلاك\s*ليست|blacklist)|(?:blacklist|(?:ال)?بلاك\s*ليست)\s+.*(?:<@!?\d{17,20}>|\d{17,20})/iu.test(text)) {
    return { action: "addBlacklist", targetId };
  }

  return null;
}

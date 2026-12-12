const SNOWFLAKE = String.raw`\\d{17,20}`;

function targetFrom(text, ignoredUserIds = []) {
  const mentions = [...text.matchAll(/<@!?(\\d{17,20})>/g)].map(match => match[1]);
  const ignored = new Set(ignoredUserIds.map(String));
  const mentionId = mentions.find(id => !ignored.has(id));
  const rawId = mentionId ? null : text.match(new RegExp(`(?:^|\\\\s)(${SNOWFLAKE})(?=$|\\\\s)`));
  return mentionId ?? rawId?.[1] ?? null;
}

export function parseModerationRequest(content, ignoredUserIds = []) {
  const text = String(content ?? "").trim();
  if (!text || /(?:لا\\s+(?:تحظر|تبند|تطرد|تعطيه\\s+تايم)|don't\\s+(?:ban|kick|timeout)|do\\s+not\\s+(?:ban|kick|timeout))/iu.test(text)) return null;

  if (/(?:احذف|امسح|نظف|delete|purge|clear)\\s*(?:آخر\\s*)?(\\d{1,3})\\s*(?:رسالة|رسائل|messages?|msgs?)?/iu.test(text)) {
    const match = text.match(/(?:احذف|امسح|نظف|delete|purge|clear)\\s*(?:آخر\\s*)?(\\d{1,3})\\s*(?:رسالة|رسائل|messages?|msgs?)?/iu);
    const count = Number(match[1]);
    return Number.isInteger(count) && count >= 1 && count <= 100 ? { action: "purge", count } : null;
  }

  if (/(?:تايم\\s*اوت|timeout|mute)\\b?/iu.test(text)) {
    const targetId = targetFrom(text, ignoredUserIds);
    const durationMatch = text.match(/(\\d{1,5})\\s*(m|min|minutes?|دقيقة|دقايق|h|hours?|ساعة|ساعات|d|days?|يوم|ايام)/iu);
    if (!targetId || !durationMatch) return null;
    const unit = durationMatch[2].toLowerCase();
    const factor = /^(?:m|min|minutes?|دقيقة|دقايق)$/iu.test(unit) ? 60000 :
      /^(?:h|hours?|ساعة|ساعات)$/iu.test(unit) ? 3600000 : 86400000;
    const durationMs = Number(durationMatch[1]) * factor;
    return durationMs >= 60000 && durationMs <= 28 * 86400000
      ? { action: "timeout", targetId, durationMs } : null;
  }

  if (/(?:اطرد|طرد|kick)\\b?/iu.test(text)) {
    const targetId = targetFrom(text, ignoredUserIds);
    return targetId ? { action: "kick", targetId } : null;
  }

  if (/(?:احظر|حظر|بند|ابند|ban)\\b?/iu.test(text)) {
    const targetId = targetFrom(text, ignoredUserIds);
    return targetId ? { action: "ban", targetId } : null;
  }
  return null;
}

export function parseBanRequest(content, ignoredUserIds = []) {
  const request = parseModerationRequest(content, ignoredUserIds);
  return request?.action === "ban" ? request : null;
}

export function isModerationConfirmation(content) {
  return /^(?:أكد|اكد|تأكيد|تاكيد|confirm|yes)$/iu.test(String(content ?? "").trim());
}

export function isModerationCancellation(content) {
  return /^(?:الغاء|إلغاء|الغي|cancel|no)$/iu.test(String(content ?? "").trim());
}

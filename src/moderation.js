const SNOWFLAKE = String.raw`\d{17,20}`;

export function parseBanRequest(content, ignoredUserIds = []) {
  const text = String(content ?? "").trim();
  if (!text || /(?:لا\s+تحظر|لا\s+تبند|don't\s+ban|do\s+not\s+ban)/iu.test(text)) return null;

  const asksToBan = /(?:^|\s)(?:ban|bann?ed?)(?=\s|$)|(?:احظر|حظر|بند|ابند)/iu.test(text);
  if (!asksToBan) return null;

  const mentions = [...text.matchAll(/<@!?(\\d{17,20})>/g)].map(match => match[1]);
  const ignored = new Set(ignoredUserIds.map(String));
  const mentionId = mentions.find(id => !ignored.has(id));
  const rawId = mentionId ? null : text.match(new RegExp(`(?:^|\\\\s)(${SNOWFLAKE})(?=$|\\\\s)`));
  const targetId = mentionId ?? rawId?.[1] ?? null;
  if (!targetId) return null;
  return { action: "ban", targetId };
}

export function isModerationConfirmation(content) {
  return /^(?:أكد|اكد|تأكيد|تاكيد|confirm|yes)$/iu.test(String(content ?? "").trim());
}

export function isModerationCancellation(content) {
  return /^(?:الغاء|إلغاء|الغي|cancel|no)$/iu.test(String(content ?? "").trim());
}

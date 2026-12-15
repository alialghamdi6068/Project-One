const SNOWFLAKE = /^\d{17,20}$/;

export function getBotStaffRole(userId, ownerId, access = {}) {
  const id = String(userId ?? "");
  if (id && id === String(ownerId ?? "")) return "owner";
  if ((access.managers ?? []).map(String).includes(id)) return "manager";
  if ((access.admins ?? []).map(String).includes(id)) return "admin";
  return "user";
}

export function parsePrivateNavigationRequest(content) {
  const text = String(content ?? "").normalize("NFKC").trim();
  if (!text) return null;

  const targetMention = text.match(/<@!?(\d{17,20})>/);
  const targetId = targetMention?.[1] ?? text.match(/(?:^|\s)(\d{17,20})(?=$|\s)/)?.[1] ?? null;
  const asksForPrivate = /(?:خاص|الخاص|بالخاص|على الخاص)/iu.test(text);
  if (!asksForPrivate) return null;

  const instruction = text.match(/(?:قوله|قل له|قول له|قلي له|ارسل له|أرسل له|اكتب له|رسل له|وقله|وقل له)\s+([\s\S]+)$/iu);
  const messageText = instruction?.[1]?.trim() ?? null;

  if (targetId && /(?:روح|اذهب|ادخل|افتح|كلم|راسل|رسل|تعال|تواصل|ودني|خلني|send|dm|message)/iu.test(text)) {
    return SNOWFLAKE.test(targetId)
      ? { action: "dmStaff", targetId, ...(messageText ? { messageText } : {}) }
      : null;
  }

  // Name-based requests such as: "روح لخاص مورق قوله الله يزوجك".
  if (messageText) {
    const beforeInstruction = text.slice(0, instruction.index).replace(/<@!?\d{17,20}>/g, " ");
    const targetMatch = beforeInstruction.match(/(?:روح|اذهب|ادخل|افتح)\s+(?:ل|الى|إلى)?\s*(?:ال)?خاص\s+(.+?)\s*$/iu);
    const targetName = targetMatch?.[1]?.trim();
    if (targetName && targetName.length <= 80) {
      return { action: "dmStaff", targetName, messageText };
    }
  }

  if (/(?:تعال|تعالوا|كلمني|راسلني|ادخل|افتح|انتقل)(?:\s+(?:لي|عندي|معي))?.{0,24}(?:خاص|الخاص|بالخاص|على الخاص)|روح\s+(?:لي|عندي|معي).{0,24}(?:خاص|الخاص|بالخاص|على الخاص)/iu.test(text)) {
    return { action: "openRequesterDm" };
  }
  return null;
}

export function buildBotStaffIdentity(userId, ownerId, access = {}) {
  const role = getBotStaffRole(userId, ownerId, access);
  if (role === "owner") return "The current user is ASTRO's verified Bot Owner and developer.";
  if (role === "manager") return "The current user is a globally assigned ASTRO Bot Manager.";
  if (role === "admin") return "The current user is a globally assigned ASTRO Bot Admin.";
  return "The current user has no global ASTRO staff role.";
}

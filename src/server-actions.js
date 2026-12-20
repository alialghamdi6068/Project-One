import { PermissionsBitField } from "discord.js";

const FLAGS = PermissionsBitField.Flags;
const mention = /<@!?(\d{17,20})>/;
const roleMention = /<@&(\d{17,20})>/;
const channelMention = /<#(\d{17,20})>/;

function targetId(text, pattern = mention, ignoredIds = []) {
  const flags = pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g";
  return [...text.matchAll(new RegExp(pattern.source, flags))]
    .map(match => match[1]).find(id => !ignoredIds.includes(id)) ?? null;
}

function cleanName(value, max = 90) {
  return String(value ?? "").trim().replace(/^["'`]|["'`]$/g, "").replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}_-]/gu, "-").replace(/-+/g, "-").slice(0, max);
}

function cleanNickname(value) {
  return String(value ?? "").trim().replace(/^["'\`]|["'\`]$/g, "").replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N} _.-]/gu, "").slice(0, 32);
}

export function parseServerAction(content, currentChannelId, ignoredUserIds = [], referencedMessageId = null) {
  const text = String(content ?? "").trim();
  const negatedArabic = /(?:^|\s)لا\s+(?:(?:تسوي|تنفذ|تعطيه?|تعطيها|تعطيهم)\s+(?:(?:له|لها|لي|لهم)\s+)?)?(?:تبند|بند|باند|احظر|تحظر|حظر|اطرد|تطرد|طرد|تايم\s*اوت|ميوت|تحذف|احذف|تمسح|امسح|تنظف|نظف|تقفل|اقفل|تفتح|افتح|تنشئ|انشئ|تغير|غير|تضيف|اضف|تشيل|شيل|روم|قناة|كاتيجوري|رتبة|رول)(?=\s|$|[،,.!?؟])/iu;
  const negatedEnglish = /(?:^|\s)(?:please\s+)?(?:don't|do not)\s+(?:ban|kick|timeout|mute|delete|purge|clear|lock|unlock|create|rename|add|remove)(?=\s|$|[,.!?])/iu;
  if (!text || negatedArabic.test(text) || negatedEnglish.test(text)) return null;

  if (/(?:احذف|امسح|delete)\s+(?:هذي\s+)?(?:الرسالة|رساله|الرساله|this\s+message|that\s+message)/iu.test(text)) {
    return referencedMessageId ? { action: "messageDelete", messageId: referencedMessageId } : null;
  }

  let match;
  if (/(?:احذف|امسح|نظف|delete|purge|clear)\s*(?:آخر\s*)?(\d{1,3})\s*(?:رسالة|رسائل|messages?|msgs?)?/iu.test(text)) {
    match = text.match(/(?:احذف|امسح|نظف|delete|purge|clear)\s*(?:آخر\s*)?(\d{1,3})/iu);
    const count = Number(match[1]);
    return count >= 1 && count <= 100 ? { action: "purge", count } : null;
  }

  if (/(?:فك\s*(?:التايم\s*اوت|تايم\s*اوت|الميوت)|untimeout)/iu.test(text)) {
    const userId = targetId(text, mention, ignoredUserIds);
    return userId ? { action: "timeoutRemove", targetId: userId } : null;
  }
  if (/(?:فك\s*(?:الباند|باند)|unban)/iu.test(text)) {
    const userId = targetId(text, mention, ignoredUserIds);
    return userId ? { action: "unban", targetId: userId } : null;
  }
  if (/(?:تايم\s*اوت|timeout|mute)/iu.test(text)) {
    const userId = targetId(text, mention, ignoredUserIds);
    const duration = text.match(/(\d{1,5})\s*(m|min|minutes?|دقيقة|دقايق|h|hours?|ساعة|ساعات|d|days?|يوم|ايام)/iu);
    if (!userId || !duration) return null;
    const unit = duration[2].toLowerCase();
    const factor = /^(?:m|min|minutes?|دقيقة|دقايق)$/iu.test(unit) ? 60000 :
      /^(?:h|hours?|ساعة|ساعات)$/iu.test(unit) ? 3600000 : 86400000;
    const durationMs = Number(duration[1]) * factor;
    return durationMs >= 60000 && durationMs <= 28 * 86400000 ? { action: "timeout", targetId: userId, durationMs } : null;
  }
  if (/(?:بند|ابند|احظر|حظر|ban)/iu.test(text)) {
    const userId = targetId(text, mention, ignoredUserIds);
    return userId ? { action: "ban", targetId: userId } : null;
  }
  if (/(?:اطرد|طرد|kick)/iu.test(text)) {
    const userId = targetId(text, mention, ignoredUserIds);
    return userId ? { action: "kick", targetId: userId } : null;
  }

  if (/(?:انشئ|أنشئ|سو|سوي|create)\s+(?:روم|قناة|channel|كاتيجوري|category)/iu.test(text)) {
    const name = cleanName(text.replace(/^.*?(?:روم|قناة|channel|كاتيجوري|category)\s*/iu, "").replace(/^(?:اسمه|اسمها|باسم)\s*/iu, "").split(/\s+(?:نوعه|type)\s+/iu)[0]);
    if (!name) return null;
    return { action: "channelCreate", name, channelType: /(?:كاتيجوري|category)/iu.test(text) ? "category" : /(?:صوتي|فويس|voice)/iu.test(text) ? "voice" : "text" };
  }
  if (/(?:احذف|امسح|delete)\s+(?:الروم|القناة|روم|قناة|channel)/iu.test(text)) {
    const id = targetId(text, channelMention) ?? currentChannelId;
    return id ? { action: "channelDelete", channelId: id } : null;
  }
  if (/(?:غير|غيّر|سم|rename)\s+(?:اسم\s+)?(?:الروم|القناة|روم|قناة|channel)/iu.test(text)) {
    const id = targetId(text, channelMention) ?? currentChannelId;
    const name = cleanName(text.split(/(?:إلى|الى|لـ|to)\s*/iu).at(-1));
    return id && name ? { action: "channelRename", channelId: id, name } : null;
  }
  if (/(?:^|\s)(?:اقفل|قفل|افتح|فك\s+القفل|unlock|lock)(?=\s|$)/iu.test(text)) {
    const unlocking = /(?:^|\s)(?:افتح|فك\s+القفل|unlock)(?=\s|$)/iu.test(text);
    const locked = !unlocking;
    const id = targetId(text, channelMention) ?? currentChannelId;
    return id ? { action: locked ? "channelLock" : "channelUnlock", channelId: id } : null;
  }
  if (/(?:slowmode|slow\s*mode|بطء)/iu.test(text)) {
    const seconds = Number(text.match(/(\d{1,3})\s*(?:ث|ثانية|ثواني|s|sec|seconds?)/iu)?.[1] ?? 0);
    const id = targetId(text, channelMention) ?? currentChannelId;
    return id && seconds >= 0 && seconds <= 21600 ? { action: "slowmode", channelId: id, seconds } : null;
  }

  const roleCreateIntent = /(?:انشئ|أنشئ|أنشأ|سو|سوي|سوّي|سولي|سويلي|اعمل|create|make|ابي|أبي|ابغى|أبغى|ودي)(?:\s+(?:لي|جديدة|جديده|new|تسوي|تسويلي)){0,3}\s+(?:رتبة|رتبه|رول|role)/iu;
  if (roleCreateIntent.test(text)) {
    const roleNameMatch = text.match(/(?:رتبة|رتبه|رول|role)\s*(?:(?:اسمها|اسمه|باسم|اسم)\s*)?(.+)?$/iu);
    const rawName = String(roleNameMatch?.[1] ?? "")
      .split(/\s+(?:لونها?|color)\s+/iu)[0]
      .replace(/[،,.!?؟]+$/u, "");
    const name = cleanName(rawName);
    return name ? { action: "roleCreate", name } : null;
  }
  if (/(?:احذف|امسح|delete)\s+(?:الرتبة|رتبة|الرول|رول|role)/iu.test(text)) {
    const id = targetId(text, roleMention, ignoredUserIds);
    return id ? { action: "roleDelete", roleId: id } : null;
  }
  if (/(?:عط|اعط|أعط|ضيف|اضف|أضف|شيل|احذف|remove|add)\s+.*(?:رتبة|رول|role)/iu.test(text)) {
    const userId = targetId(text, mention, ignoredUserIds);
    const roleId = targetId(text, roleMention, ignoredUserIds);
    if (userId && roleId) {
      const remove = /(?:شيل|احذف|remove)/iu.test(text);
      return { action: remove ? "roleRemove" : "roleAdd", targetId: userId, roleId };
    }
  }
  if (/(?:غير|غيّر|خل|خله|nickname|nick)\s+(?:اسم|لقب|نيك|nickname)?/iu.test(text)) {
    const userId = targetId(text, mention, ignoredUserIds);
    const name = cleanNickname(text.match(/(?:إلى|الى|لـ|to)\s+(.+)$/iu)?.[1]);
    if (userId && name) return { action: "nickname", targetId: userId, name };
  }
  return null;
}

export function permissionForAction(action) {
  const map = {
    ban: FLAGS.BanMembers, unban: FLAGS.BanMembers, kick: FLAGS.KickMembers, timeout: FLAGS.ModerateMembers, timeoutRemove: FLAGS.ModerateMembers,
    purge: FLAGS.ManageMessages, messageDelete: FLAGS.ManageMessages, channelCreate: FLAGS.ManageChannels,
    channelDelete: FLAGS.ManageChannels, channelRename: FLAGS.ManageChannels,
    channelLock: FLAGS.ManageRoles, channelUnlock: FLAGS.ManageRoles,
    slowmode: FLAGS.ManageChannels, roleCreate: FLAGS.ManageRoles,
    roleDelete: FLAGS.ManageRoles, roleAdd: FLAGS.ManageRoles,
    roleRemove: FLAGS.ManageRoles, nickname: FLAGS.ManageNicknames,
    guildEdit: FLAGS.ManageGuild, channelTopic: FLAGS.ManageChannels,
    channelParent: FLAGS.ManageChannels, channelNSFW: FLAGS.ManageChannels,
    roleEdit: FLAGS.ManageRoles, rolePermissions: FLAGS.ManageRoles,
    channelPermission: FLAGS.ManageRoles,
    threadCreate: FLAGS.CreatePublicThreads, threadArchive: FLAGS.ManageThreads,
    threadLock: FLAGS.ManageThreads, createInvite: FLAGS.CreateInstantInvite,
    voiceMute: FLAGS.MuteMembers, voiceDeafen: FLAGS.DeafenMembers,
    voiceMove: FLAGS.MoveMembers, voiceDisconnect: FLAGS.MoveMembers, sendMessage: FLAGS.SendMessages, monitorMessages: FLAGS.ManageGuild
  };
  return map[action] ?? null;
}

export function hasStrictlyHigherRole(actor, target, guildOwnerId = null) {
  if (actor?.id && String(actor.id) === String(guildOwnerId)) return true;
  return Boolean(actor?.roles?.highest && target?.roles?.highest &&
    actor.roles.highest.comparePositionTo(target.roles.highest) > 0);
}


export function canPerformServerAction(requester, permission, guildOwnerId = null) {
  if (!requester || !permission) return false;
  const ownerId = String(guildOwnerId ?? "");
  if (ownerId && String(requester.id ?? "") === ownerId) return true;
  return Boolean(requester.permissions?.has(permission));
}

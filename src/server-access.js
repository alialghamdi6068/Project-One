const SNOWFLAKE = /^\d{17,20}$/;

export function normalizeServerAccess(value = {}) {
  const admins = Array.isArray(value?.admins)
    ? [...new Set(value.admins.map(String).filter(id => SNOWFLAKE.test(id)))]
    : [];
  const managers = Array.isArray(value?.managers)
    ? [...new Set(value.managers.map(String).filter(id => SNOWFLAKE.test(id)))]
    : [];
  return { admins, managers };
}

export function addServerAccess(access, type, userId, guildOwnerId) {
  const state = normalizeServerAccess(access);
  const id = String(userId ?? "");
  const key = type === "admin" ? "admins" : type === "manager" ? "managers" : null;
  if (!key || !SNOWFLAKE.test(id) || id === String(guildOwnerId)) {
    return { access: state, changed: false };
  }
  if (state[key].includes(id)) return { access: state, changed: false };
  state[key].push(id);
  return { access: state, changed: true };
}

export function removeServerAccess(access, type, userId) {
  const state = normalizeServerAccess(access);
  const key = type === "admin" ? "admins" : type === "manager" ? "managers" : null;
  if (!key) return { access: state, changed: false };
  const next = state[key].filter(id => id !== String(userId));
  const changed = next.length !== state[key].length;
  state[key] = next;
  return { access: state, changed };
}

export function canManageServerAdminList(access, userId, guildOwnerId) {
  return String(userId ?? "") === String(guildOwnerId) ||
    normalizeServerAccess(access).managers.includes(String(userId ?? ""));
}

export function canUseServerAdministration(access, userId, guildOwnerId) {
  return String(userId ?? "") === String(guildOwnerId) ||
    normalizeServerAccess(access).admins.includes(String(userId ?? ""));
}

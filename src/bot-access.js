export function normalizeBotAccess(value = {}) {
  const managers = Array.isArray(value.managers) ? [...new Set(value.managers.map(String))] : [];
  const admins = Array.isArray(value.admins) ? [...new Set(value.admins.map(String))] : [];
  return { managers, admins: admins.filter(id => !managers.includes(id)) };
}

export function addBotAccess(access, type, userId, ownerId) {
  const state = normalizeBotAccess(access);
  const id = String(userId);
  if (!/^\d{17,20}$/.test(id) || id === String(ownerId)) return { access: state, changed: false };
  if (type === "manager") {
    if (state.managers.includes(id)) return { access: state, changed: false };
    state.admins = state.admins.filter(item => item !== id);
    state.managers.push(id);
    return { access: state, changed: true };
  }
  if (type === "admin") {
    if (state.managers.includes(id) || state.admins.includes(id)) return { access: state, changed: false };
    state.admins.push(id);
    return { access: state, changed: true };
  }
  return { access: state, changed: false };
}

export function removeBotAccess(access, type, userId) {
  const state = normalizeBotAccess(access);
  const key = type === "manager" ? "managers" : type === "admin" ? "admins" : null;
  if (!key) return { access: state, changed: false };
  const next = state[key].filter(id => id !== String(userId));
  const changed = next.length !== state[key].length;
  state[key] = next;
  return { access: state, changed };
}

export function hasBotAccess(access, type, userId) {
  const state = normalizeBotAccess(access);
  const key = type === "manager" ? "managers" : type === "admin" ? "admins" : null;
  return Boolean(key && state[key].includes(String(userId)));
}

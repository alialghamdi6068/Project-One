export function normalizeMaintenance(value = {}) {
  return {
    enabled: value?.enabled === true,
    reason: typeof value?.reason === "string" ? value.reason.trim().slice(0, 300) : ""
  };
}

export function canUseDuringMaintenance(state, userId, ownerId, managers = [], admins = []) {
  if (!normalizeMaintenance(state).enabled) return true;
  const id = String(userId ?? "");
  return id === String(ownerId) || managers.map(String).includes(id) || admins.map(String).includes(id);
}

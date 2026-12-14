function clean(value, maxLength) {
  return String(value ?? "").replace(/\u0000/g, "").slice(0, maxLength);
}

export function createOwnerReporter({ enabled = true, notify } = {}) {
  if (typeof notify !== "function") throw new TypeError("notify must be a function.");

  return async (title, description) => {
    if (!enabled) return false;
    try {
      const delivered = await notify(clean(title, 256), clean(description, 3800));
      return delivered !== false;
    } catch {
      return false;
    }
  };
}

// Automatic Discord server activity logging has been removed by request.
// Keep this compatibility export so older startup code cannot re-enable it.
export function registerGuildReports() {
  return false;
}

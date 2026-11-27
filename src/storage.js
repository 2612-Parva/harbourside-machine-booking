import { STORAGE_KEY } from "./config.js";
import { createInitialState, DATA_VERSION } from "./data.js";

function isUsableState(value) {
  return (
    value &&
    typeof value === "object" &&
    value.version === DATA_VERSION &&
    Array.isArray(value.members) &&
    Array.isArray(value.bookings) &&
    Array.isArray(value.signoffHistory)
  );
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      saveState(initial);
      return initial;
    }

    const parsed = JSON.parse(raw);
    if (!isUsableState(parsed)) {
      throw new Error("Stored data does not match the expected shape.");
    }
    return parsed;
  } catch (error) {
    console.warn("Resetting invalid demo state:", error);
    const initial = createInitialState();
    saveState(initial);
    return initial;
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  const initial = createInitialState();
  saveState(initial);
  return initial;
}

export function addAuditEvent(state, type, detail, metadata = {}) {
  state.auditLog.push({
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    type,
    detail,
    ...metadata,
  });
}

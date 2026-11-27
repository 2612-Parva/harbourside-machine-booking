import {
  PRACTICE_BOOKINGS,
  PRACTICE_DATA_REVIEW,
  PRACTICE_MEMBERS,
  PRACTICE_SIGNOFF_HISTORY,
} from "./practice-data.js";

export const DATA_VERSION = 3;

function toLocalDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function tomorrowDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return toLocalDateInput(date);
}

export function todayDate() {
  return toLocalDateInput(new Date());
}

export function createInitialState() {
  return {
    version: DATA_VERSION,
    currentMemberId: null,
    members: structuredClone(PRACTICE_MEMBERS),
    machines: {
      laser: { available: true, reason: "" },
      cnc: { available: true, reason: "" },
      "table-saw": { available: true, reason: "" },
      "printer-a": { available: true, reason: "" },
      "printer-b": { available: true, reason: "" },
    },
    bookings: structuredClone(PRACTICE_BOOKINGS),
    signoffHistory: structuredClone(PRACTICE_SIGNOFF_HISTORY),
    auditLog: [
      {
        id: "audit-seed",
        at: new Date().toISOString(),
        type: "demo_initialized",
        detail: "Approved Friday practice records loaded",
      },
    ],
    importNeedsCheck: structuredClone(PRACTICE_DATA_REVIEW.signoffs),
  };
}

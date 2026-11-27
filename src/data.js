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
    version: 1,
    currentMemberId: null,
    members: [
      {
        id: "jen-akerley-demo",
        name: "Jen Akerley",
        age: 34,
        orientationComplete: true,
        signoffs: ["laser", "printer"],
        testProfile: true,
        profilePurpose: "Standard approved booking",
      },
      {
        id: "maya-thomas-demo",
        name: "Maya Thomas",
        age: 28,
        orientationComplete: true,
        signoffs: [],
        testProfile: true,
        profilePurpose: "Training-required decision",
      },
      {
        id: "jordan-lee-demo",
        name: "Jordan Lee",
        age: 31,
        orientationComplete: true,
        signoffs: ["laser"],
        testProfile: true,
        profilePurpose: "After-6 PM laser booking",
      },
      {
        id: "marcus-chen-demo",
        name: "Marcus Chen",
        age: 39,
        orientationComplete: true,
        signoffs: ["laser", "cnc", "table-saw"],
        testProfile: false,
        profilePurpose: "Eligible laser buddy",
      },
      {
        id: "leo-martin-demo",
        name: "Leo Martin",
        age: 16,
        orientationComplete: true,
        signoffs: ["printer"],
        testProfile: false,
        profilePurpose: "Youth printer edge case",
      },
      {
        id: "nora-okafor-demo",
        name: "Nora Okafor",
        age: 27,
        orientationComplete: false,
        signoffs: [],
        testProfile: false,
        profilePurpose: "Orientation edge case",
      },
    ],
    machines: {
      laser: { available: true, reason: "" },
      cnc: { available: true, reason: "" },
      "table-saw": { available: true, reason: "" },
      printer: { available: true, reason: "" },
    },
    bookings: [],
    signoffHistory: [
      {
        id: "signoff-jen-laser",
        memberId: "jen-akerley-demo",
        machineId: "laser",
        date: "2024-12-07",
        trainer: "Walt",
        source: "Invented demo record",
      },
      {
        id: "signoff-jen-printer",
        memberId: "jen-akerley-demo",
        machineId: "printer",
        date: "2024-10-22",
        trainer: "Kim",
        source: "Invented demo record",
      },
      {
        id: "signoff-jordan-laser",
        memberId: "jordan-lee-demo",
        machineId: "laser",
        date: "2026-06-06",
        trainer: "Walt",
        source: "Invented demo record",
      },
      {
        id: "signoff-marcus-laser",
        memberId: "marcus-chen-demo",
        machineId: "laser",
        date: "2025-04-05",
        trainer: "Walt",
        source: "Invented demo record",
      },
      {
        id: "signoff-marcus-cnc",
        memberId: "marcus-chen-demo",
        machineId: "cnc",
        date: "2025-04-19",
        trainer: "Walt",
        source: "Invented demo record",
      },
      {
        id: "signoff-marcus-saw",
        memberId: "marcus-chen-demo",
        machineId: "table-saw",
        date: "2025-05-10",
        trainer: "Walt",
        source: "Invented demo record",
      },
      {
        id: "signoff-leo-printer",
        memberId: "leo-martin-demo",
        machineId: "printer",
        date: "2025-05-17",
        trainer: "Theo",
        source: "Invented demo record",
      },
    ],
    auditLog: [
      {
        id: "audit-seed",
        at: new Date().toISOString(),
        type: "demo_initialized",
        detail: "Invented demo records loaded",
      },
    ],
    importNeedsCheck: [],
  };
}

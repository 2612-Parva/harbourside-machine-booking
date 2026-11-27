export const RULES_VERSION = "2026-11-27-practice-2";

export const RULES = Object.freeze({
  minimumAgeForLargeMachines: 18,
  maximumMinutesPerMachinePerDay: 120,
  lateReleaseMinutes: 15,
  laserBuddyStartMinutes: 18 * 60,
  winterTrainingClosedMonths: [1, 2, 3],
  training: {
    laser: "First Saturday of each month, 10:00 AM, maximum four people",
    tableSaw: "Second Saturday of each month",
    cnc: "Join Theo's waiting list",
    printer: "Any open evening with Theo or Walt, about 20 minutes",
  },
  ruleDecisions: {
    age:
      "Temporary safe rule: members under 18 cannot book the laser, CNC router, or table saw.",
    schedule:
      "Uses Walt's latest operational schedule because he runs the large-machine training.",
    laserBuddy:
      "Uses Theo's stricter after-6 PM laser rule following the March fire.",
  },
});

export const MACHINES = Object.freeze([
  {
    id: "laser",
    name: "Laser cutter",
    signoffId: "laser",
    largeMachine: true,
    trainer: "Walt",
    safety: [
      "Never leave the running laser unattended.",
      "Never use PVC or vinyl.",
      "After 6 PM, a second laser-signed member must stand at the machine.",
    ],
  },
  {
    id: "cnc",
    name: "CNC router",
    signoffId: "cnc",
    largeMachine: true,
    trainer: "Walt",
    safety: ["Use the correct bit and clamps.", "Report any crash or damage immediately."],
  },
  {
    id: "table-saw",
    name: "Table saw",
    signoffId: "table-saw",
    largeMachine: true,
    trainer: "Walt",
    safety: ["Keep the blade guard fitted.", "Report every injury or near miss."],
  },
  {
    id: "printer-a",
    name: "3D printer A",
    signoffId: "printer",
    largeMachine: false,
    trainer: "Theo or Walt",
    safety: ["Youth members require parent supervision.", "Report worn or failed parts."],
  },
  {
    id: "printer-b",
    name: "3D printer B",
    signoffId: "printer",
    largeMachine: false,
    trainer: "Theo or Walt",
    safety: ["Youth members require parent supervision.", "Report worn or failed parts."],
  },
]);

export const MACHINE_ALIASES = Object.freeze({
  laser: "laser",
  "laser cutter": "laser",
  "big laser": "laser",
  lc: "laser",
  cnc: "cnc",
  router: "cnc",
  "cnc router": "cnc",
  saw: "table-saw",
  ts: "table-saw",
  "table saw": "table-saw",
  printer: "printer",
  printers: "printer",
  "3dp": "printer",
  "3d printer": "printer",
  "3d printers": "printer",
  "printer a": "printer",
  "printer b": "printer",
});

export const TRAINER_ALIASES = Object.freeze({
  walt: "Walt",
  w: "Walt",
  wg: "Walt",
  theo: "Theo",
  to: "Theo",
  t: "Theo",
  kim: "Kim",
});

export const RULE_CARDS = Object.freeze([
  {
    title: "Orientation and sign-off",
    text: "Complete orientation and be signed off for the exact machine before booking.",
  },
  {
    title: "Two-hour daily limit",
    text: "A member may book one machine for no more than two hours in one day.",
  },
  {
    title: "Fifteen-minute check-in",
    text: "An unchecked booking is released 15 minutes after its start time.",
  },
  {
    title: "Large-machine age rule",
    text: "This test blocks under-18 members from the laser, CNC router, and table saw.",
  },
  {
    title: "After-six laser buddy",
    text: "Any laser booking that continues past 6 PM needs another laser-signed member at the machine.",
  },
  {
    title: "Laser materials",
    text: "PVC and vinyl are banned. Never leave the running laser unattended.",
  },
]);

export const STORAGE_KEY = "harbourside-booking-practice-v2";

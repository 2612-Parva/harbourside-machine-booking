import test from "node:test";
import assert from "node:assert/strict";

import { createInitialState } from "../src/data.js";
import { findMemberByIdentity } from "../src/identity.js";
import {
  bookingNeedsLaserBuddy,
  eligibleLaserBuddies,
  evaluateBooking,
  normalizeMachine,
  normalizeName,
} from "../src/rules.js";

function state() {
  return structuredClone(createInitialState());
}

const seed = createInitialState();
const memberId = (name) => {
  const member = seed.members.find((item) => item.name === name);
  assert.ok(member, `Missing practice member: ${name}`);
  return member.id;
};

const JEN = memberId("Jen Akerley");
const AMIRA = memberId("Amira Haddad");
const MARCUS = memberId("Marcus Bell");
const BRYCE = memberId("Bryce MacIsaac");

function request(overrides = {}) {
  return {
    memberId: JEN,
    machineId: "laser",
    date: "2026-11-27",
    startTime: "17:00",
    durationMinutes: 60,
    buddyId: "",
    parentPresent: false,
    laserAttended: true,
    laserMaterial: true,
    ...overrides,
  };
}

function issueCodes(result) {
  return result.issues.map((item) => item.code);
}

test("trained adult can book an available laser before 6 PM", () => {
  const result = evaluateBooking(state(), request());
  assert.equal(result.allowed, true);
  assert.deepEqual(result.issues, []);
});

test("untrained adult is blocked with a sign-off reason", () => {
  const result = evaluateBooking(
    state(),
    request({
      memberId: AMIRA,
      machineId: "cnc",
      startTime: "15:00",
      laserAttended: false,
      laserMaterial: false,
    }),
  );
  assert.equal(result.allowed, false);
  assert.deepEqual(issueCodes(result), ["signoff_required"]);
});

test("laser booking after 6 PM requires a buddy", () => {
  const result = evaluateBooking(
    state(),
    request({ startTime: "18:30" }),
  );
  assert.equal(result.allowed, false);
  assert.equal(result.requiresBuddy, true);
  assert.ok(issueCodes(result).includes("buddy_required"));
});

test("eligible laser buddy allows an after-6 PM booking", () => {
  const result = evaluateBooking(
    state(),
    request({
      startTime: "18:30",
      buddyId: MARCUS,
    }),
  );
  assert.equal(result.allowed, true);
});

test("member cannot select themselves as a buddy", () => {
  const result = evaluateBooking(
    state(),
    request({
      startTime: "18:30",
      buddyId: JEN,
    }),
  );
  assert.equal(result.allowed, false);
  assert.ok(issueCodes(result).includes("buddy_self"));
});

test("buddy with an overlapping booking is not eligible", () => {
  const current = state();
  current.bookings.push({
    id: "busy-buddy",
    memberId: MARCUS,
    machineId: "cnc",
    date: "2026-11-27",
    startTime: "18:00",
    durationMinutes: 120,
    status: "confirmed",
  });
  const candidateRequest = request({
    startTime: "18:30",
  });
  const buddies = eligibleLaserBuddies(
    current,
    candidateRequest,
    JEN,
  );
  assert.equal(buddies.some((buddy) => buddy.id === MARCUS), false);
});

test("booking that crosses 6 PM requires a buddy", () => {
  assert.equal(
    bookingNeedsLaserBuddy(request({ startTime: "17:30", durationMinutes: 60 })),
    true,
  );
  assert.equal(
    bookingNeedsLaserBuddy(request({ startTime: "17:00", durationMinutes: 60 })),
    false,
  );
});

test("youth member is blocked from a large machine", () => {
  const current = state();
  const leo = current.members.find((member) => member.id === BRYCE);
  leo.signoffs.push("laser");
  const result = evaluateBooking(
    current,
    request({ memberId: leo.id, startTime: "17:00" }),
  );
  assert.equal(result.allowed, false);
  assert.ok(issueCodes(result).includes("underage_large_machine"));
});

test("youth printer booking requires parent supervision", () => {
  const withoutParent = evaluateBooking(
    state(),
    request({
      memberId: BRYCE,
      machineId: "printer-a",
      parentPresent: false,
      laserAttended: false,
      laserMaterial: false,
    }),
  );
  assert.ok(issueCodes(withoutParent).includes("parent_required"));

  const withParent = evaluateBooking(
    state(),
    request({
      memberId: BRYCE,
      machineId: "printer-a",
      parentPresent: true,
      laserAttended: false,
      laserMaterial: false,
    }),
  );
  assert.equal(withParent.allowed, true);
});

test("two-hour daily limit is cumulative", () => {
  const current = state();
  current.bookings.push({
    id: "existing-hour",
    memberId: JEN,
    machineId: "laser",
    date: "2026-11-27",
    startTime: "09:00",
    durationMinutes: 90,
    status: "confirmed",
  });
  const result = evaluateBooking(
    current,
    request({ startTime: "12:00", durationMinutes: 60 }),
  );
  assert.equal(result.allowed, false);
  assert.ok(issueCodes(result).includes("daily_limit"));
});

test("overlapping machine booking is blocked", () => {
  const current = state();
  current.bookings.push({
    id: "existing-laser",
    memberId: MARCUS,
    machineId: "laser",
    date: "2026-11-27",
    startTime: "16:30",
    durationMinutes: 60,
    status: "confirmed",
  });
  const result = evaluateBooking(current, request({ startTime: "17:00" }));
  assert.equal(result.allowed, false);
  assert.ok(issueCodes(result).includes("machine_conflict"));
});

test("orientation is required", () => {
  const current = state();
  const nora = current.members.find(
    (member) => member.status === "active" && !member.orientationComplete,
  );
  assert.ok(nora);
  nora.signoffs.push("printer");
  const result = evaluateBooking(
    current,
    request({
      memberId: nora.id,
      machineId: "printer-a",
      laserAttended: false,
      laserMaterial: false,
    }),
  );
  assert.equal(result.allowed, false);
  assert.ok(issueCodes(result).includes("orientation_required"));
});

test("unavailable machine is blocked", () => {
  const current = state();
  current.machines.laser.available = false;
  current.machines.laser.reason = "Belt replacement";
  const result = evaluateBooking(current, request());
  assert.equal(result.allowed, false);
  assert.ok(issueCodes(result).includes("machine_unavailable"));
});

test("known machine aliases and reversed names normalize", () => {
  assert.equal(normalizeMachine("LC"), "laser");
  assert.equal(normalizeMachine("3D printers"), "printer");
  assert.equal(normalizeMachine("TS"), "table-saw");
  assert.equal(normalizeName("Singh, Vince"), "vince singh");
});

test("three supplied identity fields match the correct practice member", async () => {
  const member = await findMemberByIdentity(seed.members, {
    name: "Jen Akerley",
    memberNumber: "1088",
    email: "JEN.AKERLEY21@EXAMPLE.COM",
  });
  assert.equal(member?.id, JEN);

  const wrongEmail = await findMemberByIdentity(seed.members, {
    name: "Jen Akerley",
    memberNumber: "1088",
    email: "wrong@example.com",
  });
  assert.equal(wrongEmail, null);
});

test("lapsed member is blocked even with a machine sign-off", () => {
  const current = state();
  const hiro = current.members.find((member) => member.name === "Hiro LeBlanc");
  assert.ok(hiro);
  const result = evaluateBooking(
    current,
    request({
      memberId: hiro.id,
      machineId: "table-saw",
      laserAttended: false,
      laserMaterial: false,
    }),
  );
  assert.ok(issueCodes(result).includes("membership_inactive"));
});

test("waitlisted member receives their recorded training next step", () => {
  const current = state();
  const rosa = current.members.find((member) => member.name === "Rosa Boutilier");
  assert.ok(rosa);
  const result = evaluateBooking(
    current,
    request({
      memberId: rosa.id,
      laserAttended: true,
      laserMaterial: true,
    }),
  );
  const signoffIssue = result.issues.find((item) => item.code === "signoff_required");
  assert.match(signoffIssue.nextStep, /already on Theo's.*waitlist/i);
});

test("current whiteboard booking blocks the same machine and time", () => {
  const result = evaluateBooking(
    state(),
    request({
      date: "2026-11-28",
      startTime: "10:30",
      durationMinutes: 60,
    }),
  );
  assert.ok(issueCodes(result).includes("machine_conflict"));
});

test("printer A and printer B are separate bookable assets", () => {
  const current = state();
  const result = evaluateBooking(
    current,
    request({
      machineId: "printer-b",
      date: "2026-11-26",
      startTime: "17:00",
      memberId: JEN,
      laserAttended: false,
      laserMaterial: false,
    }),
  );
  assert.equal(result.allowed, true);
});

test("practice dataset is complete and excludes raw identity fields", () => {
  assert.equal(seed.members.length, 156);
  assert.equal(seed.signoffHistory.length, 236);
  assert.equal(seed.bookings.filter((booking) => booking.locked).length, 14);
  assert.ok(seed.members.every((member) => !("email" in member)));
  assert.ok(seed.members.every((member) => !("memberNumber" in member)));
});

import test from "node:test";
import assert from "node:assert/strict";

import { createInitialState } from "../src/data.js";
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

function request(overrides = {}) {
  return {
    memberId: "jen-akerley-demo",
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
      memberId: "maya-thomas-demo",
      machineId: "cnc",
      startTime: "15:00",
      laserAttended: false,
      laserMaterial: false,
    }),
  );
  assert.equal(result.allowed, false);
  assert.ok(issueCodes(result).includes("signoff_required"));
});

test("laser booking after 6 PM requires a buddy", () => {
  const result = evaluateBooking(
    state(),
    request({ memberId: "jordan-lee-demo", startTime: "18:30" }),
  );
  assert.equal(result.allowed, false);
  assert.equal(result.requiresBuddy, true);
  assert.ok(issueCodes(result).includes("buddy_required"));
});

test("eligible laser buddy allows an after-6 PM booking", () => {
  const result = evaluateBooking(
    state(),
    request({
      memberId: "jordan-lee-demo",
      startTime: "18:30",
      buddyId: "marcus-chen-demo",
    }),
  );
  assert.equal(result.allowed, true);
});

test("member cannot select themselves as a buddy", () => {
  const result = evaluateBooking(
    state(),
    request({
      memberId: "jordan-lee-demo",
      startTime: "18:30",
      buddyId: "jordan-lee-demo",
    }),
  );
  assert.equal(result.allowed, false);
  assert.ok(issueCodes(result).includes("buddy_self"));
});

test("buddy with an overlapping booking is not eligible", () => {
  const current = state();
  current.bookings.push({
    id: "busy-buddy",
    memberId: "marcus-chen-demo",
    machineId: "cnc",
    date: "2026-11-27",
    startTime: "18:00",
    durationMinutes: 120,
    status: "confirmed",
  });
  const candidateRequest = request({
    memberId: "jordan-lee-demo",
    startTime: "18:30",
  });
  const buddies = eligibleLaserBuddies(
    current,
    candidateRequest,
    "jordan-lee-demo",
  );
  assert.equal(buddies.some((buddy) => buddy.id === "marcus-chen-demo"), false);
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
  const leo = current.members.find((member) => member.id === "leo-martin-demo");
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
      memberId: "leo-martin-demo",
      machineId: "printer",
      parentPresent: false,
      laserAttended: false,
      laserMaterial: false,
    }),
  );
  assert.ok(issueCodes(withoutParent).includes("parent_required"));

  const withParent = evaluateBooking(
    state(),
    request({
      memberId: "leo-martin-demo",
      machineId: "printer",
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
    memberId: "jen-akerley-demo",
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
    memberId: "jordan-lee-demo",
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
  const nora = current.members.find((member) => member.id === "nora-okafor-demo");
  nora.signoffs.push("printer");
  const result = evaluateBooking(
    current,
    request({
      memberId: nora.id,
      machineId: "printer",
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

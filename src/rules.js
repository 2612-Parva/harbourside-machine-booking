import {
  MACHINE_ALIASES,
  MACHINES,
  RULES,
  TRAINER_ALIASES,
} from "./config.js";

export function normalizeText(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[.]/g, "")
    .replace(/\s+/g, " ");
}

export function normalizeName(value) {
  const clean = normalizeText(value).replace(/[^\p{L}\p{N},' -]/gu, "");
  if (!clean.includes(",")) return clean;
  const [last, ...rest] = clean.split(",").map((part) => part.trim());
  return `${rest.join(" ")} ${last}`.trim().replace(/\s+/g, " ");
}

export function normalizeMachine(value) {
  return MACHINE_ALIASES[normalizeText(value)] ?? null;
}

export function normalizeTrainer(value) {
  return TRAINER_ALIASES[normalizeText(value)] ?? String(value ?? "").trim();
}

export function getMachine(machineId) {
  if (machineId === "printer") {
    return {
      id: "printer",
      name: "3D printers",
      signoffId: "printer",
      largeMachine: false,
      trainer: "Theo or Walt",
    };
  }
  return MACHINES.find((machine) => machine.id === machineId) ?? null;
}

export function timeToMinutes(time) {
  const [hours, minutes] = String(time).split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return NaN;
  return hours * 60 + minutes;
}

export function bookingEndMinutes(startTime, durationMinutes) {
  return timeToMinutes(startTime) + Number(durationMinutes);
}

export function bookingNeedsLaserBuddy(request) {
  return (
    request.machineId === "laser" &&
    bookingEndMinutes(request.startTime, request.durationMinutes) >
      RULES.laserBuddyStartMinutes
  );
}

export function timesOverlap(startA, durationA, startB, durationB) {
  const aStart = timeToMinutes(startA);
  const aEnd = aStart + Number(durationA);
  const bStart = timeToMinutes(startB);
  const bEnd = bStart + Number(durationB);
  return aStart < bEnd && bStart < aEnd;
}

export function isActiveBooking(booking) {
  return booking.status === "confirmed" || booking.status === "checked-in";
}

export function hasSignoff(member, machineId) {
  const machine = getMachine(machineId);
  const signoffId = machine?.signoffId ?? machineId;
  return Array.isArray(member?.signoffs) && member.signoffs.includes(signoffId);
}

function memberMatchesBooking(booking, memberId) {
  return (
    booking.memberId === memberId ||
    (Array.isArray(booking.possibleMemberIds) &&
      booking.possibleMemberIds.includes(memberId))
  );
}

function activeOverlaps(bookings, request, predicate) {
  return bookings.some(
    (booking) =>
      isActiveBooking(booking) &&
      booking.date === request.date &&
      predicate(booking) &&
      timesOverlap(
        booking.startTime,
        booking.durationMinutes,
        request.startTime,
        request.durationMinutes,
      ),
  );
}

export function eligibleLaserBuddies(state, request, memberId) {
  return state.members.filter((candidate) => {
    if (candidate.id === memberId) return false;
    if (
      candidate.status !== "active" ||
      !candidate.orientationComplete ||
      candidate.isYouth !== false
    ) {
      return false;
    }
    if (!hasSignoff(candidate, "laser")) return false;

    return !activeOverlaps(
      state.bookings,
      request,
      (booking) => memberMatchesBooking(booking, candidate.id),
    );
  });
}

export function trainingNextStep(machineId, date, member = null) {
  const month = Number(String(date).split("-")[1]);
  const machine = getMachine(machineId);
  if (!machine) return "Ask staff to confirm the machine and training route.";
  const signoffId = machine.signoffId ?? machine.id;

  const waiting = member?.waitlist?.find(
    (item) => item.machineId === signoffId,
  );
  if (waiting) {
    return `You are already on Theo's ${machine.name} training waitlist${
      waiting.dateAdded ? ` since ${waiting.dateAdded}` : ""
    }. Ask Theo for your position before making another request.`;
  }

  if (
    machine.largeMachine &&
    RULES.winterTrainingClosedMonths.includes(month)
  ) {
    return "Large-machine training is closed from January through March. Ask Theo to record your request for the next available session.";
  }

  return `Training: ${RULES.training[signoffId]}. Ask Theo to add you to the waitlist.`;
}

function issue(code, message, nextStep = "") {
  return { code, message, nextStep };
}

export function evaluateBooking(state, request) {
  const member = state.members.find((item) => item.id === request.memberId);
  const machine = getMachine(request.machineId);
  const issues = [];

  if (!member) {
    issues.push(issue("member_missing", "The selected member record was not found."));
  }
  if (!machine) {
    issues.push(issue("machine_missing", "Choose a known machine."));
  }
  if (!member || !machine) {
    return { allowed: false, issues, requiresBuddy: false, eligibleBuddies: [] };
  }

  if (member.status !== "active") {
    issues.push(
      issue(
        "membership_inactive",
        "This membership is not active.",
        "Ask Hannah to confirm the membership record before booking.",
      ),
    );
  }

  const availability = state.machines?.[machine.id];
  if (availability && !availability.available) {
    issues.push(
      issue(
        "machine_unavailable",
        `${machine.name} is unavailable${availability.reason ? `: ${availability.reason}` : "."}`,
        "Choose another machine or ask staff when it will return to service.",
      ),
    );
  }

  if (!member.orientationComplete) {
    issues.push(
      issue(
        "orientation_required",
        "Orientation must be completed before any machine booking.",
        "Ask Theo for the next orientation.",
      ),
    );
  }

  const adultConfirmed =
    member.isYouth === false ||
    ["adult", "family"].includes(String(member.membership ?? "").toLowerCase()) ||
    (Number.isFinite(member.age) &&
      member.age >= RULES.minimumAgeForLargeMachines);
  const youthConfirmed =
    member.isYouth === true ||
    String(member.membership ?? "").toLowerCase() === "youth" ||
    (Number.isFinite(member.age) &&
      member.age < RULES.minimumAgeForLargeMachines);

  if (machine.largeMachine && !adultConfirmed && !youthConfirmed) {
    issues.push(
      issue(
        "age_unknown",
        `Staff must confirm that the member is at least ${RULES.minimumAgeForLargeMachines}.`,
        "Ask staff to confirm the age record before booking.",
      ),
    );
  } else if (
    machine.largeMachine &&
    youthConfirmed
  ) {
    issues.push(
      issue(
        "underage_large_machine",
        `This test does not allow members under ${RULES.minimumAgeForLargeMachines} to book the ${machine.name}.`,
        "Ask Hannah to confirm the official insurance rule. A staff review is required.",
      ),
    );
  }

  if (!hasSignoff(member, machine.id)) {
    issues.push(
      issue(
        "signoff_required",
        `${member.name} is not signed off on the ${machine.name}.`,
        trainingNextStep(machine.id, request.date, member),
      ),
    );
  }

  if (issues.length) {
    return {
      allowed: false,
      issues,
      requiresBuddy: false,
      eligibleBuddies: [],
    };
  }

  if (
    machine.signoffId === "printer" &&
    youthConfirmed &&
    !request.parentPresent
  ) {
    issues.push(
      issue(
        "parent_required",
        "A youth member needs a parent present for this 3D-printer booking.",
        "Confirm parent supervision and try again.",
      ),
    );
  }

  const duration = Number(request.durationMinutes);
  if (!Number.isFinite(duration) || duration <= 0) {
    issues.push(issue("duration_invalid", "Choose a valid booking duration."));
  }
  if (duration > RULES.maximumMinutesPerMachinePerDay) {
    issues.push(
      issue(
        "duration_over_limit",
        "One booking cannot be longer than two hours.",
        "Choose a duration of two hours or less.",
      ),
    );
  }

  const existingDailyMinutes = state.bookings
    .filter(
      (booking) =>
        isActiveBooking(booking) &&
        memberMatchesBooking(booking, member.id) &&
        booking.machineId === machine.id &&
        booking.date === request.date,
    )
    .reduce((total, booking) => total + Number(booking.durationMinutes), 0);

  if (
    Number.isFinite(duration) &&
    existingDailyMinutes + duration > RULES.maximumMinutesPerMachinePerDay
  ) {
    issues.push(
      issue(
        "daily_limit",
        `This booking would take ${member.name} over the two-hour daily limit for the ${machine.name}.`,
        "Choose a shorter booking or another day.",
      ),
    );
  }

  if (
    activeOverlaps(
      state.bookings,
      request,
      (booking) => booking.machineId === machine.id,
    )
  ) {
    issues.push(
      issue(
        "machine_conflict",
        `The ${machine.name} already has a booking during that time.`,
        "Choose another available time.",
      ),
    );
  }

  if (
    activeOverlaps(
      state.bookings,
      request,
      (booking) => memberMatchesBooking(booking, member.id),
    )
  ) {
    issues.push(
      issue(
        "member_conflict",
        `${member.name} already has another booking during that time.`,
        "Choose a time that does not overlap.",
      ),
    );
  }

  if (machine.id === "laser") {
    if (!request.laserAttended) {
      issues.push(
        issue(
          "laser_attendance",
          "Confirm that the running laser will never be left unattended.",
        ),
      );
    }
    if (!request.laserMaterial) {
      issues.push(
        issue(
          "laser_material",
          "Confirm that PVC and vinyl will not be used.",
        ),
      );
    }
  }

  const requiresBuddy = bookingNeedsLaserBuddy(request);
  const buddies = requiresBuddy
    ? eligibleLaserBuddies(state, request, member.id)
    : [];

  if (requiresBuddy) {
    if (!request.buddyId) {
      issues.push(
        issue(
          "buddy_required",
          "A laser-signed buddy is required because this booking continues after 6 PM.",
          "Choose an eligible buddy who will stand at the laser.",
        ),
      );
    } else if (request.buddyId === member.id) {
      issues.push(issue("buddy_self", "A member cannot select themselves as their buddy."));
    } else if (!buddies.some((buddy) => buddy.id === request.buddyId)) {
      issues.push(
        issue(
          "buddy_ineligible",
          "The selected buddy is not eligible or has an overlapping booking.",
          "Choose another laser-signed buddy.",
        ),
      );
    }
  }

  return {
    allowed: issues.length === 0,
    issues,
    requiresBuddy,
    eligibleBuddies: buddies,
  };
}

export function formatTimeRange(startTime, durationMinutes) {
  const start = timeToMinutes(startTime);
  const end = start + Number(durationMinutes);
  const format = (minutes) => {
    const hour24 = Math.floor(minutes / 60) % 24;
    const minute = minutes % 60;
    const suffix = hour24 >= 12 ? "PM" : "AM";
    const hour12 = hour24 % 12 || 12;
    return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
  };
  return `${format(start)}–${format(end)}`;
}

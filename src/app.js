import { MACHINES, RULE_CARDS, RULES, RULES_VERSION } from "./config.js";
import { todayDate, tomorrowDate } from "./data.js";
import {
  bookingNeedsLaserBuddy,
  eligibleLaserBuddies,
  evaluateBooking,
  formatTimeRange,
  getMachine,
  hasSignoff,
  timeToMinutes,
} from "./rules.js";
import { addAuditEvent, loadState, resetState, saveState } from "./storage.js";

let state = loadState();
let activeTab = "book";
let transientMessage = "";

const elements = {
  profileView: document.querySelector("#profile-view"),
  profileList: document.querySelector("#profile-list"),
  appView: document.querySelector("#app-view"),
  memberName: document.querySelector("#member-name"),
  memberSummary: document.querySelector("#member-summary"),
  switchMember: document.querySelector("#switch-member"),
  tabs: [...document.querySelectorAll(".tab")],
  tabPanels: [...document.querySelectorAll(".tab-panel")],
  bookingForm: document.querySelector("#booking-form"),
  machine: document.querySelector("#machine"),
  bookingDate: document.querySelector("#booking-date"),
  startTime: document.querySelector("#start-time"),
  duration: document.querySelector("#duration"),
  machineStatus: document.querySelector("#machine-status"),
  buddyFieldset: document.querySelector("#buddy-fieldset"),
  buddy: document.querySelector("#buddy"),
  buddyHelp: document.querySelector("#buddy-help"),
  youthFieldset: document.querySelector("#youth-fieldset"),
  parentPresent: document.querySelector("#parent-present"),
  laserSafety: document.querySelector("#laser-safety"),
  laserAttended: document.querySelector("#laser-attended"),
  laserMaterial: document.querySelector("#laser-material"),
  bookingResult: document.querySelector("#booking-result"),
  bookingList: document.querySelector("#booking-list"),
  rulesList: document.querySelector("#rules-list"),
  clearData: document.querySelector("#clear-data"),
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function currentMember() {
  return state.members.find((member) => member.id === state.currentMemberId) ?? null;
}

function machineName(machineId) {
  return getMachine(machineId)?.name ?? machineId;
}

function profileDefaults(memberId) {
  if (memberId === "maya-thomas-demo") {
    return { machine: "cnc", time: "15:00" };
  }
  if (memberId === "jordan-lee-demo") {
    return { machine: "laser", time: "18:30" };
  }
  return { machine: "laser", time: "17:00" };
}

function buildRequest() {
  const member = currentMember();
  return {
    memberId: member?.id ?? "",
    machineId: elements.machine.value,
    date: elements.bookingDate.value,
    startTime: elements.startTime.value,
    durationMinutes: Number(elements.duration.value),
    buddyId: elements.buddy.value,
    parentPresent: elements.parentPresent.checked,
    laserAttended: elements.laserAttended.checked,
    laserMaterial: elements.laserMaterial.checked,
  };
}

function renderProfiles() {
  const profiles = state.members.filter((member) => member.testProfile);
  elements.profileList.innerHTML = profiles
    .map(
      (member) => `
        <button class="profile-card" type="button" data-member-id="${escapeHtml(member.id)}">
          <span>
            <span class="profile-purpose">${escapeHtml(member.profilePurpose)}</span>
            <strong>${escapeHtml(member.name)}</strong>
          </span>
          <p>
            ${member.orientationComplete ? "Orientation complete" : "Orientation required"} ·
            ${member.signoffs.length ? member.signoffs.map(machineName).join(", ") : "No machine sign-offs"}
          </p>
          <span class="button button-secondary button-small">Use this profile</span>
        </button>
      `,
    )
    .join("");

  elements.profileList.querySelectorAll("[data-member-id]").forEach((button) => {
    button.addEventListener("click", () => selectMember(button.dataset.memberId));
  });
}

function populateMachines() {
  elements.machine.innerHTML = MACHINES.map(
    (machine) => `<option value="${machine.id}">${escapeHtml(machine.name)}</option>`,
  ).join("");
}

function selectMember(memberId) {
  const member = state.members.find((item) => item.id === memberId);
  if (!member) return;

  state.currentMemberId = member.id;
  addAuditEvent(state, "member_selected", `${member.name} started a test task`, {
    memberId,
  });
  saveState(state);

  const defaults = profileDefaults(member.id);
  elements.machine.value = defaults.machine;
  elements.startTime.value = defaults.time;
  elements.duration.value = "60";
  elements.bookingDate.value = tomorrowDate();
  elements.bookingResult.classList.add("hidden");
  elements.bookingForm.reset();
  elements.machine.value = defaults.machine;
  elements.bookingDate.value = tomorrowDate();
  elements.startTime.value = defaults.time;
  elements.duration.value = "60";
  render();
}

function renderMemberHeader(member) {
  elements.memberName.textContent = member.name;
  const signoffs = member.signoffs.length
    ? member.signoffs.map(machineName).join(", ")
    : "none";
  elements.memberSummary.textContent =
    `Age ${member.age ?? "not confirmed"} · ` +
    `${member.orientationComplete ? "Orientation complete" : "Orientation required"} · ` +
    `Signed off: ${signoffs}`;
}

function renderMachineStatus() {
  const member = currentMember();
  if (!member) return;
  const machine = getMachine(elements.machine.value);
  if (!machine) return;

  const availability = state.machines[machine.id];
  const signedOff = hasSignoff(member, machine.id);
  const ageAllowed =
    !machine.largeMachine ||
    (member.age != null && member.age >= RULES.minimumAgeForLargeMachines);
  const status =
    availability?.available && signedOff && member.orientationComplete && ageAllowed;

  const detail = [];
  detail.push(signedOff ? "Training record found." : "Training record not found.");
  if (machine.largeMachine && !ageAllowed) {
    detail.push(`This test requires age ${RULES.minimumAgeForLargeMachines} or older.`);
  }
  if (availability && !availability.available) {
    detail.push(`Unavailable${availability.reason ? `: ${availability.reason}` : "."}`);
  }

  elements.machineStatus.innerHTML = `
    <div class="machine-summary">
      <div>
        <strong>${escapeHtml(machine.name)}</strong>
        <p>${escapeHtml(detail.join(" "))}</p>
      </div>
      <span class="status-chip ${status ? "status-yes" : "status-review"}">
        ${status ? "Eligible" : "Rules check"}
      </span>
    </div>
  `;
}

function renderBuddyOptions(request) {
  const member = currentMember();
  if (!member) return;

  const needsBuddy = bookingNeedsLaserBuddy(request);
  elements.buddyFieldset.classList.toggle("hidden", !needsBuddy);

  if (!needsBuddy) {
    elements.buddy.value = "";
    elements.buddyHelp.textContent = "";
    return;
  }

  const eligible = eligibleLaserBuddies(state, request, member.id);
  const selected = elements.buddy.value;
  elements.buddy.innerHTML = `
    <option value="">Choose a buddy</option>
    ${eligible
      .map(
        (buddy) =>
          `<option value="${escapeHtml(buddy.id)}">${escapeHtml(buddy.name)}</option>`,
      )
      .join("")}
  `;
  if (eligible.some((buddy) => buddy.id === selected)) {
    elements.buddy.value = selected;
  }
  elements.buddyHelp.textContent = eligible.length
    ? "Only eligible laser-signed members without an overlapping booking are shown."
    : "No eligible buddy is available for this time.";
}

function renderConditionalFields() {
  const member = currentMember();
  if (!member) return;
  const machineId = elements.machine.value;
  const request = buildRequest();

  elements.laserSafety.classList.toggle("hidden", machineId !== "laser");
  elements.youthFieldset.classList.toggle(
    "hidden",
    !(machineId === "printer" && member.age != null && member.age < 18),
  );
  renderBuddyOptions(request);
  renderMachineStatus();
}

function setActiveTab(tabName) {
  activeTab = tabName;
  elements.tabs.forEach((tab) => {
    const active = tab.dataset.tab === tabName;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  elements.tabPanels.forEach((panel) => {
    panel.classList.toggle("hidden", panel.id !== `tab-${tabName}`);
  });
  if (tabName === "bookings") renderBookings();
}

function renderResult(result, request, booking = null) {
  elements.bookingResult.classList.remove(
    "hidden",
    "result-success",
    "result-blocked",
  );

  if (result.allowed && booking) {
    const buddy = state.members.find((member) => member.id === booking.buddyId);
    const checkInDeadline = addMinutesLabel(booking.startTime, RULES.lateReleaseMinutes);
    elements.bookingResult.classList.add("result-success");
    elements.bookingResult.innerHTML = `
      <h3>Booking confirmed</h3>
      <p>
        ${escapeHtml(machineName(booking.machineId))} ·
        ${escapeHtml(booking.date)} ·
        ${escapeHtml(formatTimeRange(booking.startTime, booking.durationMinutes))}
      </p>
      ${buddy ? `<p><strong>Buddy:</strong> ${escapeHtml(buddy.name)} must remain at the laser.</p>` : ""}
      <p><strong>Check in by ${escapeHtml(checkInDeadline)}.</strong> An unchecked booking is released after 15 minutes.</p>
      <button class="button button-secondary button-small" id="view-bookings" type="button">
        View my bookings
      </button>
    `;
    document.querySelector("#view-bookings")?.addEventListener("click", () => {
      setActiveTab("bookings");
    });
    return;
  }

  elements.bookingResult.classList.add("result-blocked");
  elements.bookingResult.innerHTML = `
    <h3>Booking not created</h3>
    <p>The request was handled safely. Fix these items before trying again:</p>
    <ul>
      ${result.issues
        .map(
          (item) =>
            `<li><strong>${escapeHtml(item.message)}</strong>${
              item.nextStep ? ` ${escapeHtml(item.nextStep)}` : ""
            }</li>`,
        )
        .join("")}
    </ul>
  `;
}

function addMinutesLabel(time, minutes) {
  const total = timeToMinutes(time) + Number(minutes);
  const hours = Math.floor(total / 60) % 24;
  const mins = total % 60;
  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${String(mins).padStart(2, "0")} ${suffix}`;
}

function createBooking(request) {
  const booking = {
    id: crypto.randomUUID(),
    ...request,
    status: "confirmed",
    createdAt: new Date().toISOString(),
    checkedInAt: null,
    releasedAt: null,
  };
  state.bookings.push(booking);
  addAuditEvent(
    state,
    "booking_created",
    `${machineName(request.machineId)} booked for ${request.date} ${request.startTime}`,
    {
      memberId: request.memberId,
      bookingId: booking.id,
      decision: "allowed",
    },
  );
  saveState(state);
  return booking;
}

function handleSubmit(event) {
  event.preventDefault();
  const request = buildRequest();
  const result = evaluateBooking(state, request);
  let booking = null;

  if (result.allowed) {
    booking = createBooking(request);
  } else {
    addAuditEvent(
      state,
      "booking_blocked",
      result.issues.map((item) => item.code).join(", "),
      {
        memberId: request.memberId,
        machineId: request.machineId,
        decision: "blocked",
      },
    );
    saveState(state);
  }

  renderResult(result, request, booking);
  renderBuddyOptions(request);
  elements.bookingResult.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function bookingStatusLabel(status) {
  const labels = {
    confirmed: "Confirmed",
    "checked-in": "Checked in",
    released: "Released after 15 minutes",
    cancelled: "Cancelled",
  };
  return labels[status] ?? status;
}

function bookingStatusClass(status) {
  if (status === "checked-in") return "status-yes";
  if (status === "released" || status === "cancelled") return "status-no";
  return "status-review";
}

function renderBookings() {
  const member = currentMember();
  if (!member) return;
  const bookings = state.bookings
    .filter((booking) => booking.memberId === member.id)
    .sort((a, b) => `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`));

  if (!bookings.length) {
    elements.bookingList.innerHTML =
      '<div class="empty-state">No bookings for this test member yet.</div>';
    return;
  }

  elements.bookingList.innerHTML = `
    ${transientMessage ? `<div class="notice notice-info">${escapeHtml(transientMessage)}</div>` : ""}
    ${bookings
      .map((booking) => {
        const buddy = state.members.find((item) => item.id === booking.buddyId);
        const active = booking.status === "confirmed";
        return `
          <article class="booking-card">
            <div class="booking-card-header">
              <div>
                <h3>${escapeHtml(machineName(booking.machineId))}</h3>
                <p>${escapeHtml(booking.date)} · ${escapeHtml(
                  formatTimeRange(booking.startTime, booking.durationMinutes),
                )}</p>
              </div>
              <span class="status-chip ${bookingStatusClass(booking.status)}">
                ${escapeHtml(bookingStatusLabel(booking.status))}
              </span>
            </div>
            <p class="booking-meta">
              Check-in deadline: ${escapeHtml(
                addMinutesLabel(booking.startTime, RULES.lateReleaseMinutes),
              )}
              ${buddy ? ` · Buddy: ${escapeHtml(buddy.name)}` : ""}
            </p>
            ${
              active
                ? `
                  <div class="booking-actions">
                    <button class="button button-primary button-small" type="button"
                      data-action="check-in" data-booking-id="${escapeHtml(booking.id)}">
                      Check in
                    </button>
                    <button class="button button-secondary button-small" type="button"
                      data-action="simulate-late" data-booking-id="${escapeHtml(booking.id)}">
                      Simulate 15 Minutes Passing
                    </button>
                    <button class="button button-danger button-small" type="button"
                      data-action="cancel" data-booking-id="${escapeHtml(booking.id)}">
                      Cancel
                    </button>
                  </div>
                `
                : ""
            }
          </article>
        `;
      })
      .join("")}
  `;

  elements.bookingList.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () =>
      updateBooking(button.dataset.bookingId, button.dataset.action),
    );
  });
}

function updateBooking(bookingId, action) {
  const booking = state.bookings.find((item) => item.id === bookingId);
  if (!booking || booking.status !== "confirmed") return;
  transientMessage = "";

  if (action === "check-in") {
    booking.status = "checked-in";
    booking.checkedInAt = new Date().toISOString();
    transientMessage = "Check-in recorded. The booking stays active.";
    addAuditEvent(state, "booking_checked_in", "Member checked in", {
      bookingId,
      memberId: booking.memberId,
    });
  } else if (action === "simulate-late") {
    booking.status = "released";
    booking.releasedAt = new Date().toISOString();
    transientMessage =
      "Demo result: 15 minutes passed without check-in, so the slot was released.";
    addAuditEvent(state, "booking_released", "Demo late rule released the booking", {
      bookingId,
      memberId: booking.memberId,
    });
  } else if (action === "cancel") {
    booking.status = "cancelled";
    transientMessage = "The booking was cancelled and the slot is available again.";
    addAuditEvent(state, "booking_cancelled", "Member cancelled the booking", {
      bookingId,
      memberId: booking.memberId,
    });
  }

  saveState(state);
  renderBookings();
  renderConditionalFields();
}

function renderRules() {
  elements.rulesList.innerHTML = RULE_CARDS.map(
    (rule) => `
      <article class="rule-card">
        <h3>${escapeHtml(rule.title)}</h3>
        <p>${escapeHtml(rule.text)}</p>
      </article>
    `,
  ).join("");

  elements.rulesList.insertAdjacentHTML(
    "beforeend",
    `
      <article class="rule-card">
        <h3>Training schedule</h3>
        <p>
          Laser: ${escapeHtml(RULES.training.laser)}.
          Table saw: ${escapeHtml(RULES.training.tableSaw)}.
          CNC: ${escapeHtml(RULES.training.cnc)}.
          3D printer: ${escapeHtml(RULES.training.printer)}.
          Large-machine training is closed January through March.
        </p>
      </article>
      <p class="muted">Rule set: ${escapeHtml(RULES_VERSION)}</p>
    `,
  );
}

function render() {
  const member = currentMember();
  renderProfiles();
  renderRules();

  elements.profileView.classList.toggle("hidden", Boolean(member));
  elements.appView.classList.toggle("hidden", !member);

  if (!member) return;
  renderMemberHeader(member);
  renderConditionalFields();
  renderBookings();
  setActiveTab(activeTab);
}

function bindEvents() {
  elements.tabs.forEach((tab) => {
    tab.addEventListener("click", () => setActiveTab(tab.dataset.tab));
  });

  elements.switchMember.addEventListener("click", () => {
    state.currentMemberId = null;
    transientMessage = "";
    saveState(state);
    activeTab = "book";
    render();
  });

  [
    elements.machine,
    elements.bookingDate,
    elements.startTime,
    elements.duration,
    elements.buddy,
  ].forEach((input) => {
    input.addEventListener("change", renderConditionalFields);
    input.addEventListener("input", renderConditionalFields);
  });

  elements.bookingForm.addEventListener("submit", handleSubmit);

  elements.clearData.addEventListener("click", () => {
    if (!window.confirm("Clear all local demo bookings and restore the test profiles?")) {
      return;
    }
    state = resetState();
    activeTab = "book";
    transientMessage = "";
    elements.bookingForm.reset();
    elements.bookingDate.value = tomorrowDate();
    elements.startTime.value = "17:00";
    render();
  });
}

function initialize() {
  populateMachines();
  elements.bookingDate.min = todayDate();
  elements.bookingDate.value = tomorrowDate();
  elements.startTime.value = "17:00";
  bindEvents();

  const requestedMember = new URLSearchParams(window.location.search).get("member");
  if (requestedMember && state.members.some((member) => member.id === requestedMember)) {
    state.currentMemberId = requestedMember;
    saveState(state);
  }

  render();
}

initialize();

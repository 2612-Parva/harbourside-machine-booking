import { MACHINES } from "./config.js";
import { applySignoffImport, previewSignoffImport } from "./importer.js";
import { getMachine } from "./rules.js";
import { addAuditEvent, loadState, resetState, saveState } from "./storage.js";

let state = loadState();
let importPreview = null;
let importedFileText = "";

const elements = {
  signoffForm: document.querySelector("#signoff-form"),
  member: document.querySelector("#staff-member"),
  machine: document.querySelector("#staff-machine"),
  date: document.querySelector("#staff-date"),
  trainer: document.querySelector("#staff-trainer"),
  notes: document.querySelector("#staff-notes"),
  signoffResult: document.querySelector("#signoff-result"),
  csvFile: document.querySelector("#csv-file"),
  previewImport: document.querySelector("#preview-import"),
  applyImport: document.querySelector("#apply-import"),
  importResult: document.querySelector("#import-result"),
  importPreview: document.querySelector("#import-preview"),
  machineControls: document.querySelector("#machine-controls"),
  dataSummary: document.querySelector("#data-summary"),
  exportData: document.querySelector("#export-data"),
  resetData: document.querySelector("#reset-data"),
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function todayInput() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

function renderMemberOptions() {
  elements.member.innerHTML = [...state.members]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(
      (member) =>
        `<option value="${escapeHtml(member.id)}">${escapeHtml(member.name)}</option>`,
    )
    .join("");
}

function renderMachineOptions() {
  const signoffMachines = [
    ...MACHINES.filter((machine) => machine.signoffId !== "printer"),
    getMachine("printer"),
  ];
  elements.machine.innerHTML = signoffMachines.map(
    (machine) => `<option value="${machine.id}">${escapeHtml(machine.name)}</option>`,
  ).join("");
}

function renderTrainerOptions() {
  const machine = getMachine(elements.machine.value);
  const trainers = machine?.largeMachine ? ["Walt"] : ["Theo", "Walt"];
  elements.trainer.innerHTML = trainers
    .map((trainer) => `<option value="${trainer}">${trainer}</option>`)
    .join("");
}

function showResult(element, type, title, detail) {
  element.classList.remove("hidden", "result-success", "result-blocked");
  element.classList.add(type === "success" ? "result-success" : "result-blocked");
  element.innerHTML = `<h3>${escapeHtml(title)}</h3><p>${escapeHtml(detail)}</p>`;
}

function handleSignoff(event) {
  event.preventDefault();
  const member = state.members.find((item) => item.id === elements.member.value);
  const machine = getMachine(elements.machine.value);
  const trainer = elements.trainer.value;
  if (!member || !machine) return;
  const signoffId = machine.signoffId ?? machine.id;

  if (machine.largeMachine && trainer !== "Walt") {
    showResult(
      elements.signoffResult,
      "blocked",
      "Sign-off not saved",
      "Only Walt can approve the laser, CNC router, or table saw.",
    );
    return;
  }

  const existing = state.signoffHistory.some(
    (record) =>
      record.memberId === member.id &&
      record.machineId === signoffId &&
      record.date === elements.date.value &&
      record.trainer === trainer,
  );
  if (existing) {
    showResult(
      elements.signoffResult,
      "blocked",
      "Duplicate not saved",
      "This exact sign-off is already recorded.",
    );
    return;
  }

  if (!member.signoffs.includes(signoffId)) member.signoffs.push(signoffId);
  state.signoffHistory.push({
    id: crypto.randomUUID(),
    memberId: member.id,
    machineId: signoffId,
    date: elements.date.value,
    trainer,
    notes: elements.notes.value.trim(),
    source: "Staff Friday practice form",
  });
  addAuditEvent(
    state,
    "signoff_recorded",
    `${member.name} signed off on ${machine.name} by ${trainer}`,
    { memberId: member.id, machineId: signoffId },
  );
  saveState(state);

  showResult(
    elements.signoffResult,
    "success",
    "Sign-off saved",
    `${member.name} can now pass the ${machine.name} training check.`,
  );
  elements.notes.value = "";
  renderSummary();
}

async function loadSelectedFile() {
  const file = elements.csvFile.files?.[0];
  if (!file) {
    showResult(
      elements.importResult,
      "blocked",
      "Choose a CSV",
      "Select a sign-off CSV before previewing.",
    );
    return false;
  }
  importedFileText = await file.text();
  return true;
}

async function handlePreviewImport() {
  if (!(await loadSelectedFile())) return;
  importPreview = previewSignoffImport(importedFileText, state);

  const lines = [
    `Accepted rows: ${importPreview.accepted.length}`,
    `Needs check: ${importPreview.needsCheck.length}`,
    `File errors: ${importPreview.errors.length}`,
    "",
  ];
  if (importPreview.errors.length) {
    lines.push("ERRORS", ...importPreview.errors.map((error) => `- ${error}`), "");
  }
  if (importPreview.needsCheck.length) {
    lines.push(
      "NEEDS CHECK",
      ...importPreview.needsCheck.map(
        (item) => `- Row ${item.row}: ${item.reason}`,
      ),
      "",
    );
  }
  if (importPreview.accepted.length) {
    lines.push(
      "ACCEPTED",
      ...importPreview.accepted.slice(0, 30).map(
        (item) =>
          `- Row ${item.row}: ${item.member.name} · ${getMachine(item.signoff.machineId).name} · ${item.signoff.trainer}`,
      ),
    );
    if (importPreview.accepted.length > 30) {
      lines.push(`- ...and ${importPreview.accepted.length - 30} more accepted rows`);
    }
  }

  elements.importPreview.textContent = lines.join("\n");
  elements.importPreview.classList.remove("hidden");
  elements.applyImport.classList.toggle(
    "hidden",
    importPreview.accepted.length === 0 || importPreview.errors.length > 0,
  );

  showResult(
    elements.importResult,
    importPreview.errors.length ? "blocked" : "success",
    importPreview.errors.length ? "Import cannot continue" : "Preview ready",
    "Review accepted and Needs check rows before applying anything.",
  );
}

function handleApplyImport() {
  if (!importPreview || importPreview.errors.length) return;
  const result = applySignoffImport(importPreview, state);
  addAuditEvent(
    state,
    "signoff_csv_imported",
    `${result.signoffsAdded} sign-offs added; ${result.needsCheck} rows need review`,
  );
  saveState(state);
  showResult(
    elements.importResult,
    "success",
    "Accepted rows applied",
    `${result.membersAdded} members and ${result.signoffsAdded} sign-offs were added. ${result.needsCheck} rows remain in Needs check.`,
  );
  elements.applyImport.classList.add("hidden");
  renderMemberOptions();
  renderSummary();
}

function renderMachineControls() {
  elements.machineControls.innerHTML = MACHINES.map((machine) => {
    const status = state.machines[machine.id] ?? { available: true, reason: "" };
    return `
      <article class="rule-card">
        <h3>${escapeHtml(machine.name)}</h3>
        <label class="checkbox-row">
          <input type="checkbox" data-machine-available="${machine.id}" ${
            status.available ? "checked" : ""
          } />
          Available for booking
        </label>
        <label>
          Reason when unavailable
          <input type="text" data-machine-reason="${machine.id}"
            value="${escapeHtml(status.reason)}" maxlength="120"
            placeholder="Example: belt replacement" />
        </label>
      </article>
    `;
  }).join("");

  elements.machineControls
    .querySelectorAll("[data-machine-available]")
    .forEach((input) => {
      input.addEventListener("change", () => {
        const machineId = input.dataset.machineAvailable;
        state.machines[machineId].available = input.checked;
        addAuditEvent(
          state,
          "machine_availability_changed",
          `${getMachine(machineId).name}: ${input.checked ? "available" : "unavailable"}`,
        );
        saveState(state);
      });
    });

  elements.machineControls.querySelectorAll("[data-machine-reason]").forEach((input) => {
    input.addEventListener("change", () => {
      const machineId = input.dataset.machineReason;
      state.machines[machineId].reason = input.value.trim();
      saveState(state);
    });
  });
}

function renderSummary() {
  elements.dataSummary.textContent =
    `${state.members.length} members · ${state.signoffHistory.length} sign-off records · ` +
    `${state.bookings.length} bookings · ${state.auditLog.length} audit events · ` +
    `${state.importNeedsCheck.length} import rows need review.`;
}

function exportData() {
  const exportObject = {
    exportedAt: new Date().toISOString(),
    note: "Invented/local test data only",
    bookings: state.bookings,
    auditLog: state.auditLog,
    importNeedsCheck: state.importNeedsCheck,
  };
  const blob = new Blob([JSON.stringify(exportObject, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `harbourside-friday-evidence-${todayInput()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function handleReset() {
  if (!window.confirm("Reset all local Friday practice records and bookings?")) return;
  state = resetState();
  importPreview = null;
  importedFileText = "";
  elements.csvFile.value = "";
  elements.importPreview.classList.add("hidden");
  elements.importResult.classList.add("hidden");
  elements.applyImport.classList.add("hidden");
  render();
}

function bindEvents() {
  elements.machine.addEventListener("change", renderTrainerOptions);
  elements.signoffForm.addEventListener("submit", handleSignoff);
  elements.previewImport.addEventListener("click", handlePreviewImport);
  elements.applyImport.addEventListener("click", handleApplyImport);
  elements.exportData.addEventListener("click", exportData);
  elements.resetData.addEventListener("click", handleReset);
}

function render() {
  renderMemberOptions();
  renderMachineOptions();
  renderTrainerOptions();
  renderMachineControls();
  renderSummary();
  elements.date.value = todayInput();
}

bindEvents();
render();

import { getMachine, normalizeMachine, normalizeName, normalizeTrainer } from "./rules.js";

function splitCsvRows(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];

    if (character === '"' && quoted && next === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && next === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  row.push(field);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  return rows;
}

function normalizeHeader(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function parseCsv(text) {
  const rows = splitCsvRows(String(text ?? ""));
  if (rows.length < 2) {
    return { headers: [], records: [], errors: ["The CSV needs a header and at least one row."] };
  }

  const headers = rows[0].map(normalizeHeader);
  const duplicates = headers.filter(
    (header, index) => header && headers.indexOf(header) !== index,
  );
  const errors = duplicates.length
    ? [`Duplicate headers: ${[...new Set(duplicates)].join(", ")}`]
    : [];

  const records = rows.slice(1).map((values, rowIndex) => {
    const record = { __row: rowIndex + 2 };
    headers.forEach((header, index) => {
      if (header) record[header] = String(values[index] ?? "").trim();
    });
    return record;
  });

  return { headers, records, errors };
}

function readField(record, choices) {
  for (const choice of choices) {
    if (record[choice] != null && record[choice] !== "") return record[choice];
  }
  return "";
}

function normalizeDate(value) {
  const raw = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(`${raw} 12:00:00`);
  if (Number.isNaN(parsed.getTime())) return raw;
  return [
    parsed.getFullYear(),
    String(parsed.getMonth() + 1).padStart(2, "0"),
    String(parsed.getDate()).padStart(2, "0"),
  ].join("-");
}

function stableMemberId(name) {
  const slug = normalizeName(name)
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return `imported-${slug || "member"}-${crypto.randomUUID().slice(0, 8)}`;
}

function trainerCanSign(machineId, trainer) {
  if (machineId === "printer") {
    return ["Walt", "Theo", "Kim"].includes(trainer);
  }
  return trainer === "Walt";
}

export function previewSignoffImport(text, state) {
  const parsed = parseCsv(text);
  const errors = [...parsed.errors];
  const accepted = [];
  const needsCheck = [];

  if (!parsed.headers.includes("name")) {
    errors.push("Missing required header: name");
  }
  if (!parsed.headers.includes("machine")) {
    errors.push("Missing required header: machine");
  }
  if (errors.length) return { accepted, needsCheck, errors };

  const membersByName = new Map();
  for (const member of state.members) {
    const key = normalizeName(member.name);
    const existing = membersByName.get(key) ?? [];
    existing.push(member);
    membersByName.set(key, existing);
  }

  for (const record of parsed.records) {
    const name = readField(record, ["name", "member", "member_name"]);
    const machineRaw = readField(record, ["machine", "machine_name", "equipment"]);
    const dateRaw = readField(record, ["date", "signoff_date", "signed_off_date"]);
    const trainerRaw = readField(record, [
      "signed_off_by",
      "trainer",
      "approved_by",
    ]);
    const notes = readField(record, ["notes", "note"]);
    const machineId = normalizeMachine(machineRaw);
    const trainer = normalizeTrainer(trainerRaw);
    const date = normalizeDate(dateRaw);

    if (!name || !machineRaw || !dateRaw || !trainerRaw) {
      needsCheck.push({
        row: record.__row,
        reason: "Name, machine, date, and trainer are required.",
        record,
      });
      continue;
    }
    if (!machineId || !getMachine(machineId)) {
      needsCheck.push({
        row: record.__row,
        reason: `Unknown machine label: ${machineRaw}`,
        record,
      });
      continue;
    }
    if (!trainerCanSign(machineId, trainer)) {
      needsCheck.push({
        row: record.__row,
        reason: `${trainer || trainerRaw} is not an allowed signer for ${getMachine(machineId).name}.`,
        record,
      });
      continue;
    }

    const matches = membersByName.get(normalizeName(name)) ?? [];
    if (matches.length > 1) {
      needsCheck.push({
        row: record.__row,
        reason: `More than one member matches "${name}".`,
        record,
      });
      continue;
    }

    const member =
      matches[0] ??
      {
        id: stableMemberId(name),
        name: name.trim(),
        age: null,
        orientationComplete: true,
        signoffs: [],
        testProfile: false,
        profilePurpose: "Imported record",
      };

    if (!matches.length) {
      membersByName.set(normalizeName(name), [member]);
    }

    accepted.push({
      row: record.__row,
      member,
      signoff: {
        id: crypto.randomUUID(),
        memberId: member.id,
        machineId,
        date,
        trainer,
        notes,
        source: "Local CSV import",
      },
    });
  }

  return { accepted, needsCheck, errors };
}

export function applySignoffImport(preview, state) {
  const existingMemberIds = new Set(state.members.map((member) => member.id));
  const existingSignoffKeys = new Set(
    state.signoffHistory.map(
      (record) => `${record.memberId}|${record.machineId}|${record.date}|${record.trainer}`,
    ),
  );
  let membersAdded = 0;
  let signoffsAdded = 0;

  for (const item of preview.accepted) {
    if (!existingMemberIds.has(item.member.id)) {
      state.members.push(structuredClone(item.member));
      existingMemberIds.add(item.member.id);
      membersAdded += 1;
    }

    const member = state.members.find((candidate) => candidate.id === item.member.id);
    if (!member.signoffs.includes(item.signoff.machineId)) {
      member.signoffs.push(item.signoff.machineId);
    }

    const key = `${item.signoff.memberId}|${item.signoff.machineId}|${item.signoff.date}|${item.signoff.trainer}`;
    if (!existingSignoffKeys.has(key)) {
      state.signoffHistory.push(item.signoff);
      existingSignoffKeys.add(key);
      signoffsAdded += 1;
    }
  }

  state.importNeedsCheck = preview.needsCheck;
  return { membersAdded, signoffsAdded, needsCheck: preview.needsCheck.length };
}

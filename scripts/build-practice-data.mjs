import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parseCsv } from "../src/importer.js";
import { identityMaterial, normalizeIdentityName } from "../src/identity.js";
import { normalizeMachine } from "../src/rules.js";
import { NEW_SIGNOFFS } from "./source-records.mjs";

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sprintRoot = resolve(appRoot, "..");

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

function rowsFromCsv(text) {
  const parsed = parseCsv(text);
  if (parsed.errors.length) throw new Error(parsed.errors.join("; "));
  return parsed.records;
}

function cleanNumber(value) {
  const number = String(value ?? "").replace(/\.0$/, "").replace(/\D/g, "");
  return number;
}

function canonicalTrainer(value) {
  const key = String(value ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (["w", "wg", "walt"].includes(key)) return "Walt";
  if (["t", "to", "theo"].includes(key)) return "Theo";
  if (["k", "kim"].includes(key)) return "Kim";
  return String(value ?? "").trim();
}

function isoDate(value) {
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

function nameParts(name) {
  const normalized = normalizeIdentityName(name);
  const parts = normalized.split(" ").filter(Boolean);
  return {
    normalized,
    first: parts[0] ?? "",
    last: parts.at(-1) ?? "",
  };
}

function possibleMembers(members, suppliedName) {
  const supplied = nameParts(suppliedName);
  const exact = members.filter(
    (member) => member.normalizedName === supplied.normalized,
  );
  if (exact.length) return exact;

  const parts = supplied.normalized.split(" ").filter(Boolean);
  if (parts.length === 1) {
    return members.filter((member) => member.first === parts[0]);
  }
  if (parts.length !== 2) return [];

  const [first, last] = parts;
  return members.filter((member) => {
    const firstMatches =
      first.length === 1 ? member.first.startsWith(first) : member.first === first;
    const lastMatches =
      last.length === 1 ? member.last.startsWith(last) : member.last === last;
    return firstMatches && lastMatches;
  });
}

function publicMember(member) {
  return {
    id: member.id,
    identityHash: member.identityHash,
    name: member.name,
    membership: member.membership,
    status: member.status,
    isYouth: member.isYouth,
    birthYear: member.birthYear,
    parentId: member.parentId,
    orientationComplete: member.orientationComplete,
    orientationEvidence: member.orientationEvidence,
    signoffs: [...member.signoffs].sort(),
  };
}

const [memberText, typedSignoffText] = await Promise.all([
  readFile(resolve(sprintRoot, "member-list.csv"), "utf8"),
  readFile(resolve(sprintRoot, "signoff-binder-typed.csv"), "utf8"),
]);

const memberRows = rowsFromCsv(memberText);
const members = memberRows.map((row) => {
  const memberNumber = cleanNumber(row.member_no);
  const name = `${row.first_name} ${row.last_name}`.trim();
  const email = String(row.email ?? "").trim();
  const identityHash = hash(identityMaterial({ name, memberNumber, email }));
  const parts = nameParts(name);
  return {
    id: `m-${identityHash.slice(0, 16)}`,
    identityHash,
    memberNumber,
    name,
    normalizedName: parts.normalized,
    first: parts.first,
    last: parts.last,
    membership: String(row.membership ?? "").toLowerCase(),
    status: String(row.status ?? "").toLowerCase(),
    isYouth: String(row.membership ?? "").toLowerCase() === "youth",
    birthYear: row.birth_year ? Number(row.birth_year) : null,
    linkedTo: cleanNumber(row.linked_to),
    parentId: null,
    orientationComplete: Boolean(String(row.orientation_done ?? "").trim()),
    orientationEvidence: row.orientation_done ? "member list" : "not recorded",
    signoffs: new Set(),
  };
});

const membersByNumber = new Map(
  members.map((member) => [member.memberNumber, member]),
);
for (const member of members) {
  member.parentId = membersByNumber.get(member.linkedTo)?.id ?? null;
}

const signoffHistory = [];
const signoffReview = [];
const signoffKeys = new Set();
const typedRows = rowsFromCsv(typedSignoffText).map((row) => [
  row.date,
  row.name,
  row.machine,
  row.signed_off_by,
  row.notes,
]);

for (const [source, records] of [
  ["Typed binder to August 14", typedRows],
  ["Reviewed newer binder page", NEW_SIGNOFFS],
]) {
  for (const [dateRaw, name, machineRaw, trainerRaw, notes = ""] of records) {
    if (!name || !machineRaw || !dateRaw || !trainerRaw) {
      signoffReview.push({ source, name, reason: "Required field missing" });
      continue;
    }

    const machineId = normalizeMachine(machineRaw);
    const matches = possibleMembers(members, name);
    if (!machineId || matches.length !== 1) {
      signoffReview.push({
        source,
        name,
        reason: !machineId
          ? `Unknown machine: ${machineRaw}`
          : `${matches.length} member matches`,
      });
      continue;
    }

    const member = matches[0];
    const date = isoDate(dateRaw);
    const trainer = canonicalTrainer(trainerRaw);
    const key = `${member.id}|${machineId}|${date}|${trainer}`;
    if (signoffKeys.has(key)) continue;
    signoffKeys.add(key);

    member.signoffs.add(machineId);
    if (!member.orientationComplete) {
      member.orientationComplete = true;
      member.orientationEvidence = "machine sign-off requires prior orientation";
    }
    signoffHistory.push({
      id: `s-${hash(key).slice(0, 16)}`,
      memberId: member.id,
      machineId,
      date,
      trainer,
      notes: String(notes ?? ""),
      source,
    });
  }
}

const output = `// Generated by scripts/build-practice-data.mjs. Do not edit by hand.
export const PRACTICE_MEMBERS = ${JSON.stringify(members.map(publicMember), null, 2)};

export const PRACTICE_SIGNOFF_HISTORY = ${JSON.stringify(signoffHistory, null, 2)};

export const PRACTICE_BOOKINGS = [];

export const PRACTICE_DATA_REVIEW = ${JSON.stringify(
  { signoffs: signoffReview },
  null,
  2,
)};
`;

await writeFile(resolve(appRoot, "src", "practice-data.js"), output, "utf8");

console.log(
  JSON.stringify(
    {
      members: members.length,
      signoffs: signoffHistory.length,
      bookings: 0,
      signoffsNeedsReview: signoffReview.length,
    },
    null,
    2,
  ),
);

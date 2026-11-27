import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { createInitialState } from "../src/data.js";
import {
  applySignoffImport,
  parseCsv,
  previewSignoffImport,
} from "../src/importer.js";

test("CSV parser handles quoted commas and reordered headers", () => {
  const parsed = parseCsv(
    'machine,signed_off_by,name,date,notes\nlaser,Walt,"Singh, Vince",2026-11-26,"safe, clear"\n',
  );
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.records[0].name, "Singh, Vince");
  assert.equal(parsed.records[0].notes, "safe, clear");
});

test("unsafe large-machine signer goes to Needs check", () => {
  const preview = previewSignoffImport(
    "date,name,machine,signed_off_by,notes\n2026-11-26,Test Member,CNC,Theo,\n",
    createInitialState(),
  );
  assert.equal(preview.accepted.length, 0);
  assert.equal(preview.needsCheck.length, 1);
  assert.match(preview.needsCheck[0].reason, /not an allowed signer/i);
});

test("changed machine aliases and signer initials are accepted", () => {
  const preview = previewSignoffImport(
    "name,machine,date,trainer\nTest Member,LC,2026-11-26,W.G.\n",
    createInitialState(),
  );
  assert.equal(preview.errors.length, 0);
  assert.equal(preview.needsCheck.length, 0);
  assert.equal(preview.accepted[0].signoff.machineId, "laser");
  assert.equal(preview.accepted[0].signoff.trainer, "Walt");
});

test("written dates normalize before duplicate checks", () => {
  const preview = previewSignoffImport(
    'name,machine,date,trainer\nJen Akerley,LC,"Dec 7, 2024",Walt\n',
    createInitialState(),
  );
  assert.equal(preview.accepted[0].signoff.date, "2024-12-07");
});

test("large supplied-shape binder can be previewed without silent row loss", async () => {
  const sourceUrl = new URL("../../signoff-binder-typed.csv", import.meta.url);
  let text;
  try {
    text = await readFile(sourceUrl, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const rows = Array.from(
      { length: 180 },
      (_, index) =>
        `2026-08-${String((index % 28) + 1).padStart(2, "0")},Test Member ${index + 1},${
          index % 2 ? "LC" : "3DP"
        },${index % 2 ? "W.G." : "Theo"},`,
    );
    text = ["date,name,machine,signed_off_by,notes", ...rows].join("\n");
  }
  const preview = previewSignoffImport(text, createInitialState());

  assert.equal(preview.errors.length, 0);
  assert.ok(preview.accepted.length > 150);
  assert.equal(
    preview.accepted.length + preview.needsCheck.length,
    parseCsv(text).records.length,
  );
});

test("applying accepted rows updates member sign-offs and avoids exact duplicates", () => {
  const current = createInitialState();
  const text =
    "date,name,machine,signed_off_by,notes\n" +
    "2026-11-26,New Member,3DP,Theo,first\n" +
    "2026-11-26,New Member,3DP,Theo,duplicate\n";
  const preview = previewSignoffImport(text, current);
  const result = applySignoffImport(preview, current);

  const imported = current.members.find((member) => member.name === "New Member");
  assert.ok(imported);
  assert.deepEqual(imported.signoffs, ["printer"]);
  assert.equal(result.membersAdded, 1);
  assert.equal(result.signoffsAdded, 1);
});

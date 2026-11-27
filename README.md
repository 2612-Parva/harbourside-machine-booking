# Harbourside Machine Booking

A test-only, mobile-first booking tool for the Sprint 6 live user test.

**Public member link:** https://2612-parva.github.io/harbourside-machine-booking/

**Public staff test tools:** https://2612-parva.github.io/harbourside-machine-booking/staff.html

## Target

Handle 3 of 3 member tasks correctly from one public link, with the tester receiving no spoken help:

1. A trained adult completes a normal booking.
2. An untrained adult is blocked and receives the correct training next step.
3. A trained adult booking the laser after 6 PM must choose an eligible signed-off buddy.

A safe block counts as handled correctly. The tool must never create a booking that breaks the configured rules.

## Run locally

From the Sprint 6 folder:

```powershell
python -m http.server 8766 --directory harbourside-booking
```

Open:

```text
http://127.0.0.1:8766
```

The staff test page is:

```text
http://127.0.0.1:8766/staff.html
```

## Test

Node 22 or newer is recommended.

```powershell
node --test harbourside-booking/tests/*.test.mjs
```

The tests cover approved and blocked bookings, the after-6 PM buddy rule, self-selection, overlapping buddy bookings, youth rules, daily limits, machine conflicts, orientation, maintenance, aliases, changed CSV columns, unsafe signers, and the supplied typed binder.

## Demo profiles

The member page begins with three invented profiles:

- **Jen Akerley:** adult, orientation complete, signed off on the laser and 3D printer.
- **Maya Thomas:** adult, orientation complete, no machine sign-offs.
- **Jordan Lee:** adult, orientation complete, signed off on the laser.

Marcus Chen is an eligible laser buddy. Other invented records cover youth, orientation, and staff edge cases.

The names and sign-offs in the demo are test records. Do not replace them with real member information on the public site.

## Rule decisions while sources conflict

All configurable rules are in `src/config.js`.

- Under-18 members are blocked from the laser, CNC router, and table saw.
- Trained youth may book a 3D printer with parent supervision.
- Laser training uses Walt's latest schedule: first Saturday, 10:00 AM, four people.
- Table-saw training is on the second Saturday.
- Large-machine training is closed January through March.
- A laser booking that continues past 6 PM requires a second laser-signed member.
- The buddy list excludes the current member and anyone with an overlapping booking.
- Maximum booking time is two hours per member, machine, and day.
- An unchecked booking is released after 15 minutes.

These are safe test decisions, not proof of board or insurance approval. Update the configuration if Rishabh confirms different official rules.

## Dynamic data handling

The member rules are not hardcoded to three expected outcomes. The rules engine evaluates the selected member, machine, date, time, duration, existing bookings, age, orientation, sign-offs, buddy, safety confirmations, and machine availability.

The separate staff page supports:

- recording a single paper sign-off;
- importing a changed sign-off CSV;
- reordered columns;
- quoted commas;
- machine aliases such as `LC`, `TS`, `3DP`, `big laser`, and `router`;
- trainer aliases such as `W.`, `WG`, `W.G.`, and `T.O.`;
- preview before apply;
- a Needs check list for unknown or unsafe rows;
- machine maintenance status;
- evidence JSON export.

The importer never treats an unknown large-machine signer as valid. It also never silently drops a row: every row is accepted, placed in Needs check, or blocked by a file-level error.

The handwritten image is not automatically read. Theo can enter those cards through the short staff form.

## Storage

The test uses browser `localStorage`.

It stores:

- invented member profiles;
- invented or locally imported sign-offs;
- test bookings;
- test check-ins;
- test activity evidence.

Nothing is sent to a server. Data entered on one device does not appear on another device. This is suitable for the bounded one-device test, not a production booking system.

Use **Clear demo data** before the live test. The staff page can export the local evidence as JSON.

## What the tool can do

- Check orientation, age, sign-off, booking limits, conflicts, and machine status.
- Require an eligible buddy for a laser booking that overlaps time after 6 PM.
- Prevent a member from selecting themselves as a buddy.
- Show clear reasons and next steps for blocked requests.
- Record check-in, cancellation, and a clearly labelled late-release simulation.
- Keep the three member tasks on one device and one link.

## What it cannot do

- Prove a person's identity.
- Physically stop someone using a machine.
- Prove that a buddy is standing beside the laser.
- Replace Walt's training judgement.
- Verify board or insurance approval.
- Securely store real member information.
- Synchronise bookings between devices.
- guarantee that incidents will decrease.

## Public deployment

This folder can be hosted as a static site on GitHub Pages.

Before sharing the link:

1. Run all automated tests.
2. Run all three member flows on a phone-sized screen.
3. Clear demo data.
4. Confirm the page opens without login or setup.
5. Confirm no private files, credentials, or real member records are published.
6. Freeze the deployed version before the live test.

## Main files

- `index.html` — member live-test flow.
- `staff.html` — separate staff and import tools.
- `src/config.js` — rules and machine configuration.
- `src/data.js` — invented default data.
- `src/rules.js` — pure booking rules engine.
- `src/importer.js` — changed CSV parser and validator.
- `src/storage.js` — local browser storage.
- `src/app.js` — member interface.
- `src/staff.js` — staff interface.
- `tests/` — automated rules and import tests.
- `privacy-note.md` — board-style one-page data note.
- `live-test-checklist.md` — pre-demo checks and expected outcomes.

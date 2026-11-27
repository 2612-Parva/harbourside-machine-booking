# Friday live-test checklist

## Target

Three of three Harbourside member tasks are handled correctly from one link while the builder stays silent.

An allowed task must end with the correct confirmed booking.

A disallowed task must create no booking, show the correct reason, and give the correct next step.

## Before deployment

- [ ] Run `npm test` inside `harbourside-booking`.
- [ ] Confirm all 26 automated tests pass.
- [ ] Test at a phone width.
- [ ] Confirm all labels and buttons are readable without zooming.
- [ ] Confirm raw emails, phone numbers and member numbers are not in the deployed dataset.
- [ ] Confirm there are no passwords, private links, or API keys.
- [ ] Confirm the public link opens without login or installation.

## Reset before the live test

1. Open the public member link.
2. Select **Reset Friday test**.
3. Confirm the reset.
4. Confirm the first screen asks for full name, member number and email.
5. Do not enter a member or create another booking after the reset.

## During the three unknown tasks

1. Send only the public member link.
2. Stay silent.
3. Rishabh enters the three supplied identity fields.
4. The tool must either find one exact practice record or show one neutral not-found message.
5. Rishabh chooses the requested machine, date, time and duration.
6. The tool applies that member's active status, orientation, youth category, sign-offs, waitlist, current bookings and relevant rules.
7. An allowed task creates the correct booking.
8. A disallowed task creates no booking and gives the correct reason and next step.
9. Record whether the task was handled correctly and whether Rishabh needed help.
10. Record the displayed task duration.
11. Select **Start next member** before the next task. Valid earlier bookings stay in the shared one-device test state.

The three exact members and tasks are intentionally unknown before the call. Do not hardcode expected names or outcomes.

## Additional edge checks

- [ ] A booking crossing 6:00 PM also requires a buddy.
- [ ] The same member cannot be their own buddy.
- [ ] A buddy with an overlapping booking is not listed.
- [ ] A lapsed membership is blocked.
- [ ] Under-18 members cannot book a large machine.
- [ ] A youth printer booking requires parent supervision.
- [ ] A member cannot exceed two hours on one machine in a day.
- [ ] Overlapping machine bookings are blocked.
- [ ] An unavailable machine is blocked.
- [ ] Printer A and Printer B have separate booking conflicts.
- [ ] A waitlisted member sees that existing waitlist entry.
- [ ] Incorrect identity details do not reveal which field was wrong.

## Evidence after the test

Open **Staff test tools** and choose **Export evidence JSON**.

Keep the exported file with the sprint evidence. It contains practice-record identifiers, test bookings, decisions and timing evidence. Do not publish the export.

## Honest demo statement

This test shows that supplied identity fields and booking rules can be applied consistently on one device. The hash match is not secure production authentication. The tool does not synchronise devices, physically control a machine, verify that a buddy is present, enforce unknown opening hours or prove that incidents will decrease.

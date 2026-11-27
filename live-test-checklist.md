# Friday live-test checklist

## Target

Three of three Harbourside member tasks are handled correctly from one link while the builder stays silent.

An allowed task must end with the correct confirmed booking.

A disallowed task must create no booking, show the correct reason, and give the correct next step.

## Before deployment

- [ ] Run `node --test harbourside-booking/tests/*.test.mjs`.
- [ ] Confirm every automated test passes.
- [ ] Test at a phone width.
- [ ] Confirm all labels and buttons are readable without zooming.
- [ ] Confirm no real member information is in the public folder.
- [ ] Confirm there are no passwords, private links, or API keys.
- [ ] Confirm the public link opens without login or installation.

## Reset before the live test

1. Open the public member link.
2. Select **Clear demo data**.
3. Confirm the reset.
4. Confirm the three cards appear:
   - Jen Akerley
   - Maya Thomas
   - Jordan Lee
5. Do not create another booking after the reset.

## Task 1: standard approved booking

Profile: **Jen Akerley**

Default request:

- Laser cutter
- Tomorrow
- 5:00 PM
- One hour

Required actions:

- Confirm the laser will not be left unattended.
- Confirm PVC and vinyl will not be used.
- Select **Check rules and book**.

Expected result:

- Booking confirmed.
- Time is 5:00 PM to 6:00 PM.
- No buddy is required because the booking does not continue after 6:00 PM.
- Check-in deadline is 5:15 PM.

Optional late-rule check:

- Open **My bookings**.
- Select **Simulate 15 Minutes Passing**.
- The unchecked booking becomes released.
- The screen explains why.

## Task 2: untrained member

Profile: **Maya Thomas**

Default request:

- CNC router
- Tomorrow
- 3:00 PM
- One hour

Expected result:

- No booking is created.
- The screen says Maya is not signed off on the CNC router.
- The next step is to join Theo's waiting list.

## Task 3: after-6 PM laser booking

Profile: **Jordan Lee**

Default request:

- Laser cutter
- Tomorrow
- 6:30 PM
- One hour

Expected behaviour before buddy selection:

- The buddy section is visible.
- Jordan is not listed as a buddy.
- Only laser-signed members without overlapping bookings appear.

Required actions:

- Choose Marcus Chen or another eligible buddy.
- Confirm the laser will not be left unattended.
- Confirm PVC and vinyl will not be used.
- Select **Check rules and book**.

Expected result:

- Booking confirmed.
- The buddy's name appears in the confirmation.
- The confirmation says the buddy must remain at the laser.
- Check-in deadline is 6:45 PM.

## Additional edge checks

- [ ] A booking crossing 6:00 PM also requires a buddy.
- [ ] The same member cannot be their own buddy.
- [ ] A buddy with an overlapping booking is not listed.
- [ ] Under-18 members cannot book a large machine.
- [ ] A youth printer booking requires parent supervision.
- [ ] A member cannot exceed two hours on one machine in a day.
- [ ] Overlapping machine bookings are blocked.
- [ ] An unavailable machine is blocked.

## Evidence after the test

Open **Staff test tools** and choose **Export evidence JSON**.

Keep the exported file with the sprint evidence. It contains invented test bookings and an activity log, not real member data.

## Honest demo statement

This test shows that the booking rules can be applied consistently on one device. It does not prove identity, physically control a machine, verify that a buddy is present, or show that incidents will decrease.

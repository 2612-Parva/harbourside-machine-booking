# Harbourside Machine Booking: one-page test data note

## Status

This is a test-only booking tool. It is not approved for real Harbourside member data or production use.

## What is stored

The public test contains invented:

- member names and ages;
- orientation status;
- machine sign-offs;
- bookings;
- buddy selections;
- check-in and cancellation status;
- decision and activity evidence.

The separate staff test page can import a sign-off CSV, but this must use supplied simulated-client or invented data only. Do not upload real member records to the public test.

## Who can see it

The test data is stored in the browser on the device using the site.

Anyone using the same browser profile on that device may be able to see the local test data. Other devices cannot see it.

There is no production login or staff access control. The profile chooser is only for the live test and does not prove identity.

## Where it lives

The app files are static HTML, CSS, and JavaScript hosted on GitHub Pages.

Bookings and imported test records are stored in browser `localStorage`. The app has no booking database, analytics service, advertising service, or external data API.

The **Clear demo data** control removes the app's local test state from that browser and restores the invented defaults. Browser or device backups are outside this test and have not been assessed.

## Cost

The bounded static test has a $0 monthly software cost and requires no payment card.

This does not prove that a secure production system will cost $0. Production would require secure identity, shared storage, access controls, backup, recovery, monitoring, and support. Those costs have not been confirmed.

## Ownership and upkeep

For the test:

- Walt may continue writing sign-offs on paper cards.
- Theo can use the staff test form to record a card.
- Rules are kept in one configuration file.
- A technical maintainer is still required to change or deploy code.

For real use, Harbourside must name the data owner, technical maintainer, and person who corrects records.

## Approval required before real use

Before any real member data is connected, the board should approve:

- the official age, training, and after-6 PM rules;
- the authentication method;
- the information collected;
- who can see and change it;
- the hosting and storage providers;
- retention and deletion;
- backup and recovery;
- monthly cost;
- support and incident response.

## Important limits

The tool controls only its own booking records. It cannot physically stop machine use, prove a buddy is present, or replace staff supervision.

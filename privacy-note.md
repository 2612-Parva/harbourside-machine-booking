# Harbourside Machine Booking: Friday practice-data note

## Status

This is a test-only booking tool. The Friday instructions permit Harbourside's supplied practice records. It is not approved for production or other real member data.

## What is stored

The generated public test contains the minimum derived practice fields needed for rule checks:

- member name, active/lapsed status and adult/youth category;
- orientation status and machine sign-offs;
- a one-way hash made from the supplied name, member number and email;
- local test bookings, buddy selections, check-in status, timing and decision evidence.

The training waitlist and current whiteboard records are not included.

Raw email addresses, phone numbers and member numbers are not included in the generated website data or saved in local storage. The three identity fields entered on screen are matched in memory and are not written to the activity log. Browser autofill is controlled by the tester's browser.

The staff page must use only the supplied practice records or invented data.

## Who can see it

The derived practice dataset is part of the public static site, so anyone with the link can download those derived fields. This is acceptable only for the supplied Friday practice records.

New test bookings and activity evidence are stored in the browser on the device using the site. Anyone using the same browser profile may see that local state. Other devices do not receive those new bookings.

There is no production login or staff access control. Matching three supplied fields is a test step; it is not secure authentication.

## Where it lives

The app files are static HTML, CSS, and JavaScript hosted on GitHub Pages.

Bookings and imported test records are stored in browser `localStorage`. The app has no shared booking database, analytics service, advertising service or external data API.

The **Reset Friday test** control removes local test changes and restores the supplied practice defaults. Browser or device backups are outside this test and have not been assessed.

## Cost

The bounded static test has a $0 monthly software cost and requires no payment card.

This does not prove that a secure production system will cost $0. Production would require secure identity, shared storage, access controls, backup, recovery, monitoring, and support. Those costs have not been confirmed.

## Ownership and upkeep

For the test:

- Walt may continue writing sign-offs on paper cards.
- Theo can use the staff test form to record a card in that browser.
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

The tool controls only its own browser records. It cannot securely prove identity, synchronise devices, physically stop machine use, prove a buddy is present, enforce unknown opening hours or replace staff supervision.

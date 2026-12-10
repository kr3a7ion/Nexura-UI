# Product requirements: Nexura web suite

Version 1, 10 December 2026. It brings together the project plans (`nexura-build-plan.md`, `nexura-phase-3-plan.md`, the phase 1–2 and maintenance plans) and the kickoff interview of 10 December.

## Problem and context

Hotels, lodges, serviced apartments and guesthouses in Nigeria run on paper, spreadsheets and cloud tools. Those tools stop working when the internet drops. Nexura is a hotel management system that runs on the hotel's own server, over the hotel's network. The cloud only keeps a copy.

This repository is the web suite used at desks and by managers. Floor staff, supervisors and guests will use an Android app later, on the same backend.

Merged pull requests #1–#68 built a lot already. Every record lives in browser memory (`src/app/mock/*.ts`) until the backend exists. Here is what is built:

- **Sign-in.** Username and password, a forced password change on first sign-in, a lock screen, and a choose-hotel screen.
- **Front Office.**
  - Bookings, check-in, walk-ins and check-out.
  - The folio (the guest's bill), payments, voids up to ₦5,000 at the desk, stay extensions, room moves and room assignment.
- **Housekeeping.** Rooms work out their own state. Rooms are made ready through a 12-point inspection. Housekeeping reports faults.
- **Maintenance, following FacilityFlow.**
  - Fault reports, P1–P4 deadlines, the job lifecycle, and the rule that the person who finished a job cannot verify it.
  - Roster, escalation, planned work, handover, permits, diesel and power, incidents, meters, the maintenance store and purchases.
- **Shared across departments.**
  - One notification bell with four levels.
  - An approvals queue for money decisions, with named approvers.
  - Department levels, the Department Team screen, and vehicle requests.
- **Access and Security.** Guest keys follow the stay. Door alarms, remote unlock, and staff keys signed out per shift.
- **Store House.** A department that runs the main store and 17 department stores. Each store has keepers, and every movement is recorded in one ledger that is only ever added to.

Two things are still missing:

1. The other departments still show made-up screens.
2. The look reads as "a web page with content", not as software staff use all day. A first UI pass (#64–#67) made it look generic, and its motion felt wrong. That pass is paused.

## Users and goals

| User | Sign-in role | What they need |
|---|---|---|
| Hotel manager / owner | MGT | See the whole hotel, approve money decisions, set up the property |
| Front desk | FD, RSV | Book, check in, bill and check out quickly, without dead ends |
| Housekeeping | HK | Know which rooms to clean and inspect, and report faults |
| Maintenance | MX | Work jobs to deadlines, keep the hotel powered |
| Store house | STH | Control stock in every store, and issue and receive it |
| Restaurant and bar | RT | Take orders, charge them to rooms, keep bills right |
| Finance | FIN | Payments, the night audit, a ledger that balances |
| Security | SEC | Doors, keys and alarms |
| Fleet and drivers | FLT, DRV | Vehicles, trips and fuel |
| IT | IT | Users, devices and locks online |

Goals:

1. Every department does its daily work on shared records, so what one department does reaches the others.
2. The suite looks and behaves like professional desktop software, specific to hotels.
3. Nothing about one property is written into a screen.

## Requirements

Each requirement ends with how to observe that it works. "Journey" means the Playwright scripts that sign in as a role and click through. "Sweep" means `pnpm sweep`.

### A. Baseline rules (hold for every requirement below)

- **A1.** Every account signs in with a username and password. There are no PINs, and no manager password typed at someone else's desk. — Acceptance: `grep -ri "pin" src/app` finds no PIN prompt in an approval or sign-in flow.
- **A2.** Only money decisions wait for approval: rate overrides, discounts over ₦5,000, voids over ₦5,000, comps, refunds, write-offs, and purchases over the limit. There are two exceptions: a front-desk remote unlock, and vehicle requests.
  - Nobody approves their own request.
  - A decline needs a reason.
  - Only staff at work approve or sign off.
  - Acceptance: a void of ₦8,000 shows "Sent for approval" at the desk and appears on the Front Office manager's approvals card. A check-in never shows an approval step.
- **A3.** Alerts go through `notify()` at the level set in `ROUTES` (Urgent, High, Normal, Low). Nobody is told about their own action. — Acceptance: when a door alarm fires, Security's bell shows a red Urgent item, and the person who triggered it sees nothing new.
- **A4.** Property data comes from setup or seed data, never from a screen file: names, rooms, types, prices, shifts and store items. — Acceptance: renaming a room type in setup changes it on every screen that shows it.
- **A5.** Every pull request passes `tsc` (with only the known baseline error), `vitest`, the build, its journeys and the sweep with 0 problems before it merges. — Acceptance: the PR body lists all five results.
- **A6.** A screen a person cannot open is hidden from their links and refused by the router. — Acceptance: a Housekeeping attendant who switches to the Stores screen sees "You can't open this screen".

### B. The look: software, not a web page

The UI is redone **one department at a time**, in the same pass as that department's features. Sign-in and registration come first. Every redo starts from references (how real hotel and operations software lays out the same screen), found on Mobbin and 21st. The layout comes from those references; the colours and fonts stay Nexura's own.

- **B1. App frame.**
  - One frame on every staff screen: a fixed sidebar with the department's screens, a top bar (property, business date, search, the bell, the user), and a work area that scrolls on its own while the frame stays put.
  - No screen uses a landing-page hero or a marketing-style card grid.
  - Acceptance: at 1440×900 and 1024×768, scrolling any list leaves the sidebar and top bar in place.
- **B2. Dense work views.**
  - Lists of records are tables or boards with column headers, sorting, a filter bar and row actions.
  - Opening a record shows it in a side panel or detail view, without losing the list.
  - Acceptance: on the redone Front Office and Store House screens, clicking a row opens its detail beside the list, and closing it returns to the same scroll position.
- **B3. Toolbar and keyboard.**
  - Each work screen has one toolbar holding the main action and its secondary actions.
  - Common actions have shortcuts, shown in their tooltips: `/` search, `N` new, `Esc` close.
  - Acceptance: on a redone screen, pressing `/` puts the cursor in search, and `Esc` closes an open panel.
- **B4. Motion only answers an action.**
  - There is no entrance animation on page load.
  - Panels, dialogs and drag feedback animate in under 200 ms.
  - Something can be dragged only where a handle shows it, and the drop target highlights.
  - Everything respects reduced motion.
  - Acceptance: with `prefers-reduced-motion: reduce`, nothing animates. Without it, no element animates on first load.
- **B5. Hotel-specific, not generic.**
  - Each department's home shows its own working picture: the room rack for Front Office, the room board for Housekeeping, the job board for Maintenance, stock by store for Store House, and the floor plan with open tables for the restaurant.
  - It does not open on a row of generic stat cards.
  - Acceptance: each redone home's first screenful shows that department's working picture.
- **B6. One way to build things.**
  - Every redone screen uses the shared pieces in `ui.tsx`, and the typography rules (Plus Jakarta Sans; 13/14/24 px; sentence case).
  - The redo of each department is checked against the references it was based on, with screenshots before and after in the PR.
  - Acceptance: the PR for each department's redo carries the reference links and before/after screenshots at 1440 px.

### C. Sign-in and registration (first)

- **C1. Staff sign-in, redone.**
  - Sign-in, the first-login password change, the lock screen and the choose-hotel screen move into the new frame style.
  - No user or hotel data shows before sign-in.
  - Five wrong tries lock the username for 15 minutes, and the screen says so.
  - Acceptance: after five wrong passwords for `halima.bako`, the sixth try shows "This username is locked for 15 minutes", even with the right password.
- **C2. Owner and platform sign-in** is a separate screen from staff sign-in, not a tab on it. — Acceptance: the staff sign-in (`/`) and the owner sign-in (`#/owner`) are different screens, and neither links to the other's form.
- **C3. Registering a new hotel (first-run setup).**
  - On a fresh hotel server, the first person to open the suite sees a step-by-step setup instead of sign-in:
    1. Create the owner account (name, username, password).
    2. Enter the property details (name, address, currency, business date).
    3. Set room types and rooms.
    4. Choose departments and shifts.
    5. Add the first staff, or skip.
  - Once setup is finished it never shows again.
  - There is no online or email sign-up.
  - Acceptance: with the demo data cleared, opening `/` shows "Set up your hotel", step 1 of 5. After finishing, `/` shows staff sign-in, and the new owner can sign in.
- **C4. Registering staff.**
  - HR or a manager creates a staff account with a username and a temporary password.
  - The person must change it at first sign-in.
  - HR sees the account as "Waiting for first sign-in" until then.
  - Acceptance: a new account `test.user` shows "Waiting for first sign-in" on HR's list. After that user signs in and changes the password, it shows "Active".

### D. Store House, part 2 (next feature)

- **D1. Requisitions.**
  - Anyone in a department asks the Store House for items for their department's store.
  - The Store House issues the items (stock moves from the store house to that store) or turns the request down with a reason.
  - The person who asked is told.
  - Acceptance: when Housekeeping asks for 20 toilet rolls and Halima issues them, the store house's count drops by 20, Housekeeping supplies rises by 20, and the asker's bell shows "Issued".
- **D2. No issue without stock.** A requisition cannot be issued for more than the store house holds. — Acceptance: issuing 50 when 30 are held shows "Only 30 in the store house" and changes nothing.
- **D3. Department receipts.**
  - A keeper enters what the department got itself into its own store, with the supplier and a note.
  - Or the keeper hands it to the Store House, which enters it.
  - Acceptance: a Bar keeper receives 12 bottles from a named supplier. The Bar store rises by 12, and the ledger line shows the keeper and the supplier.
- **D4. Returns.** A keeper returns stock from the department store to the store house. — Acceptance: returning 5 linen sets moves 5 from Linen to the store house, recorded as one ledger line each way.
- **D5. One item list.**
  - Products, Suppliers and Purchase Orders read the shared item list.
  - Receiving a purchase order receives into the store house.
  - Purchases over the limit still wait for approval.
  - Acceptance: an item added in Store Items shows up in the purchase order item picker. Receiving that order raises the store house count.
- **D6. Who may do what.** Only keepers of a store receive into it or return from it. Only Store House staff and managers issue. — Acceptance: a Housekeeping attendant who is not a keeper sees no Receive or Return button on Housekeeping supplies.

### E. The remaining departments, in this order

Each department is planned in detail when it is next. It is done when:

- its daily journey works end to end;
- its rows in the events table work;
- its money decisions go through approvals;
- its screens are redone under section B.

- **E1. Restaurant and POS.**
  - Orders by table or room.
  - A bill charged to a room lands on that guest's folio.
  - Voids and comps go to approval.
  - Each sale takes stock off the restaurant, bar or kitchen store.
  - Acceptance: a ₦12,000 room-charge bill for room 204 appears as a line on that stay's folio at Check-Out.
- **E2. Finance.**
  - Payments taken, the city ledger (accounts the hotel bills later), refunds and write-offs (with approval), and the night audit that closes the business day.
  - Acceptance: after the night audit, the business date moves forward one day, and the day's total matches the sum of folio lines.
- **E3. HR and staff.**
  - Staff records, sign-in roles per person, marking someone as left (their keys and sign-in stop), and attendance that feeds the Housekeeping schedule.
  - Acceptance: marking a person as left makes their next sign-in fail with "This account is closed".
- **E4. Communications.** Chat and the bell share one inbox. — Acceptance: a chat message to Front Office shows in the same inbox as its notifications, marked as unread.
- **E5. Fleet.** Vehicles, drivers, dispatch, and fuel on the data. Exports give real rows. — Acceptance: dispatching an approved vehicle request marks the vehicle "Out", and exporting gives a CSV with that trip.
- **E6. Reports and insights.** Occupancy, revenue, and per-department reports built from the records, not fixed numbers. — Acceptance: checking in one more guest raises today's occupancy figure on the report.
- **E7. IT and system.** Users, devices, lock and server health, and backups status. — Acceptance: a lock marked offline appears on IT's list as Urgent.
- **E8. Properties and settings.**
  - Role access, SLA targets, the who-is-told table, and approvers, editable by the admin.
  - Acceptance: removing "Stores" from the HK role hides it from every HK user's sidebar on their next screen change.

## Non-goals

- The backend server, database, sync and installer (planned separately; the web app stays on in-memory records until then).
- The Android app for floor staff, supervisors and guests, and alerts reaching phones.
- Online or email sign-up, sign-in that needs the internet, and cloud accounts.
- Card or payment-gateway integration (payments are recorded, not processed).
- A live TTLock connection (door events come from the demo panel).
- The owner portal and the platform console beyond the separate owner sign-in (C2).
- Redoing every screen at once (B is per department).

## Constraints and assumptions

- React, Vite and Tailwind, running inside Figma Make. Packages change only when needed, and the PR says to run `pnpm install`.
- Records reset on reload until the backend exists. This is accepted.
- Money is in naira (₦), stored as whole numbers. VAT is 7.5%.
- Screens must fit at 1024 and 1440 px wide.
- Commits and PRs carry no mention of AI. They are committed as kr3a7ion.
- "Registration" means first-run setup of a new hotel (C3) and staff accounts created by HR (C4). There is no public sign-up, because Nexura runs offline on the hotel's own server.

## Open questions

1. What does check-in do when the lock system can't be reached: queue the key, or hand out a pre-encoded card? (Decided with the backend.)
2. Receipt printers: print through the browser, or straight from the server? (Decided with the backend.)
3. Does C3 also let the owner bring in rooms and staff from a spreadsheet, or only type them in? Assumed type-in only for now.
4. Which reference apps does Gideon like most? Each department's redo PR shows its references, so he can steer before the next one.

5. E1 says each sale takes stock off the restaurant, bar or kitchen store. Today only items sold as they are (bottled water, beer) do; cooked dishes take nothing, because recipes are not modelled. The kitchen's ingredients move through store requests and counts. Recipes are a later decision.
6. Stock lost on a count or an adjustment goes on the books without approval. It should probably follow the write-off rule (A2). This is to be decided with Finance.

## Evaluation rubric

| Criterion | High quality | Acceptable | Failing |
|---|---|---|---|
| Requirements can be tested | Every requirement in B–E names a check a person can run | One or two need a second reading to test | Any requirement can't be checked |
| Acceptance can be seen | Each acceptance names a screen, a click and the visible result | Names the result but not the screen | Says "is implemented" or "a test exists" |
| Scope holds together | One web suite; backend and Android clearly outside | A minor overlap with the backend | Backend or Android work inside a requirement |
| Non-goals are explicit | Every deferred item is listed | Most are listed | A deferred item appears as a requirement |
| Open questions are honest | Every unsettled choice is listed with who decides | Listed without who decides | An unsettled choice is written as decided |
| Looks like software | Each redone screen meets B1–B5, with references and screenshots | Meets B1–B3 | Hero sections, generic stat-card rows, or load animations |

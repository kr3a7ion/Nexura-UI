# Product requirements: Q-Hive web suite

Version 2.1, 18 December 2026 (section G added from the Master guide v2.1; section B rewritten around the Electric Acid-Glass design guide). Version 1, 10 December 2026. It brings together the project plans (`nexura-build-plan.md`, `nexura-phase-3-plan.md`, the phase 1–2 and maintenance plans) and the kickoff interview of 10 December.

## Problem and context

Hotels, lodges, serviced apartments and guesthouses in Nigeria run on paper, spreadsheets and cloud tools. Those tools stop working when the internet drops. Q-Hive is a hotel management system that runs on the hotel's own server, over the hotel's network. The cloud only keeps a copy.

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
2. The look reads as "a web page with content", not as software staff use all day. Two earlier passes (#64–#67 and the teal redo of December) did not land. On 18 December Gideon supplied a design guide and a reference image, and section B now follows them.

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

### B. The look: Electric Acid-Glass (light)

Rewritten 18 December 2026. Gideon's design guide is now the core of the look:
`docs/design/electric-acid-glass-guide.md`,
with the reference image `IMG_327404.jpg` in the project files beside it (images in this repo go through Git LFS, which this build can not reach). It replaces the teal and deep-teal
direction of 10 December. Where this section and the guide differ, this section
says why (Nigerian money, readability, real hotel data). Everything else follows the guide.

The UI is still redone **one department at a time**, but two shared steps come first
(B1 and B2), so every department after them is built from the same pieces.

- **B1. Tokens before screens.**
  - Today the app has about 180 different colour codes typed straight into 50 screen files. The guide's colours become named tokens in `src/styles/theme.css` (CSS variables) and one `src/app/tokens.ts`, and screens use the names, never a raw colour code.
  - Surfaces: sidebar `#111328` (hover `#1E2142`), canvas `#F4F6FC`, cards `#FFFFFF`, subtle `#F8FAFC`, hairline `#E6EAF5`.
  - Brand: primary action gradient `#2D5BFF → #7C3AED` (135°); logo gradient `#00D2FF → #2D5BFF → #7C3AED`.
  - Text: primary `#0F172A`, secondary `#475569`, on-dark `#F8FAFC`. Muted `#94A3B8` is used only for placeholders and hour labels on the chart. Any text a person must read, such as a time or a caption, uses `#64748B`, because `#94A3B8` on white is about 2.6:1 and fails the 4.5:1 reading rule.
  - Six statuses, each with a soft pill, a text colour and a bar gradient, exactly as the guide's table: Ready (vacant), Checked in, Dirty, VIP, Group, Inspected. An out-of-order room uses a seventh, grey status ("OOS"), which the guide shows in Housekeeping Live but does not colour.
  - Acceptance: `grep -rE "#[0-9A-Fa-f]{6}" src/app --include=*.tsx` finds no colour codes in a redone screen's file. Changing `--bg-sidebar` in `theme.css` changes the sidebar on every screen.
- **B2. The app shell.**
  - Sidebar 240 px (72 px collapsed), dark `#111328`. The active item is a gradient pill. The open department is a raised panel, and its sections are headers that fold: only the section in use shows its screens, one at a time (picked by Gideon, 31 Dec 2026; Figma page 11). A department with one section shows its screens without a header. The sidebar keeps Q-Hive's department list and each department's screens, because Q-Hive has 13 departments and a role sees only its own. The guide's short list (Dashboard, Front Desk, Calendar...) is how the manager's view looks.
  - Top bar 68 px, white: search with the `⌘K` / `Ctrl K` badge on the left. On the right: live counters as glass pills (occupancy, arrivals, departures from the records), the bell with a red dot when unread, and the role's main action as the gradient button (`+ New booking` at the front desk, `+ Create task` in Housekeeping, and so on).
  - Content: 24 px outer padding, 20 px between cards. Cards: 16 px radius, the guide's soft shadow. Square cards were tried on the boards (Housekeeping, Work orders, kitchen) on 18 Dec 2026, and Gideon then dropped them everywhere: **cards are ordinary full-width cards sized to their content**, with 20 px padding inside (see F2). Buttons and inputs 10 px radius. Pills and chart bars fully round.
  - Name and logo: the software is **Q-Hive** and its logo is the name itself, with honeycomb cells in the Q and on the i (chosen by Gideon, 31 Dec 2026 and 1 Jan 2027; Figma page "7 Logo"). It replaced HadaDesk. `brand/name.ts` holds the name and `brand/Brand.tsx` the logo. The Q alone is only for places with no room for the name. The browser tab uses the filled app icon. Each hotel keeps its own name on its screens and papers. A receipt ends with a small "Made with Q-Hive" line; no other paper has it. The payment receipt is a boarding pass too (`suite/ReceiptPass.tsx`, approved 31 Dec 2026). On a till roll or a card terminal it is black and white with a solid black header (Gideon's choice), and the page is cut to the length of the receipt. On A4 it has the dark blue band. Print settings chooses between the 80 mm roll, the 58 mm roll and A4. The saved-data key keeps the old name, so nobody loses records.
  - Acceptance: at 1440×900 and 1280×800 every staff screen shows the dark sidebar, the 68 px top bar and the live counters, and the counters change when a guest checks in.
  - Keyboard: the search badge is real. `Ctrl K` (`⌘K` on a Mac) and `/` put the cursor in search from any screen, `N` starts the screen's main action, and `Esc` closes an open drawer or dialog. Each shortcut shows in its button's tooltip. Today `useShortcuts` in `ui.tsx` handles `/`, `N` and `Esc`; `Ctrl K` / `⌘K` is added there.
  - Acceptance: on any screen, pressing `Ctrl K` puts the cursor in the top-bar search, and pressing `Esc` with the check-in drawer open closes it.
- **B3. Type and numbers.**
  - Plus Jakarta Sans for headings, navigation, room numbers and KPI figures; Inter for tables, fields, badges and dates. Sizes from the guide: KPI 28/32 800, page title 20/28 700, card header 15/22 600, body and table 13/18, pill 11/14 600, caption 10/12 500.
  - Every price, room count, percentage and hour uses `tabular-nums`. Money is in naira (₦) and stays whole numbers; the guide's `$` examples are read as ₦.
  - Icons are Lucide (already installed) at 1.75 stroke, never emoji.
  - Acceptance: on a redone screen, a column of amounts lines up digit under digit.
- **B4. The guide's five screens, mapped to Q-Hive.**
  1. **Front Office home** = the guide's Screen 1 (the image). Three cards on top: Live occupancy (ring, rooms sold of total), Front desk queue (pending check-ins with faces), Housekeeping live (dirty, in progress, inspected, out of order). Under them the **tape chart**, then **VIP arrivals and alerts** beside the **room status matrix**.
     - The tape chart shows **nights**, one column per day for 14 days, with today highlighted and the dashed cyan "now" line inside today. The image mixes days and hours on one axis, which a hotel can't read; a booking lasts nights, not hours. Each bar is a real booking from the records, coloured by its status, with the guest's initials and name.
     - The room matrix shows the hotel's real rooms (36 px tiles, by floor), each tile in its status gradient. Clicking a tile opens that room.
  2. **Guest profile and folio** = Screen 2: guest list on the left, the selected guest in the gradient card; on the right the stay, the room, the stay progress line (Booked, Arrived, In house, Check-out) and the folio with its actions. Used by Front Office's In-house guests and Guest folios.
  3. **Housekeeping and Maintenance boards** = Screen 3: drag-and-drop columns tinted 6–8 % from their status (To do, In progress, Inspection, Ready), white cards with the attendant's face and a checklist bar (for example 4/5 of the inspection). Housekeeping's room board and Maintenance's job board both use it.
  4. **Check-in drawer** = Screen 4: a 440 px drawer from the right over a dimmed page, three steps (Guest, Room and key, Payment). The key step shows the card or PIN that Access and Security will encode (TTLock). It opens from any Check-in button without leaving the page.
  5. **Ledger, rates and night audit** = Screen 5: tabs with a gradient underline, three KPI cards, then a 52 px-row table with right-aligned amounts. Finance, the Store House ledger and the restaurant's bills use it.
  - Other departments' homes take these five as their pattern: a board (Screen 3), a master-detail (Screen 2), or a ledger (Screen 5), always with the top KPI cards and the department's own working picture.
  - Acceptance: the Front Office home at 1440×900 matches the image's layout with the demo hotel's real rooms and guests, and every number on it comes from the records.
- **B5. Readable on its colours.**
  - White text sits only on the darker end of a gradient. Where a gradient starts light (Ready `#00C9A7`, Checked in `#06B6D4`, Inspected `#34D399`), the room number or label uses the status's dark text colour, or the tile uses a darker stop, so every label is at least 4.5:1 (3:1 for 18 px bold and up).
  - Status is never shown by colour alone: each bar and pill also carries its word (Dirty, VIP, Ready...).
  - Acceptance: an automated contrast check on the redone Front Office home finds no text under 4.5:1 except the placeholder and chart hour labels.
- **B6. Motion only answers an action.** The guide's glass and glow are still, not moving.
  - There is no entrance animation on page load. Drawers, dialogs and drag feedback animate in under 200 ms. A card can be dragged only where a handle shows it, and the drop target highlights. Everything respects reduced motion.
  - Acceptance: with `prefers-reduced-motion: reduce`, nothing animates. Without it, nothing animates on first load.
- **B7. One way to build things.**
  - Shared pieces in one place: shell, KPI card, glass pill, status pill, gradient button, tape chart, room tile, board column and card, drawer, tabbed ledger. They live in `src/app/suite/` and replace `kit.tsx`'s teal pieces.
  - Each department's redo PR carries before and after screenshots at 1440 px and names which of the guide's screens it follows.
  - Acceptance: a redone screen imports its buttons, cards and pills from the shared pieces, not from local copies.
  - **Sign-in on wide screens:** the sign-in and registration forms are drawn for a 1440 px window and grow with wider windows, up to 1.6 times (2560 px and above). Narrower windows keep the normal size.

**Order of the redo:** B1 tokens and B2 shell (one PR, which changes how every screen's frame looks at once), then Front Office (B4.1, B4.2, B4.4), then Housekeeping and Maintenance (B4.3), then Finance (B4.5), then Store House, Restaurant and POS (special attention), Access and Security, and the rest. Sign-in and registration move into the new colours in the B1 and B2 PR.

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

### F. Inner screens: every remaining screen on the guide

Added 18 December 2026.

**Where things stand.**
- Section B redid each department's front page and its busiest working screens: the Front Office home, In-house guests, the check-in drawer, the Housekeeping and Work order boards, the Finance home, the Store House home, and the restaurant's home, till and kitchen. That is about 15 of the app's 135 screens.
- The other screens already have the new sidebar, top bar and colours, because those changed for the whole app at once. But their layouts are the old ones: older tables, tight padding, mixed headings, and about 1,780 raw colour codes typed into screen files instead of the B1 tokens. The biggest are `AdminScreens.tsx` (255), `FleetScreens.tsx` (157), `FrontDeskScreens.tsx` (152), `UIKit.tsx` (148), `DashboardScreens.tsx` (134) and `PropertyScreens.tsx` (133).
- This section brings every remaining screen onto the guide, so the app looks like one product from the first screen to the last.

- **F1. Six layouts, and every screen uses one.** A screen is not designed from scratch. It takes one of these layouts, built once in `src/app/suite/`:
  1. **List**, the guide's Screen 5. Page heading, a one-line purpose and the main action; a filter bar with search and status chips that show their counts; then a table with 52 px rows, a sticky header, amounts right-aligned in `tabular-nums`, and status pills. Clicking a row opens its detail in a drawer. Above 50 rows, the table pages. Used by lookups, logs, registers and ledgers.
  2. **Detail**, Screen 2. A list on the left and the chosen record on the right: its summary card, a progress line where the record moves through steps, and its actions. Used by guest profiles, folios, staff, vehicles and assets.
  3. **Form**, from the check-in drawer (Screen 4). One column no wider than 640 px, fields grouped into titled cards, errors under the field they belong to, and a footer that stays in view with the total (where there is one) and the main button. Short forms (under about eight fields) open in the 440 px drawer, not a new page. Used by new reservation, walk-in, new purchase order, new staff and similar screens.
  4. **Board**, Screen 3. It already exists, so new boards (dispatch, vehicle requests, leave) reuse it.
  5. **Calendar**. The tape chart's grid of nights (Screen 1) reused for reservation grids, rate calendars, rosters and schedules: one column per day, today highlighted, and a bar per booking or shift.
  6. **Settings**. Groups of fields in titled cards, and a save bar that appears only when something changed and says how many changes (as Hotel Configuration already does).
  - **A department home** follows B4: at most four figures across the top, then the department's working picture in one of the layouts above (named in F3 as, for example, "Home (Board)").
  - **A report** is a List with one chart above the table.
  - Acceptance: each department's redo PR lists every screen it touched with the layout it uses, and the screen imports that layout from `suite/`, not a local copy.

- **F2. Rules for every inner screen.**
  - **Cards:** ordinary cards sized to their content, 16 px corners, 20 px padding inside, 20 px between cards and 24 px from the page edge. They are not forced square.
  - **Colours** come only from the B1 tokens. Acceptance: `grep -cE "#[0-9A-Fa-f]{6}"` on a redone screen's file returns 0.
  - **Headings:** every screen starts with the same page heading (title, a one-line purpose, the main action on the right). Card headers use the B3 card-header size.
  - **One main action** per screen in the gradient button. Other actions are plain buttons. An action that deletes, voids or refunds is red and asks for confirmation.
  - **Figures:** at most four KPI cards at the top, and only where the number changes what someone does next (for example, rooms left to clean). A screen with no such number has none.
  - **States:** every list and board shows an empty state that says what goes there and how to add the first one. Every form shows its errors in words. A refusal from the data (for example, "Room 204 is not clean yet") is shown as written.
  - **Sizes:** each screen fits at 1024, 1280 and 1440 px with no sideways scroll. On a 390 px phone, tables become stacked rows and nothing scrolls sideways.
  - **Motion** follows B6.
  - Acceptance: the screenshot sweep (`scripts/sweep.py`) shows 135 screens with no errors and no sideways scroll at 1440, 1024 and 390 px. The sweep measures 1440 and 1024 today, so the first F PR adds a 390 px pass to it.

- **F3. The screens, by department.** "Done" means it is already on the guide. "Shared" means one screen is used by several departments and is redone once, in the first department listed.

  | Department | Screens left, with their layout | Done |
  |---|---|---|
  | Front Office, part 1: Reservations | Reservation Grid (Calendar), New Reservation (Form), Group Bookings (Detail), Waitlist (List), Rate Management (Settings), Reservation Lookup (List), Cancellation and Refund (Form), Room Types (List), Rate Calendar (Calendar), Availability Board (Calendar), Management Overview (List) | Home |
  | Front Office, part 2: Guest Journey | Check-In full page (Form, six steps, see G13), Check-Out (Form), Arrivals (List), Departures (List), Guest Profiles (Detail), Room Assignment (Calendar), Walk-In (Form), Folio Management (Detail), Fault Reports (List, shared) | In-house guests, check-in drawer |
  | Housekeeping | Home (List of today's rooms), My Tasks (List), Schedule (Calendar), Inspection Log (List), Lost and Found (List), Linen and Supplies (List), Do Not Disturb Log (List) | Board |
  | Maintenance | Home (Board), Fault Reports (List), Asset Register (Detail), Planned Work (Calendar), Vendor Contacts (List), Roster (Calendar), Shift Handover (Form), Permits to Work (List), Safety (List), Maintenance Store (List), Power and Diesel (List, shared), Maintenance Setup (Settings) | Work order board |
  | Access and Security | Home (List of doors and keys), Guest Keys (List), Door Passcodes (List), Key Log (List), Locks and Doors (List), Staff Keys (List), Door History (List), Door Lock Settings (Settings) | none |
  | Restaurant and POS | Dining Reservations (List), Room Service Orders (Board), Menu (List), Room Charges (List), Takings (List) | Home, till, kitchen |
  | Finance | Night Audit (Form, a checklist), Payments, City Ledger, Folios, Invoices and Receipts, Credit Notes, Refunds and Write-offs, Accounts Payable, Revenue Reports (all List), Tax Configuration and Accounting Export (Settings) | Home |
  | Store House | Requests (Board), Products (List), Suppliers (List), Purchase Orders (List, with a Form to create), Stores (Detail) | Home |
  | Every department | Store Requests (List, shared, redone with Store House) | none |
  | HR and Staff | Home (List of who is on today), Staff (Detail), Attendance (Calendar), Staff Accounts (List, shared with IT), Leave (Board), Department Team (List) | none |
  | Communications | Home (Detail), Inbox (Detail), Announcements (List) | none |
  | Fleet | Home (Board), Vehicle Requests (Board), Dispatch (Board), Trips (List), Vehicles (Detail), Fuel (List) | none |
  | Reports and Insights | Home (List of reports), and the seven reports: Daily, Occupancy, Revenue, Departments, Guests, Stock, Staff (each a report: List with one chart) | none |
  | IT and System | Home (List of system health), Devices, Locks, Activity Log, Error Log (List), Server and Backups and Schema and App Updates (Settings) | none |
  | Properties and Settings | Home (List of rules and recent changes), Role Access, Who Is Told, Approvers, Deadlines, Hotel Configuration, Sync Settings, Print Settings, Print Templates, My Preferences (Settings), Branch Overview, Branch Comparison, Central Sync Status (List) | none |
  | Outside the suite | Owner portal (Detail), Platform Admin console (List), first-run setup (Form, keeps its steps) | none |

- **F4. Order and size of the work.**
  - **One department per PR.** Front Office is split into two PRs (Reservations, then Guest Journey), because it has 20 screens.
  - **Order:** Front Office (two PRs), Housekeeping, Maintenance, Access and Security, Restaurant and POS, Finance, Store House (with the shared Store Requests), HR and Staff, Communications, Fleet, Reports and Insights, IT and System, Properties and Settings, then the screens outside the suite.
  - **Last PR:** it removes the old shared pieces nothing uses any more (the teal parts of `UIKit.tsx` and `kit.tsx`). The goal is that `grep -rE "#[0-9A-Fa-f]{6}" src/app --include=*.tsx` finds colour codes only in `tokens.ts`.
  - **Rules don't change in a redo.** Each screen keeps what it does, who may open it and every rule its data enforces. Only the layout and look change. Any behaviour bug found along the way is listed in the PR and fixed there, with a test.
  - **Every PR carries:** before-and-after screenshots at 1440 px for each screen it touched, the 390 px phone check, `tsc`, the tests, the build, the department's journeys and the full sweep.
  - Acceptance: after the last PR, opening any of the 135 screens shows the F1 layout named for it in F3, and the grep above finds colour codes only in `tokens.ts`.

### G. Guide v2.1: handshakes, the department triad and offline visibility

Added 18 December 2026 from `docs/design/master-guide-v2.1.md`. The full comparison with today's app, and the time frame, are in `docs/design/gap-analysis-v2.1.md`. Where v2.1 and section B differ, v2.1 wins, except where B5 keeps a darker shade for readability.

- **G1. v2.1 tokens.**
  - Add the violet **Awaiting inspection** status. Move **Group** to indigo. Fold the green Inspected status into Ready.
  - Add `--danger-solid` and the four network tokens.
  - Sidebar headings use v2.1's spec. Icons are Lucide only.
  - Acceptance: a Clean-but-not-inspected room shows a violet "Awaiting inspection" pill on the Housekeeping board, the Front Office matrix and the HK home. `grep -r "@phosphor-icons" src/app` finds nothing.
- **G2. Offline visible.**
  - The top bar shows the sync pill: `Local Server • Online`, `Cloud Syncing (n)`, `Offline — Working Locally` or `Local Server Unreachable`.
  - When offline, an amber strip says how many changes are queued.
  - An Urgent alert (door alarm, lock offline) also shows a persistent red banner until it is cleared.
  - Acceptance: switching the demo to offline shows the amber strip with a count. Firing a forced-door alarm shows the red banner on every screen until Security clears it.
- **G3. Handshake chips.**
  - Every record that came from another department shows `From: <Department> • <time or room> ↗`. Clicking the chip opens the source record in a 440 px preview drawer.
  - Acceptance: a work order raised by Housekeeping for room 204 shows `From: Housekeeping • Rm 204 ↗`, and clicking it opens the fault report in a drawer.
- **G4. The handshake matrix (H1–H12 in the gap analysis).** Each event reaches the receiving department as v2.1 section 4 describes. Each event gets a test. Acceptance for the four new ones:
  - A Rush request pins the room to the top of Dirty with a countdown.
  - A P1 job marking room 305 out of order blocks it on the tape chart. If an arrival is assigned to it, a reassign banner shows.
  - A dish whose stock is zero is dimmed "86'd" on the till.
  - A staff key still out at shift end shows as `Unreturned master key` in the Security handover.
- **G5. Department triad.**
  - Front Office, Housekeeping, Maintenance, Restaurant, Access and Security, Store House, Finance and Fleet each get **Roster**, **Shift Handover** and **Setup**.
  - All three are built once and driven by per-department config.
  - The roster reads HR attendance and flags understaffed shifts amber.
  - The handover carries over open items from the records, has a count step, and needs dual sign-off. Self-acknowledgement is blocked.
  - Acceptance: Front Office's outgoing lead submits a handover, and the same person cannot acknowledge it. The incoming lead can. A night shift with nobody assigned shows `Night Shift: 0 Staff Assigned` in amber.
- **G6. Approval status for the requester.**
  - Whoever asked sees a live pill where they asked (folio, till, request): Pending approval, then Approved or Declined with the reason.
  - Approve and Decline are hidden from the person who asked.
  - Decline opens a dialog that needs a reason.
  - Acceptance: an ₦8,000 void on a folio shows "Pending approval". After the manager declines with "Wrong item", the same folio line shows "Declined: Wrong item" without a reload.
- **G7. Urgency bar.** Kitchen tickets over 20 minutes and Maintenance jobs (P1–P4) show a 4 px left-edge bar in the status colour and a live timer (`24m waiting`, `-1h 10m overdue`), instead of a fully red card. — Acceptance: a ticket at 24 minutes shows the bar and "24m waiting". Its body stays white.
- **G8. Phone reflow per layout.** At 390 px:
  - A List becomes stacked cards.
  - A Detail shows the list first, and a tapped row opens full screen with `← Back`.
  - A Board becomes pill tabs with one column at a time.
  - A Calendar becomes a daily agenda with `< Today >`.
  - The tape chart also gets an hourly "Today" view on desktop.
  - Acceptance: the sweep's 390 px pass shows the Housekeeping board as tabs and Arrivals as cards.
- **G9. Shared states.** Loading uses skeletons that match the content. Success shows a top-right toast for 4 s. A refusal shows the data's sentence in a banner with a next-action button (for example "Room 204 is not clean yet" with **Notify Housekeeping**). — Acceptance: a check-in to a dirty room shows that banner and button.
- **G10. Portals.** Staff sign-in, first-run setup, owner portal and platform console follow v2.1 section 8 (sign-in keeps the split frame, open question 11). The lockout shows a live `15:00` countdown. — Acceptance: after five wrong tries, the countdown runs down each second.
- **G11. Front Office rebuilt, not just re-skinned** (added 19 Dec, Gideon). PRs #129 and #130 changed only colours, buttons, headers and chips on the 20 inner Front Office screens. Each is rebuilt on section F's layouts, to the standard of the Front Office home and In-house guests, in two PRs right after the phone reflow (G8). — Acceptance: every Front Office menu screen uses one of the six F layouts, has no raw colour codes, and reflows at 390 px.
- **G12. The stay pass (approved 31 Dec 2026, drawn in Figma "Nexura Front Office redesign").** A stay is drawn like a boarding pass: a large room number, one line from arrival to departure, and a tear-off part. `suite/stayPass.tsx` holds it, `suite/finished.tsx` ends every check-in, walk-in and check-out with it, and `suite/Paper.tsx` prints the same line on the registration card, bill, confirmation and the guest's slip. The slip never carries the room number or door code. A receipt keeps what was left to pay when it was given. Barcodes are Code 39 and carry the booking or bill number, which the search box finds. — Acceptance: a receipt printed again after a later payment reads the same.
- **G13. Check-in in six steps and walk-in on one page (same drawings).** Check-In (`suite/CheckInPage.tsx`) goes reservation, identity, room, registration, payment, key; Walk-In (`suite/WalkInPage.tsx`) goes stay, room, guest, then the signed card, payment and key (the card added 1 Jan 2027, approved by Gideon, Figma section "Walk-in: the guest signs"). Both share the key maker, the payment form, the room tiles and a stay pass at the side that fills in. The guest signs on screen or on paper, and a signature drawn on screen prints on the registration card. A lower room than booked costs its own price (`quote`) and needs a reason, kept as a note on the stay. — Acceptance: a Deluxe guest given a Standard room is billed the Standard price, and the note says why.
- **G14. Front desk home, room assignment, waitlist and shift handover (same drawings).** Home (`suite/home/front-officeHome.tsx`) is four figures, then Arriving and Leaving with the next thing to do for each guest, then the room chart. It replaces the occupancy ring, the VIP cards and the room status matrix of B4.1; a room due a welfare check (H6) is a line on the page, shown on this screen only. Room Assignment (`suite/RoomAssignmentPage.tsx`) shows the best rooms for one arrival with the nights each is free, and passes the guest's request to Housekeeping. Waitlist (`mock/waitlist.ts`) keeps real dates: rooms are offered in the order of the list, one room is never offered to two guests for the same nights, "yes" makes a booking, and an entry drops off 7 days after its nights ended. Handing over a shift (`suite/team/HandOverPage.tsx`) is a page of steps in every department, and cash is counted note by note. — Acceptance: two guests waiting for the last suite are never both offered it.
- **G15. One count of rooms for each night, and the smaller corrections (page 5 of the same drawings).** `nightOf` in `mock/hotel.ts` is the only count of rooms booked, held and free for a night. The top bar, home, Reservation Grid, Rate Calendar and Availability Board all read it, so they always agree. Rooms held for a group in Group Bookings come off what the desk can sell, and a group cannot hold rooms that are not free. A cleaned room is "Awaiting inspection" until Housekeeping passes it, and the desk cannot give it out as ready. Less used actions on a bill sit in one menu (`suite/MoreMenu.tsx`). A fault report becomes a job or is turned down only from Maintenance's own screen. Extras, airport fares and laundry are set as rows of name, price and how they are charged. On a phone the sidebar is hidden behind a menu button. — Acceptance: holding three Standard rooms for a group lowers the free count by three on every screen.
- **G16. Room cards carry the stay pass's blue top (asked for by Gideon, 31 Dec 2026).** Wherever a room is shown as a card, its top is the stay pass's blue band with the number in bold, then the type, floor, beds, size and how many it sleeps. `suite/RoomCard.tsx` holds it, and the details come from Room Types. Used in Check-In, Walk-In, Room Assignment, In-House Guests, Room Types (now cards, not a table) and the Housekeeping Board. Tables and the room chart keep their rows. — Acceptance: changing a type's beds in Room Types changes them on every room card.
- **G17. The gate's car log, linked to check-in, and security posts (approved by Gideon, 31 Dec 2026; Figma page 9).** `mock/gate.ts` holds every car in and out with its numbered card. A gate officer signs in to `suite/gate/GateApp.tsx` alone: cars only, never a guest's name, room or bill. On the way out the plate and card must match, or the car is held until a security supervisor lets it out in the Vehicle Log with a reason. At check-in and walk-in, `GuestCar.tsx` finds the car by a few characters of its plate; if it is not there the desk sees a close match or asks the gate, and the answer joins the booking even after check-in is finished. `mock/posts.ts` says what each security post opens and hears; IT and hotel managers set it in Security Posts. The hotel server must enforce the same posts, and carries questions between the desk and the gate tablet. The hotel chooses how long the gate keeps plate numbers: 30 days, 90 days (the start) or forever (Gideon, 31 Dec 2026; Setup, Security posts). It counts from the day the car leaves; the visit stays without its plate, and old questions and alerts that name a plate go with it.
- **G18. All setup in one place, under IT (approved by Gideon, 31 Dec 2026; Figma page 9).** `suite/setup/SetupHome.tsx` lists every setup page (table: `mock/setupHome.ts`), with a search, the last changes and what managers asked for. Properties & Settings is gone; its pages are inside Setup. IT and hotel managers change setup (`canChangeSetup` in `mock/settingsLog.ts`); a department's manager reads their own page and asks IT (`mock/setupAsks.ts`); supervisors and staff don't open it. Only hotel managers change who opens what and who approves, so IT can never give itself more. Every change is recorded with who, before and after. Security is a department on its own: the front desk keeps guest keys, passcodes and the key log in Front Office's menu, and no longer opens staff keys, locks or Security's shifts. The hotel server must enforce the same rules.
- **G19. Receipt styles and the hotel's own header (approved by Gideon, 31 Dec 2026; Figma page 9).** Setup, Receipts and papers (`suite/setup/ReceiptsAndPapers.tsx`) offers four styles: Boarding pass (the default), Outline, Classic and Short. IT or a hotel manager sets the name, the line under it, the logo, the header colour on A4 and email, which contacts show, and the message to the guest, with a preview and a test print for 80 mm, 58 mm and A4. `mock/receiptLook.ts` keeps the choice and `suite/ReceiptPass.tsx` draws it. Tills always print in black. — Acceptance: until something is changed, a receipt prints exactly what it printed before; the tax number, receipt number and amounts print in every style and have no switch; every change is in Setup's record; the emailed text uses the same header; a test print says SAMPLE.
- **G20. Security works as one department, the gate included (approved by Gideon, 31 Dec 2026; Figma page 10).** `mock/securityRoster.ts` says where each person stands on a shift (main gate, patrol, control room, supervisor) on top of the shared roster; a place with too few people shows in red on the roster and on Security's home, and supervisors are alerted for this shift and the next. Nobody works a morning straight after a night, and a place goes only to someone whose post opens what it needs. IT sets how many people each place needs (Setup, Security posts). A gate officer also has My shifts, Hand over and Ask the store: the gate hands over by itself with a count of its cards, and the next officer accepts. `mock/securityLog.ts` is one book for every post; nothing in it is changed or removed, and the gate reads only its own lines. — Acceptance: a gate handover one card short needs a reason and reaches the supervisor, never names a guest, room or key, and is in the log once accepted.
- **G21. Security can come from the hotel's own staff, an outside company, or both (approved by Gideon, 31 Dec 2026; Figma page 10).** IT and hotel managers set it (Setup, Who provides security: `mock/guardCompany.ts`): the company, its NSCDC licence and contract dates, and what its guards may do. Outside guards are named as such everywhere, are in no count of the hotel's staff, leave or pay, never hold a master key, and work the gate and patrol unless IT opens the control room. The company's supervisor moves only its own guards. Security adds and stops guards on the Guards page (`mock/guards.ts`), marks who came, and sends the month's count to Finance, who enters the company's bill against it (`enterGuardBill` in `mock/payables.ts`). HR and hotel managers are told 30 days before the licence or contract ends. — Acceptance: a guard the company stops sending cannot sign in; a month with an unmarked shift cannot be sent; Finance cannot enter a guard bill before the count arrives.
- **G22. Guests sign the registration card on a tablet, a signature pad or the desk's screen (approved by Gideon, 31 Dec 2026; Figma page 3, "Guest signs").** Each front desk has its own setting, "Guests sign on" (Devices, opened from Setup, Guest signing), changed by IT and hotel managers only. Paper is always offered, so no device can stop a check-in. A tablet is paired with a code that works once, for 5 minutes; pairing another ends the last one. It shows one card at a time on its own page (`#sign`), which opens without the app and its records, and it goes back to its welcome after 10 minutes, when the desk cancels, or when the desk has the signature. With a pad the guest reads the card on the desk's screen first. The card is kept with the signature exactly as it was shown (`signature.card` in `mock/frontOffice.ts`), and the printed card uses that copy; if the card changes before check-in, the guest signs again. Rules: `mock/signing.ts`; messages: `mock/signLink.ts`; screens: `suite/signing/`. **Until the hotel server is connected**, the tablet page works only in another window of the same browser, and a real pad can't connect: `#sign-pad` is a practice pad. Walk-in has no signature step yet.
- **G23. Going into a Do not disturb room (approved by Gideon, 1 Jan 2027; Figma page 12 "Enter a room").** The Do Not Disturb Log asks every manager at work, who answer on their own Suite Home with a note. Nobody types a password at someone else's desk (A1). The log is on Front Office's menu as well as Housekeeping's, because the desk is who asks.
  - After 5 minutes without an answer managers are told again and the desk is asked to phone one. An approval is for one entry and ends after 30 minutes if nobody goes in.
  - Two different people go in, and what they found is saved for good: the guest is well (counts as a welfare check), the guest needs help (opens a Major incident) or nobody was in the room.
  - If someone may be in danger, staff go in at once. Managers and Security get an Urgent notice, and a manager who took no part reviews the entry after.
  - A request closes by itself when the guest turns Do not disturb off, moves room or checks out. After a no, staff must write something new to ask again.
  - Code: `mock/roomEntry.ts` holds the rules, `suite/RoomEntry.tsx` the screens, and the request is the approval kind "Room entry".

## Non-goals

- The backend server, database, sync and installer (planned separately; the web app stays on in-memory records until then).
- The Android app for floor staff, supervisors and guests, and alerts reaching phones.
- Online or email sign-up, sign-in that needs the internet, and cloud accounts.
- Card or payment-gateway integration (payments are recorded, not processed).
- A live TTLock connection (door events come from the demo panel).
- The owner portal and the platform console beyond the separate owner sign-in (C2).
- Redoing every screen at once (B and F go one department at a time).

## Constraints and assumptions

- React, Vite and Tailwind, running inside Figma Make. Packages change only when needed, and the PR says to run `pnpm install`.
- Records reset on reload until the backend exists. This is accepted.
- Money is in naira (₦), stored as whole numbers. VAT is 7.5%.
- Screens must fit at 1024 and 1440 px wide.
- Commits and PRs carry no mention of AI. They are committed as kr3a7ion.
- "Registration" means first-run setup of a new hotel (C3) and staff accounts created by HR (C4). There is no public sign-up, because Q-Hive runs offline on the hotel's own server.

## Open questions

1. What does check-in do when the lock system can't be reached: queue the key, or hand out a pre-encoded card? (Decided with the backend.)
2. Receipt printers: print through the browser, or straight from the server? (Decided with the backend.)
3. Does C3 also let the owner bring in rooms and staff from a spreadsheet, or only type them in? Assumed type-in only for now.
4. Settled on 18 December: the design guide and its image are the reference (section B).
5. E1 says each sale takes stock off the restaurant, bar or kitchen store. Today only items sold as they are (bottled water, beer) do; cooked dishes take nothing, because recipes are not modelled. The kitchen's ingredients move through store requests and counts. Recipes are a later decision.
6. Stock lost on a count or an adjustment goes on the books without approval. It should probably follow the write-off rule (A2). This is to be decided with Finance.
7. The guide uses orange for Dirty and gradients throughout, which the December direction ruled out ("no orange, no gradients"). Section B follows the newer guide. Gideon to confirm.
8. Settled on 1 January 2027: the software is Q-Hive and its logo is the name, drawn (B2).
9. The tape chart runs by nights (one column per day), not the image's mixed hours and days. Gideon to confirm, or ask for an hourly "today" view beside it.
10. Settled on 18 December: the three boards went back to ordinary full-width cards, keeping the 20 px padding inside.
11. Settled on 19 December: sign-in keeps the split frame (form on the right, as tuned on 18 December), not v2.1's centred card. Only the live `15:00` lockout countdown is added.
12. Status colours: follow v2.1 (violet Awaiting inspection, indigo Group, no separate green Inspected)? Assumed yes in G1.

## Evaluation rubric

| Criterion | High quality | Acceptable | Failing |
|---|---|---|---|
| Requirements can be tested | Every requirement in B–E names a check a person can run | One or two need a second reading to test | Any requirement can't be checked |
| Acceptance can be seen | Each acceptance names a screen, a click and the visible result | Names the result but not the screen | Says "is implemented" or "a test exists" |
| Scope holds together | One web suite; backend and Android clearly outside | A minor overlap with the backend | Backend or Android work inside a requirement |
| Non-goals are explicit | Every deferred item is listed | Most are listed | A deferred item appears as a requirement |
| Open questions are honest | Every unsettled choice is listed with who decides | Listed without who decides | An unsettled choice is written as decided |
| Follows the design guide | Each redone screen uses the B1 tokens and B2 shell, follows one of the guide's screens (B4), passes B5, with screenshots | Uses the tokens and shell, but a layout strays from the guide | Raw colour codes, the old teal frame, or text under 4.5:1 |

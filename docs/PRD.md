# Product requirements: Nexura web suite

Version 2, 18 December 2026 (section B rewritten around the Electric Acid-Glass design guide). Version 1, 10 December 2026. It brings together the project plans (`nexura-build-plan.md`, `nexura-phase-3-plan.md`, the phase 1–2 and maintenance plans) and the kickoff interview of 10 December.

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
  - Brand: primary action gradient `#2D5BFF → #7C3AED` (135°); logo gradient `#00D2FF → #7C3AED`.
  - Text: primary `#0F172A`, secondary `#475569`, on-dark `#F8FAFC`. Muted `#94A3B8` is used only for placeholders and hour labels on the chart. Any text a person must read, such as a time or a caption, uses `#64748B`, because `#94A3B8` on white is about 2.6:1 and fails the 4.5:1 reading rule.
  - Six statuses, each with a soft pill, a text colour and a bar gradient, exactly as the guide's table: Ready (vacant), Checked in, Dirty, VIP, Group, Inspected. An out-of-order room uses a seventh, grey status ("OOS"), which the guide shows in Housekeeping Live but does not colour.
  - Acceptance: `grep -rE "#[0-9A-Fa-f]{6}" src/app --include=*.tsx` finds no colour codes in a redone screen's file. Changing `--bg-sidebar` in `theme.css` changes the sidebar on every screen.
- **B2. The app shell.**
  - Sidebar 240 px (72 px collapsed), dark `#111328`. The active item is a gradient pill. The sidebar keeps Nexura's department list and each department's screens, because Nexura has 13 departments and a role sees only its own. The guide's short list (Dashboard, Front Desk, Calendar...) is how the manager's view looks.
  - Top bar 68 px, white: search with the `⌘K` / `Ctrl K` badge on the left. On the right: live counters as glass pills (occupancy, arrivals, departures from the records), the bell with a red dot when unread, and the role's main action as the gradient button (`+ New booking` at the front desk, `+ Create task` in Housekeeping, and so on).
  - Content: 24 px outer padding, 20 px between cards. Cards: 16 px radius, the guide's soft shadow. **Cards are square, not stretched rectangles** (Gideon, 18 Dec 2026): a card on a board, a ticket or a tile is at least as tall as it is wide, with rounded corners, and a column fits as many squares across as its width allows. A card grows taller only when its content needs it. Buttons and inputs 10 px radius. Pills and chart bars fully round.
  - Logo: the infinity mark in the logo gradient, as in the image, replacing the N tile (see open question 7).
  - Acceptance: at 1440×900 and 1280×800 every staff screen shows the dark sidebar, the 68 px top bar and the live counters, and the counters change when a guest checks in.
  - Keyboard: the search badge is real. `Ctrl K` (`⌘K` on a Mac) and `/` put the cursor in search from any screen, `N` starts the screen's main action, and `Esc` closes an open drawer or dialog. Each shortcut shows in its button's tooltip. Today `useShortcuts` in `ui.tsx` handles `/`, `N` and `Esc`; `Ctrl K` / `⌘K` is added there.
  - Acceptance: on any screen, pressing `Ctrl K` puts the cursor in the top-bar search, and pressing `Esc` with the check-in drawer open closes it.
- **B3. Type and numbers.**
  - Plus Jakarta Sans for headings, navigation, room numbers and KPI figures; Inter for tables, fields, badges and dates. Sizes from the guide: KPI 28/32 800, page title 20/28 700, card header 15/22 600, body and table 13/18, pill 11/14 600, caption 10/12 500.
  - Every price, room count, percentage and hour uses `tabular-nums`. Money is in naira (₦) and stays whole numbers; the guide's `$` examples are read as ₦.
  - Icons are Lucide (already installed) at 1.75 stroke, never emoji.
  - Acceptance: on a redone screen, a column of amounts lines up digit under digit.
- **B4. The guide's five screens, mapped to Nexura.**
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
4. Settled on 18 December: the design guide and its image are the reference (section B).
5. E1 says each sale takes stock off the restaurant, bar or kitchen store. Today only items sold as they are (bottled water, beer) do; cooked dishes take nothing, because recipes are not modelled. The kitchen's ingredients move through store requests and counts. Recipes are a later decision.
6. Stock lost on a count or an adjustment goes on the books without approval. It should probably follow the write-off rule (A2). This is to be decided with Finance.
7. The guide uses orange for Dirty and gradients throughout, which the December direction ruled out ("no orange, no gradients"). Section B follows the newer guide. Gideon to confirm.
8. Logo: the image shows an infinity mark; Gideon approved the white N on a tile in November. Which one stays?
9. The tape chart runs by nights (one column per day), not the image's mixed hours and days. Gideon to confirm, or ask for an hourly "today" view beside it.

## Evaluation rubric

| Criterion | High quality | Acceptable | Failing |
|---|---|---|---|
| Requirements can be tested | Every requirement in B–E names a check a person can run | One or two need a second reading to test | Any requirement can't be checked |
| Acceptance can be seen | Each acceptance names a screen, a click and the visible result | Names the result but not the screen | Says "is implemented" or "a test exists" |
| Scope holds together | One web suite; backend and Android clearly outside | A minor overlap with the backend | Backend or Android work inside a requirement |
| Non-goals are explicit | Every deferred item is listed | Most are listed | A deferred item appears as a requirement |
| Open questions are honest | Every unsettled choice is listed with who decides | Listed without who decides | An unsettled choice is written as decided |
| Follows the design guide | Each redone screen uses the B1 tokens and B2 shell, follows one of the guide's screens (B4), passes B5, with screenshots | Uses the tokens and shell, but a layout strays from the guide | Raw colour codes, the old teal frame, or text under 4.5:1 |

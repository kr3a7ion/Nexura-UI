# Gap analysis: Master UI/UX Design Guide v2.1 against the current web suite

18 December 2026. Compares `docs/design/master-guide-v2.1.md` (Gideon's v2.1, "Full Cross-Department Handshake Matrix + Universal Roster, Shift Handover & Setup Triad") with the code on `claude/project-thread-x0ws4o` at commit `aef7d0c` (PR #131, Housekeeping inner screens).

How to read the tables:

| Mark | Meaning |
|---|---|
| **Done** | Already matches the guide. |
| **Partial** | Exists, but differs from the guide in the way described. |
| **Missing** | Not in the app at all. |
| **Decide** | The guide differs from an earlier decision by Gideon. It needs his word before it is built. |

Each gap names the work package (WP) in section 11 that closes it.

---

## 1. Summary

v2.1 keeps the visual direction we are already building (dark sidebar, light canvas, blue-to-violet gradient, six layouts, ordinary 20 px-padded cards). What is new is mostly **behaviour between departments** and **three standard screens in every department**:

1. **Cross-department handshake matrix (12 events).** 3 already work in the data but have no chip (check-out, the fault to work order, the low-battery work order). 6 are partial and 3 are missing. The visible part, the `From: Department ↗` chip that opens the source record, is missing everywhere.
2. **Universal department triad (Roster, Shift Handover, Setup) in 8 departments.** Today only Maintenance has all three. Front Office has a handover screen that is not on its menu and does nothing real. Fleet has a driver roster. Access has door lock settings, Restaurant a menu setup and Finance a tax setup. Out of 24 triad screens, **3 are done, 6 are partial and 15 are missing**.
3. **Offline-first visibility.** The guide adds a sync-status pill in the top bar, an amber "Offline, working locally, n changes queued" strip, and a red "Local server unreachable" state. Today only the old suite home shows "All changes synced". **Missing in the shell.**
4. **Signature patterns.** These are handshake chips, a 4 px left-edge urgency bar with an elapsed timer, a requester-side approval status pill, and a decline-with-reason dialog. **Missing or partial.**
5. **Mobile reflow rules per layout.** Board becomes pill tabs, Detail pushes full screen, Calendar becomes an agenda list, List becomes stacked cards. Today the 390 px check only proves nothing scrolls sideways. **Missing.**
6. **Token changes.** v2.1 swaps the status set: a violet **Awaiting inspection** is added, **Group** moves to indigo, and the separate green **Inspected** status goes away. It also adds `--danger-solid` and four network tokens. The sidebar heading spec changes too. **Partial.**
7. **Auth and portals.** v2.1 draws staff sign-in as a **centred 420 px frosted card** with a `15:00` countdown. Today the form sits on the right of a split frame, the layout Gideon approved in November. **Decide.**

Raw colour codes left in screen files: **1,306 in 52 files** (largest: AdminScreens 203, FleetScreens 157, DashboardScreens 118, FrontDeskScreens 71, PlatformAdminConsole 63, UIKit 51, OrgPortalScreens 45).

Icons: v2.1 says Lucide only. **20 files still import Phosphor icons** (including the department icons in the sidebar), and 49 use Lucide.

---

## 2. Design tokens (guide section 1)

| Item | Guide v2.1 | Today | Mark | WP |
|---|---|---|---|---|
| Surface tokens (`--bg-sidebar`, `--bg-canvas`, `--bg-surface`, `--bg-surface-subtle`, `--border-hairline`, `--border-glass`) | As listed | All present in `theme.css` | Done | — |
| Brand and text tokens | `--brand-primary`, `--brand-logo`, `--text-primary/secondary/caption/on-dark` | Present | Done | — |
| `--danger-solid` `#DC2626` | Destructive actions, Urgent | Not a token; red is typed in screens | Missing | WP1 |
| Status: Ready | `#E6FBF6` / `#007A62`, bar `#00C9A7 → #2D9CDB` | `#00745C` ink (darker for contrast), bar ends `#38BDF8` | Partial (we darkened it on purpose for 4.5:1) | WP1 |
| Status: Occupied (Checked in) | `--status-occupied` `#EFF4FF` / `#1D4ED8` | `checkedIn`, same colours, darker bar for white text | Done (rename to `occupied`) | WP1 |
| Status: Dirty | `#FFF1EB` / `#C2410C` | ink `#B93A0A` | Done (kept darker) | — |
| Status: **Awaiting inspection** | `--status-inspect` `#F3EFFE` / `#6D28D9`, violet bar | No such status; we used `TONE.violet` by hand in two places (#131) | Missing | WP1 |
| Status: VIP | `#FFF0F6` / `#BE123C`, bar `#FF2E93 → #FF5E62` | Same pill; bar darkened `#C2185B → #E11D48` for white text | Done (kept darker) | — |
| Status: Group | **Indigo** `#EEF2FF` / `#4338CA` | **Violet** `#F3EFFE` / `#6D28D9`, which v2.1 gives to inspection | Partial (clash) | WP1 |
| Status: Out of order | `--status-ooo` | `outOfOrder`, same | Done (rename) | WP1 |
| Status: Inspected (green) | Not in v2.1 (Ready covers released rooms) | Exists, used in 21 places | Partial: fold into Ready | WP1 |
| Network tokens | `--net-local-online`, `--net-syncing`, `--net-offline`, `--net-lan-error` | None | Missing | WP1 |
| Hex rule | Screens use token names only | None outside `tokens.ts`; `colours.test.ts` keeps it so | Done | WP6 |

## 3. Type, icons, motion (guide section 2)

| Item | Guide | Today | Mark | WP |
|---|---|---|---|---|
| Fonts | Plus Jakarta Sans + Inter | Both set as `--font-display` / `--font-body` | Done | — |
| Type scale | KPI 28/32, H1 20/28, H2 15/22, body 13/18, pill 11/14 | Shared `PageHeader`, `StatCard` follow it. Older screens mix sizes | Partial | WP4 |
| Tabular numbers on all ₦, rooms, counts, times | Global | On redone screens only | Partial | WP4 |
| ₦ whole numbers | `₦45,000` | Done through `fmt` helpers | Done | — |
| **Shared 7.5% VAT component** used the same way in Till, Folio and Ledger | One component | VAT is worked out in several places (62 files mention VAT) | Partial | WP2 |
| Lucide icons only, 1.75 stroke | Lucide | 49 files Lucide, **20 Phosphor** (sidebar department icons, suite home) | Partial | WP1 |
| No emoji | Zero | All replaced with Lucide icons or words | Done | WP6 |
| Cards, radii, spacing | 16 / 20 / 20 / 24; 10 px controls; full pills | Done on redone screens and boards | Partial (older screens) | WP4 |
| Motion | Under 200 ms, nothing on load, reduced motion | Drawers and drags follow it | Done | — |

## 4. App shell and signature patterns (guide section 3)

| Item | Guide | Today | Mark | WP |
|---|---|---|---|---|
| Sidebar 240 px, dark, gradient active pill | As drawn | Done (#118, #127) | Done | — |
| Sidebar section headings | `#93C5FD`, 10 px **uppercase**, +0.08em, `#1E2142` rule | `#9DB4FF`, 11 px sentence case, faint blue rule (#127) | Partial | WP1 |
| Top bar search with Ctrl K | Yes | Done | Done | — |
| **Sync status pill** `● Local • Online` | In the top bar | Missing | Missing | WP1 |
| Glass counter pills tinted by meaning, blur 8 px | Occupancy, Arrivals, Departures | Counters exist as plain pills | Partial | WP1 |
| Bell, gradient main action | Yes | Done | Done | — |
| **Handshake chip** `From: Restaurant • 14:22 ↗`, opens the source in a 440 px preview drawer | On every card or row that came from another department | Missing | Missing | WP2, WP3 |
| **Urgency bar**: 4 px left-edge bar + live elapsed timer (`24m waiting`, `-1h 10m overdue`) | Kitchen tickets over 20 min, Maintenance P1–P4 | Kitchen turns the whole ticket red. Work orders show an "Overdue" word and a red card | Partial | WP2 |

## 5. Cross-department handshake matrix (guide section 4)

| # | Source → receiver | What v2.1 shows | Today | Mark | WP |
|---|---|---|---|---|---|
| H1 | Front Office → Housekeeping: early check-in / **Rush** | Rush badge pins the room to the top of Dirty with a countdown | No rush request anywhere | Missing | WP3 |
| H2 | Check-out → HK, Access, Finance | Room Dirty, keys revoked, folio locked | Works in the data (#56 onward). No chips | Partial (chips) | WP3 |
| H3 | Reservation VIP / **meal plan (B&B, Half-board)** / dietary note → Restaurant and Kitchen | Tag pills on floor plan, room service and dining list; group headcount prep alert | VIP exists. Dietary text exists on profiles. **No meal plan field**, nothing reaches Restaurant | Partial | WP3 |
| H4 | Front Office airport pickup → Fleet and Finance | Linked Fleet trip with chip; fee posts to the folio | Pickups exist in Fleet and the guest portal, but not linked to a stay or folio | Partial | WP3 |
| H5 | Housekeeping Lost & Found → Front Office | Warning chip on Check-Out drawer and profile (`1 Lost & Found item held`) | Lost & Found log exists. Not shown at check-out or on the profile | Partial | WP3 |
| H6 | DND 24 h+ → Front Office and Security | Amber DND badge on the room matrix; Security welfare-check prompt | DND exists on HK rooms and the board. No 24 h rule, nothing on the FO matrix or for Security | Partial | WP3 |
| H7 | HK fault → Maintenance | Work order with `From: Housekeeping • Rm 204 ↗` chip and deadline | Works (fault reports to work orders with SLA). No chip | Partial (chip) | WP3 |
| H8 | Maintenance P1/P2 marks room **OOS** → Front Office and Reservations | Room blocked on tape chart and availability board with grey hatch; conflict banner if an arrival is assigned | OOS shows on the matrix legend. Not linked to work orders, not blocking the tape chart, no conflict banner | Missing | WP3 |
| H9 | Store House zero stock → Restaurant | `86'd / Out of stock` badge dims dishes on the till | Till shows stock for sold-as-is items only. No 86'd dimming | Partial | WP3 |
| H10 | Door alarm / offline lock → FO, Security, Maintenance | Urgent bell; low battery spawns a work order | Alarms are Urgent; low battery becomes a Maintenance fault once (`mock/doors.ts`). **Persistent Urgent top banner missing** | Partial | WP1, WP3 |
| H11 | Staff shift ends with a key out → Security and HR | Highlighted row in Shift Handover (`Unreturned master key`) | Staff keys are signed out per shift. No handover link | Missing | WP3 (needs WP5 handover) |
| H12 | Any money approval → approver and requester | Approver card (exists). **Requester sees a live status pill** on folio, till or request: Pending → Approved / Declined: reason | Approver cards done (#45 onward). Requester side shows a toast "Sent for approval" in a few places; no live pill | Partial | WP2 |

Count: none is fully done, because none shows the chip yet. **Partial: 9**, of which H2, H7 and H10 work in the data. **Missing: 3** (H1, H8 and H11; H11 also needs the new handover).

## 6. Universal department triad (guide section 5)

| Department | Roster | Shift Handover | Department Setup |
|---|---|---|---|
| Front Office | Missing | Partial: `shift-handover` screen exists, not on the menu, static demo | Missing (check-in/out times, deposits, cancellation) |
| Housekeeping | Partial: `hk-schedule` (a schedule, not the HR-synced roster with understaffed alerts) | Missing | Missing (12-point checklist, cleaning SLA) |
| Maintenance | Done (`mx-roster`) | Done (`mx-handover`) | Done (`mx-setup`) |
| Restaurant & POS | Missing | Missing (open tabs, cash count) | Partial: Menu setup exists; no 20 min SLA, VAT/service charge, floor-plan editor |
| Access & Security | Missing | Missing (unreturned keys, alarms) | Partial: Door Lock Settings (no relock, escalation order, key grace period) |
| Store House | Missing | Missing | Missing (reorder thresholds, units, keepers; parts live in Stores) |
| Finance | Missing | Missing (open float) | Partial: Tax Configuration |
| Fleet | Partial: `driver-roster` exists, not on the menu | Missing | Missing (fuel baselines, service intervals, approval thresholds) |

Needed rules (from the guide): the roster reads HR attendance, is scoped to the department, shows Morning / Afternoon / Night, and flags understaffed shifts amber. The handover carries open items over from live records, includes a cash, float or key count, and has dual sign-off where **self-acknowledgement is blocked**. Setup uses the Settings layout with a floating save bar.

The work is **built once**, as a shared Roster, Handover and Setup module driven by per-department config, then added to each department's menu. It is not built eight times.

## 7. Approvals, alerts, access (guide section 6)

| Item | Today | Mark | WP |
|---|---|---|---|
| Four-level bell; nobody alerted about own action | Done (`notify`, `ROUTES`) | Done | — |
| Approval cards on the approver's home, never a password popup | Done | Done | — |
| Self-approval guard hides or disables Approve/Decline | Rule enforced in data. Buttons still show and refuse | Partial | WP2 |
| Decline opens a compact modal with a required reason | Reason required in leave and requisitions; approval cards vary | Partial | WP2 |
| Urgent: persistent top banner (lock offline, door alarm) | Bell only | Missing | WP1 |
| Offline sync queue banner (amber strip under the top bar) | Missing | Missing | WP1 |

## 8. Six layouts and mobile reflow (guide section 7)

| Layout | Desktop today | 390 px rule in v2.1 | 390 px today | WP |
|---|---|---|---|---|
| List | Done on redone screens (52 px rows, sticky header) | Table collapses into stacked summary cards | Tables scroll inside their wrapper; no stacked cards | WP2 |
| Detail | Done (In-house guests) | Master first; tap pushes detail full screen with sticky `← Back` | Panels stack | WP2 |
| Form | Done (drawer, steps) | — | Fits | — |
| Board | Done (HK, Work orders, kitchen) | Columns become pill filter tabs, one list at a time | Columns stack vertically | WP2 |
| Calendar | Tape chart, 14 nights | **Plus optional hourly "Today" view**; phone shows a daily agenda list with `< Today >` | No hourly view; chart scrolls inside its card | WP2 |
| Settings | Done (Settings, Hotel Configuration) | Floating save bar only when changed | Done | — |

## 9. Portals and auth shells (guide section 8)

| Portal | Guide | Today | Mark | WP |
|---|---|---|---|---|
| Staff sign-in | **Centred 420 px frosted card** on the canvas; after 5 wrong tries, locked with a `15:00` countdown | Split frame, form on the right (approved Nov 2026, spacing and scaling tuned 18 Dec). Lock after 5 tries exists, shown as text, no live countdown | Settled: keep split frame; countdown Partial | WP7 |
| First-run setup | Full-screen card + horizontal 5-step stepper | `SetupWizard.tsx` exists, older look | Partial | WP7 |
| Owner portal | Light header, no sidebar, branch-switcher glass pills, comparison cards | `OrgPortalScreens.tsx` (45 raw colours), older look | Partial | WP7 |
| Platform admin | Dark sidebar + "Nexura Platform" badge, tenant directory, health, backups, support logs | `PlatformAdminConsole.tsx` (63 raw colours) | Partial | WP7 |
| Restricted access | Centred empty-state card, icon, "You can't open this screen", one "Go to Home" button | `NoAccess` component varies by screen; some show who may open | Partial | WP1 |

## 10. Screen directory (guide section 9) against the menus

Screens v2.1 names that **do not exist or are not reachable**:

| Department | Missing or unreachable |
|---|---|
| Front Office | Roster, Shift Handover (exists off-menu), Front Office Setup; Check-Out Lost & Found chip; Folio live approval pills |
| Housekeeping | Roster (HR-synced), Shift Handover, Housekeeping Setup; Rush pins; board columns should read Dirty → Assigned → Cleaning → **Awaiting inspection (violet)** → Ready (today: Dirty, Cleaning, Inspection, Ready) |
| Maintenance | P1–P4 urgency bar + timer on the board and list |
| Access & Security | **Remote Unlock Approvals** screen (approvals exist on the home card only), Roster, Shift Handover, Access Setup (extend Door Lock Settings) |
| Restaurant & POS | 86'd dimming, VAT toggle on the till, VIP and meal-plan pills on the floor plan, Roster, Shift Handover, Restaurant Setup |
| Finance | Roster, Shift Handover, Finance Setup |
| Store House | Store House Setup, Roster, Shift Handover; exact refusal wording on Requests (done in data) |
| HR & Staff | Home "Who is on today" (exists as the department home, older look) |
| Communications | Unified Inbox as Detail (exists, older look) |
| Fleet | Vehicle requests linked to Front Office reservations, Roster (driver roster off-menu), Shift Handover, Fleet Setup |
| IT & System | Health home with LAN/Cloud sync status; Activity log with before/after diffs (Settings log has them; IT's log does not) |
| Properties & Settings | Done in content, older look on Sync, Print and Branch screens |

## 11. Work packages and time frame

Estimates are in working days at the pace of this week (one reviewed PR per half day to one day). Dates assume work on weekdays from **Monday 21 December 2026**, with **25 December and 1 January off**. Every PR still carries the five checks (tsc, tests, build, journeys, sweep at 1440 / 1024 / 390), before and after screenshots, a Codex review pass, and a merge card for Gideon.

| WP | What | PRs | Days | Target |
|---|---|---|---|---|
| WP0 | This analysis, guide v2.1 in `docs/design/`, PRD section G | 1 (this) | 0.5 | Fri 18 Dec |
| WP1 | **Foundation.** v2.1 status tokens (inspect, indigo group, fold Inspected into Ready), `--danger-solid`, network tokens; sidebar heading spec; Lucide-only icons; sync-status pill; offline queue banner; Urgent banner; one restricted-access card | 2 | 2 | Tue 22 Dec |
| WP2 | **Shared patterns.** Handshake chip + 440 px preview drawer; urgency bar + elapsed timer; requester approval status pill; decline-with-reason dialog; self-approval buttons hidden; shared VAT summary; skeleton loading; 4 s top-right toast; phone reflow for List, Detail, Board, Calendar; hourly "Today" view on the tape chart | 2 | 3 | Mon 28 Dec |
| WP4-FO | **Front Office rebuild (added 19 Dec, Gideon).** PRs #129 and #130 only re-skinned the 20 inner screens (colours, buttons, headers, chips); their layouts stayed old. Rebuild each on PRD F's six layouts (List, Detail, Form, Calendar, Board, Settings), like the home and In-house guests. Part 1 Reservations (11), part 2 Guest Journey (9) | 2 | 2 | Wed 30 Dec |
| WP5 | **Universal triad.** One Roster (HR-synced, understaffed amber), one Shift Handover (open items, counts, dual sign-off, self-ack blocked), one Setup shell; data with tests; added to the 8 departments with their first settings | 2 | 3 | Mon 4 Jan |
| WP3 | **Handshake matrix H1–H12.** Rush request, meal plan and dietary tags to Restaurant, pickup to Fleet and folio, Lost & Found at check-out, DND 24 h welfare check, OOS from P1/P2 blocking the tape chart with a conflict banner, 86'd on the till, unreturned keys in handover, chips on every linked record | 3 | 4 | Mon 11 Jan |
| WP4 | **Department inner screens (PRD F) + each department's v2.1 items.** Maintenance 1.5, Access 1, Restaurant 1, Finance 1.5, Store House 1, HR 1, Communications 0.5, Fleet 1, Reports 1, IT 1, Settings 1 | 11 | 11.5 | Tue 26 Jan |
| WP7 | **Portals and auth.** Sign-in (per Gideon's decision), lock countdown, setup stepper, owner portal, platform console | 2 | 2 | Thu 28 Jan |
| WP6 | **Finish.** Remove old teal pieces; raw colour codes only in `tokens.ts`; emoji sweep; contrast check on every screen; final 135-screen sweep | 1 | 1.5 | Mon 1 Feb |
| | **Total** | **26** | **29.5** | **about 1 February 2027** |

**WP6, as built.** Colours, symbols and contrast are finished, and `scripts/sweep.py` now fails on text too pale to read.
`--text-caption` is `#5B6B81`, a little darker than the guide's `#64748B`, because that one falls to 4.4 to 1 on the page
background. Every screen follows the saved preferences (`when.ts`), and papers follow Print settings (`suite/Paper.tsx`).
Three screens nothing opened were removed: Table Management, Stock Dashboard and Stock Transactions. The parked screens
stay until they are put on live records: the shift scheduler, payroll, driver roster, driver access log, fleet costing,
the two complaint screens, system health and the old revenue report.

Order and why:
- WP1 and WP2 come first, because every later screen uses those pieces. Building chips or reflows per department would repeat work.
- The Front Office rebuild (WP4-FO) comes straight after WP2: it uses WP2's phone layouts, and Front Office is the busiest department. Its Roster/Handover/Setup still arrive with WP5 and its handshakes (H1, H5, H6, H8) with WP3.
- The triad (WP5) comes before the matrix (WP3), because H11 needs the handover.
- PR #131 (Housekeeping) is already open. Its v2.1 items (Rush, Awaiting-inspection column, triad) arrive with WP3 and WP5.

Risks to the time frame:
- **Review rhythm.** Each PR waits for a merge card. If reviews batch up, dates slide by the waiting time.
- **Data work in WP3.** It touches records in 6 departments. Each handshake gets a test so nothing breaks the rules A1 to A6.
- **Holidays.** Dates assume weekdays outside 25 Dec and 1 Jan.

## 12. Decisions needed from Gideon

1. **Sign-in layout.** Settled 19 Dec: keep the split frame; add only the live lockout countdown.
2. **Status colours.** Should we follow v2.1 (violet = awaiting inspection, indigo = group, no separate green Inspected)? Recommended: yes. This analysis assumes yes.
3. **Readable darker shades.** v2.1's Ready ink `#007A62` and VIP bar are a little light for white or small text. Recommended: keep the slightly darker shades we use for 4.5:1, as B5 already says.

## 13. How each PR is built (project skills)

The project's own skills are `kickoff` (which wrote the PRD on 10 December) and `ui-overhaul`. From WP1 on, every PR follows their steps with the tools installed here:

| Step | Skill or tool | Note |
|---|---|---|
| Find how the app already builds that kind of screen | `ui-consistency:finding-patterns` | One checklist per department |
| Real-app references for each key screen | `mobbin:search` (after `mobbin:best-practices`), `21st` | Take structure, keep Nexura's tokens |
| Plan | `superpowers:writing-plans` | This document is the plan for WP1 to WP7 |
| Build | `anthropic-skills:ponytail` (smallest full change), `superpowers:test-driven-development` for data rules | Tests for every handshake and triad rule |
| Icons and pictures | `icons8:icons8`, `icons8:asset-check` | Lucide stays the one icon set |
| Check | `ui-consistency:verifying`, `superpowers:verification-before-completion`, sweep at 1440 / 1024 / 390 | |
| Review | `anthropic-skills:ponytail-review`, Codex review on GitHub | |

Not installed in this environment: the `better-*` craft set and `ui-ux-pro-max`. Their stand-ins are `icons8:ui-polish`, `icons8:ux-check`, `icons8:motion` and `design-skills:accessibility-audit`.

## 14. Rule added 19 December: banners only for the people who act on them

Gideon: every strip or banner that sits above a screen shows only to the department that needs it.

| Banner | Who sees it | Where |
|---|---|---|
| Power line ("Mains on. Generators stopped.") | Maintenance, Store House (holds the diesel), managers, and only on Maintenance and Store House screens (Gideon, 19 Dec) | `PlantScreens.tsx` `POWER_STRIP_ROLES` + `POWER_STRIP_DEPARTMENTS`, PRs #133, #137 |
| Urgent banner: door alarm | Security, managers (the `door.alarm` route) | `suite/live.ts` `urgentFor`, PR #133 |
| Urgent banner: lock offline | IT, Security (the `lock.offline` route) | same |
| Offline / server-down strips | Everyone, because they affect every screen | `suite/NetStatus.tsx` |

A banner also shows only on its own department's screens: a manager opening Front Office does not see the power line (Gideon, 19 Dec). Every new banner in WP2 to WP7 states its audience and its screens the same way, and the PR names them.

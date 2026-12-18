# Nexura HMS — Master UI/UX Design Guide & Screen Schematics
**Version:** 2.1 (Updated — Full Cross-Department Handshake Matrix + Universal Roster, Shift Handover & Setup Triad)  
**Theme:** Light-Mode Electric Acid-Glass  
**Market & Reality:** Nigeria & Wider Africa (Offline-First LAN Server, ₦ Whole-Number Currency, 7.5% VAT, Diesel/Generator Tracking, Cash-Friendly)  
**Scope:** Full Web Suite (135+ Screens, 13 Departments, Separate Auth / Owner / Platform / First-Run Consoles)  
**Primary Viewports:** Desktop `1440px` (Desk-First, 8-hour daily use) • Compact `1280px` • Mobile Browser `390px` (Zero Horizontal Scroll)

---

## 1. Visual Identity & Design Tokens
Screens must **only reference token names**—never hardcode raw hex values inside components.

### 1.1 Structural & Surface Tokens
| Token Name | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-sidebar` | `#111328` | Fixed left navigation rail (anchors the airy light workspace). |
| `--bg-sidebar-hover` | `#1E2142` | Hover state for inactive navigation items. |
| `--bg-canvas` | `#F4F6FC` | Main app background behind bento cards and workspace layouts. |
| `--bg-surface` | `#FFFFFF` | Cards, top bar, modals, slide-over drawers, tables. |
| `--bg-surface-subtle` | `#F8FAFC` | Search bar input, sticky table headers, inner sub-cards. |
| `--border-hairline` | `#E6EAF5` | Primary `1px` border around cards, dividers, and inputs. |
| `--border-glass` | `rgba(255, 255, 255, 0.7)` | Subtle top-edge highlight on elevated overlays/drawers. |

### 1.2 Brand, Action & Text Tokens
| Token Name | Hex / Gradient | Usage |
| :--- | :--- | :--- |
| `--brand-primary` | `linear-gradient(135deg, #2D5BFF 0%, #7C3AED 100%)` | Active sidebar pill, top-bar main CTA, primary submit buttons. |
| `--brand-logo` | `linear-gradient(135deg, #00D2FF 0%, #7C3AED 100%)` | Nexura infinity monogram mark. |
| `--text-primary` | `#0F172A` | Page titles, KPI figures, room numbers, active tabs (≥ 14:1 contrast). |
| `--text-secondary` | `#475569` | Body copy, table data, drawer descriptions (≥ 7:1 contrast). |
| `--text-caption` | `#64748B` | Micro captions, timestamps, helper text (≥ 4.6:1 contrast — **never use `#94A3B8` for readable text**). |
| `--text-on-dark` | `#F8FAFC` | Sidebar labels, section headers, active icons. |
| `--danger-solid` | `#DC2626` | Destructive actions (void, delete, refund), Urgent alarms. |

### 1.3 Semantic Status Tokens (Accessibility Rule: Color + Text Always)
| Status Token | Soft Pill BG | Pill Text / Dot | Gradient Bar (Tape Chart / Matrix) | Domain Usage |
| :--- | :--- | :--- | :--- | :--- |
| `--status-ready` | `#E6FBF6` | `#007A62` | `linear-gradient(90deg, #00C9A7 0%, #2D9CDB 100%)` | Vacant Ready, Paid, Completed |
| `--status-occupied` | `#EFF4FF` | `#1D4ED8` | `linear-gradient(90deg, #3B82F6 0%, #06B6D4 100%)` | Checked-In, Active Stay, In Progress |
| `--status-dirty` | `#FFF1EB` | `#C2410C` | `linear-gradient(90deg, #FF6B35 0%, #FF9F43 100%)` | Dirty Room, Attention, Waiting |
| `--status-inspect` | `#F3EFFE` | `#6D28D9` | `linear-gradient(90deg, #7C3AED 0%, #A855F7 100%)` | **Awaiting Inspection** (Distinct from Ready!) |
| `--status-vip` | `#FFF0F6` | `#BE123C` | `linear-gradient(90deg, #FF2E93 0%, #FF5E62 100%)` | VIP Arrival, Urgent Alert, P1 Job, Overdue |
| `--status-group` | `#EEF2FF` | `#4338CA` | `linear-gradient(90deg, #4F46E5 0%, #7C3AED 100%)` | Group Booking, Extended Stay |
| `--status-ooo` | `#F1F5F9` | `#475569` | `linear-gradient(90deg, #64748B 0%, #475569 100%)` | Out of Order, Disabled, Locked |

### 1.4 Offline-First & Sync Tokens
| State Token | Dot / Icon Hex | Soft BG | Label Text | Meaning |
| :--- | :--- | :--- | :--- | :--- |
| `--net-local-online` | `#10B981` | `#ECFDF5` | `Local Server • Online` | Building LAN + Cloud copy both reachable. |
| `--net-syncing` | `#2D5BFF` | `#EFF4FF` | `Cloud Syncing (n)...` | Active background copy to cloud. |
| `--net-offline` | `#F59E0B` | `#FFFBEB` | `Offline — Working Locally` | Internet dropped; hotel LAN keeps working normally. |
| `--net-lan-error` | `#DC2626` | `#FEF2F2` | `Local Server Unreachable` | Critical stop — contact IT immediately. |

---

## 2. Typography, Icons & Motion Rules

* **Display & Structure Font:** `Plus Jakarta Sans` (Headings, Nav, Room Numbers, KPI Figures)
* **Data & Form Font:** `Inter` (Tables, Inputs, Folios, Status Pills)
* **Numeric Rule:** `font-variant-numeric: tabular-nums;` globally on all **₦** amounts, room numbers, counts, and timestamps. Whole-number Naira format: `₦45,000` (no `.00` kobo clutter unless tax ledger requires it).
* **VAT Rule:** Reusable `7.5% VAT` toggle/line-item summary component used identically in Restaurant Till, Guest Folio, and Finance Ledger.
* **Type Scale:**
  * KPI Metric: `28px / 32px` ExtraBold (`800`), `-0.02em`
  * Page Title (H1): `20px / 28px` Bold (`700`), `-0.01em`
  * Card Header (H2): `15px / 22px` SemiBold (`600`)
  * Body / Table Cell: `13px / 18px` Regular (`400`)
  * Status Pill / Badge: `11px / 14px` SemiBold (`600`), `+0.02em`
* **Iconography:** **Lucide Icons** (`1.75px` stroke, rounded caps/joins). **Zero emojis anywhere in the UI.**
* **Spacing & Radii:**
  * Ordinary cards size to content (**never forced square**).
  * Card corner radius: `16px` • Internal padding: `20px` • Gap between cards: `20px` • Outer page padding: `24px`.
  * Buttons & inputs: `10px` radius • Status pills & tape bars: `9999px` (full pill).
* **Motion:** Under `200ms` ease-out only in response to user actions (drawers, modals, drag-and-drop). **Nothing animates on page load.** Respect `prefers-reduced-motion`.

---

## 3. Global App Shell & Unique Signature Patterns

```text
+---------------------------------------------------------------------------------+
| [Sidebar 240px] | [ Q Search (Ctrl K) ] [● Local • Online] [68%][14][8][Bell][+New] |
|   #111328       +-----------------------------------------------------------------------------+
|  (∞) Nexura     |  MAIN CONTENT CANVAS (#F4F6FC)                                              |
|                 |  • 24px outer padding                                                       |
|  FRONT OFFICE   |  • Role-filtered views (hidden if user lacks permission)                    |
|  • Home         |  • Single primary gradient CTA in top bar per role                          |
|  • Tape Chart   |                                                                             |
+---------------------------------------------------------------------------------+
```

* **Sidebar Sections:** Non-clickable department headings in bold light-blue (`#93C5FD`, `10px` uppercase, `+0.08em` tracking) above a thin `#1E2142` hairline rule.
* **Glass-Tinted Header Counters:** Live counters (`68% Occupancy`, `14 Arrivals`, `8 Departures`) sit inside frosted/tinted pills matching their semantic hue (`backdrop-filter: blur(8px)`, `1px` soft border) to give the white top bar a distinct **Electric Acid-Glass** glow without hurting contrast.
* **Live Department Handshake Chips (Signature Pattern):** Whenever a record originates from another department—such as a Restaurant room charge on a guest folio, or a Housekeeping fault report on a Maintenance board—display a clickable micro pill right on the card/row:
  * Example: `[ From: Restaurant • 14:22 ↗ ]` or `[ From: Housekeeping • Rm 204 ↗ ]`
  * Clicking opens the originating record in a `440px` preview drawer so staff visibly see one shared set of records.
* **Tactile Time-Urgency Indicators (Signature Pattern):** On the Kitchen Display (`> 20 min` tickets) and Maintenance P1–P4 jobs, pair the status word with a **`4px` solid left-edge color bar** and a live **elapsed timer badge** (`24m waiting`, `-1h 10m overdue`) instead of flooding the entire card with flat red.

---

## 4. Cross-Department Handshake Matrix (Closed-Loop Communication)

Every operational event that affects another department must surface automatically—with no dead ends and no chasing people on foot.

| Source Dept | Trigger Event | Receiving Dept(s) | Exact UI Representation & Action |
| :--- | :--- | :--- | :--- |
| **Front Office** | Early Check-In / Rush Room request | Housekeeping | Priority **Rush** badge pins room to top of `Dirty` column with live countdown timer. |
| **Front Office** | Guest checks out | Housekeeping, Access, Finance | Room turns `Dirty`, guest keys revoke automatically, folio settles/locks. |
| **Front Office / Reservations** | VIP Tag, Meal Plan (`B&B` / `Half-Board`), or Dietary Note saved | Restaurant & Kitchen | Live tag pills appear on Table Floor Plan, Room Service order, and Reservations Dining list. Group headcounts trigger prep alert. |
| **Front Office** | Airport pickup / Guest transport requested | Fleet & Finance | Creates linked Fleet trip (`From: Front Office • Rm 402 ↗`); transport fee posts directly to guest's folio. |
| **Housekeeping** | Lost & Found item logged | Front Office | Warning chip appears on guest's **Check-Out Drawer** and **Profile** (`1 Lost & Found item held`). |
| **Housekeeping** | DND (Do Not Disturb) active `24h+` | Front Office & Security | Soft amber DND badge on Room Status Matrix + Security welfare-check prompt. |
| **Housekeeping** | Room fault found during cleaning | Maintenance | Auto-spawns P1–P4 Work Order with `From: Housekeeping • Rm 204 ↗` chip and SLA deadline. |
| **Maintenance** | P1/P2 fault marks room **Out of Order (OOS)** | Front Office & Reservations | Auto-blocks room on **Tape Chart** & **Availability Board** with grey `--status-ooo` hatch. If an arrival is assigned, triggers conflict banner to reassign room. |
| **Store House** | Item hits zero / critical low stock | Restaurant & POS | Live **`86'd / Out of Stock`** badge dims affected dishes on Restaurant Till before cashier takes order. |
| **Access & Security** | Forced door alarm or offline TTLock | Front Office, Security & Maintenance | **Urgent** red alert on bell; low/dead lock battery auto-spawns Maintenance Work Order. |
| **Access & Security** | Staff shift ends with active key | Security & HR | Highlighted row in **Shift Handover** (`Unreturned master key`). |
| **Any Department** | Money approval requested (`> ₦5,000`, void, comp, refund, PO) | Approver Home & Requester Screen | Approver gets actionable Approve/Decline card. **Requester sees live status pill** (`Pending Approval → Approved / Declined: [Reason]`) right on their folio/till/request without refreshing. |

---

## 5. Universal Department Triad (Roster, Shift Handover & Setup)

To ensure every department operates with the same operational rigor as Maintenance, **all operational departments** inherit three standardized sub-views:

### 5.1 Department Roster (`Calendar` Layout, Scoped to Dept)
* Filtered automatically to the current department's staff (synced with HR Attendance).
* Displays `Morning / Afternoon / Night` shifts per staff member.
* Automatically highlights understaffed shifts with a soft amber pill (e.g., `Night Shift: 0 Staff Assigned`).

### 5.2 Shift Handover Log (Standardized Screen / Drawer)
Triggered at every shift change across **Front Office, Housekeeping, Maintenance, Restaurant, Security, Store House, Finance, and Fleet**:
1. **Open Items Carried Over:** Auto-populated from live records (e.g., *Front Office*: uncollected deposits / pending check-outs; *Housekeeping*: DND rooms / unfinished inspections; *Restaurant*: open tabs; *Security*: unreturned keys / alarms; *Finance*: open float).
2. **Cash / Float / Asset Count:** Quick numeric tally for cash desks (`Front Office`, `Restaurant`, `Finance`) and keys/devices (`Security`, `Fleet`).
3. **Dual Sign-Off:** Outgoing supervisor submits → Incoming supervisor clicks **Acknowledge Handover** (timestamped; **self-acknowledgment is blocked**).

### 5.3 Department Setup (`Settings` Layout + Floating Save Bar)
Department managers configure local rules directly inside their module without entering global Properties & Settings:
* **Front Office Setup:** Default check-in/out times, deposit rules, cancellation policies.
* **Housekeeping Setup:** 12-point inspection checklist items, room-cleaning SLA targets.
* **Maintenance Setup:** Priority SLA deadlines (P1–P4), generator service intervals, store confirmation rules.
* **Restaurant Setup:** Kitchen prep SLA thresholds (`20m` red alert), `7.5% VAT` & service charge toggles, floor plan editor.
* **Store House Setup:** Reorder thresholds across all 18 stores, unit-of-measure rules, keeper assignments.
* **Access & Security Setup:** Lock auto-relock rules, alarm escalation order, key-return grace period.
* **Fleet Setup:** Fuel-efficiency baselines, vehicle service intervals, trip approval thresholds.

---

## 6. Approvals, Alerts & Access Rules

* **Alert Bell (4 Levels):** `Urgent` (red dot + persistent top banner if lock offline / door alarm), `High`, `Normal`, `Low`. Nobody is alerted about their own action.
* **Approvals Pattern (Money & Restricted Actions Only):** Rate overrides, discounts/voids `> ₦5,000`, comps, refunds, write-offs, POs above limit, remote door unlocks, and vehicle requests appear as **actionable approval cards on the approver's home** (never as password popups).
  * **Self-Approval Guard:** Approve/Decline buttons are strictly hidden/disabled if the current user created the request.
  * **Mandatory Decline Reason:** Clicking **Decline** opens a compact confirmation modal with a required text reason before submitting.
  * Check-in and check-out **never** require approval.
* **Offline Sync Queue Banner:** When internet drops, a non-blocking soft amber strip appears beneath the top bar: `Offline — Working locally on hotel server. 12 changes queued for cloud backup.`

---

## 7. The Six Universal Layout Templates (+ 390px Mobile Reflow)

1. **List Layout:** Page header + primary CTA → Filter bar (`Search`, counted status chips) → `52px` row-height table with sticky header, right-aligned ₦ amounts → Row opens `440px` drawer.
   * *Mobile (`390px`):* Tables collapse into stacked summary cards. Zero horizontal scroll.
2. **Detail Layout (Master-Detail):** Scrollable card list on the left (`340px`) → Selected record summary card, horizontal progress timeline, and actions on the right.
   * *Mobile (`390px`):* Master list shows first; tapping a row pushes the Detail view full-screen with a sticky `← Back` header.
3. **Form Layout:** Single column (max `640px`), titled cards, inline field errors, sticky footer with live total and primary button. Short forms open inside a `440px` drawer.
4. **Board Layout (Kanban):** Soft-tinted columns, crisp white full-width cards (`#FFFFFF`), drag-and-drop obeying the exact same rules as action buttons.
   * *Mobile (`390px`):* Columns convert into horizontal **pill filter tabs** showing one vertical list of cards at a time.
5. **Calendar Layout (Tape Chart):** Grid of dates (14-night default + optional hourly "Today" view), today highlighted with soft tint + dashed cyan indicator, full-pill gradient bars per booking/shift.
   * *Mobile (`390px`):* Switches to a **Daily Agenda List** grouped by room status with `< Today >` date switcher.
6. **Settings Layout:** Titled configuration cards stacked vertically with a floating bottom **Save Bar** that appears **only when a value is modified**.

---

## 8. Separate Portals & Auth Shells

| Portal | Shell Variation | Key UI Rules |
| :--- | :--- | :--- |
| **Staff Sign-In** | Centered `420px` frosted card on `--bg-canvas` | Username + Password **only** (no email, no PIN). Zero hotel/user data shown before login. After 5 wrong tries, displays locked state with `15:00` countdown timer. |
| **First-Run Setup** | Full-screen centered card + horizontal 5-step stepper | `1. Owner Account → 2. Property Details → 3. Room Types & Rooms → 4. Departments & Shifts → 5. First Staff`. |
| **Owner Portal (ORG)** | Simplified light header (no department sidebar) | Branch-switcher glass pills at top left, multi-branch revenue/occupancy comparison cards, read-only branch drill-down. |
| **Platform Admin (PLT)** | Dark `--bg-sidebar` + Nexura Platform badge | Multi-hotel tenant directory, server health, backup status, and support access logs. |
| **Restricted Access** | Centered empty-state card inside main canvas | Clear icon + `"You can't open this screen"` + single `"Go to Home"` button. |

---

## 9. Complete Screen-by-Screen Directory (All 13 Departments)

*Note: Every operational department below also includes the **Universal Department Triad** (`Roster`, `Shift Handover`, `Department Setup`).*

* **Front Office:** Home (4 KPIs, 14-night Tape Chart, VIP Alerts, Room Status Matrix w/ DND & OOS flags), Check-In (7-step full page & `440px` drawer w/ TTLock key/PIN issuance), Check-Out (w/ Lost & Found alert chip), Reservations Grid, Group Bookings, Waitlist, Rate Calendar, Availability Board, In-House Guests, Guest Profiles (`Detail`), Folio Management (`Detail` w/ live approval status pills), Walk-In (`Form`), **Roster, Shift Handover, Front Office Setup**.
* **Housekeeping:** Room Board (`Board`: `Dirty → Assigned → Cleaning → Awaiting Inspection [Violet] → Ready [Mint]`, w/ Rush pins), My Tasks, Schedule, 12-Point Inspection Log, Lost & Found (linked to Front Office), Linen & Supplies, DND Log, **Roster, Shift Handover, Housekeeping Setup**.
* **Maintenance (FacilityFlow):** Work Orders (`Board`/`List`, P1–P4 w/ tactile left-edge bar & elapsed timer; fixer cannot verify own job), Work Order Detail, Fault Reports, Asset Register, Planned Work, Vendors, Permits to Work, Safety & Incidents, Maintenance Store, **Power & Diesel Tracker**, **Roster, Shift Handover, Maintenance Setup**.
* **Access & Security (TTLock):** Guest Keys, Door Passcodes, Key Log, Locks & Doors (online/offline = Urgent), Staff Keys (shift reconciliation), Door History, Remote Unlock Approvals, **Roster, Shift Handover, Access & Security Setup**.
* **Restaurant & POS:** Home (interactive Floor Plan grid w/ VIP & Meal Plan pills), Till (tap/drag dish cards, live `86'd / Out of Stock` dimming, `7.5% VAT` toggle, Charge to Room, Cash/Transfer/Card Recorded), Kitchen Display (`Board`: `Waiting`, `Cooking`, `Ready` — `> 20m` tactile urgency bar + live timer), Room Service Orders, Dining Reservations, Menu, Room Charges, Takings, **Roster, Shift Handover, Restaurant Setup**.
* **Finance:** Home (tabbed ledger: Guest Folios, City Ledger, Room Rates, Night Audit), Night Audit (closes business day & advances global date), Payments, Invoices & Receipts, Credit Notes, Refunds & Write-Offs (approval gated), Accounts Payable, Revenue Reports, Tax Config (`7.5% VAT`), Accounting Export, **Roster, Shift Handover, Finance Setup**.
* **Store House (18 Stores):** Home, Store Requests (cross-dept, shows exact refusal wording e.g. `"Only 30 in the store house"`), Products, Suppliers, Purchase Orders (approval gated), Stores Directory (immutable append-only stock ledger), **Roster, Shift Handover, Store House Setup**.
* **HR & Staff:** Home (`Who is on today`), Staff Directory, Attendance, Staff Accounts (`"Waiting for first sign-in"` badge), Leave, Department Team.
* **Communications:** Unified Inbox (`Detail`: chat + notifications), Announcements.
* **Fleet:** Home, Vehicle Requests (approval gated, linked to Front Office reservations), Dispatch, Trips (driver view), Vehicles, Fuel Log, **Roster, Shift Handover, Fleet Setup**.
* **Reports & Insights:** `List` layout + **one crisp top chart** (`Daily`, `Occupancy`, `Revenue`, `Departments`, `Guests`, `Stock`, `Staff`).
* **IT & System:** Health Home (4 KPIs + LAN/Cloud sync status), Devices, Locks, Activity Log (immutable before/after diffs), Error Log, Server, Backups, Schema, App Updates.
* **Properties & Settings:** Role Access matrix, Who Is Told (alert routing), Approvers, Deadlines/SLAs, Hotel Configuration, Sync, Print Templates, Branch Overview & Comparison.

---

## 10. Required UI States for Every Screen
1. **Empty State:** Subtle icon, clear 1-sentence explanation, one primary CTA button.
2. **Loading State:** Content-matching skeleton shimmer cards (no jarring full-screen spinners).
3. **Refusal / Data-As-Written State:** Inline soft-amber/red banner displaying exact backend message (e.g., `"Room 204 is not clean yet"`) paired with a direct next-action button (e.g., `Notify Housekeeping`).
4. **Destructive Confirmation:** Red button (`--danger-solid`) inside a focused dialog requiring a **reason** for voids, declines, or refunds.
5. **Success Feedback:** Non-blocking top-right toast pill (`auto-dismiss 4s`).
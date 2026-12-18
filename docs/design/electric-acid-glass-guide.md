# Nexura HMS — UI/UX Design Specification & Developer Handoff Guide
**Theme:** Electric Acid-Glass (Light Mode Edition)  
**Target Platform:** Desktop Web Application (`1440px` primary, `1280px` compact, `1920px` widescreen)  
**Core Aesthetic:** High-contrast dark anchor sidebar (`#111328`), airy luminous lavender-white canvas (`#F4F6FC`), crisp pure white bento cards (`#FFFFFF`), translucent glass pills, and vibrant neon-gradient data bars.

---

## 1. Visual Identity & Color System

### 1.1 Structural & Surface Tokens
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-sidebar` | `#111328` | Fixed left navigation rail (anchors the bright canvas). |
| `--bg-sidebar-hover` | `#1E2142` | Hover background for inactive sidebar links. |
| `--bg-canvas` | `#F4F6FC` | Main application background behind all bento cards. |
| `--bg-canvas-glow` | `radial-gradient(circle at 95% 95%, rgba(16,185,129,0.08), transparent 40%)` | Optional ultra-subtle ambient corner tint. |
| `--bg-surface` | `#FFFFFF` | Bento cards, top header bar, modals, slide-over drawers. |
| `--bg-surface-subtle` | `#F8FAFC` | Search bar background, table header row, inner sub-cards. |
| `--border-hairline` | `#E6EAF5` | Primary `1px` border around cards, inputs, and dividers. |
| `--border-glass` | `rgba(255, 255, 255, 0.7)` | Inner highlight border for elevated/frosted components. |

### 1.2 Brand & Action Tokens
| Token | Hex / Gradient | Usage |
| :--- | :--- | :--- |
| `--brand-primary` | `linear-gradient(135deg, #2D5BFF 0%, #7C3AED 100%)` | Active sidebar pill, `+ New Booking` CTA button, primary actions. |
| `--brand-logo` | `linear-gradient(135deg, #00D2FF 0%, #7C3AED 100%)` | Nexura infinity mark gradient. |
| `--text-primary` | `#0F172A` | Titles, KPI numbers, room names, active tabs. |
| `--text-secondary` | `#475569` | Body copy, metadata, table cell values. |
| `--text-muted` | `#94A3B8` | Search placeholders, timestamps, calendar hour labels. |
| `--text-on-dark` | `#F8FAFC` | Sidebar labels and icons. |

### 1.3 Semantic Status & Gradient Bar Tokens
Used across the **Reservations Tape Chart**, **Room Status Matrix**, **Housekeeping Live**, and **Ledger Tables**.

| Status | Soft Pill BG (12%) | Pill Text / Dot | Gradient Bar (Tape Chart & Matrix) |
| :--- | :--- | :--- | :--- |
| **Vacant / Ready** | `#E6FBF6` | `#00997A` | `linear-gradient(90deg, #00C9A7 0%, #2D9CDB 100%)` |
| **Checked-In / Active** | `#EFF4FF` | `#2D5BFF` | `linear-gradient(90deg, #3B82F6 0%, #06B6D4 100%)` |
| **Dirty / Attention** | `#FFF1EB` | `#EA580C` | `linear-gradient(90deg, #FF6B35 0%, #FF9F43 100%)` |
| **VIP / Priority** | `#FFF0F6` | `#E11D48` | `linear-gradient(90deg, #FF2E93 0%, #FF5E62 100%)` |
| **Group / Extended** | `#F3EFFE` | `#7C3AED` | `linear-gradient(90deg, #7C3AED 0%, #A855F7 100%)` |
| **Inspected / Done** | `#ECFDF5` | `#059669` | `linear-gradient(90deg, #10B981 0%, #34D399 100%)` |

---

## 2. Typography & Iconography

* **Primary Font:** `Plus Jakarta Sans` (Headings, Navigation, Room Numbers, KPI Metrics)
* **Data Font:** `Inter` (Tables, Form Fields, Badges, Timeline Dates)
* **Critical Rule:** Apply `font-variant-numeric: tabular-nums;` to all prices, room counts, occupancy percentages, and timeline hours.

| Role | Font | Weight | Size / Line-Height | Tracking |
| :--- | :--- | :--- | :--- | :--- |
| **KPI Metric** | Plus Jakarta Sans | ExtraBold (`800`) | `28px / 32px` | `-0.02em` |
| **Page Title** | Plus Jakarta Sans | Bold (`700`) | `20px / 28px` | `-0.01em` |
| **Card Header** | Plus Jakarta Sans | SemiBold (`600`) | `15px / 22px` | `0em` |
| **Body / Table** | Inter | Regular (`400`) | `13px / 18px` | `0em` |
| **Pill Badge** | Inter | SemiBold (`600`) | `11px / 14px` | `+0.02em` |
| **Micro Caption** | Inter | Medium (`500`) | `10px / 12px` | `+0.03em` |

* **Icon Library:** **Lucide Icons** (`1.75px` stroke width, rounded caps/joins).
  * Sidebar: `LayoutDashboard`, `ConciergeBell` (Front Desk), `CalendarRange`, `BarChart3`, `Users`, `Bell`, `ShieldCheck`, `Settings`.
  * Quick Metrics: `Gauge`, `Brush`, `CheckCircle2`, `Ban`, `Clock`, `Sparkles`.

---

## 3. Global App Shell & Layout Grid

* **Sidebar Width:** `240px` fixed (`72px` collapsed state). Background `#111328`.
* **Top Header Bar:** `68px` height, `#FFFFFF` background, `1px solid #E6EAF5` bottom border.
  * Left: Global rounded search input (`⌘K` shortcut badge).
  * Right: Live pill counters (`68% Occupancy`, `14 Arrivals`, `8 Departures`), Notification Bell with `#EF4444` dot, and gradient `+ New Booking` CTA button.
* **Content Area Padding:** `24px` outer padding, `20px` vertical/horizontal gap between bento cards.
* **Card Radii & Shadows:**
  * Bento Cards: `border-radius: 16px`, `box-shadow: 0 4px 20px -2px rgba(17, 19, 40, 0.05)`.
  * Buttons & Inputs: `border-radius: 10px`.
  * Status Pills & Tape Chart Bars: `border-radius: 9999px` (full pill).

---

## 4. Detailed Screen-by-Screen Schematics

### Screen 1: Front Desk & Operations Dashboard (Home)
**Purpose:** Single-glance command center combining live KPIs, the interactive Reservations Tape Chart, VIP alerts, and a quick-access Room Status Matrix.

```text
+---------------------------------------------------------------------------------+
| [Sidebar] | [ Q Quick search rooms, guests, folios (⌘K) ]  [68%] [14] [8] [Bell][+New] |
|  #111328  +---------------------------------------------------------------------+
|           | +-------------------+ +---------------------+ +-------------------+ |
|  Nexura   | | Live Occupancy    | | Front Desk Queue    | | Housekeeping Live | |
|           | | (Donut) 142 / 210 | | (Avatars)+3 6 Pend  | | [Dirty 12] [IP 8] | |
| Dashboard | | [+4.2% today]     | | [Dirty][HK][Insp.]  | | [Insp 42] [OOS 2] | |
|[Front Desk]+-------------------+ +---------------------+ +-------------------+ |
| Calendar  +---------------------------------------------------------------------+
| Reports   | Reservations Tape Chart — Today & Upcoming        [Current: 14:30]  |
| Guests    | Room Type | 00:00 | 06:00 | 12:00 | 14:30 | 18:00 | 23:00           |
| Alerts    |-----------+-------+-------+-------+---|---+-------+-----------------|
| Settings  | Rm 101    |   [ (JJ) Blue-Cyan Gradient Bar (Vacant)   ]  [VIP Bar] |
|           | Rm 102    |             [ (MM) Coral-Orange Bar (Dirty)  ]          |
|           | Rm 103    |     [ (HB) Mint-Emerald Bar (Inspected) ]     [BlueBar] |
|           | Rm 104    |                   [ (BG) Violet-Purple Bar (Checked-In) ]|
|           +---------------------------------------------------------------------+
|           | +----------------------------------+ +----------------------------+ |
|           | | VIP Arrivals & Alerts            | | Room Status Matrix         | |
|           | | [DG Guest | Vacant | Check-In]   | | [101][102][103][104][105]  | |
|           | | [BH Guest | Incom. | Check-In]   | | [106][107][108][109][110]  | |
|           | +----------------------------------+ +----------------------------+ |
+---------------------------------------------------------------------------------+
```

* **Designer Notes:**
  * **Current Time Line:** Vertical `2px dashed #06B6D4` line running through the entire tape chart with a subtle `#EFF6FF` column highlight.
  * **Room Status Matrix Tiles:** `36px × 36px` rounded squares (`8px` radius) filled with the corresponding semantic gradient and crisp bold white room numbers.

---

### Screen 2: Master-Detail Guest Profile & Folio View
**Purpose:** Split-screen workflow for managing guest details, stay timelines, digital keys, and invoices without leaving the page.

```text
+---------------------------------------------------------------------------------+
| [Sidebar] |  Guest Profiles & Folios              [ Q Search ]  [+ New Guest]   |
|           +------------------------+--------------------------------------------+
|           | [ Filter: All | VIP ]  |  (52px Avatar)  Elena Rostova   [VIP Pink] |
|           +------------------------+                 elena@domain • +234...     |
|           | [ACTIVE GRADIENT CARD] |                          [Message] [Edit]  |
|           | (ER) Elena Rostova     +--------------------+-----------------------+
|           | Rm 104 • Checked-In    |  Stay Overview     |  Room Assignment      |
|           +------------------------+  3 Nights • $640   |  King Suite • Flr 1   |
|           | (MM) Marcus Moore      +--------------------+-----------------------+
|           | Rm 102 • Dirty/Alert   |  Stay Progress Timeline                    |
|           +------------------------+  (●)──────(●)──────(●)──────(○)            |
|           | (HB) Hannah Brown      |  Booked   Arrived  In-House Check-Out      |
|           | Rm 103 • Inspected     +--------------------------------------------+
|           +------------------------+  Folio Breakdown & Quick Actions           |
|           | (BG) Ben Gomez         |  Room Charge $540 • Minibar $100           |
|           | Rm 105 • Group         |  [Issue Digital Key]   [Send Receipt PDF]  |
+---------------------------------------------------------------------------------+
```

* **Designer Notes:**
  * Selected guest card in the left list uses `--brand-primary` gradient fill with white typography and soft glowing shadow.
  * Stay Progress Timeline uses a `4px` gradient track (`#00C9A7 → #2D5BFF → #7C3AED`).

---

### Screen 3: Housekeeping & Maintenance Kanban Board
**Purpose:** Live drag-and-drop task tracking for room turnover and repairs.

```text
+---------------------------------------------------------------------------------+
| [Sidebar] |  Housekeeping & Maintenance         [Floor Filter]  [+ Create Task] |
|           +------------------+------------------+------------------+------------+
|           | DIRTY / TO DO    | IN PROGRESS      | INSPECTION       | READY      |
|           | (Tinted Coral)   | (Tinted Blue)    | (Tinted Amber)   | (Mint Tint)|
|           | +--------------+ | +--------------+ | +--------------+ | +--------+ |
|           | | Rm 102 [VIP] | | | Rm 204       | | | Rm 103       | | | Rm 101 | |
|           | | [Staff Avtr] | | | [Staff Avtr] | | | [Staff Avtr] | | | [Done] | |
|           | | [===   ] 2/5 | | | [===== ] 4/5 | | | [======] 5/5 | | | 5/5    | |
|           | +--------------+ | +--------------+ | +--------------+ | +--------+ |
+---------------------------------------------------------------------------------+
```

* **Designer Notes:**
  * Columns use 6–8% tinted backgrounds derived from their semantic status color.
  * Cards remain crisp `#FFFFFF` with `1px solid #E6EAF5` borders and rounded `4px` checklist progress bars.

---

### Screen 4: Slide-Over Check-In & Digital Key Wizard
**Purpose:** Guided 3-step overlay drawer triggered by clicking any `Check-In` button without losing dashboard context.

```text
+-----------------------------------------------+---------------------------------+
| (Dimmed Dashboard Backdrop: rgba(17,19,40,0.3)|  Check-In Wizard           [X]  |
|                                               |  (1)───────(2)───────(3)        |
|   [ Slightly Blurred Front Desk Underneath ]  |  Guest    Room/Key   Payment    |
|                                               +---------------------------------+
|                                               |  Assigned Room                  |
|                                               |  [ Room 104 • King Suite ]      |
|                                               |                                 |
|                                               |  Digital Key Preview            |
|                                               |  +---------------------------+  |
|                                               |  |  Gradient Midnight Card   |  |
|                                               |  |  Room 104  •  NFC Active  |  |
|                                               |  +---------------------------+  |
|                                               |                                 |
|                                               |  Payment & Deposit              |
|                                               |  [Card •••• 4242]  [Cash]       |
|                                               |                                 |
|                                               |  [    Complete Check-In      ]  |
+-----------------------------------------------+---------------------------------+
```

* **Designer Notes:**
  * Drawer width: `440px`, right-docked, `border-top-left-radius: 20px`, `border-bottom-left-radius: 20px`.
  * Primary submit button uses `--brand-primary` gradient with subtle blue-violet drop shadow.

---

### Screen 5: Tab-Driven Ledger, Rates & Night Audit
**Purpose:** High-density financial tables for invoices, group accounts, nightly audits, and dynamic rate plans.

```text
+---------------------------------------------------------------------------------+
| [Sidebar] |  Billing, Rates & Night Audit                 [Export CSV] [Audit]  |
|           +---------------------------------------------------------------------+
|           |  Invoices  |  Group Accounts  |  Rate Plans  |  Night Audit         |
|           +------------+------------------+--------------+----------------------+
|           | +--------------------+ +--------------------+ +-------------------+ |
|           | | Daily Revenue      | | Pending Balance    | | ADR / RevPAR      | |
|           | | $24,850  [+8.4%]   | | $1,420   [4 accts] | | $184.00  [+3.1%]  | |
|           | +--------------------+ +--------------------+ +-------------------+ |
|           +---------------------------------------------------------------------+
|           | Guest / Account  | Room  | Category   | Status     | Amount  | More |
|           |------------------+-------+------------+------------+---------+------|
|           | Elena Rostova    | 104   | Room Chg   | [ Paid ]   | $640.00 | ...  |
|           | Marcus Moore     | 102   | Late Fee   | [ Overdue ]| $45.00  | ...  |
|           | Horizon Corp     | Group | Deposit    | [ Pending ]| $2,100  | ...  |
+---------------------------------------------------------------------------------+
```

* **Designer Notes:**
  * Active tab uses a `3px` rounded underline in `--brand-primary` gradient.
  * Table rows are `52px` tall with hover highlight `#F8FAFC`, right-aligned tabular currency amounts, and soft translucent status pills.
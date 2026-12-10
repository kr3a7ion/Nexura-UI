# Restaurant & POS implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver PRD E1:
- Orders by table, or for room service.
- A bill charged to a room lands on that guest's folio.
- Voids and comps go through approval.
- Sold drinks and bottled items come off their store.
- The department's screens are redone in the software style (PRD B), in the same pass.

**Architecture:**
- **Rules:** everything lives in one new data module, `mock/restaurant.ts`, with tests. It covers the menu, tables, orders, the kitchen tickets and closing a bill.
- **Other departments:**
  - It reaches Front Office only through `postCharge`.
  - It reaches the stores through a new `sellFromStore` in `stores.ts`.
  - It reaches approvals through `requestApproval`.
- **Screens:** they use the shared `SplitView`, `useShortcuts` and the drag pieces (`DragArea`, `DragCard`, `DropZone`) already in `ui.tsx`. No new packages.

**Tech stack:** React, Vite, Tailwind (Figma Make), vitest.

**Spec:** `docs/PRD.md`, E1, A2, A3, A4 and B1–B6.

## Global constraints

- **Money:**
  - Prices are in whole naira.
  - VAT is 7.5%, worked out once on the bill's total.
  - A bill charged to a room posts one folio line per order, in the category "Restaurant", through `postCharge`. The folio adds the tax.
- **Voids and comps (A2):**
  - A line not yet sent to the kitchen is simply removed.
  - A sent line is voided with a reason. If it is worth up to `DESK_LIMIT` (₦5,000), it goes through at the till. Above that, it waits for approval as kind "Void", department "Restaurant & POS".
  - A comp (giving a line or the whole bill away) always waits for approval, as a new kind "Comp". It needs a reason.
  - Nobody approves their own request.
- **Room charges:**
  - Only to a guest in house.
  - The server picks the room, then confirms the guest's name shown on screen.
  - Refused for a stay flagged `creditLimit`, with the message "Room 101 is over its credit limit; take payment instead". The room number in that message is the one picked.
- **Stock:**
  - A menu item may name the stock item it sells as is, with `stock: { store, sku, qty }`. Examples: bottled water, lager beer.
  - A dish without a link takes nothing. Kitchen ingredients keep moving through requests and counts. (Recipe costing is out of scope.)
  - A linked item can't be added past what the store holds. The message is "Only N left in the Bar", with the right store name.
  - Stock comes off when the bill is closed. A voided or comped line still takes its stock, because the item was served. A line removed before sending takes nothing.
- **Notices:**
  - `order.ready`: Low, to RT.
  - `restaurant.roomCharge`: Low, to FD and FIN.
- The PRD B rules hold: the frame, list and detail, the toolbar and keys, motion only on action, and the home showing the floor.
- Every PR runs tsc, vitest, the build, its journeys and the sweep (0 problems). Commits are made as kr3a7ion, and each PR is squash-merged through `gh api`.

## Review focus

1. **Charging to a room after the guest has checked out**, while the bill is still open: refused at close, and the bill stays open. → Task 1 test.
2. **Closing a bill twice** (a double click): only one folio line and one stock movement. → Task 1 test.
3. **A comp waiting for approval when the bill is closed:** closing is refused with "A comp on this bill is waiting for approval". → Task 1 test.
4. **Two orders on one table:** refused with "Table T02 already has an open bill". → Task 1 test.
5. **The same linked item added on two open bills, together over stock:** the second add is refused, because held amounts count. → Task 1 test.

---

## PR R1: the restaurant on the data (Task 1)

### Task 1: Menu, tables, orders, kitchen and closing a bill

**Files:**
- Create: `src/app/mock/restaurant.ts`
- Create: `src/app/mock/restaurant.test.ts`
- Modify:
  - `src/app/mock/stores.ts`: add `sellFromStore`, plus held-for-bills counting in `available`.
  - `src/app/mock/approvals.ts`: add the kind "Comp".
  - `src/app/mock/notify.ts`: add the two routes.

**Interfaces:**
- **Types:**
  - `type MenuItem = { id: string; name: string; cat: string; price: number; available: boolean; stock?: { store: StoreName; sku: string; qty: number } }`. Seed it from `MENU_ITEMS`, linking "Bottled Water" to MNB-001 in the Bar store, and add "Lager beer" linked to BAR-001.
  - `type Table = { id: string; seats: number; x: number; y: number }`. Seed it from `TABLE_LAYOUT`.
  - `type OrderLine = { n: number; itemId: string; qty: number; note?: string; state: "New" | "Sent" | "Ready" | "Served" | "Voided" | "Comped" | "Waiting for approval"; voidReason?: string }`
  - `type Order = { id: string; table?: string; room?: string; covers: number; openedBy: string; at: Date; lines: OrderLine[]; status: "Open" | "Paid" | "Charged to room"; method?: "Cash" | "Card" | "Transfer"; stayId?: string; closedBy?: string; closedAt?: Date; compWholeBill?: "Waiting for approval" | "Comped" }`
- **Menu and tables:**
  - `menu()`
  - `setMenuItem(by, role, id, patch: Partial<Pick<MenuItem, "price" | "available">>): string | null`. Allowed for managers, and the restaurant's leads (`leadsOf("Restaurant")`).
  - `tables()`
  - `tableState(id): "Free" | "Seated" | "Bill open"`
- **Orders:**
  - `openOrder(by, where: { table: string; covers: number } | { room: string }): Order | string`
  - `addLine(orderId, itemId, qty, by, note?): string | null`
  - `removeLine(orderId, n, by): string | null`. Only while the line is "New".
  - `sendToKitchen(orderId, by): string | null`. New lines become "Sent".
  - `kitchenTickets(): { orderId, where, line: OrderLine, item: MenuItem }[]`. These are the lines in "Sent" or "Ready".
  - `moveTicket(orderId, n, to: "Sent" | "Ready" | "Served", by): string | null`. Moving to "Ready" notifies `order.ready`.
- **Voids and comps:**
  - `voidLine(orderId, n, by, reason): "Voided" | "Asked" | string`
  - `compLine(orderId, n, by, reason): "Asked" | string`
  - `compBill(orderId, by, reason): "Asked" | string`
- **Totals:**
  - `orderTotals(orderId): { subtotal: number; vat: number; total: number }`. Voided and comped lines count zero, and so does a comped whole bill.
- **Closing a bill:**
  - `payOrder(orderId, method, by): string | null`
  - `chargeToRoom(orderId, room, confirmGuest: string, by): string | null`
  - Both of them:
    1. Refuse while any line or whole-bill comp is "Waiting for approval".
    2. Take linked stock through `sellFromStore`.
    3. Mark the order closed.
  - `chargeToRoom` also:
    - Checks that the stay is in house, that `confirmGuest` equals the stay's guest name (case ignored), and the credit-limit flag.
    - Then calls `postCharge(stay.id, "Restaurant", "<order id>, table T02" or "<order id>, room service", total, 1, by)`.
    - Notifies `restaurant.roomCharge`.
- **Reading orders:** `openOrders()` and `closedOrders(day?)`.
- **In `stores.ts`:**
  - `sellFromStore(store, sku, qty, by, ref): Movement | string`. It writes an "Issue" row with `reason: ref`.
  - `available(store, sku)` also subtracts what open bills hold, through a registered callback `setBillHolds(fn)`, so `stores.ts` does not import the restaurant.

- [ ] **Step 1: Write the failing tests.** Each test name below is followed by what it asserts.
  - `"one open bill per table"`
  - `"items not sent are removed, sent items are voided"`:
    - A void of ₦4,500 goes through at the till.
    - A void of ₦6,800 → "Asked", and the approval kind is "Void".
  - `"a comp always waits for approval and blocks closing until decided"`
  - `"charging to a room posts one folio line with the bill's total and tells the front desk"`:
    - The folio line's category is "Restaurant" and its amount is the subtotal.
    - `noticesFor("Chioma Nwosu","FD")` has `restaurant.roomCharge`.
  - `"room charge refused for a wrong name, a guest not in house, and a stay over its credit limit"`
  - `"closing twice posts once"`
  - `"bottled water comes off the bar only when the bill closes"`:
    - The open bill holds the water, so `available` drops.
    - Closing writes one Issue row.
  - `"two open bills cannot together take more than the store holds"`
  - `"kitchen ticket moves to ready and tells the restaurant"`
  - `"only a restaurant lead or manager changes a price"`
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all tests.** Expected: all pass.
- [ ] **Step 5: Commit, open PR R1, and squash-merge it.** The screens are unchanged in this PR. Its checks are tsc, vitest, the build and the sweep.

## PR R2: POS terminal and kitchen board (Task 2)

### Task 2: The till and the kitchen on the data, in the new look

**Files:**
- Create: `src/app/RestaurantScreens.tsx`, holding `PosTerminal` and `KitchenBoard`.
- Modify: `src/app/App.tsx`. Route `pos-terminal` and `kitchen-display` to the new screens. Delete the old `POSTerminal` and `KitchenDisplay` once nothing uses them.

**Layout:**
- **POS terminal:** three columns.
  - **Left (260 px):** the floor. Every table is a tile showing its seats and its state (free, seated, bill open with its total), plus a "Room service" tile.
  - **Middle:** the menu. Category tabs and a search box (`/`). Each item is a card with its name and price. A card is greyed out with "Not available" when the item is switched off or out of stock.
  - **Right (380 px):** the open bill:
    - Its lines, with their states.
    - Remove, for a new line.
    - Void and Comp, for a sent line. Each asks for a reason.
    - The totals.
    - The actions "Send to kitchen", "Take payment" (with the method) and "Charge to room". "Charge to room" picks the room, shows the guest's name, and asks the server to type it.
  - **Shortcuts:** `N` opens a bill on the selected table, and `Esc` closes dialogs.
- **Kitchen board:**
  - Three columns: New, Cooking and Ready. New is "Sent", Cooking is "Sent" once started, and Ready is "Ready".
  - Ticket cards can be dragged between columns with `DragArea`, `DragCard` and `DropZone`. Each card also has buttons ("Start", "Ready", "Served"), so a keyboard or touch screen can do without dragging.
  - A card shows the table or room, the item and quantity, the note, and its age in minutes.
  - **Simplification:** "Cooking" is kept as `startedAt?: Date` on the line. So the line state stays "Sent", and it shows as Cooking once `startedAt` is set.
- Movement: cards move only when dropped or clicked, in under 200 ms, and reduced motion is respected.

- [ ] **Step 1: Journey `/tmp/fo/pos.py`.** It runs as `biodun.adeyemi`. Each step is followed by what it checks.
  - Open T01, add Jollof Rice and Bottled Water, and send it to the kitchen → the kitchen board shows two cards under New.
  - Drag one card to Ready → it shows under Ready.
  - Back on the till, charge the bill to room 101, typing the guest name "Adaeze Okonkwo" → the toast says "Charged to room 101".
  - As `chioma.nwosu`, the folio of room 101 has a "Restaurant" line with that total.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Build the screens.**
- [ ] **Step 4: Run all the checks.** Include screenshots at 1440 px in the PR.
- [ ] **Step 5: Commit, open PR R2, and squash-merge it.**

## PR R3: home, menu, room charges and cash in the new look (Task 3)

### Task 3: The rest of the department on the data

**Files:**
- Modify:
  - `src/app/suite/home/restaurant-posHome.tsx` and `src/app/mock/restaurant-posHome.ts`. Replace the fixed figures with functions over `restaurant.ts`.
  - `src/app/App.tsx` (routes)
- Create (in `RestaurantScreens.tsx`):
  - `MenuSetup`, which replaces `MenuManagement`.
  - `RoomChargesToday`, which replaces `GuestRoomCharges`.
  - `TakingsToday`, which replaces `CashDrawerReconciliation`.

**Interfaces:**
- `restaurantToday(): { openBills: number; covers: number; takings: Record<"Cash" | "Card" | "Transfer" | "Room", number>; waitingApprovals: number; ticketsWaiting: number }`, in `mock/restaurant-posHome.ts`, with one test.
- **Home (B5):**
  - The first screenful is the floor: the same table tiles as the till, opening the till on click.
  - Beside it, one line of what needs doing: tickets waiting, approvals waiting and open bills.
  - Under it, today's takings by method.
- **Menu setup:** list and detail. The detail has price, available, and the stock link (read-only). Only leads and managers can edit.
- **Room charges today:** the closed orders charged to rooms, with room, guest, total and who charged them. List and detail.
- **Takings today:** totals by method from the closed orders, and the orders behind each.
- **Room service:** "Room Service Orders" lists the open orders with a room, using the same bill panel as the till.
- **Dining reservations** stays as it is. It is out of E1's acceptance; it gets noted.

- [ ] **Step 1: Write the failing test** `"today's takings add up by method"`.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement the screens.**
- [ ] **Step 4: Run all the checks.** The journey `/tmp/fo/rthome.py` clicks a table on the home, which opens the till on that table. Takings show the paid bill.
- [ ] **Step 5: Commit, open PR R3, and squash-merge it.** Then update `claude/nexura-phase-3-plan.md`.

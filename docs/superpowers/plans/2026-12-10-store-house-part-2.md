# Store House part 2 implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver PRD section D: requisitions, department receipts, returns and one item list for products, suppliers and purchase orders. Redo the Store House screens in the software style (PRD B2, B3, B5) in the same pass.

**Architecture:**
- Rules live in data modules with tests:
  - `mock/requisitions.ts` (new)
  - `mock/stores.ts` (permission-checked receive and return)
  - `mock/purchasing.ts` (new: suppliers and purchase orders on the shared item list)
- Stock only ever moves through the existing ledger functions (`receive`, `transfer`).
- Two shared screen pieces are added to `ui.tsx`, for every later department redo:
  - `SplitView`: a list with a detail panel beside it.
  - `useShortcuts`: the `/`, `N` and `Esc` keys.
- Anyone can ask the store house for stock from three places:
  1. The account menu.
  2. A "Store requests" screen in every department's menu, showing that department's requests.
  3. The Stores screen: "Ask the store house" on a department store, and "Ask for more" on a low-stock row, already filled in with that item.
- The Store House works the requests from its own Requests screen.

**Tech stack:** React, Vite, Tailwind (Figma Make), vitest, `ui.tsx` pieces. No new packages.

**Spec:** `docs/PRD.md`, D1–D6 and B2, B3, B5, plus baseline rules A2, A3 and A5.

## Global constraints

- Stock moves only through the ledger. A balance is never written directly. Quantities are whole numbers above zero. (stores.ts rules)
- Who can do what:
  - Only Store House staff and managers (`storeHouseStaff`) issue stock or turn a request down.
  - Only keepers of a store (`canKeep`) receive into it or return from it.
  - Nobody issues their own request.
- **D2 message:** "Only N in the store house", where N is what's available. Nothing moves if any line falls short.
- A turn-down needs a reason of at least 5 characters, and the person who asked is told it.
- **Notices** go through `notify()`:
  - `store.requested`: Low, to role `STH`.
  - `store.issued` and `store.declined`: Normal, to the person who asked.
- A purchase order whose total is over `money().supervisorLimit` waits for approval as the existing approval kind "Purchase" (A2). Receiving an order receives every line into the Store house, at the order's prices.
- Copy is in sentence case, and buttons say what they do. Motion only in answer to an action. (B4, B6)
- Every PR passes before merging:
  - `npx tsc --noEmit -p .` (only the baseline error)
  - `npx vitest run`
  - the build
  - its journeys
  - the sweep, with 0 problems
- Commits are made as kr3a7ion with no AI mention. Each PR is squash-merged through `gh api`.

## Review focus

1. **Partial issue:** a request with two lines, where only one line is in stock, must issue nothing. → Task 1 test.
2. **Double issue:** a request issued twice (double click) must move stock only once. The second call returns "This request is already issued". → Task 1 test.
3. **Asking for the Store house itself, or for a store not your department's:** refused. → Task 1 test.
4. **Receiving a purchase order twice:** refused with "This order is already received". → Task 3 test.
5. **A purchase order waiting for approval:** cannot be received until approved. → Task 3 test.

---

## PR D1: requisitions (Tasks 1–2)

### Task 1: Requisition rules

**Files:**
- Create: `src/app/mock/requisitions.ts`
- Create: `src/app/mock/requisitions.test.ts`
- Modify: `src/app/mock/notify.ts`. Add the routes `store.requested`, `store.issued` and `store.declined`.

**Interfaces:**
- Consumes:
  - from `stores.ts`: `STORE_DEPT`, `StoreName`, `Line`, `available`, `transfer`, `storeHouseStaff`, `canKeep`, `item`
  - from `staff.ts`: `staffRecord`
  - from `notify.ts`: `notify`
- Produces:
  - `type Requisition = { id: string; store: StoreName; lines: Line[]; note?: string; askedBy: string; at: Date; status: "Waiting" | "Issued" | "Turned down"; decidedBy?: string; decidedAt?: Date; reason?: string }`
  - `askForStock(by: string, role: string, store: StoreName, lines: Line[], note?: string): Requisition | string`
  - `issueRequisition(id: string, by: string, role: string): string | null`
  - `turnDownRequisition(id: string, by: string, role: string, reason: string): string | null`
  - `requisitions(filter?: { status?: Requisition["status"]; askedBy?: string }): Requisition[]`, newest first
  - `storesICanAskFor(by: string, role: string): StoreName[]`. These are the stores whose department matches the person's HR department, plus the stores they keep. The Store house is never included.

- [ ] **Step 1: Write the failing tests.** Each test name below is followed by what it asserts.
  - `"housekeeping asks and the store house issues"`:
    - Fatima Musa (HK, Housekeeping) asks for 20 toilet rolls (`STK-` toilet roll sku from the seed) for "Housekeeping supplies".
    - Halima Bako (STH) issues it.
    - The Store house drops by 20 and Housekeeping supplies rises by 20.
    - The status is "Issued".
    - Fatima's notice list has `store.issued`.
  - `"nothing issues when one line is short"`:
    - Two lines, the second more than the store house holds.
    - `issueRequisition` returns `"Only N in the store house"`, with N the available count.
    - Both stores are unchanged.
  - `"issued once only"`: a second `issueRequisition` returns `"This request is already issued"`.
  - `"turn down needs a reason and tells the asker"`:
    - `"no"` → `"Say why it is turned down"`.
    - A valid reason → status "Turned down", and the asker is notified with the reason.
  - `"only the store house issues"`: Fatima issuing → `"Only the store house issues stock"`.
  - `"nobody issues their own request"`: Halima asks for Housekeeping supplies, then issues her own request → `"Someone else must issue your own request"`.
  - `"asking for the store house or another department's store is refused"`: both → `"You can ask only for your department's stores"`.
- [ ] **Step 2: Run them.** Run `npx vitest run src/app/mock/requisitions.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Issuing checks every line with `available("Store house", sku)` first, then calls `transfer` for each line with the note `"Request <id>"`. Ids look like `RQS-0001`.
- [ ] **Step 4: Run all tests.** Expected: all pass.
- [ ] **Step 5: Commit:** `Requisitions: departments ask, the store house issues or turns down`.

### Task 2: Shared SplitView and shortcuts; the request screens

**Files:**
- Modify: `src/app/ui.tsx`. Add `SplitView` and `useShortcuts`.
- Create: `src/app/RequisitionScreens.tsx`, holding:
  - `StoreRequests`: the Store House screen.
  - `DepartmentStoreRequests`: every other department's screen.
  - `AskStoreHouseDialog`.
- Modify:
  - `src/app/App.tsx`: the route `store-requests`, and the account-menu item "Ask the store house" next to "Report an incident".
  - `src/app/suite/departments.ts`: "Requests" under Store House, and "Store requests" in the first group of every other department.
  - `src/app/StoreScreens.tsx`: "Ask the store house" for a department store, and "Ask for more" on low rows.
  - `src/app/constants.ts`: the `Screen` union.
- Create: `/tmp/fo/requests.py`, a journey.

**Interfaces:**
- `SplitView<T>({ rows, rowKey, columns, selected, onSelect, detail, toolbar, empty }: { rows: T[]; rowKey: (r: T) => string; columns: { label: string; cell: (r: T) => ReactNode }[]; selected?: string; onSelect: (key: string | undefined) => void; detail?: ReactNode; toolbar?: ReactNode; empty: string })`
  - It is a table inside a `Card`, with the toolbar on top.
  - Selecting a row opens a 400 px detail panel to the right.
  - The list keeps its scroll position when the panel opens or closes.
  - `Esc` closes the panel.
- `useShortcuts(map: Record<"/" | "n" | "Escape", () => void>)`. Keys are ignored while typing in an input.
- `StoreRequests({ add, staffName, role })`:
  - The toolbar has a search box, a status `Segmented` control ("Waiting", "Issued", "Turned down", "All"; default "Waiting") and a count.
  - The columns are Request, Store, Asked by, Lines and Status.
  - The detail panel lists each line with "In the store house: N". It has "Issue stock" as the main button and "Turn down" as the secondary one, which opens a reason field.
- `DepartmentStoreRequests({ add, staffName, role })`:
  - Lists the requests for the stores the person can ask for, newest first.
  - The columns are Request, Store, Lines, Asked by, Status and Reason.
  - The main button is "Ask the store house".
- `AskStoreHouseDialog({ onClose, add, staffName, role, store?, lines? })`:
  - `store` and `lines` fill the form in advance; "Ask for more" uses them.
  - A store picker (`storesICanAskFor`), the `LinesEditor` from StoreScreens, and a note.
  - The button is "Send request".
  - Below the form is "Your requests", the last 5 with their status.

- [ ] **Step 1: Journey `/tmp/fo/requests.py`.** Each step is followed by what it checks.
  - As `fatima.musa`, open the account menu, choose "Ask the store house", add a line, and click "Send request" → the toast says "Request sent to the store house".
  - As `fatima.musa`, open Housekeeping, then Store requests → the request shows "Waiting", with an "Ask the store house" button.
  - Sign out, then sign in as `halima.bako` → Store House, then Requests → the row shows "Waiting".
  - Click the row, then "Issue stock" → the row shows "Issued".
  - Press `/` → focus moves to the search box. Press `Esc` → the panel closes.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Build `SplitView`, `useShortcuts` and the two screens.**
- [ ] **Step 4: Run all the checks plus `requests.py`.** Expected: all pass, and the sweep reports 0 problems.
- [ ] **Step 5: Commit, open PR D1, and squash-merge it.**

## PR D2: receipts and returns by keepers only (Task 3a)

### Task 3a: Permission-checked receive and return

**Files:**
- Modify: `src/app/mock/stores.ts`
- Modify: `src/app/mock/stores.test.ts`
- Modify: `src/app/StoreScreens.tsx`

**Interfaces:**
- `Movement` gains `supplier?: string`.
- `receiveInto(by: string, role: string, store: StoreName, sku: string, qty: number, unitCost: number, supplier: string, note?: string): Movement | string`
  - Refuses with `"Only this store's keepers receive into it"` when `canKeep` fails.
  - A missing supplier gives `"Name the supplier"`.
- `returnToStoreHouse(by: string, role: string, store: StoreName, sku: string, qty: number, note?: string): string | null`
  - Refuses with `"Only this store's keepers return from it"`.
  - Refuses with `"The store house cannot return to itself"`.
- On screen:
  - The receive dialog gets a supplier picker, using `suppliers()` from Task 3b, with "Other" as a free-text option.
  - The ledger rows show the supplier.
  - When the person can't keep the store, the Receive and Return buttons are hidden, not disabled.

- [ ] **Step 1: Write the failing tests.**
  - `"a Bar keeper receives with a supplier"`:
    - Name a keeper for the Bar with `setKeepers`, then receive 12 → the Bar rises by 12.
    - The ledger row has the supplier and the keeper.
  - `"a non-keeper cannot receive or return"`: Amaka Osei (HK, not a keeper) on Housekeeping supplies → the two refusal messages.
  - `"returns move one line each way"`: return 5 Linen items → Linen −5, Store house +5, with two ledger rows.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The receive and return dialogs in `StoreScreens.tsx` call the new functions. The existing `receive` and `transfer` stay as the ledger primitives.
- [ ] **Step 4: Run all the checks.** Expected: all pass.
- [ ] **Step 5: Commit, open PR D2, and squash-merge it.**

## PR D3: one item list for purchasing (Task 3b)

### Task 3b: Suppliers and purchase orders on the shared items

**Files:**
- Create: `src/app/mock/purchasing.ts`
- Create: `src/app/mock/purchasing.test.ts`
- Modify: `src/app/InventoryProcurementScreens.tsx`
  - `ProductsScreen` reads `items()` and `onHand` per store.
  - `SuppliersScreen` reads `suppliers()`.
  - `PurchaseOrders` reads and writes through `purchasing.ts`.
  - Drop their use of `PRODUCTS_DATA`, `SUPPLIERS_DATA` and `PO_DATA`. Delete those constants only if nothing else imports them (grep first).

**Interfaces:**
- `type Supplier = { id: string; name: string; phone: string; items: string[] }`. Seed it from `SUPPLIERS_DATA`.
- `suppliers(): Supplier[]`
- `addSupplier(by: string, role: string, s: Omit<Supplier, "id">): Supplier | string`. Store house staff only.
- `type PurchaseOrder = { id: string; supplier: string; lines: { sku: string; qty: number; unitCost: number }[]; total: number; status: "Waiting for approval" | "Ordered" | "Received" | "Declined"; raisedBy: string; at: Date; receivedBy?: string }`
- `raisePO(by: string, role: string, supplier: string, lines: PurchaseOrder["lines"]): PurchaseOrder | string`
  - It is "Ordered" when `total <= money().supervisorLimit`.
  - Otherwise it is "Waiting for approval", through `requestApproval({ kind: "Purchase", dept: "Store House", ... apply })`.
- `receivePO(id: string, by: string, role: string): string | null`
  - Receives every line into the Store house with `receive(..., ref: id)`.
  - It refuses for a status other than "Ordered", with `"This order is already received"` or `"This order is waiting for approval"`.
- `purchaseOrders(): PurchaseOrder[]`

- [ ] **Step 1: Write the failing tests.**
  - `"an item added in setup can be ordered"`: `addItem(...)`, then `raisePO` with its sku succeeds.
  - `"small order is ordered and receiving raises the store house"`.
  - `"large order waits for approval and cannot be received until approved"`: approve it through `decide` from approvals, then it can be received.
  - `"received twice refused"`.
  - `"only the store house raises orders"`: Fatima → `"Only the store house raises purchase orders"`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement, and move the three screens onto it.** Purchase Orders uses `SplitView`, with the order's lines in the detail panel and "Receive into the store house" as its main button.
- [ ] **Step 4: Run all the checks, plus journey `/tmp/fo/po.py`.** The journey raises a small order, receives it, and the Stores screen then shows the higher count.
- [ ] **Step 5: Commit, open PR D3, and squash-merge it.**

## PR D4: Store House home and stores in the software style (Task 4)

### Task 4: Home shows stock by store; Stores becomes a split view

**Files:**
- Modify: `src/app/suite/home/inventoryHome.tsx`
- Modify: `src/app/mock/inventoryHome.ts`. Replace the fixed `INVENTORY_KPIS`, `REORDER_SUGGESTIONS` and `INVENTORY_EXCEPTIONS` with functions that read the data.
- Modify: `src/app/StoreScreens.tsx`

**Interfaces:**
- `storeSummary(): { store: StoreName; dept: string; items: number; low: number; waitingRequests: number; value: number }[]`, in `mock/inventoryHome.ts`.
- **Home (B5):** the first screenful is a table of every store with these columns: Store, Department, Items, Low, Waiting requests and Stock value.
  - Clicking a row opens Stores on that store.
  - Above it, one line names what needs doing: "N requests waiting, M items to reorder".
  - There are no generic stat cards.
- **Stores:**
  - The store picker becomes a left list of stores, with each store's low count.
  - The item table stays.
  - Clicking an item opens its detail panel: the shelf, the reorder level, the balance in every store, and its last 10 movements.
  - Built with `SplitView`.

- [ ] **Step 1: Write the failing test** in `stores.test.ts`: `"store summary counts low items and waiting requests"`.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement the screens.**
- [ ] **Step 4: Run all the checks.** Take before and after screenshots at 1440 px for the PR. Expected: all pass, and the sweep reports 0 problems.
- [ ] **Step 5: Commit, open PR D4, and squash-merge it.** Then update `claude/nexura-phase-3-plan.md`.

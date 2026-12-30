// Purchasing on the shared item list (PRD D5): the store house's suppliers and purchase orders. An order is for items
// on the one item list; receiving it receives every line into the store house at the order's prices. An order over the
// supervisor's limit waits for approval first, as every other purchase does.
import { keep } from "../saved";
import { SUPPLIERS_DATA, EMPTY_HOTEL, sample } from "../constants";
import { item, receive, registerItemUse, storeHouseStaff } from "./stores";
import { approvable, requestApproval, type Approval } from "./approvals";
import { money } from "./setup";
import { now } from "./maintenance";

export type Supplier = { id: string; name: string; contact: string; phone: string; cat: string; terms: string };
const SUPPLIERS: Supplier[] = sample(SUPPLIERS_DATA.map(s => ({ id: s.id, name: s.company, contact: s.contact, phone: s.phone, cat: s.cat, terms: s.terms })));
export const suppliers = () => SUPPLIERS;

export function addSupplier(by: string, role: string, s: Omit<Supplier, "id">): Supplier | string {
  if (!storeHouseStaff(by, role)) return "Only the store house adds suppliers";
  const name = s.name.trim();
  if (!name) return "Enter the supplier's name";
  if (SUPPLIERS.some(x => x.name.toLowerCase() === name.toLowerCase())) return "That supplier is already on the list";
  const created = { ...s, name, id: `SUP-${String(SUPPLIERS.length + 1).padStart(3, "0")}` };
  SUPPLIERS.push(created);
  return created;
}

export type POLine = { sku: string; qty: number; unitCost: number };
export type POStatus = "Waiting for approval" | "Ordered" | "Received" | "Declined";
export type PurchaseOrder = { id: string; supplier: string; lines: POLine[]; total: number; raisedBy: string; at: Date; receivedBy?: string; receivedAt?: Date; status: POStatus };
type Stored = Omit<PurchaseOrder, "status"> & { state: "Waiting" | "Ordered" | "Received"; approval?: Approval };

const LIST: Stored[] = [];
let seq = EMPTY_HOTEL ? 1 : 43;
// A declined approval leaves the order declined; the approvals queue keeps who declined it and why.
const status = (p: Stored): POStatus => p.state === "Waiting" ? (p.approval?.status === "Declined" ? "Declined" : "Waiting for approval") : p.state;
const view = (p: Stored): PurchaseOrder => { const { state: _s, approval: _a, ...rest } = p; return { ...rest, status: status(p) }; };
export const purchaseOrders = (): PurchaseOrder[] => LIST.slice().reverse().map(view);

const orderIt = approvable("store.order", (_, id: string) => { const p = LIST.find(x => x.id === id); if (p?.state !== "Waiting") return false; p.state = "Ordered"; return true; });

export function raisePO(by: string, role: string, supplier: string, lines: POLine[]): PurchaseOrder | string {
  if (!storeHouseStaff(by, role)) return "Only the store house raises purchase orders";
  if (!SUPPLIERS.some(s => s.name === supplier)) return "Choose a supplier from the list";
  if (lines.length === 0) return "Add at least one item";
  if (lines.some(l => !item(l.sku))) return "Choose an item for every line";
  if (lines.some(l => !Number.isInteger(l.qty) || l.qty <= 0 || !(l.unitCost > 0))) return "Enter how many of each item and what each costs";
  const total = lines.reduce((n, l) => n + l.qty * l.unitCost, 0);
  const p: Stored = { id: `PO-${String(++seq).padStart(4, "0")}`, supplier, lines: lines.map(l => ({ ...l })), total, raisedBy: by, at: now(), state: "Ordered" };
  const limit = money().supervisorLimit;
  if (total > limit) {
    p.state = "Waiting";
    p.approval = requestApproval({ kind: "Purchase", dept: "Store House", ref: p.id, title: `${p.id} from ${supplier}`, detail: `₦${total.toLocaleString()} for ${lines.length} ${lines.length === 1 ? "item" : "items"}`,
      reason: `Over the limit of ₦${limit.toLocaleString()}`, requestedBy: by, change: orderIt(p.id) });
  }
  LIST.push(p);
  return view(p);
}

registerItemUse(sku => { const p = LIST.find(x => x.state !== "Received" && status(x) !== "Declined" && x.lines.some(l => l.sku === sku)); return p ? `on ${p.id}` : null; });

/** `at` is when the delivery came in; the demo uses it to place past deliveries. */
export function receivePO(id: string, by: string, role: string, at: Date = now()): string | null {
  const p = LIST.find(x => x.id === id);
  if (!p) return "There is no such order";
  if (!storeHouseStaff(by, role)) return "Only the store house receives orders";
  const s = status(p);
  if (s === "Received") return "This order is already received";
  if (s === "Waiting for approval") return "This order is waiting for approval";
  if (s === "Declined") return "This order was declined";
  if (p.lines.some(l => !item(l.sku))) return "An item on this order is no longer in the store; cancel the order";
  for (const l of p.lines) { const r = receive("Store house", l.sku, l.qty, l.unitCost, by, p.id); if (typeof r === "string") return r; r.supplier = p.supplier; }
  Object.assign(p, { state: "Received", receivedBy: by, receivedAt: at });
  return null;
}

keep("purchasing", { SUPPLIERS, LIST, get seq() { return seq; }, set seq(v) { seq = v; } });

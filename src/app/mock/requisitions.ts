// Requisitions: a department asks the store house for items for one of its own stores; the store house issues them
// (stock moves from the store house to that store on the ledger) or turns the request down with a reason. Either way the
// asker is told. A request issues whole or not at all, and only once.
import { keep } from "../saved";
import { STORES, STORE_DEPT, type Line, type StoreName, available, canKeep, item, storeHouseStaff, transfer, registerItemUse } from "./stores";
import { staffRecord } from "./staff";
import { notify } from "./notify";
import { now } from "./maintenance";
import { EMPTY_HOTEL } from "../constants";

export type Requisition = {
  id: string; store: StoreName; lines: Line[]; note?: string; askedBy: string; at: Date;
  status: "Waiting" | "Issued" | "Turned down"; decidedBy?: string; decidedAt?: Date; reason?: string;
};

const LIST: Requisition[] = [];
let seq = 0;
const whole = (q: number) => Number.isInteger(q) && q > 0;
const label = (l: Line) => `${l.qty} × ${item(l.sku)?.name ?? l.sku}`;

/** The stores a person may ask for: their department's stores and any store they keep, never the store house itself. */
export const storesICanAskFor = (by: string, role: string): StoreName[] => {
  const dept = staffRecord(by)?.dept;
  return STORES.filter(s => s !== "Store house" && (STORE_DEPT[s] === dept || canKeep(by, role, s)));
};

export const requisitions = (filter: { status?: Requisition["status"]; askedBy?: string; stores?: StoreName[] } = {}) =>
  LIST.filter(r => (!filter.status || r.status === filter.status) && (!filter.askedBy || r.askedBy === filter.askedBy) && (!filter.stores || filter.stores.includes(r.store))).slice().reverse();

export function askForStock(by: string, role: string, store: StoreName, lines: Line[], note?: string): Requisition | string {
  if (!storesICanAskFor(by, role).includes(store)) return "You can ask only for your department's stores";
  if (lines.length === 0) return "Add at least one item";
  if (lines.some(l => !item(l.sku))) return "Choose an item for every line";
  if (lines.some(l => !whole(l.qty))) return "Enter how many of each item";
  // The same item twice becomes one line, so the store house checks and issues the whole amount at once.
  const merged = [...lines.reduce((m, l) => m.set(l.sku, (m.get(l.sku) ?? 0) + l.qty), new Map<string, number>())].map(([sku, qty]) => ({ sku, qty }));
  const r: Requisition = { id: `RQS-${String(++seq).padStart(4, "0")}`, store, lines: merged, note: note?.trim() || undefined, askedBy: by, at: now(), status: "Waiting" };
  LIST.push(r);
  notify("store.requested", { title: `${store} asks for ${merged.length} ${merged.length === 1 ? "item" : "items"}`, body: `${r.id} from ${by}: ${merged.map(label).join(", ")}.`, by, link: { screen: "store-requests", label: "Requests" } });
  return r;
}

const decidable = (id: string, by: string, role: string): Requisition | string => {
  const r = LIST.find(x => x.id === id);
  if (!r) return "There is no such request";
  if (r.status !== "Waiting") return `This request is already ${r.status.toLowerCase()}`;
  if (!storeHouseStaff(by, role)) return "Only the store house issues stock";
  if (r.askedBy === by) return "Someone else must issue your own request";
  return r;
};

export function issueRequisition(id: string, by: string, role: string): string | null {
  const r = decidable(id, by, role); if (typeof r === "string") return r;
  // Check every line before moving any, so a short line leaves both stores as they were.
  for (const l of r.lines) { const free = available("Store house", l.sku); if (l.qty > free) return `Only ${free} ${item(l.sku)!.name} in the store house`; }
  for (const l of r.lines) { const err = transfer("Store house", r.store, l.sku, l.qty, by, `Request ${r.id}`); if (err) return err; }
  Object.assign(r, { status: "Issued", decidedBy: by, decidedAt: now() });
  notify("store.issued", { title: `${r.id} issued to ${r.store}`, body: r.lines.map(label).join(", "), people: [r.askedBy], by });
  return null;
}

export function turnDownRequisition(id: string, by: string, role: string, reason: string): string | null {
  const r = decidable(id, by, role); if (typeof r === "string") return r === "Only the store house issues stock" ? "Only the store house turns requests down" : r;
  if (reason.trim().length < 5) return "Say why it is turned down";
  Object.assign(r, { status: "Turned down", decidedBy: by, decidedAt: now(), reason: reason.trim() });
  notify("store.declined", { title: `${r.id} turned down`, body: `${by}: ${r.reason}`, people: [r.askedBy], by });
  return null;
}

registerItemUse(sku => { const r = LIST.find(x => x.status === "Waiting" && x.lines.some(l => l.sku === sku)); return r ? `on request ${r.id}` : null; });

// Demo: one request waiting on the store house.
if (!EMPTY_HOTEL) askForStock("Amaka Osei", "HK", "Housekeeping supplies", [{ sku: "AMN-001", qty: 60 }, { sku: "AMN-002", qty: 60 }], "Weekend arrivals");

keep("requisitions", { LIST, get seq() { return seq; }, set seq(v) { seq = v; } });

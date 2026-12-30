// Restaurant & POS on the data (PRD E1). A bill is opened on a table or for room service; items are sent to the kitchen
// as tickets; the bill closes by payment or by a charge to a guest's room, which lands on their folio as one line.
// Voids above the desk limit and every comp wait for approval. Items sold as they are (drinks, bottled water) come off
// their store when the bill closes, and an open bill holds them so two bills never promise the same bottle.
import { keep } from "../saved";
import { vatOf, withVat } from "./tax";
import { MENU_ITEMS, TABLE_LAYOUT, sample } from "../constants";
import { STAYS, DESK_LIMIT, postCharge } from "./frontOffice";
import { item, onHand, registerItemUse, sellFromStore, setBillHolds, available, type StoreName } from "./stores";
import { approvable, requestApproval, type Approval } from "./approvals";
import { leadsOf } from "./staff";
import { notify } from "./notify";
import { now } from "./maintenance";
import { dayNo } from "./day";

export type MenuItem = { id: string; name: string; cat: string; price: number; available: boolean; stock?: { store: StoreName; sku: string; qty: number }; needs?: { store: StoreName; sku: string; qty: number } };
export type Table = { id: string; seats: number; x: number; y: number };
export type LineState = "New" | "Sent" | "Ready" | "Served" | "Voided" | "Comped";
export type OrderLine = { n: number; itemId: string; qty: number; price: number; note?: string; state: LineState; sentAt?: Date; startedAt?: Date; reason?: string; pending?: Approval };
export type PayMethod = "Cash" | "Card" | "Transfer";
export type Order = {
  id: string; table?: string; room?: string; covers: number; openedBy: string; at: Date; lines: OrderLine[];
  status: "Open" | "Paid" | "Charged to room"; method?: PayMethod; amount?: number; vat?: number; day?: number; stayId?: string; guest?: string; closedBy?: string; closedAt?: Date;
  compBill?: { reason: string; approval: Approval; done: boolean };
};

const LINKS: Record<string, MenuItem["stock"]> = sample({ "Bottled Water": { store: "Bar", sku: "MNB-001", qty: 1 } });
// H9 (guide v2.1, 4): each cooked dish's key ingredient in the Kitchen store. Only checked, not taken off per plate:
// the kitchen draws ingredients from the store in bulk. When the store has none left, the dish is "86'd" on the till.
const NEEDS: Record<string, MenuItem["stock"]> = sample({
  "Spring Rolls (6pc)": { store: "Kitchen", sku: "KIT-003", qty: 1 },
});
const MENU: MenuItem[] = sample([
  ...MENU_ITEMS.map(m => ({ id: `M${String(m.id).padStart(2, "0")}`, name: m.name, cat: m.cat, price: m.price, available: m.avail, stock: LINKS[m.name], needs: NEEDS[m.name] })),
  { id: "M13", name: "Lager beer", cat: "Drinks", price: 1800, available: true, stock: { store: "Bar", sku: "BAR-001", qty: 1 } },
]);
const TABLES: Table[] = sample(TABLE_LAYOUT.map(t => ({ id: t.id, seats: t.seats, x: t.col, y: t.row })));
const ORDERS: Order[] = [];
export const orderById = (id: string) => ORDERS.find(o => o.id === id);
let seq = 0;

export const menu = () => MENU;
/** Why a dish can't be sold right now because its store has run out ("86'd"), or undefined when it can. */
export type OutOfStock = { item: MenuItem; store: StoreName; sku: string; ingredient: string; left: number };
export const outOfStock = (m: MenuItem): OutOfStock | undefined => {
  const need = m.stock ?? m.needs; if (!need) return undefined;
  const left = available(need.store, need.sku);
  return left < need.qty ? { item: m, store: need.store, sku: need.sku, ingredient: item(need.sku)?.name ?? need.sku, left } : undefined;
};
/** Dishes switched on but out of stock right now. */
export const eightySixed = () => MENU.filter(m => m.available).map(outOfStock).filter((x): x is OutOfStock => !!x);
export const menuItem = (id: string) => MENU.find(m => m.id === id);
export const tables = () => TABLES;
export const order = (id: string) => ORDERS.find(o => o.id === id);
export const openOrders = () => ORDERS.filter(o => o.status === "Open");
export const closedOrders = () => ORDERS.filter(o => o.status !== "Open");
export const where = (o: Order) => o.table ? `table ${o.table}` : `room service, room ${o.room}`;
export const tableState = (id: string): "Free" | "Bill open" => openOrders().some(o => o.table === id) ? "Bill open" : "Free";
export const orderOnTable = (id: string) => openOrders().find(o => o.table === id);

// What open bills will take from each store when they close.
setBillHolds((store, sku) => openOrders().reduce((n, o) => n + o.lines.reduce((m, l) => {
  const s = menuItem(l.itemId)?.stock; return s && s.store === store && s.sku === sku ? m + l.qty * s.qty : m; }, 0), 0));

registerItemUse(sku => { const m = MENU.find(x => x.stock?.sku === sku || x.needs?.sku === sku); return m ? `${m.stock?.sku === sku ? "sold" : "needed"} on the menu for ${m.name}` : null; });

const isLead = (by: string, role: string) => role === "MGT" || leadsOf("Restaurant").includes(by);
/** Who may change prices and switch dishes on or off: the restaurant's supervisors and managers. */
export const canChangeMenu = isLead;

export function setMenuItem(by: string, role: string, id: string, patch: Partial<Pick<MenuItem, "price" | "available">>): string | null {
  if (!isLead(by, role)) return "Only the restaurant's supervisors and managers change the menu";
  const m = menuItem(id); if (!m) return "There is no such item";
  if (patch.price != null && !(Number.isInteger(patch.price) && patch.price > 0)) return "Set a price in whole naira, above zero";
  Object.assign(m, patch); return null;
}

/** Reads a typed price: "1,500" and "1500.00" are both 1500. NaN when it is not a whole naira amount above zero. */
export const readPrice = (typed: string) => /^\s*[\d,]+(\.0{1,2})?\s*$/.test(typed) ? Number(typed.replace(/,/g, "")) || NaN : NaN;

/** Adds a dish or drink to the menu. Something sold as it is (a bottle, a can) comes off its store. */
export function addMenuItem(by: string, role: string, x: { name: string; cat: string; price: number; stock?: { store: StoreName; sku: string } }): string | null {
  if (!isLead(by, role)) return "Only the restaurant's supervisors and managers change the menu";
  const name = x.name.trim(), cat = x.cat.trim();
  if (!name) return "Name the dish or drink";
  if (MENU.some(m => m.name.toLowerCase() === name.toLowerCase())) return `${name} is already on the menu`;
  if (!cat) return "Choose or type a category";
  if (!(Number.isInteger(x.price) && x.price > 0)) return "Set a price in whole naira, above zero";
  const last = Math.max(0, ...MENU.map(m => Number(m.id.slice(1))));
  MENU.push({ id: `M${String(last + 1).padStart(2, "0")}`, name, cat, price: x.price, available: true, stock: x.stock && { ...x.stock, qty: 1 } });
  return null;
}

/** Adds a table to the floor, in the first free place of the four-across plan. */
export function addTable(by: string, role: string, id: string, seats: number): string | null {
  if (!isLead(by, role)) return "Only the restaurant's supervisors and managers change the tables";
  const name = id.trim().toUpperCase();
  if (!name) return "Give the table a number";
  if (TABLES.some(t => t.id === name)) return `Table ${name} is already on the floor`;
  if (!(Number.isInteger(seats) && seats > 0)) return "Enter how many it seats";
  // The plan keeps a gap between tables: columns 1, 3, 5, 7 and the same for rows.
  for (let y = 1; ; y += 2) for (let x = 1; x <= 7; x += 2) if (!TABLES.some(t => t.x === x && t.y === y)) { TABLES.push({ id: name, seats, x, y }); return null; }
}

export function openOrder(by: string, at: { table: string; covers: number } | { room: string }): Order | string {
  if ("table" in at) {
    if (!TABLES.some(t => t.id === at.table)) return `There is no table ${at.table}`;
    if (orderOnTable(at.table)) return `Table ${at.table} already has an open bill`;
    if (!(Number.isInteger(at.covers) && at.covers > 0)) return "Enter how many guests";
  } else if (!STAYS.some(s => s.room === at.room)) return `Nobody is staying in room ${at.room}`;
  const o: Order = { id: `ORD-${String(++seq).padStart(4, "0")}`, ...("table" in at ? { table: at.table, covers: at.covers } : { room: at.room, covers: 1 }), openedBy: by, at: now(), lines: [], status: "Open" };
  ORDERS.push(o); return o;
}

const openOne = (id: string): Order | string => { const o = order(id); if (!o) return "There is no such bill"; return o.status === "Open" ? o : "This bill is already closed"; };
const lineOf = (o: Order, n: number) => o.lines.find(l => l.n === n);

export function addLine(orderId: string, itemId: string, qty: number, by: string, note?: string): string | null {
  const o = openOne(orderId); if (typeof o === "string") return o;
  const m = menuItem(itemId); if (!m) return "Choose an item";
  if (!m.available) return `${m.name} is not available`;
  if (!(Number.isInteger(qty) && qty > 0)) return "Enter how many";
  if (o.compBill && o.compBill.approval.status !== "Declined") return GIVEN_FREE;
  if (m.stock) { const free = available(m.stock.store, m.stock.sku); if (qty * m.stock.qty > free) return `Only ${Math.floor(free / m.stock.qty)} left in the ${m.stock.store}`; }
  else { const out = outOfStock(m); if (out) return `${m.name} is 86'd: the ${out.store} store has no ${out.ingredient.toLowerCase()} left`; }
  // Tapping an item again adds to its line while it is still new, so a void is judged on the whole amount.
  const same = !note?.trim() && o.lines.find(l => l.itemId === itemId && l.state === "New" && !l.note);
  if (same) { same.qty += qty; return null; }
  o.lines.push({ n: (o.lines.at(-1)?.n ?? 0) + 1, itemId, qty, price: m.price, note: note?.trim() || undefined, state: "New" });
  return null;
}

export function removeLine(orderId: string, n: number, _by: string): string | null {
  const o = openOne(orderId); if (typeof o === "string") return o;
  const l = lineOf(o, n); if (!l) return "There is no such item on the bill";
  if (l.state !== "New") return "This item is with the kitchen; void it instead";
  o.lines.splice(o.lines.indexOf(l), 1); return null;
}

/** Change how many of an item not yet sent; 0 removes it. More is checked against the store like a new line. */
export function setLineQty(orderId: string, n: number, qty: number, by: string): string | null {
  const o = openOne(orderId); if (typeof o === "string") return o;
  const l = lineOf(o, n); if (!l) return "There is no such item on the bill";
  if (l.state !== "New") return "This item is with the kitchen; void it instead";
  if (qty === 0) return removeLine(orderId, n, by);
  if (qty > l.qty && o.compBill && o.compBill.approval.status !== "Declined") return GIVEN_FREE;
  if (!(Number.isInteger(qty) && qty > 0)) return "Enter how many";
  const s = menuItem(l.itemId)?.stock;
  if (s && qty > l.qty) { const free = available(s.store, s.sku); if ((qty - l.qty) * s.qty > free) return `Only ${Math.floor(free / s.qty) + l.qty} left in the ${s.store}`; }
  l.qty = qty; return null;
}

export function sendToKitchen(orderId: string, _by: string): string | null {
  const o = openOne(orderId); if (typeof o === "string") return o;
  const fresh = o.lines.filter(l => l.state === "New");
  if (!fresh.length) return "Nothing new to send";
  const at = now();
  fresh.forEach(l => { l.state = "Sent"; l.sentAt = at; }); return null;
}

export type Ticket = { orderId: string; where: string; line: OrderLine; item: MenuItem; at: Date };
export const kitchenTickets = (): Ticket[] => ORDERS.flatMap(o => o.lines.filter(l => l.state === "Sent" || l.state === "Ready").map(l => ({ orderId: o.id, where: where(o), line: l, item: menuItem(l.itemId)!, at: l.sentAt ?? o.at })));

/** Kitchen board moves: New (sent, not started), Cooking (started), Ready, Served. */
export function moveTicket(orderId: string, n: number, to: "New" | "Cooking" | "Ready" | "Served", by: string): string | null {
  const o = order(orderId); const l = o && lineOf(o, n);
  if (!o || !l || (l.state !== "Sent" && l.state !== "Ready")) return "This ticket is no longer in the kitchen";
  if (to === "New") Object.assign(l, { state: "Sent", startedAt: undefined });
  else if (to === "Cooking") Object.assign(l, { state: "Sent", startedAt: l.startedAt ?? now() });
  else if (to === "Ready") { if (l.state !== "Ready") notify("order.ready", { title: `Ready for ${where(o)}`, body: `${l.qty} × ${menuItem(l.itemId)!.name}`, by }); l.state = "Ready"; }
  else l.state = "Served";
  return null;
}

const lineValue = (l: OrderLine) => withVat(l.qty * l.price);
const GIVEN_FREE = "This bill is being given free; open a new bill for anything else";
const sentLine = (orderId: string, n: number, reason: string, why: string): { o: Order; l: OrderLine } | string => {
  const o = openOne(orderId); if (typeof o === "string") return o;
  const l = lineOf(o, n); if (!l) return "There is no such item on the bill";
  if (l.state === "New") return "This item is not with the kitchen yet; remove it instead";
  if (l.state === "Voided" || l.state === "Comped") return `This item is already ${l.state.toLowerCase()}`;
  if (l.pending?.status === "Waiting") return "This item is already waiting for approval";
  if (reason.trim().length < 3) return why;
  return { o, l };
};

// What an approver's yes does to an open bill.
const endLine = (state: "Voided" | "Comped") => (_: string, orderId: string, n: number, reason: string) => {
  const o = openOne(orderId), l = typeof o === "string" ? undefined : lineOf(o, n);
  if (!l || l.state === "Voided" || l.state === "Comped") return false;
  Object.assign(l, { state, reason }); return true;
};
const voidIt = approvable("restaurant.void", endLine("Voided")), compIt = approvable("restaurant.comp", endLine("Comped"));
const compAll = approvable("restaurant.comp-bill", (_, orderId: string) => {
  const o = order(orderId); if (o?.status !== "Open" || !o.compBill) return false;
  o.compBill.done = true; return true;
});

export function voidLine(orderId: string, n: number, by: string, reason: string): "Voided" | "Asked" | string {
  const r = sentLine(orderId, n, reason, "Say why the item is voided"); if (typeof r === "string") return r;
  const { o, l } = r, name = menuItem(l.itemId)!.name;
  // Voids on one bill add up, so a large void is not split into small ones under the limit.
  const voided = o.lines.filter(x => x.state === "Voided").reduce((t, x) => t + lineValue(x), 0);
  if (voided + lineValue(l) <= DESK_LIMIT) { Object.assign(l, { state: "Voided", reason: reason.trim() }); return "Voided"; }
  l.pending = requestApproval({ kind: "Void", dept: "Restaurant & POS", ref: `${o.id}/${n}`, title: `${l.qty} × ${name}, ${where(o)}`, detail: `₦${lineValue(l).toLocaleString()} off the bill`,
    reason: reason.trim(), requestedBy: by, change: voidIt(o.id, n, reason.trim()) });
  return "Asked";
}

export function compLine(orderId: string, n: number, by: string, reason: string): "Asked" | string {
  const r = sentLine(orderId, n, reason, "Say why it is given free"); if (typeof r === "string") return r;
  const { o, l } = r, name = menuItem(l.itemId)!.name;
  l.pending = requestApproval({ kind: "Comp", dept: "Restaurant & POS", ref: `${o.id}/${n}`, title: `${l.qty} × ${name} free, ${where(o)}`, detail: `₦${lineValue(l).toLocaleString()} given away`,
    reason: reason.trim(), requestedBy: by, change: compIt(o.id, n, reason.trim()) });
  return "Asked";
}

export function compBill(orderId: string, by: string, reason: string): "Asked" | string {
  const o = openOne(orderId); if (typeof o === "string") return o;
  if (o.compBill && o.compBill.approval.status !== "Declined") return o.compBill.done ? "This bill is already given free" : "This bill is already waiting for approval";
  if (reason.trim().length < 3) return "Say why it is given free";
  const c = { reason: reason.trim(), done: false } as NonNullable<Order["compBill"]>;
  c.approval = requestApproval({ kind: "Comp", dept: "Restaurant & POS", ref: `${o.id}/bill`, title: `Whole bill free, ${where(o)}`, detail: `₦${orderTotals(o.id).total.toLocaleString()} given away`,
    reason: c.reason, requestedBy: by, change: compAll(o.id) });
  o.compBill = c; return "Asked";
}

export function orderTotals(orderId: string) {
  const o = order(orderId); if (!o || o.compBill?.done) return { subtotal: 0, vat: 0, total: 0 };
  const subtotal = o.lines.filter(l => l.state !== "Voided" && l.state !== "Comped").reduce((n, l) => n + l.qty * l.price, 0);
  const vat = vatOf(subtotal);
  return { subtotal, vat, total: subtotal + vat };
}

export const waitingApproval = (o: Order) => o.lines.some(l => l.pending?.status === "Waiting") || o.compBill?.approval.status === "Waiting";

// Closing: nothing waiting, then the stock the bill held comes off its stores, then the bill is marked closed.
const close = (o: Order, by: string, patch: Partial<Order>): string | null => {
  const take = new Map<string, { store: StoreName; sku: string; qty: number }>();
  for (const l of o.lines) { const s = menuItem(l.itemId)?.stock; if (!s) continue; const k = `${s.store}|${s.sku}`; const t = take.get(k) ?? { store: s.store, sku: s.sku, qty: 0 }; t.qty += l.qty * s.qty; take.set(k, t); }
  // Check every store first, so a shortfall leaves the bill open and nothing sold.
  for (const t of take.values()) if (t.qty > onHand(t.store, t.sku)) return `The ${t.store} has only ${onHand(t.store, t.sku)} ${item(t.sku)?.unit ?? ""} of ${item(t.sku)?.name ?? t.sku}; count the store`;
  const { total: amount, vat } = orderTotals(o.id);
  o.status = patch.status!; // releases the bill's holds before selling
  for (const t of take.values()) sellFromStore(t.store, t.sku, t.qty, by, o.id);
  Object.assign(o, patch, { amount, vat, day: dayNo(), closedBy: by, closedAt: now() });
  return null;
};

export function payOrder(orderId: string, method: PayMethod, by: string): string | null {
  const o = openOne(orderId); if (typeof o === "string") return o;
  if (waitingApproval(o)) return "A comp on this bill is waiting for approval";
  if (!o.lines.length) return "The bill is empty";
  return close(o, by, { status: "Paid", method });
}

/** The dishes on an order in words, as the guest reads them on the bill. */
export const orderLines = (o: Order) => o.lines.filter(l => l.state !== "Voided" && l.state !== "Comped").map(l => `${l.qty} × ${menuItem(l.itemId)?.name ?? "item"}`).join(", ");

export function chargeToRoom(orderId: string, room: string, confirmGuest: string, by: string): string | null {
  const o = openOne(orderId); if (typeof o === "string") return o;
  if (waitingApproval(o)) return "A comp on this bill is waiting for approval";
  if (!o.lines.length) return "The bill is empty";
  if (o.room && room.trim() !== o.room) return `This bill is for room ${o.room}`;
  const stay = STAYS.find(s => s.room === room.trim());
  if (!stay) return `Nobody is staying in room ${room.trim()}`;
  if (stay.guest.trim().toLowerCase() !== confirmGuest.trim().toLowerCase()) return `The name does not match the guest in room ${stay.room}`;
  if (stay.creditLimit) return `Room ${stay.room} is over its credit limit; take payment instead`;
  const { subtotal, total } = orderTotals(o.id);
  const err = close(o, by, { status: "Charged to room", stayId: stay.id, guest: stay.guest });
  if (err) return err;
  if (subtotal > 0) postCharge(stay.id, "Restaurant", `${o.id}, ${o.table ? `table ${o.table}` : "room service"}: ${orderLines(o)}`, subtotal, 1, by);
  notify("restaurant.roomCharge", { title: `₦${total.toLocaleString()} charged to room ${stay.room}`, body: `${o.id} for ${stay.guest}, ${where(o)}.`, by });
  return null;
}

// Demo: a lunch service under way. Each bill is opened `ago` minutes before the hotel clock, then sent to the kitchen
// and moved along the board as far as `stage` says, so the floor, the kitchen and the home all have something to show.
type Stage = "not sent" | "sent" | "cooking" | "ready";
const BIODUN = "Biodun Adeyemi";
const seat = (at: { table: string; covers: number } | { room: string }, lines: [string, number][], stage: Stage | "paid", ago: number, method: PayMethod = "Card") => {
  const o = openOrder(BIODUN, at); if (typeof o === "string") return;
  lines.forEach(([name, qty]) => addLine(o.id, MENU.find(m => m.name === name)!.id, qty, BIODUN));
  const opened = new Date(now().getTime() - ago * 60000);
  o.at = opened;
  if (stage === "paid") { o.lines.forEach(l => { l.state = "Served"; }); payOrder(o.id, method, BIODUN); return; }
  if (stage === "not sent") return;
  sendToKitchen(o.id, BIODUN);
  o.lines.forEach(l => {
    l.sentAt = new Date(opened.getTime() + 3 * 60000);
    if (stage !== "sent") moveTicket(o.id, l.n, stage === "ready" ? "Ready" : "Cooking", BIODUN);
  });
};
export const seedDemoBills = () => {
  seat({ table: "T05", covers: 2 }, [["Jollof Rice + Chicken", 2], ["Zobo", 2]], "paid", 95, "Cash");
  seat({ table: "T11", covers: 4 }, [["Grilled Fish", 2], ["Fried Plantain", 2], ["Chapman", 4]], "paid", 80, "Card");
  // Lunch signed to a guest's room, so the bill shows a "From: Restaurant" line.
  const signer = STAYS.find(st => !st.creditLimit);
  if (signer) {
    const o = openOrder(BIODUN, { table: "T06", covers: 1 });
    if (typeof o !== "string") {
      addLine(o.id, MENU.find(m => m.name === "Egusi Soup + Pounded Yam")!.id, 1, BIODUN);
      o.at = new Date(now().getTime() - 70 * 60000);
      o.lines.forEach(l => { l.state = "Served"; });
      chargeToRoom(o.id, signer.room, signer.guest, BIODUN);
    }
  }
  seat({ table: "T03", covers: 4 }, [["Jollof Rice + Chicken", 2], ["Chapman", 2]], "cooking", 18);
  seat({ table: "T07", covers: 2 }, [["Grilled Fish", 1], ["Lager beer", 2]], "not sent", 4);
  seat({ table: "T02", covers: 3 }, [["Suya", 1], ["Spring Rolls (6pc)", 1], ["Zobo", 3]], "sent", 27);
  seat({ table: "T09", covers: 2 }, [["Egusi Soup + Pounded Yam", 1], ["Fried Plantain", 1]], "ready", 32);
  const room = STAYS[0]?.room;
  if (room) seat({ room }, [["Chocolate Cake", 1], ["Bottled Water", 2]], "sent", 9);
};

keep("restaurant", { MENU, LINKS, NEEDS, TABLES, ORDERS, get seq() { return seq; }, set seq(v) { seq = v; } });

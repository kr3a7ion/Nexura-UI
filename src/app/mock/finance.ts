// Finance on the data (PRD E2): the day's payments and revenue, the city ledger (companies the hotel bills later),
// refunds and write-offs (always approved), and the night audit that closes the business day.
// Folio lines are never edited: a refund is a payment the other way, a write-off a new line with no tax.
import { keep } from "../saved";
import { sample } from "../constants";
import type { Screen } from "../constants";
import { ARRIVALS, CHARGES, STAYS, allPayments, paymentsFor, bookRoomNights, bringInArrivals, reservations, type Stay, roomNightsToday, balanceOf, leavesToday, moveCharges, movePaidOff, markRefundPaid, oweRefund, postAdjustment, refundsToPay } from "./frontOffice";
import { methodName } from "./settle";
import { closedOrders, openOrders } from "./restaurant";
import { approvable, requestApproval, waitingFor } from "./approvals";
import { staffRecord } from "./staff";
import { notify } from "./notify";
import { now } from "./maintenance";
import { businessDay, dayNo, startNextDay } from "./day";
import { roomsTonight } from "./rooms";

const finance = (by: string, role: string) => role === "MGT" || role === "FIN" || staffRecord(by)?.dept === "Finance";
/** Finance staff and managers: who may take, move, refund and pay money. */
export const isFinance = finance;
const money = (n: number) => `₦${n.toLocaleString()}`;
const TODAY_LABEL = () => businessDay().toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// ── City ledger
export type Account = { id: string; name: string; contact: string; creditLimit: number };
const ACCOUNTS: Account[] = sample([
  { id: "CL-001", name: "Shell Nigeria (travel desk)", contact: "Mrs Bola Ajayi, 0803 555 0101", creditLimit: 2_000_000 },
  { id: "CL-002", name: "NNPC Abuja office", contact: "Mr Sani Garba, 0805 555 0202", creditLimit: 100_000 },
]);
type Receipt = { accountId: string; amount: number; method: string; ref?: string; by: string; at: Date; day: number; fromGuest?: boolean };
const RECEIPTS: Receipt[] = [];

export const accounts = () => ACCOUNTS;
/** Opens an account for a company the hotel agrees to bill later. */
export function addAccount(by: string, role: string, x: { name: string; contact: string; creditLimit: number }): string | null {
  if (!finance(by, role)) return "Only Finance opens a company account";
  const name = x.name.trim(), contact = x.contact.trim();
  if (!name) return "Enter the company's name";
  if (ACCOUNTS.some(a => a.name.toLowerCase() === name.toLowerCase())) return `${name} already has an account`;
  if (!contact) return "Enter who to send the bill to";
  if (!(Number.isInteger(x.creditLimit) && x.creditLimit > 0)) return "Set a credit limit above zero";
  ACCOUNTS.push({ id: `CL-${String(ACCOUNTS.length + 1).padStart(3, "0")}`, name, contact, creditLimit: x.creditLimit });
  return null;
}
export const accountLines = (id: string) => Object.entries(CHARGES).flatMap(([stayId, rows]) => rows.filter(r => r.movedTo === id && !r.reversed).map(r => ({ stayId, ...r })));
export const accountReceipts = (id: string) => RECEIPTS.filter(r => r.accountId === id);
export const accountBalance = (id: string) =>
  accountLines(id).reduce((n, r) => n + r.amount + r.tax, 0) - accountReceipts(id).reduce((n, r) => n + r.amount, 0);

/** Moves every open line of a stay to a company account. Done before the guest checks out. */
export const moveToAccount = (by: string, role: string, stayId: string, accountId: string): string | null =>
  finance(by, role) ? billCompany(by, stayId, accountId) : "Only Finance moves balances to an account";
/** The same at the desk: the guest leaves and the company pays the bill later, against its purchase order. */
export function billCompany(by: string, stayId: string, accountId: string): string | null {
  const s = STAYS.find(x => x.id === stayId); if (!s) return "That guest is no longer in house";
  const a = ACCOUNTS.find(x => x.id === accountId); if (!a) return "Choose an account";
  const rows = CHARGES[stayId] ?? [];
  const open = rows.map((r, i) => ({ r, i })).filter(({ r }) => !r.reversed && !r.movedTo && (r.amount > 0 || r.cat === "Room"));
  const due = balanceOf(s);
  if (!open.length || due <= 0) return "Nothing left to move";
  const total = open.reduce((n, { r }) => n + r.amount + r.tax, 0);
  if (accountBalance(a.id) + due > a.creditLimit) return `Over ${a.name}'s credit limit of ${money(a.creditLimit)}`;
  if (!moveCharges(stayId, open.map(o => o.i), a.id)) return "Those lines can no longer be moved";
  // The account owes only what the guest still owed: what the guest already paid goes with the lines.
  const paidByGuest = total - due;
  if (paidByGuest > 0 && movePaidOff(s.id, paidByGuest)) { RECEIPTS.push({ accountId: a.id, amount: paidByGuest, method: "Paid by the guest", ref: s.id, by, at: now(), day: dayNo(), fromGuest: true }); }
  return null;
}

export function receiveOnAccount(by: string, role: string, accountId: string, amount: number, method: string, ref?: string): string | null {
  if (!finance(by, role)) return "Only Finance takes payments on an account";
  const a = ACCOUNTS.find(x => x.id === accountId); if (!a) return "Choose an account";
  if (!(Number.isInteger(amount) && amount > 0)) return "Enter the amount received";
  const owed = accountBalance(a.id);
  if (amount > owed) return `The account owes only ${money(owed)}`;
  RECEIPTS.push({ accountId, amount, method, ref: ref?.trim() || undefined, by, at: now(), day: dayNo() });
  return null;
}

// ── Refunds and write-offs: always approved, by someone else.
const inHouse = (id: string) => STAYS.find(s => s.id === id);
/** What a guest in house paid over the bill, less refunds already approved and waiting to be paid. */
const overpaid = (s: Stay) => -balanceOf(s) - refundsToPay(s.id).reduce((n, r) => n + r.amount, 0);
const refundIt = approvable("stay.refund", (approver, stayId: string, amount: number, reason: string) => { const s = inHouse(stayId); return !!s && overpaid(s) >= amount && oweRefund(stayId, amount, approver, reason); });
const writeOffIt = approvable("stay.write-off", (_, stayId: string, amount: number, reason: string, by: string) => { const s = inHouse(stayId); return !!s && balanceOf(s) >= amount && postAdjustment(stayId, "Write-off", reason, amount, by); });
export const refund = (by: string, role: string, stayId: string, amount: number, reason: string): "Asked" | string =>
  finance(by, role) ? askRefund(by, stayId, amount, reason, "Finance") : "Only Finance asks for refunds";
/** Asks for money the guest paid over the bill to go back. The desk may ask at check-out; someone else always approves. */
export function askRefund(by: string, stayId: string, amount: number, reason: string, dept: "Finance" | "Front Office"): "Asked" | string {
  const s = STAYS.find(x => x.id === stayId); if (!s) return "That guest is no longer in house";
  const over = overpaid(s);
  if (!(Number.isInteger(amount) && amount > 0)) return "Enter the amount to refund";
  if (amount > over) return `You can refund at most ${money(Math.max(over, 0))}`;
  if (reason.trim().length < 3) return "Say why";
  requestApproval({ kind: "Refund", dept, ref: `${stayId}/refund/${dept === "Finance" ? now().getTime() : "desk"}`, title: `${s.guest}, room ${s.room}`, detail: `${money(amount)} back to the guest`,
    reason: reason.trim(), requestedBy: by, change: refundIt(stayId, amount, reason.trim()) });
  return "Asked";
}

/** Records that an approved refund was handed over. Finance and managers pay any; the desk pays guests still in house. */
export function payRefund(by: string, role: string, id: string, method: string, ref: string): string | null {
  const r = refundsToPay().find(x => x.id === id); if (!r) return "This refund was already paid";
  if (!finance(by, role) && !(role === "FD" && inHouse(r.booking))) return "Finance pays this refund";
  if (method !== "Cash" && !ref.trim()) return "Enter the reference, so the payment can be matched";
  return markRefundPaid(id, method, by, ref) ? null : "This refund was already paid";
}

export function writeOff(by: string, role: string, stayId: string, amount: number, reason: string): "Asked" | string {
  if (!finance(by, role)) return "Only Finance asks for write-offs";
  const s = STAYS.find(x => x.id === stayId); if (!s) return "That guest is no longer in house";
  const due = balanceOf(s);
  if (!(Number.isInteger(amount) && amount > 0)) return "Enter the amount to write off";
  if (amount > due) return `The balance is only ${money(Math.max(due, 0))}`;
  if (reason.trim().length < 3) return "Say why";
  requestApproval({ kind: "Write-off", dept: "Finance", ref: `${stayId}/writeoff/${now().getTime()}`, title: `${s.guest}, room ${s.room}`, detail: `${money(amount)} written off`,
    reason: reason.trim(), requestedBy: by, change: writeOffIt(stayId, amount, reason.trim(), by) });
  return "Asked";
}

// ── The day
export type DayPayment = { source: string; amount: number; method: string; by: string };
export const paymentsToday = (): DayPayment[] => {
  const d = dayNo(), guest = (id: string) => reservations().find(r => r.id === id)?.guest ?? id;
  return ([
    // The demo's own guests who came in today: their deposit sits on the stay itself, not in the payments list.
    ...STAYS.filter(s => s.checkin === TODAY_LABEL()).flatMap(s => paymentsFor(s.id).filter(p => p.ref === "Paid at check-in").map(p => ({ source: `Check-in, ${s.guest}`, amount: p.amount, method: p.method, by: p.by }))),
    ...allPayments().filter(p => p.day === d).map(p => ({ source: `Front desk, ${guest(p.stayId)}`, amount: p.amount, method: p.method, by: p.by })),
    ...closedOrders().filter(o => o.day === d && o.status === "Paid").map(o => ({ source: `Restaurant, ${o.id}`, amount: o.amount ?? 0, method: o.method!, by: o.closedBy ?? "" })),
    ...RECEIPTS.filter(r => r.day === d && !r.fromGuest).map(r => ({ source: `City ledger, ${ACCOUNTS.find(a => a.id === r.accountId)!.name}`, amount: r.amount, method: r.method, by: r.by })),
  ] as DayPayment[]).map(p => ({ ...p, method: methodName(p.method) }));
};

export type DayTotals = { revenue: Record<string, number>; vat: number; payments: Record<string, number>; roomCharges: number; balancesDue: number };
export const dayTotals = (): DayTotals => {
  const d = dayNo(), revenue: Record<string, number> = {}, payments: Record<string, number> = {};
  let vat = 0, roomCharges = 0;
  // Rooms are earned a night at a time, not when the whole stay goes on the bill.
  for (const n of roomNightsToday()) { revenue.Room = (revenue.Room ?? 0) + n.amount; vat += n.tax; }
  // Other lines posted today; the demo's own lines carry today's date label instead of a day number.
  for (const rows of Object.values(CHARGES)) for (const r of rows) {
    if (r.cat === "Room" || r.reversed || !(r.day === d || (r.day == null && d === 0 && r.date === TODAY_LABEL()))) continue;
    revenue[r.cat] = (revenue[r.cat] ?? 0) + r.amount; vat += r.tax;
    if (r.cat === "Restaurant") roomCharges += r.amount + r.tax;
  }
  for (const o of closedOrders().filter(x => x.day === d && x.status === "Paid")) {
    // The VAT the bill was actually charged, so a later change of rate doesn't re-split old bills.
    const net = (o.amount ?? 0) - (o.vat ?? Math.round((o.amount ?? 0) * (1 - 1 / 1.075)));
    revenue.Restaurant = (revenue.Restaurant ?? 0) + net; vat += (o.amount ?? 0) - net;
  }
  for (const p of paymentsToday()) payments[p.method] = (payments[p.method] ?? 0) + p.amount;
  const balancesDue = STAYS.reduce((n, s) => n + Math.max(balanceOf(s), 0), 0) + ACCOUNTS.reduce((n, a) => n + Math.max(accountBalance(a.id), 0), 0);
  return { revenue, vat, payments, roomCharges, balancesDue };
};

// ── Night audit
/** One thing the night audit waits on. `kind` names the checklist row it belongs to. */
export type Blocker = { kind: "arrivals" | "departures" | "bills" | "approvals"; text: string; screen: Screen; label: string };
export const auditBlockers = (): Blocker[] => {
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const arrivals = ARRIVALS.length, leaving = STAYS.filter(leavesToday).length, bills = openOrders().length, asks = waitingFor("MGT").length;
  return [
    ...(arrivals ? [{ kind: "arrivals" as const, text: `${n(arrivals, "arrival", "arrivals")} not checked in or marked no-show`, screen: "arrivals" as Screen, label: "Arrivals" }] : []),
    ...(leaving ? [{ kind: "departures" as const, text: `${n(leaving, "guest", "guests")} due out not checked out or extended`, screen: "departures" as Screen, label: "Departures" }] : []),
    ...(bills ? [{ kind: "bills" as const, text: `${n(bills, "restaurant bill", "restaurant bills")} still open`, screen: "pos-terminal" as Screen, label: "POS Terminal" }] : []),
    ...(asks ? [{ kind: "approvals" as const, text: `${n(asks, "approval", "approvals")} waiting`, screen: "suite-home" as Screen, label: "Suite Home" }] : []),
  ];
};

/** A closed business day. `rooms` is that night's rooms sold, rooms that could be sold, and room revenue at the stays' rates. */
export type ClosedDay = { date: Date; closedBy: string; at: Date; totals: DayTotals; rooms: { sold: number; toSell: number; revenue: number } };
const DAYS: ClosedDay[] = [];
export const closedDays = () => DAYS;

export function runNightAudit(by: string, role: string): ClosedDay | string {
  if (!finance(by, role)) return "Only Finance and managers run the night audit";
  const left = auditBlockers();
  if (left.length) return `The day is not finished: ${left.map(b => b.text).join("; ")}`;
  const closed: ClosedDay = { date: businessDay(), closedBy: by, at: now(), totals: dayTotals(), rooms: roomsTonight() };
  DAYS.push(closed);
  bookRoomNights();
  startNextDay();
  bringInArrivals(); // bookings for the new day are now due
  notify("audit.closed", { title: `${closed.date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} closed`, body: `Revenue ${money(Object.values(closed.totals.revenue).reduce((a, b) => a + b, 0))}, payments ${money(Object.values(closed.totals.payments).reduce((a, b) => a + b, 0))}.`, by });
  return closed;
}

keep("finance", { ACCOUNTS, RECEIPTS, DAYS });

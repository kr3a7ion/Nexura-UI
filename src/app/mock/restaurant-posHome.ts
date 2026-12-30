// The Restaurant & POS home reads the bills, tickets and approvals themselves (PRD B5): today's takings, the floor
// with each table's live state, room service bills, and the kitchen line.
import { keep } from "../saved";
import { tables, closedOrders, kitchenTickets, openOrders, orderOnTable, orderTotals, waitingApproval, type Order } from "./restaurant";
import { now } from "./maintenance";
import { dayNo } from "./day";

export type Takings = Record<"Cash" | "Card" | "Transfer" | "Room", number>;

/** A ticket still with the kitchen after this many minutes is late. */
/** Minutes before a kitchen ticket gets its red edge. Restaurant Setup changes it (mock/deptSetup.ts). */
export let LATE_MINUTES = 20;
export const kitchenLateMinutes = () => LATE_MINUTES;
export const setKitchenLateMinutes = (m: number) => { LATE_MINUTES = m; };
const minutesSince = (d: Date) => Math.max(0, Math.round((now().getTime() - d.getTime()) / 60000));

export const restaurantToday = () => {
  const takings: Takings = { Cash: 0, Card: 0, Transfer: 0, Room: 0 };
  // Today is the current business day; the night audit starts the next one.
  const closed = closedOrders().filter(x => x.day === dayNo());
  for (const o of closed) takings[o.status === "Charged to room" ? "Room" : o.method!] += o.amount ?? 0;
  const open = openOrders();
  return {
    openBills: open.length,
    closedBills: closed.length,
    covers: open.reduce((n, o) => n + (o.table ? o.covers : 0), 0),
    takings,
    waitingApprovals: open.filter(waitingApproval).length,
    ticketsWaiting: kitchenTickets().filter(t => t.line.state === "Sent").length,
    readyToServe: kitchenTickets().filter(t => t.line.state === "Ready").length,
  };
};

/** How a bill stands, most urgent first: a manager must decide, a dish waits to be served, the kitchen is on it,
 *  or the guests are seated with nothing in the kitchen. A table without a bill is free. */
export type BillMood = "approval" | "ready" | "kitchen" | "seated";
export type TableMood = BillMood | "free";
export const MOOD_WORD: Record<TableMood, string> = { approval: "Needs a manager", ready: "Ready to serve", kitchen: "With the kitchen", seated: "Seated", free: "Free" };

export const billMood = (o: Order): BillMood =>
  waitingApproval(o) ? "approval"
  : o.lines.some(l => l.state === "Ready") ? "ready"
  : o.lines.some(l => l.state === "Sent") ? "kitchen"
  : "seated";

export type TableCard = { id: string; seats: number; col: number; row: number; mood: TableMood; orderId?: string; covers: number; total: number; minutes: number };

/** Every table as the floor shows it: where it stands, its live bill and how long the guests have been seated. */
export const floorCards = (): TableCard[] => tables().map(t => {
  const o = orderOnTable(t.id);
  return o
    ? { id: t.id, seats: t.seats, col: t.x, row: t.y, mood: billMood(o), orderId: o.id, covers: o.covers, total: orderTotals(o.id).total, minutes: minutesSince(o.at) }
    : { id: t.id, seats: t.seats, col: t.x, row: t.y, mood: "free", covers: 0, total: 0, minutes: 0 };
});

/** Open room service bills, newest last. */
export const roomServiceBills = () => openOrders().filter(o => o.room).map(o => ({ id: o.id, room: o.room!, mood: billMood(o), total: orderTotals(o.id).total, minutes: minutesSince(o.at) }));

/** The kitchen line: tickets not started, cooking and ready, how long the oldest unfinished one has waited,
 *  and how many have waited past LATE_MINUTES. */
export const kitchenLine = () => {
  const t = kitchenTickets();
  const unfinished = t.filter(x => x.line.state === "Sent");
  const ages = unfinished.map(x => minutesSince(x.at));
  return {
    waiting: unfinished.filter(x => !x.line.startedAt).length,
    cooking: unfinished.filter(x => x.line.startedAt).length,
    ready: t.filter(x => x.line.state === "Ready").length,
    oldest: ages.length ? Math.max(...ages) : null,
    late: ages.filter(m => m > LATE_MINUTES).length,
  };
};

keep("restaurant-posHome", { get LATE_MINUTES() { return LATE_MINUTES; }, set LATE_MINUTES(v) { LATE_MINUTES = v; } });

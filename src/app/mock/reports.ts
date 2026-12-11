// Reports (PRD E6): read-only views over the other modules' records. Nothing here is a fixed figure and nothing is
// written. Past nights come from the night audit (finance.closedDays); the demo adds 60 closed days before its first
// day so month-to-date and last week have something to compare. Coming nights are what is booked now.
// Definitions (decision 2): rooms that can be sold leave out rooms out of order; occupancy = sold ÷ can be sold;
// average rate = room revenue ÷ sold; revenue per room = room revenue ÷ can be sold; revenue is before VAT.
import { EMPTY_HOTEL } from "../constants";
import { attendanceToday } from "./attendance";
import { accessKpis } from "./access-securityHome";
import { toCsv } from "./csv";
import { businessDay } from "./day";
import { closedDays, dayTotals } from "./finance";
import { financeToday } from "./financeHome";
import { trips } from "./fleet";
import { costPerKm } from "./fuel";
import { ARRIVALS, STAYS, bookedOn, gridBookings, leavesToday, nightlyRate } from "./frontOffice";
import { hkStatus } from "./housekeeping";
import { storeSummary } from "./inventoryHome";
import { isOpen, isOverdue, isOutOfOrder, workOrders } from "./maintenance";
import { ROOMS, roomTypeNames } from "./property";
import { restaurantToday } from "./restaurant-posHome";
import { roomsTonight, staysTonight } from "./rooms";
import { item, ledger, lowStock } from "./stores";
import { isOut, vehicleState, vehicles } from "./vehicles";
import { dayKey } from "./roster";

export const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null);
const per = (a: number, b: number) => (b > 0 ? Math.round(a / b) : null);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);

/** One night: rooms sold, rooms that could be sold, room revenue, other revenue by category, payments. */
export type Night = { date: Date; sold: number; toSell: number; roomRevenue: number; other: Record<string, number>; payments: number };

// The demo's 60 closed days before its first business day: a steady hotel, fuller at the weekend.
// shortcut: generated, not real history; the hotel server keeps every audit.
const SEED: Night[] = EMPTY_HOTEL ? [] : Array.from({ length: 60 }, (_, i) => {
  const date = addDays(businessDay(), i - 60), weekend = [4, 5, 6].includes(date.getDay());
  const sold = Math.min(57, 26 + ((i * 7) % 11) + (weekend ? 8 : 0)), rate = 50000 + ((i * 13) % 7) * 900;
  return { date, sold, toSell: 57 + (i % 9 === 0 ? -1 : 0), roomRevenue: sold * rate,
    other: { Restaurant: 60000 + ((i * 17) % 9) * 9000, Bar: 18000 + ((i * 5) % 7) * 3500, Laundry: 6000 + ((i * 3) % 5) * 2000 },
    payments: sold * rate + 70000 + ((i * 11) % 6) * 15000 };
});

const fromAudit = (): Night[] => closedDays().map(d => {
  const other = { ...d.totals.revenue }; delete other.Room;
  return { date: d.date, sold: d.rooms.sold, toSell: d.rooms.toSell, roomRevenue: d.rooms.revenue, other, payments: Object.values(d.totals.payments).reduce((a, b) => a + b, 0) };
});
/** Closed nights, oldest first. */
export const history = (): Night[] => [...SEED, ...fromAudit()];

/** Today, live: rooms in use now, and today's other revenue and payments so far. */
export const today = (): Night => {
  const r = roomsTonight(), t = dayTotals(), other = { ...t.revenue }; delete other.Room;
  return { date: businessDay(), sold: r.sold, toSell: r.toSell, roomRevenue: r.revenue, other, payments: Object.values(t.payments).reduce((a, b) => a + b, 0) };
};
const dayOf = (date: Date): Night | undefined => sameDay(date, businessDay()) ? today() : history().find(n => sameDay(n.date, date));

/** Tonight by room type. */
export const tonight = () => {
  const r = roomsTonight();
  const byType = roomTypeNames().map(type => {
    const rooms = ROOMS.filter(x => x.type === type && !isOutOfOrder(x.id));
    const stays = staysTonight().filter(s => rooms.some(x => x.id === s.room)), sold = new Set(stays.map(s => s.room)).size;
    const revenue = stays.reduce((n, s) => n + nightlyRate(s), 0);
    return { type, sold, rooms: rooms.length, occupancy: pct(sold, rooms.length), rate: per(revenue, sold), revenue };
  }).filter(t => t.rooms > 0 || t.sold > 0);
  return { ...r, occupancy: pct(r.sold, r.toSell), rate: per(r.revenue, r.sold), revPerRoom: per(r.revenue, r.toSell), outOfOrder: ROOMS.filter(x => isOutOfOrder(x.id)).length, rooms: ROOMS.length, byType };
};

/** Nights around today: closed ones, tonight, and those on the books. */
export const nights = (back = 14, ahead = 14) => {
  const day = businessDay(), toSell = roomsTonight().toSell, past = history();
  const rows: { date: Date; kind: "closed" | "tonight" | "booked"; sold: number; toSell: number }[] = [];
  for (let k = -back; k <= ahead; k++) {
    const date = addDays(day, k);
    if (k < 0) { const n = past.find(x => sameDay(x.date, date)); if (n) rows.push({ date, kind: "closed", sold: n.sold, toSell: n.toSell }); }
    else if (k === 0) rows.push({ date, kind: "tonight", sold: roomsTonight().sold, toSell });
    else rows.push({ date, kind: "booked", sold: Math.min(toSell, roomTypeNames().reduce((n, t) => n + bookedOn(t, date), 0)), toSell });
  }
  return rows;
};

const total = (n: Night) => n.roomRevenue + Object.values(n.other).reduce((a, b) => a + b, 0);
const sum = (list: Night[]): Night | undefined => list.length ? list.reduce((a, n) => ({
  date: n.date, sold: a.sold + n.sold, toSell: a.toSell + n.toSell, roomRevenue: a.roomRevenue + n.roomRevenue, payments: a.payments + n.payments,
  other: Object.fromEntries([...new Set([...Object.keys(a.other), ...Object.keys(n.other)])].map(k => [k, (a.other[k] ?? 0) + (n.other[k] ?? 0)])),
})) : undefined;

export type ReportRow = { group: "Rooms" | "Money"; figure: string; cells: (number | null)[]; money: boolean; percent?: boolean };
export const REPORT_COLUMNS = ["Day", "Yesterday", "Same day last week", "Month to date", "Last month, same days"];
/** The daily report for a day (default today): that day, yesterday, a week before, month to date, last month's same days. */
export const dailyReport = (day: Date = businessDay()) => {
  const all = [...history(), today()].filter(n => n.date <= day);
  const inMonth = (n: Night, y: number, m: number) => n.date.getFullYear() === y && n.date.getMonth() === m && n.date.getDate() <= day.getDate();
  const prev = new Date(day.getFullYear(), day.getMonth() - 1, 1);
  const cols = [dayOf(day), dayOf(addDays(day, -1)), dayOf(addDays(day, -7)),
    sum(all.filter(n => inMonth(n, day.getFullYear(), day.getMonth()))), sum(history().filter(n => inMonth(n, prev.getFullYear(), prev.getMonth())))];
  const f = (fn: (n: Night) => number | null) => cols.map(n => (n ? fn(n) : null));
  const cats = [...new Set(cols.flatMap(n => (n ? Object.keys(n.other) : [])))].sort();
  const rows: ReportRow[] = [
    { group: "Rooms", figure: "Rooms sold", cells: f(n => n.sold), money: false },
    { group: "Rooms", figure: "Rooms that can be sold", cells: f(n => n.toSell), money: false },
    { group: "Rooms", figure: "Occupancy", cells: f(n => pct(n.sold, n.toSell)), money: false, percent: true },
    { group: "Money", figure: "Room revenue", cells: f(n => n.roomRevenue), money: true },
    ...cats.map(c => ({ group: "Money" as const, figure: c, cells: f(n => n.other[c] ?? 0), money: true })),
    { group: "Money", figure: "Total revenue", cells: f(total), money: true },
    { group: "Money", figure: "Average rate", cells: f(n => per(n.roomRevenue, n.sold)), money: true },
    { group: "Money", figure: "Revenue per room", cells: f(n => per(n.roomRevenue, n.toSell)), money: true },
    { group: "Money", figure: "Payments taken", cells: f(n => n.payments), money: true },
  ];
  return { day, live: sameDay(day, businessDay()), rows };
};
/** Days the daily report can show: today and every closed day, newest first. */
export const reportDays = () => [businessDay(), ...history().map(n => n.date).reverse()];

/** Revenue by day for the last `days` days including today, by category. */
export const revenueByDay = (days = 14) => {
  const list = [...history(), today()].slice(-days);
  const cats = [...new Set(list.flatMap(n => Object.keys(n.other)))].sort();
  return { cats, rows: list.map(n => ({ date: n.date, room: n.roomRevenue, other: cats.map(c => n.other[c] ?? 0), total: total(n) })) };
};

/** Guests in house and bookings on the books. Nationality is not recorded, so there is no nationality figure. */
export const guestReport = () => {
  const ahead = gridBookings().filter(b => b.status !== "Checked in" && b.checkin > businessDay());
  const sources = [...new Set(ahead.map(b => b.source))].sort().map(source => ({ source, bookings: ahead.filter(b => b.source === source).length }));
  return {
    inHouse: STAYS.length, vip: STAYS.filter(s => s.vip).length, returning: STAYS.filter(s => s.visits > 1).length,
    averageNights: STAYS.length ? Math.round((STAYS.reduce((n, s) => n + s.nights, 0) / STAYS.length) * 10) / 10 : null,
    arrivals: ARRIVALS.length, leaving: STAYS.filter(leavesToday).length, complaints: STAYS.reduce((n, s) => n + s.complaints, 0),
    bookingsAhead: ahead.length, sources,
    mostVisits: [...STAYS].sort((a, b) => b.visits - a.visits).slice(0, 5).map(s => ({ guest: s.guest, room: s.room, visits: s.visits, vip: s.vip })),
  };
};

/** Stock by store and the items used most, from the store ledger. */
export const inventoryReport = () => {
  const issued = new Map<string, number>();
  for (const m of ledger()) if (m.kind === "Issue") issued.set(m.sku, (issued.get(m.sku) ?? 0) + Math.abs(m.qty));
  return {
    stores: storeSummary(), low: lowStock().map(l => ({ store: l.store, item: l.item.name, left: l.left, min: l.item.min[l.store] ?? 0, unit: l.item.unit })),
    mostIssued: [...issued].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([sku, qty]) => ({ item: item(sku)?.name ?? sku, unit: item(sku)?.unit ?? "", qty })),
  };
};

/** Today's attendance by department, from HR. */
export const staffReport = () => {
  const rows = attendanceToday().filter(r => r.state !== "Off");
  const depts = [...new Set(rows.map(r => r.dept))].sort().map(dept => {
    const p = rows.filter(r => r.dept === dept), n = (s: string) => p.filter(r => r.state === s).length;
    return { dept, expected: p.filter(r => r.state !== "On leave").length, in: n("In") + n("Late"), late: n("Late"), absent: n("Absent"), onLeave: n("On leave"), notInYet: n("Not in yet") };
  });
  return { depts, people: rows.map(r => ({ name: r.name, dept: r.dept, state: r.state, inAt: r.inAt })) };
};

export type DepartmentCard = { id: string; name: string; screen: string; figures: { label: string; value: string }[]; note: string; warn: boolean };
// Cards are narrow: a million and up is shown as ₦1.30m.
const naira = (n: number) => (Math.abs(n) >= 1_000_000 ? `₦${(n / 1_000_000).toFixed(2)}m` : `₦${Math.round(n).toLocaleString()}`);
/** One card per department switched on, with its working numbers and the one thing to look at. */
export const departmentCards = (on?: string[]): DepartmentCard[] => {
  const t = tonight(), jobs = workOrders().filter(isOpen), late = jobs.filter(isOverdue), rest = restaurantToday(), stores = storeSummary(), fin = financeToday();
  const staff = staffReport().depts.reduce((a, d) => ({ in: a.in + d.in, late: a.late + d.late, absent: a.absent + d.absent }), { in: 0, late: 0, absent: 0 });
  const hk = ROOMS.map(r => hkStatus(r.id));
  const access = accessKpis(), kmToday = trips().filter(x => x.status === "completed" && x.day === dayKey(businessDay()) && x.odomEnd !== undefined && x.odomStart !== undefined).reduce((n, x) => n + x.odomEnd! - x.odomStart!, 0);
  const sales = Object.values(rest.takings).reduce((a, b) => a + b, 0), lowItems = stores.reduce((n, s) => n + s.low, 0);
  const noRoom = ARRIVALS.filter(a => !a.room).length;
  const fuel = vehicles().map(v => costPerKm(v.id)).filter((x): x is number => x !== null);
  const cards: DepartmentCard[] = [
    { id: "front-office", name: "Front Office", screen: "dept-front-office", figures: [{ label: "in house", value: String(STAYS.length) }, { label: "arrivals left", value: String(ARRIVALS.length) }, { label: "due out", value: String(STAYS.filter(leavesToday).length) }],
      note: noRoom ? `${noRoom} ${noRoom === 1 ? "arrival has" : "arrivals have"} no room yet.` : t.occupancy === null ? "No rooms can be sold yet." : `Occupancy tonight ${t.occupancy}%.`, warn: noRoom > 0 },
    { id: "housekeeping", name: "Housekeeping", screen: "dept-housekeeping", figures: [{ label: "clean or inspected", value: String(hk.filter(s => s === "Clean" || s === "Inspected").length) }, { label: "dirty", value: String(hk.filter(s => s === "Dirty").length) }, { label: "being cleaned", value: String(hk.filter(s => s === "In Progress").length) }],
      note: `${hk.filter(s => s === "Inspected").length} rooms inspected.`, warn: false },
    { id: "maintenance", name: "Maintenance", screen: "dept-maintenance", figures: [{ label: "open jobs", value: String(jobs.length) }, { label: "past their deadline", value: String(late.length) }, { label: "rooms out of order", value: String(t.outOfOrder) }],
      note: late.length ? `${late.slice(0, 2).map(w => w.id).join(" and ")} ${late.length === 1 ? "is" : "are"} past ${late.length === 1 ? "its" : "their"} deadline.` : "No job is past its deadline.", warn: late.length > 0 },
    { id: "restaurant-pos", name: "Restaurant and bar", screen: "dept-restaurant-pos", figures: [{ label: "sales today", value: naira(sales) }, { label: "bills open", value: String(rest.openBills) }, { label: "covers seated", value: String(rest.covers) }],
      note: rest.waitingApprovals ? `${rest.waitingApprovals} ${rest.waitingApprovals === 1 ? "bill waits" : "bills wait"} for approval.` : rest.ticketsWaiting ? `${rest.ticketsWaiting} kitchen ${rest.ticketsWaiting === 1 ? "ticket" : "tickets"} waiting.` : "No kitchen tickets waiting.", warn: rest.waitingApprovals > 0 },
    { id: "inventory", name: "Store House", screen: "dept-inventory", figures: [{ label: "stock value", value: naira(stores.reduce((n, s) => n + s.value, 0)) }, { label: "below reorder", value: String(lowItems) }, { label: "requests waiting", value: String(stores.find(s => s.store === "Store house")?.waitingRequests ?? 0) }],
      note: lowItems ? `${lowStock().slice(0, 3).map(l => l.item.name).join(", ")} ${lowItems === 1 ? "is" : "are"} at or below reorder.` : "Nothing below reorder.", warn: lowItems > 0 },
    { id: "fleet", name: "Fleet", screen: "dept-fleet", figures: [{ label: "out now", value: String(trips().filter(isOut).length) }, { label: "km back today", value: String(kmToday) }, { label: "fuel per km", value: fuel.length ? naira(Math.round(fuel.reduce((a, b) => a + b, 0) / fuel.length)) : "—" }],
      note: (() => { const shop = vehicles().filter(v => vehicleState(v.id) === "Maintenance").length; return shop ? `${shop} ${shop === 1 ? "vehicle is" : "vehicles are"} in the workshop.` : "Every vehicle is on the road or free."; })(), warn: false },
    { id: "finance", name: "Finance", screen: "dept-finance", figures: [{ label: "balances due", value: naira(fin.totals.balancesDue) }, { label: "paid today", value: naira(Object.values(fin.totals.payments).reduce((a, b) => a + b, 0)) }, { label: "approvals waiting", value: String(fin.waiting) }],
      note: fin.blockers.length ? `Night audit waits on: ${fin.blockers[0].text}.` : "Ready for the night audit.", warn: fin.blockers.length > 0 },
    { id: "hr", name: "HR and staff", screen: "dept-hr", figures: [{ label: "in now", value: String(staff.in) }, { label: "late", value: String(staff.late) }, { label: "absent", value: String(staff.absent) }],
      note: staff.absent ? `${staff.absent} ${staff.absent === 1 ? "person is" : "people are"} absent today.` : "Nobody is absent.", warn: staff.absent > 0 },
    { id: "access-security", name: "Security and access", screen: "dept-access-security", figures: [{ label: "guest keys live", value: access[0].value }, { label: "door alarms", value: access[3].value }, { label: "low batteries", value: access[2].value }],
      note: access[3].sub, warn: access[3].value !== "0" },
  ];
  return on ? cards.filter(c => on.includes(c.id)) : cards;
};

const d = (x: Date) => dayKey(x);
export const nightsCsv = () => toCsv([["Night", "Kind", "Rooms sold", "Rooms that can be sold", "Occupancy %"],
  ...nights().map(n => [d(n.date), n.kind === "closed" ? "Closed" : n.kind === "tonight" ? "Tonight" : "On the books", n.sold, n.toSell, pct(n.sold, n.toSell) ?? ""])]);
export const dailyReportCsv = (day?: Date) => { const r = dailyReport(day);
  return toCsv([["Figure", d(r.day), ...REPORT_COLUMNS.slice(1)], ...r.rows.map(x => [x.figure, ...x.cells.map(c => c ?? "")])]); };
export const revenueCsv = (days = 14) => { const r = revenueByDay(days);
  return toCsv([["Day", "Room", ...r.cats, "Total"], ...r.rows.map(x => [d(x.date), x.room, ...x.other, x.total])]); };
export const departmentsCsv = (on?: string[]) => toCsv([["Department", "Figure", "Value"], ...departmentCards(on).flatMap(c => [...c.figures.map(f => [c.name, f.label, f.value]), [c.name, "note", c.note]])]);

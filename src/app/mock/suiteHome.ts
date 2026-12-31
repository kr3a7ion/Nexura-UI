import { ROOMS, type Role, type Screen } from "../constants";
import type { DepartmentId } from "../suite/departments";
import { STAYS, ARRIVALS, departures, depositDue, openBookings, type Arrival } from "./frontOffice";
import { hkRooms, FOUND_ITEMS } from "./housekeeping";
import { roomState, roomsTonight } from "./rooms";
import { schedules, scheduleState, compliance } from "./ppm";
import { tanks } from "./setup";
import { levelOf } from "./power";
import { maintenancePower } from "./maintenanceHome";
import { workOrders, isOpen, isUrgent, isOverdue, fmtWhen } from "./maintenance";
import { locks, locksConnected, openAlarms, lowBattery } from "./doors";
import { lowStock, STORES } from "./stores";
import { keys, keyState } from "./access";
import { itAttention, itLayers } from "./itHome";
import { financeToday, ledgerFigures } from "./financeHome";
import { restaurantToday, kitchenLine, roomServiceBills } from "./restaurant-posHome";
import { today as nightToday } from "./reports";
import { endedBookings } from "./cancellation";
import { businessDay, dayNo } from "./day";
import { typeAvailable } from "./hotel";
import { roomTypeNames } from "./property";
import { waiting } from "./waitlist";
import { trips } from "./fleet";
import { isOut, vehicles, vehicleState } from "./vehicles";
import { fills } from "./fuel";
import { hrToday } from "./hrHome";
import { inboxUnread } from "./inbox";
import { dayKey } from "./roster";
import { settingsLog } from "./settings";

export type HomeStat = { label: string; value: string; sub: string; screen: Screen; screenLabel: string };
export type HomeAlert = { text: string; from: string; since: string; tone: "error" | "warning"; screen: Screen; screenLabel: string };

const stat = (label: string, value: string, sub: string, screen: Screen, screenLabel: string): HomeStat => ({ label, value, sub, screen, screenLabel });
// The most overdue open job, read from the work orders (on hold never counts).
const lateJobs = () => workOrders().filter(isOverdue).slice(0, 1).map(w => alert(`${w.id} ${w.title.toLowerCase()} is overdue`, "Maintenance", fmtWhen(w.reportedAt), "error", "work-orders", "Work Orders"));
// A tank below its minimum, from the diesel book.
const dieselAlerts = () => tanks().filter(t => levelOf(t.id) < t.minimum).map(t => alert(`${t.name} is below its minimum`, "Maintenance", "Now", "warning", "generator-diesel", "Power & Diesel"));
const alert = (text: string, from: string, since: string, tone: HomeAlert["tone"], screen: Screen, screenLabel: string): HomeAlert => ({ text, from, since, tone, screen, screenLabel });

// Room and guest figures are counted from the Front Office and Housekeeping data, so Suite Home agrees with every screen.
/** Tonight's occupancy, the same figure as the top bar and the reports: guests leaving today are not counted. */
const occ = () => { const t = roomsTonight(); return `${t.toSell ? Math.round(t.sold / t.toSell * 100) : 0}%`; };
const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const frontDesk = (): HomeStat[] => {
  const rooms = hkRooms(), vacant = rooms.filter(r => r.guestState === "Vacant");
  const ready = vacant.filter(r => r.hkSt === "Clean" || r.hkSt === "Inspected").length;
  return [
    stat("Arrivals left", String(ARRIVALS.length), `${ARRIVALS.filter(a => !a.room).length} still need a room`, "arrivals", "Arrivals List"),
    stat("Departures left", String(departures().length), "Leaving today", "departures", "Departures List"),
    stat("Rooms ready", String(ready), `${vacant.length - ready} more being cleaned`, "room-assignment", "Room Assignment"),
    stat("In house", String(STAYS.length), `${occ()} occupancy tonight`, "in-house-guests", "In-House Guests"),
  ];
};
/** What the desk must sort out before a guest walks in: a VIP or anyone else with no room yet, and nothing paid. */
const arrivalAlerts = () => {
  const vipFirst = (a: Arrival, b: Arrival) => Number(b.vip) - Number(a.vip), when = (a: Arrival) => a.eta || "Today";
  const noRoom = ARRIVALS.filter(a => !a.room).sort(vipFirst)[0], unpaid = ARRIVALS.filter(a => a.paid === 0 && depositDue(a) > 0).sort(vipFirst)[0];
  return [
    ...(noRoom ? [alert(`${noRoom.guest}${noRoom.vip ? " (VIP)" : ""} arrives today and has no room yet`, "Front Office", when(noRoom), noRoom.vip ? "error" : "warning", "room-assignment", "Room Assignment")] : []),
    ...(unpaid ? [alert(`${unpaid.guest} has no deposit on their reservation`, "Front Office", when(unpaid), "warning", "arrivals", "Arrivals List")] : []),
  ];
};
/** The first night in the next week when a room type has nothing left to sell. */
const soldOutAlert = () => {
  for (let n = 0; n < 7; n++) {
    const night = new Date(businessDay()); night.setDate(night.getDate() + n);
    const full = roomTypeNames().filter(t => ROOMS.some(r => r.type === t) && typeAvailable(t, night, 1) < 1);
    if (full.length) return [alert(`${full.join(" and ")} sold out ${n ? `on ${night.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}` : "tonight"}`, "Front Office", "Now", "warning", "availability-board", "Availability Board")];
  }
  return [];
};
const revenueToday = () => { const t = nightToday(), other = Object.values(t.other).reduce((a, b) => a + b, 0); return { total: t.roomRevenue + other, rooms: t.roomRevenue }; };
const waitingTrips = () => trips().filter(t => t.status === "waiting-department" || t.status === "waiting-fleet" || t.status === "requested");
const openTrips = () => trips().filter(t => t.status === "assigned" || isOut(t));
const doneToday = () => trips().filter(t => t.status === "completed" && t.day === dayKey(businessDay()));
const fuelThisWeek = () => { const from = new Date(businessDay()); from.setDate(from.getDate() - 6); return fills().filter(f => f.day >= dayKey(from)); };

export const homeToday = (role: Role, name: string): { stats: HomeStat[]; alerts: HomeAlert[] } => HOME[role](name);
const HOME: Record<Role, (name: string) => { stats: HomeStat[]; alerts: HomeAlert[] }> = {
  MGT: () => ({
    stats: [
      stat("Occupancy tonight", occ(), `${roomsTonight().sold} of ${roomsTonight().toSell} rooms`, "dashboard-mgmt", "Management Overview"),
      stat("Revenue today", naira(revenueToday().total), `${naira(revenueToday().rooms)} from rooms, before VAT`, "daily-summary", "Daily Summary"),
      stat("Arrivals left", String(ARRIVALS.length), `${ARRIVALS.filter(a => !a.room).length} still need a room`, "arrivals", "Arrivals List"),
      stat("Open complaints", String(STAYS.reduce((n, x) => n + x.complaints, 0)), `From ${count(STAYS.filter(x => x.complaints > 0).length, "guest")} in house`, "complaint-management", "Complaints"),
    ],
    alerts: [
      ...arrivalAlerts(),
      ...lateJobs(),
      ...dieselAlerts(),
    ],
  }),
  FD: () => ({ stats: frontDesk(), alerts: arrivalAlerts() }),
  RSV: () => ({
    stats: [
      stat("Bookings to come", String(openBookings().length), `${ARRIVALS.length} arriving today`, "reservation-grid", "Reservation Grid"),
      stat("On the waitlist", String(waiting().length), "Waiting for a room", "waitlist", "Waitlist"),
      stat("Free rooms tonight", String(ROOMS.filter(r => ["Ready", "Awaiting inspection", "Being cleaned"].includes(roomState(r.id))).length), "After today's arrivals with rooms", "availability-board", "Availability Board"),
      stat("Cancelled today", String(endedBookings().filter(b => b.day === dayNo()).length), `${count(financeToday().waiting, "refund or write-off", "refunds or write-offs")} waiting for approval`, "cancellation", "Cancellation & Refund"),
    ],
    alerts: soldOutAlert(),
  }),
  HK: () => ({
    stats: [
      stat("Rooms to clean", String(hkRooms().filter(r => r.hkSt === "Dirty").length), `${hkRooms().filter(r => r.hkSt === "Dirty" && r.guestState === "Departure").length} are departures`, "hk-board", "Housekeeping Board"),
      stat("Being cleaned", String(hkRooms().filter(r => r.hkSt === "In Progress").length), [...new Set(hkRooms().filter(r => r.hkSt === "In Progress").map(r => r.attendant).filter(Boolean))].join(" and ") || "Nobody yet", "hk-board", "Housekeeping Board"),
      stat("To inspect", String(hkRooms().filter(r => r.awaitingInspection).length), "Cleaned, not yet checked", "hk-inspection", "Inspection Log"),
      stat("Lost and found", String(FOUND_ITEMS.filter(i => i.status === "Held").length), "Waiting to be claimed", "lost-found", "Lost & Found"),
    ],
    alerts: hkRooms().filter(r => r.priority && r.hkSt === "Dirty" && !r.attendant).slice(0, 3).map(r => alert(`Room ${r.id} is a priority and nobody has it yet`, "Housekeeping", r.since, "error", "hk-board", "Housekeeping Board")),
  }),
  MX: () => ({
    stats: [
      stat("Open work orders", String(workOrders().filter(isOpen).length), `${workOrders().filter(w => isOpen(w) && isUrgent(w)).length} P1 or P2`, "work-orders", "Work Orders"),
      stat("Planned work due", String(schedules().filter(s => ["Overdue", "Due now"].includes(scheduleState(s))).length), `Compliance ${compliance().pct ?? "not yet"}${compliance().pct == null ? "" : "%"} over 90 days`, "preventive-schedule", "Planned Work"),
      stat("Bulk diesel", maintenancePower().dieselPct, `${maintenancePower().reserveDays} at this month's rate`, "generator-diesel", "Power & Diesel"),
      stat("Rooms out of order", String(ROOMS.filter(r => roomState(r.id) === "Out of order").length), ROOMS.filter(r => roomState(r.id) === "Out of order").map(r => r.id).join(", ") || "All rooms in service", "work-orders", "Work Orders"),
    ],
    alerts: lateJobs(),
  }),
  RT: () => ({
    stats: [
      stat("Open tables", String(restaurantToday().openBills - roomServiceBills().length), `${count(restaurantToday().covers, "guest")} seated`, "pos-terminal", "POS Terminal"),
      stat("Kitchen tickets", String(kitchenLine().waiting + kitchenLine().cooking), kitchenLine().oldest === null ? "Nothing waiting" : `Oldest ${count(kitchenLine().oldest!, "minute")}`, "kitchen-display", "Kitchen Display"),
      stat("Room service", String(roomServiceBills().length), "Bills open", "room-service", "Room Service Orders"),
      stat("Sales today", naira(Object.values(restaurantToday().takings).reduce((a, b) => a + b, 0)), `${count(restaurantToday().closedBills, "bill")} closed`, "cash-drawer", "Takings"),
    ],
    alerts: kitchenLine().late ? [alert(`${count(kitchenLine().late, "kitchen ticket")} waiting too long, the oldest ${kitchenLine().oldest} minutes`, "Restaurant", "Now", "warning", "kitchen-display", "Kitchen Display")] : [],
  }),
  FIN: () => ({
    stats: [
      stat("Revenue today", naira(revenueToday().total), `${naira(revenueToday().rooms)} from rooms, before VAT`, "daily-summary", "Daily Summary"),
      stat("Unpaid balances", naira(ledgerFigures().due), count(ledgerFigures().owingGuests, "guest bill"), "finance-folio", "Folio Management"),
      stat("Refunds waiting", String(financeToday().waiting), "Refunds and write-offs to approve", "refund-processing", "Refund Processing"),
      stat("Night audit", financeToday().blockers.length ? `${financeToday().blockers.length} to finish` : "Ready", "Before the day can close", "night-audit", "Night Audit"),
    ],
    alerts: financeToday().overpaid.slice(0, 2).map(x => alert(`${x.guest} in room ${x.room} has paid ${naira(-x.due)} too much`, "Finance", "Now", "warning", "finance-folio", "Folio Management")),
  }),
  // IT reads its own list and layers (PRD E7).
  IT: () => ({
    stats: itLayers().filter(l => l.name !== "Sign-ins").map(l => stat(l.name, l.headline, l.sub, l.screen, l.label)),
    alerts: itAttention().slice(0, 3).map(i => alert(i.title, "IT & System", i.since ? fmtWhen(i.since) : "Now", i.level === "Urgent" ? "error" : "warning", i.screen, i.label)),
  }),
  FLT: () => ({
    stats: [
      stat("Trips under way", String(openTrips().length), `${doneToday().length} done today`, "dispatch-board", "Dispatch Board"),
      stat("Waiting", String(waitingTrips().length), "To approve or give a driver", "dispatch-board", "Dispatch Board"),
      stat("Vehicles available", `${vehicles().filter(v => vehicleState(v.id) === "Available").length} of ${vehicles().length}`, `${vehicles().filter(v => vehicleState(v.id) === "Maintenance").length} in the workshop`, "vehicle-register", "Vehicle Register"),
      stat("Fuel, last 7 days", naira(fuelThisWeek().reduce((n, f) => n + f.total, 0)), `${fuelThisWeek().reduce((n, f) => n + f.litres, 0)} litres`, "fuel-log", "Fuel Log"),
    ],
    alerts: trips().filter(t => t.status === "requested" && !t.driver).slice(0, 2).map(t => alert(`The ${t.scheduledTime} trip to ${t.dropoff} has no driver`, "Fleet", t.createdAt, "error", "dispatch-board", "Dispatch Board")),
  }),
  STH: () => ({
    stats: [
      stat("Items to reorder", String(lowStock().length), `Across ${new Set(lowStock().map(l => l.store)).size} stores`, "inv-stores", "Stores"),
      stat("Stores", String(STORES.length), "The store house and every department's", "inv-stores", "Stores"),
    ],
    alerts: lowStock().slice(0, 5).map(l => alert(`${l.item.name}: ${l.left} ${l.item.unit} left in ${l.store}`, "Store House", "Now", "warning", "inv-stores", "Stores")),
  }),
  SEC: () => ({
    stats: [
      stat("Door alarms open", String(openAlarms().length), openAlarms().length ? "Go and clear them" : "All clear", "room-access", "Locks & Doors"),
      stat("Locks offline", String(locks().filter(l => !l.online).length), `${locks().length} locks`, "room-access", "Locks & Doors"),
      stat("Low batteries", String(locks().filter(l => l.battery < lowBattery()).length), "Maintenance changes them", "room-access", "Locks & Doors"),
      stat("Active guest keys", String(keys().filter(k => keyState(k) === "Active").length), "Cards and passcodes", "key-card", "Guest Keys"),
    ],
    alerts: openAlarms().map(e => alert(`Room ${e.room}: door ${e.kind.toLowerCase()}`, "Access & Security", fmtWhen(e.at), "error", "room-access", "Locks & Doors")),
  }),
  HR: () => {
    const h = hrToday();
    return {
      stats: [
        stat("In today", `${h.in} of ${h.expected}`, `${h.late} late, ${h.absent} absent`, "attendance", "Attendance"),
        stat("Leave to decide", String(h.leaveWaiting), `${h.onLeave} on leave today`, "leave-management", "Leave"),
        stat("First sign-ins", String(h.firstSignIn), "Still on a temporary password", "user-management", "Staff accounts"),
        stat("Left this month", String(h.leftThisMonth), `${count(h.keysToRecover, "staff key")} to get back`, "staff-directory", "Staff"),
      ],
      alerts: [],
    };
  },
  DRV: name => {
    const mine = openTrips().filter(t => t.driver === name).sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)), done = doneToday().filter(t => t.driver === name);
    const km = done.reduce((n, t) => n + Math.max(0, (t.odomEnd ?? 0) - (t.odomStart ?? 0)), 0);
    return {
      stats: [
        stat("My trips", String(mine.length), `${done.length} done today`, "dispatch-board", "Dispatch Board"),
        stat("Next trip", mine[0]?.scheduledTime ?? "None", mine[0]?.dropoff ?? "Nothing given to you yet", "dispatch-board", "Dispatch Board"),
        stat("Distance today", `${km} km`, count(done.length, "trip"), "fuel-log", "Fuel Log"),
      ],
      alerts: [],
    };
  },
};

/** The line under each department on Suite Home. */
const LINE: Record<DepartmentId, (name: string, role: Role) => string> = {
  "front-office": () => `${count(ARRIVALS.length, "arrival")} to come`,
  "access-security": () => openAlarms().length ? count(openAlarms().length, "door alarm") : !locksConnected() ? "Locks not connected yet" : `${locks().filter(l => l.online).length} of ${count(locks().length, "lock")} online`,
  housekeeping: () => `${count(ROOMS.filter(r => roomState(r.id) === "Ready").length, "room")} ready`,
  maintenance: () => { const n = workOrders().filter(w => isOpen(w) && isUrgent(w)).length; return n ? `${n} P1 or P2` : "Nothing urgent"; },
  "restaurant-pos": () => count(restaurantToday().openBills, "open bill"),
  finance: () => financeToday().blockers.length ? `${count(financeToday().blockers.length, "thing")} before the audit` : "Ready for the audit",
  inventory: () => lowStock().length ? `${count(lowStock().length, "item")} to reorder` : "Nothing to reorder",
  hr: () => `${hrToday().in} of ${hrToday().expected} in, ${hrToday().onLeave} on leave`,
  communications: (name, role) => `${inboxUnread(name, role)} unread`,
  fleet: () => openTrips().length ? count(openTrips().length, "trip") + " under way" : "No trips under way",
  reports: () => `Occupancy tonight ${occ()}`,
  "it-system": () => { const items = itAttention(), u = items.filter(i => i.level === "Urgent").length; return !items.length ? "Nothing needs IT" : u ? `${u} urgent, ${items.length - u} to look at` : `${items.length} to look at`; },
  "properties-settings": () => { const c = settingsLog()[0]; return c ? `Last change: ${c.what}` : "No rule changed yet"; },
};
export const departmentLine = (id: DepartmentId, name: string, role: Role) => LINE[id](name, role);

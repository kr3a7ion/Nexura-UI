// Front Office home: what today holds, counted from the hotel record (arrivals, stays, rooms), not written in.
import { ARRIVALS, STAYS, leavesToday, balanceOf, stayDates, gridBookings } from "./frontOffice";
import { roomState, roomsTonight } from "./rooms";
import { businessDay } from "./day";
import { isOutOfOrder } from "./maintenance";
import type { Status } from "../tokens";
import { ROOMS } from "./property";
import { now } from "./maintenance";
import { hkStatus } from "./housekeeping";

export type FrontOfficeException = {
  id: string; title: string; detail: string; severity: "Critical" | "Warning" | "Info";
  screen: "room-assignment" | "reservation-detail" | "check-in" | "check-out" | "folio"; screenLabel: string; navParam?: string;
};

export const leavingToday = () => STAYS.filter(leavesToday);
/** Past the check-out time and still in the room. */
export const overstaying = () => leavingToday().filter(s => { const d = stayDates(s).checkout, [h, m] = s.checkoutTime.split(":").map(Number); d.setHours(h, m); return now() > d; });

export const frontOfficeKpis = () => {
  const withRoom = ARRIVALS.filter(a => a.room).length, leaving = leavingToday(), owing = leaving.filter(s => balanceOf(s) > 0).length;
  const ready = ROOMS.filter(r => roomState(r.id) === "Ready").length;
  return [
    { label: "Arrivals today", value: String(ARRIVALS.length), sub: `${withRoom} have a room`, delta: `${ARRIVALS.filter(a => a.vip).length} VIP`, deltaPositive: true },
    { label: "Departures today", value: String(leaving.length), sub: owing ? `${owing} with a balance to pay` : "No balances due", delta: overstaying().length ? `${overstaying().length} past time` : "On time", deltaPositive: !overstaying().length },
    { label: "In house", value: String(STAYS.length), sub: `${Math.round((STAYS.length / ROOMS.length) * 100)}% of ${ROOMS.length} rooms`, delta: "", deltaPositive: true },
    { label: "Ready rooms", value: String(ready), sub: "Clean or inspected, free", delta: "", deltaPositive: true },
  ];
};

export const frontOfficeExceptions = (): FrontOfficeException[] => [
  ...ARRIVALS.filter(a => a.vip && a.room && !["Clean", "Inspected"].includes(hkStatus(a.room) ?? "")).map(a => ({ id: `VIP-${a.id}`, title: "VIP arrival, room not ready",
    detail: `${a.guest} arrives at ${a.eta}; room ${a.room} is not ready yet.`, severity: "Critical" as const, screen: "room-assignment" as const, screenLabel: "Room Assignment" })),
  ...ARRIVALS.filter(a => !a.room).map(a => ({ id: `ROOM-${a.id}`, title: "Arrival without a room", detail: `${a.guest}, ${a.type}, arrives at ${a.eta}.`,
    severity: "Warning" as const, screen: "room-assignment" as const, screenLabel: "Room Assignment" })),
  ...overstaying().map(s => ({ id: `OVER-${s.id}`, title: "Past check-out time", detail: `${s.guest}, room ${s.room}, was due out at ${s.checkoutTime}.`,
    severity: "Warning" as const, screen: "check-out" as const, screenLabel: "Check-Out", navParam: s.id })),
];

// ---- The design guide's Front Office home (PRD B4.1). Each function reads the record; nothing is written in. ----

export const initialsOf = (name: string) => name.replace(/^(Dr\.|Prof\.|Chief|Alhaji|Mrs?\.)\s+/i, "").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
const roomReady = (room: string) => ["Clean", "Inspected"].includes(hkStatus(room) ?? "");
const nightsBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000);

/** Live occupancy: rooms sold tonight of the rooms that can be sold, with today's movement. */
export const occupancyCard = () => {
  const { sold, toSell } = roomsTonight();
  return { sold, toSell, percent: toSell ? Math.round((sold / toSell) * 100) : 0, arriving: ARRIVALS.length, leaving: leavingToday().length };
};

/** Guests still to check in today, with how many of them have a ready room. */
export const deskQueue = () => {
  const waiting = [...ARRIVALS].sort((a, b) => a.eta.localeCompare(b.eta));
  return {
    faces: waiting.slice(0, 4).map(a => ({ initials: initialsOf(a.guest), name: a.guest })),
    more: Math.max(0, waiting.length - 4),
    count: waiting.length,
    ready: waiting.filter(a => a.room && roomReady(a.room)).length,
    notReady: waiting.filter(a => a.room && !roomReady(a.room)).length,
    noRoom: waiting.filter(a => !a.room).length,
  };
};

/** Housekeeping right now, across every room: dirty, being cleaned, inspected, out of order. */
export const housekeepingLive = () => {
  const ids = ROOMS.map(r => r.id), ooo = ids.filter(isOutOfOrder);
  const of = (st: string) => ids.filter(id => !ooo.includes(id) && hkStatus(id) === st).length;
  return { dirty: of("Dirty"), inProgress: of("In Progress"), inspected: of("Inspected"), outOfOrder: ooo.length };
};

export type TapeStay = { id: string; room: string; guest: string; initials: string; sub: string; start: Date; end: Date; status: Status; word: string; kind: "in-house" | "arriving" | "future" };

/** Every booking on the tape chart, coloured by what the desk needs to know about it. */
export const tapeStays = (): TapeStay[] => {
  const today = businessDay().getTime(), type = (room: string) => ROOMS.find(r => r.id === room)?.type ?? "";
  return gridBookings().filter(b => b.room).map(b => {
    const nights = nightsBetween(b.checkin, b.checkout), sub = `${nights} night${nights === 1 ? "" : "s"} · ${b.type ?? type(b.room)}`;
    const base = { id: b.id, room: b.room, guest: b.guest, initials: initialsOf(b.guest), start: b.checkin, end: b.checkout };
    if (b.status === "Checked in") {
      const out = b.checkout.getTime() === today;
      return { ...base, sub, kind: "in-house" as const, status: (b.vip ? "vip" : "checkedIn") as Status, word: out ? "Due out" : b.vip ? "VIP" : "Checked in" };
    }
    if (b.checkin.getTime() === today) {
      const ready = roomReady(b.room);
      return { ...base, sub, kind: "arriving" as const, status: (!ready ? "dirty" : b.vip ? "vip" : "ready") as Status, word: !ready ? "Room not ready" : b.vip ? "VIP arrival" : "Arriving" };
    }
    return { ...base, sub, kind: "future" as const, status: (b.status === "Pending" ? "dirty" : "ready") as Status, word: b.status };
  });
};

/** The tape chart's rows: every room with a booking in the window, in room order. */
export const tapeRooms = (from: Date, days: number) => {
  const end = from.getTime() + days * 86_400_000, rooms = new Set(tapeStays().filter(s => s.end.getTime() > from.getTime() && s.start.getTime() < end).map(s => s.room));
  return ROOMS.filter(r => rooms.has(r.id)).map(r => ({ room: r.id, type: r.type }));
};

/** Each room's tile on the room status matrix. */
export const matrixStatus = (id: string): { status: Status; word: string } => {
  const st = roomState(id);
  if (st === "Occupied") return { status: "checkedIn", word: "Occupied" };
  if (st === "Arriving today") return { status: "group", word: "Arriving today" };
  if (st === "Out of order") return { status: "outOfOrder", word: "Out of order" };
  if (st === "Being cleaned") return { status: "dirty", word: "Being cleaned" };
  return hkStatus(id) === "Inspected" ? { status: "ready", word: "Ready, free" } : { status: "inspect", word: "Awaiting inspection" };
};

/** VIP arrivals first, then the other things the desk must act on today. */
export const vipAlerts = () => [
  ...ARRIVALS.filter(a => a.vip).sort((a, b) => a.eta.localeCompare(b.eta)).map(a => ({
    id: a.id, initials: initialsOf(a.guest), name: a.guest,
    line: `${a.room ? `${a.type} ${a.room}` : `${a.type}, no room yet`} · ETA ${a.eta}`,
    status: (!a.room ? "dirty" : roomReady(a.room) ? "ready" : "dirty") as Status,
    word: !a.room ? "Needs a room" : roomReady(a.room) ? "Room ready" : "Room not ready",
    action: a.room ? { label: "Check in", screen: "check-in" as const, param: a.id } : { label: "Give a room", screen: "room-assignment" as const, param: "" },
  })),
  ...ARRIVALS.filter(a => !a.vip && !a.room).map(a => ({
    id: a.id, initials: initialsOf(a.guest), name: a.guest, line: `${a.type} · ETA ${a.eta}`, status: "dirty" as Status, word: "Needs a room",
    action: { label: "Give a room", screen: "room-assignment" as const, param: "" },
  })),
  ...overstaying().map(s => ({
    id: s.id, initials: initialsOf(s.guest), name: s.guest, line: `Room ${s.room} · due out ${s.checkoutTime}`, status: "vip" as Status, word: "Past check-out",
    action: { label: "Check out", screen: "check-out" as const, param: s.id },
  })),
];

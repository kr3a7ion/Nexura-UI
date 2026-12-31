// Front Office home: what today holds, counted from the hotel record (arrivals, stays, rooms), not written in.
import { ARRIVALS, STAYS, balanceOf, leavesToday, stayDates, gridBookings } from "./frontOffice";
import { nightOf, takenPct } from "./hotel";
import { heldFor } from "./roomSignals";
import { businessDay } from "./day";
import { isOutOfOrder } from "./maintenance";
import type { Status } from "../tokens";
import { ROOMS } from "./property";
import { now } from "./maintenance";
import { hkStatus } from "./housekeeping";


export const leavingToday = () => STAYS.filter(leavesToday);
/** Past the check-out time and still in the room. */
export const overstaying = () => leavingToday().filter(s => { const d = stayDates(s).checkout, [h, m] = s.checkoutTime.split(":").map(Number); d.setHours(h, m); return now() > d; });



// ---- The design guide's Front Office home (PRD B4.1). Each function reads the record; nothing is written in. ----

export const initialsOf = (name: string) => name.replace(/^(Dr\.|Prof\.|Chief|Alhaji|Mrs?\.)\s+/i, "").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
const roomReady = (room: string) => ["Clean", "Inspected"].includes(hkStatus(room) ?? "");
const nightsBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000);

/** Tonight's rooms: taken (in house, arriving or held for a group) of the rooms that can be sold, with today's movement. */
export const occupancyCard = () => {
  const { taken, toSell } = nightOf(businessDay());
  return { sold: taken, toSell, percent: takenPct(businessDay(), 1), arriving: ARRIVALS.length, leaving: leavingToday().length };
};

/** Guests still to come today, by the time they are due, each with where their room stands. */
export const arrivingToday = () => [...ARRIVALS].sort((a, b) => (a.eta || "99").localeCompare(b.eta || "99")).map(a => {
  const hk = a.room ? hkStatus(a.room) : undefined;
  const room: { status: Status; word: string } = !a.room ? { status: "dirty", word: "No room" } : isOutOfOrder(a.room) ? { status: "outOfOrder", word: "Out of order" }
    : hk === "Inspected" ? { status: "ready", word: "Ready" } : hk === "Clean" ? { status: "inspect", word: "Awaiting inspection" } : { status: "dirty", word: "Being cleaned" };
  return { id: a.id, guest: a.guest, vip: a.vip, room, line: `${a.eta ? `${a.eta} · ` : ""}${a.type}${a.room ? ` ${a.room}` : ""}, ${a.nights} night${a.nights === 1 ? "" : "s"}`, hasRoom: !!a.room };
});

/** Guests leaving today: those past their time first, then those who still owe money. */
export const leavingRows = () => {
  const late = new Set(overstaying().map(s => s.id));
  return leavingToday().map(s => ({ id: s.id, guest: s.guest, vip: s.vip, owes: Math.max(0, balanceOf(s)), late: late.has(s.id),
    line: `Room ${s.room} · ${late.has(s.id) ? `should have left by ${s.checkoutTime}` : `by ${s.checkoutTime}`}${heldFor(s).length ? " · lost item to hand over" : ""}` }))
    .sort((a, b) => Number(b.late) - Number(a.late) || b.owes - a.owes);
};

/** Empty rooms that can't be given out yet, by what they wait for. */
export const notReady = () => {
  const ids = ROOMS.map(r => r.id).filter(id => !isOutOfOrder(id) && !STAYS.some(s => s.room === id)), of = (st: string) => ids.filter(id => hkStatus(id) === st).length;
  const dirty = of("Dirty"), cleaning = of("In Progress"), toInspect = of("Clean");
  return { total: dirty + cleaning + toInspect, dirty, cleaning, toInspect };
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

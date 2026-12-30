// Dining reservations (PRD E1): tables booked ahead for a meal. A booking holds its table for two hours. Seating the
// party opens their bill on the till, so the floor, the kitchen and the bill all start from the same table. A party
// can only be marked "Completed" once that bill is closed, and only marked a no-show once their time has passed.
import { keep } from "../saved";
import { STAYS } from "./frontOffice";
import { now } from "./maintenance";
import { openOrder, order, orderOnTable, tables } from "./restaurant";

export type BookingStatus =
  | "Booked"
  | "Seated"
  | "Completed"
  | "No-show"
  | "Cancelled";
export type Booking = {
  id: string;
  at: Date;
  party: number;
  guest: string;
  phone?: string;
  table: string;
  status: BookingStatus;
  requests?: string;
  vip?: boolean;
  stayId?: string;
  orderId?: string;
  reason?: string;
  by: string;
};

/** How long a booking holds its table. */
export const HOLD_MINUTES = 120;
const MAX_PARTY = 20;
const BOOKINGS: Booking[] = [];
let seq = 0;

export const bookings = () =>
  [...BOOKINGS].sort((a, b) => a.at.getTime() - b.at.getTime());
export const booking = (id: string) => BOOKINGS.find((b) => b.id === id);
const seatsOf = (table: string) => tables().find((t) => t.id === table)?.seats;
const live = (b: Booking) => b.status === "Booked" || b.status === "Seated";
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
/** Days from the hotel's today: 0 today, 1 tomorrow. */
export const dayOffset = (d: Date) => {
  const a = new Date(now());
  a.setHours(0, 0, 0, 0);
  const b = new Date(d);
  b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
};
/** The guest room booking a dining booking belongs to, if any. */
export const stayOf = (b: Booking) =>
  b.stayId ? STAYS.find((s) => s.id === b.stayId) : undefined;

/** A live booking on the same table whose two-hour hold overlaps `at`. */
export function clashOn(table: string, at: Date, except?: string) {
  return BOOKINGS.find(
    (b) =>
      b.id !== except &&
      b.table === table &&
      live(b) &&
      Math.abs(b.at.getTime() - at.getTime()) < HOLD_MINUTES * 60000,
  );
}

export type NewBooking = {
  at: Date;
  party: number;
  guest: string;
  phone?: string;
  table: string;
  requests?: string;
  vip?: boolean;
  stayId?: string;
};

/** Book a table ahead. Returns the booking, or why it can't be made. */
export function addBooking(by: string, b: NewBooking): Booking | string {
  const guest = b.guest.trim();
  if (!guest) return "Enter the guest's name";
  if (!(Number.isInteger(b.party) && b.party >= 1 && b.party <= MAX_PARTY))
    return `Enter a party of 1 to ${MAX_PARTY}`;
  if (Number.isNaN(b.at.getTime())) return "Choose a date and time";
  if (b.at.getTime() < now().getTime()) return "That time has already passed";
  const seats = seatsOf(b.table);
  if (seats === undefined) return `There is no table ${b.table}`;
  if (b.party > seats)
    return `Table ${b.table} seats ${seats}. Choose a bigger table`;
  const clash = clashOn(b.table, b.at);
  if (clash)
    return `Table ${b.table} is held for ${clash.guest} at ${timeOf(clash.at)}`;
  if ((b.requests ?? "").length > 200)
    return "Keep the requests under 200 characters";
  const made: Booking = {
    ...b,
    guest,
    phone: b.phone?.trim() || undefined,
    requests: b.requests?.trim() || undefined,
    id: `DR-${String(++seq).padStart(3, "0")}`,
    status: "Booked",
    by,
  };
  BOOKINGS.push(made);
  return made;
}

/** Seat a booked party: opens their bill on the till for the table. */
export function seatBooking(by: string, id: string): string | null {
  const b = booking(id);
  if (!b) return "There is no such booking";
  if (b.status !== "Booked") return `This booking is ${b.status.toLowerCase()}`;
  if (!sameDay(b.at, now())) return "Only today's bookings can be seated";
  if (orderOnTable(b.table))
    return `Table ${b.table} still has an open bill. Close it or seat the party at another table`;
  const o = openOrder(by, { table: b.table, covers: b.party });
  if (typeof o === "string") return o;
  b.status = "Seated";
  b.orderId = o.id;
  return null;
}

/** Finish a seated party. Their bill must be closed on the till first. */
export function completeBooking(id: string): string | null {
  const b = booking(id);
  if (!b) return "There is no such booking";
  if (b.status !== "Seated") return "Only a seated party can be completed";
  if (b.orderId && order(b.orderId)?.status === "Open")
    return `Bill ${b.orderId} is still open. Take payment on the till first`;
  b.status = "Completed";
  return null;
}

/** Mark a booked party that never came. Only once their time has passed. */
export function markNoShow(id: string): string | null {
  const b = booking(id);
  if (!b) return "There is no such booking";
  if (b.status !== "Booked") return "Only a booked party can be a no-show";
  if (b.at.getTime() > now().getTime())
    return `Their table is booked for ${timeOf(b.at)}. Wait until then`;
  b.status = "No-show";
  return null;
}

/** Cancel a booking, with the reason the guest gave. */
export function cancelBooking(id: string, reason: string): string | null {
  const b = booking(id);
  if (!b) return "There is no such booking";
  if (b.status !== "Booked") return "Only a booked party can be cancelled";
  if (!reason.trim()) return "Enter the reason";
  b.status = "Cancelled";
  b.reason = reason.trim();
  return null;
}

/** Tables a walk-in party can sit at now: big enough, no open bill, and not held by a booking in the next two hours. */
export function freeTablesFor(party: number) {
  const t = now();
  return tables().filter(
    (x) => x.seats >= party && !orderOnTable(x.id) && !clashOn(x.id, t),
  );
}

/** Seat a walk-in party: opens their bill on the table. */
export function seatWalkIn(
  by: string,
  party: number,
  table: string,
): string | null {
  if (!(Number.isInteger(party) && party >= 1 && party <= MAX_PARTY))
    return `Enter a party of 1 to ${MAX_PARTY}`;
  const seats = seatsOf(table);
  if (seats === undefined) return `There is no table ${table}`;
  if (party > seats) return `Table ${table} seats ${seats}`;
  if (orderOnTable(table)) return `Table ${table} already has an open bill`;
  const clash = clashOn(table, now());
  if (clash)
    return `Table ${table} is held for ${clash.guest} at ${timeOf(clash.at)}`;
  const o = openOrder(by, { table, covers: party });
  return typeof o === "string" ? o : null;
}

/** Expected covers per half hour for one day, from live bookings. */
export function coversBySlot(day: Date) {
  const slots = new Map<string, number>();
  BOOKINGS.filter((b) => live(b) && sameDay(b.at, day)).forEach((b) => {
    const d = new Date(b.at);
    d.setMinutes(d.getMinutes() < 30 ? 0 : 30);
    const k = timeOf(d);
    slots.set(k, (slots.get(k) ?? 0) + b.party);
  });
  return [...slots.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slot, covers]) => ({ slot, covers }));
}

export const timeOf = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;


// Demo: a day of bookings around the lunch service that seedDemoBills sets up.
export const seedDemoDining = () => {
  const at = (dayAdd: number, h: number, m: number) => {
    const d = new Date(now());
    d.setDate(d.getDate() + dayAdd);
    d.setHours(h, m, 0, 0);
    return d;
  };
  const put = (b: Omit<Booking, "id" | "by">) => {
    BOOKINGS.push({
      ...b,
      id: `DR-${String(++seq).padStart(3, "0")}`,
      by: "Biodun Adeyemi",
    });
  };
  const inHouse = STAYS[1];
  put({
    at: at(0, 7, 30),
    party: 2,
    guest: "Ngozi Dike",
    table: "T01",
    status: "Completed",
  });
  put({
    at: at(0, 8, 30),
    party: 2,
    guest: "Fatima Ibrahim",
    phone: "0807 890 1234",
    table: "T09",
    status: "No-show",
  });
  const t03 = orderOnTable("T03");
  put({
    at: at(0, 9, 45),
    party: 4,
    guest: "Kelechi Nwosu",
    phone: "0803 456 7890",
    table: "T03",
    status: t03 ? "Seated" : "Booked",
    orderId: t03?.id,
  });
  put({
    at: at(0, 13, 0),
    party: 6,
    guest: "Bello family",
    phone: "0802 345 6789",
    table: "T04",
    status: "Booked",
    requests: "Birthday cake, one high chair",
    vip: true,
  });
  put({
    at: at(0, 13, 30),
    party: 2,
    guest: "Tunde Bakare",
    table: "T12",
    status: "Booked",
  });
  put({
    at: at(0, 19, 30),
    party: 8,
    guest: "Emeka Obi group",
    phone: "0806 789 0123",
    table: "T08",
    status: "Booked",
    requests: "Corporate dinner, needs the projector",
    vip: true,
  });
  if (inHouse)
    put({
      at: at(0, 20, 0),
      party: 2,
      guest: inHouse.guest,
      table: "T11",
      status: "Booked",
      requests: "Vegetarian, anniversary",
      stayId: inHouse.id,
    });
  put({
    at: at(0, 18, 0),
    party: 3,
    guest: "Amaka Eze",
    table: "T10",
    status: "Cancelled",
    reason: "Flight changed",
  });
  put({
    at: at(1, 13, 0),
    party: 4,
    guest: "Sadiq Musa",
    phone: "0809 111 2233",
    table: "T06",
    status: "Booked",
  });
  put({
    at: at(1, 19, 0),
    party: 6,
    guest: "Okoro family",
    table: "T10",
    status: "Booked",
    requests: "Window side if possible",
  });
};

keep("dining", { BOOKINGS, get seq() { return seq; }, set seq(v) { seq = v; } });

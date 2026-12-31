// The slide-in check-in (design guide Screen 4): the three steps the desk needs to put a guest in a room without
// leaving the page it is on: Guest, Room and key, Payment. It uses the same rules and the same checkIn() as the
// full six-step Check-In screen, so both always agree on rooms, prices and keys.
import { BUSINESS_DATE } from "../constants";
import { ARRIVALS, bookingBalance, bookingTotal, depositDue, type Arrival } from "./frontOffice";
import { hkRooms, type HKRoom } from "./housekeeping";
import { roomPrice } from "./property";
import { roomFree } from "./hotel";

export type PayMethod = "Cash" | "Card" | "Transfer" | "Corporate";
export const PAY_METHODS: PayMethod[] = ["Cash", "Card", "Transfer", "Corporate"];
export type KeyKind = "card" | "pin" | "both";

/** Today's arrivals not yet checked in. */
export const pendingArrivals = (): Arrival[] => ARRIVALS;
export const pendingArrival = (id: string) => ARRIVALS.find(a => a.id === id);

/** A room can be given out when it is clean or inspected and not out of order. */
export const roomReady = (r: Pick<HKRoom, "hkSt" | "note">) => (r.hkSt === "Clean" || r.hkSt === "Inspected") && !r.note.startsWith("Out of order");

/** Rooms this guest could take: empty tonight (or already theirs) and free for every night of the stay.
 *  The booked room first, then ready rooms of the booked type, then other ready rooms, then rooms still being cleaned. */
export const roomsForArrival = (a: Arrival) =>
  hkRooms()
    .filter(r => (r.guestState === "Vacant" || r.id === a.room) && roomFree(r.id, BUSINESS_DATE, a.nights, a.id))
    .map(r => ({ id: r.id, type: r.type, floor: r.floor, ready: roomReady(r), hkSt: r.hkSt, booked: r.id === a.room }))
    .sort((x, y) => Number(y.booked) - Number(x.booked) || Number(y.ready) - Number(x.ready) || Number(y.type === a.type) - Number(x.type === a.type) || x.id.localeCompare(y.id));

/** The room the drawer suggests: the booked room if ready, else the first ready room of the booked type. */
export const suggestedRoom = (a: Arrival) => {
  const rooms = roomsForArrival(a).filter(r => r.ready);
  return rooms.find(r => r.booked)?.id ?? rooms.find(r => r.type === a.type)?.id ?? null;
};

/** Is this a lower room type than the one booked? */
export const lowerThanBooked = (a: Pick<Arrival, "type">, roomType?: string) => !!roomType && roomPrice(roomType) < roomPrice(a.type);
/** What the stay costs in the chosen room. A dearer room needs no approval: the guest pays its rate. In a lower room the
 *  price drops to that room's, unless the guest already booked for less. */
export const quote = (a: Arrival, roomType?: string) => {
  const own = roomType ? roomPrice(roomType) : a.rate, booked = roomPrice(a.type), lower = lowerThanBooked(a, roomType);
  const nightly = lower ? Math.min(own, a.rate) : own > booked ? Math.max(own, a.rate) : a.rate;
  const rooms = nightly * a.nights, extras = (a.extras ?? []).reduce((n, e) => n + e.price, 0), b = { ...a, rate: nightly };
  const total = bookingTotal(b);
  return { nightly, upgrade: nightly > a.rate, lower, rooms, extras, vat: total - rooms - extras, total, paid: a.paid, balance: bookingBalance(b),
    /** What the desk takes now: the deposit less what was already paid. */ deposit: depositDue(b) };
};

/** The payment check-in records: the deposit still due, or nothing when it is already paid or a company pays later. */
export const paymentAtCheckIn = (deposit: number, method: string, ref?: string) => deposit > 0 && !/^corporate/i.test(method) ? { amount: deposit, method, ref } : null;

export type QuickState = {
  idNumber: string; idSeen: boolean; signed: boolean;
  room: string | null; ready: boolean; keys: KeyKind; cards: number; encoded: boolean; code: string;
  method: PayMethod; cash: number; reference: string; po: string;
};

/** What still stops each step, in plain words; null when the step is complete. */
export const stepProblem = (step: 1 | 2 | 3, s: QuickState, deposit: number): string | null => {
  if (step === 1) return !s.idNumber.trim() ? "Enter the guest's ID number." : !s.idSeen ? "Tick that you have seen the ID." : !s.signed ? "Tick that the guest signed the registration card." : null;
  if (step === 2) return !s.room ? "Choose a room." : !s.ready ? "That room is not clean yet. Choose a ready room." : s.keys !== "card" && !s.code ? "Make the door passcode." : s.keys !== "pin" && !s.encoded ? `Encode the ${s.cards > 1 ? `${s.cards} cards` : "card"} on the encoder.` : null;
  if (deposit <= 0) return null; // already paid when booking
  if (s.method === "Cash") return s.cash < deposit ? `Collect the ₦${deposit.toLocaleString()} deposit.` : null;
  if (s.method === "Corporate") return !s.po.trim() ? "Enter the company's purchase order number." : null;
  return !s.reference.trim() ? `Enter the ${s.method === "Card" ? "card terminal" : "transfer"} reference.` : null;
};

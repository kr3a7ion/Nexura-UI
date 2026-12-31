// Actions that touch more than one department. Each one changes every record involved,
// so a screen never has to keep two departments in step by itself.
// PR C adds the bell: each action will also tell the people who need to know.
import { issueGuestLink } from "./guestLinks";
import { BUSINESS_DATE } from "../constants";
import { CHARGES, DESK_LIMIT, addDiscount, discountOf, setRoomRate, voidCharge, type ChargeRow } from "./frontOffice";
import { approvable, requestApproval } from "./approvals";
import { ARRIVALS, STAYS, gridBookings, bookedOn, nextBookingId, initials, addFutureBooking, addArrival, arrivalToStay, endStay, setBookingRoom, setLateCheckout, stayDates, addNights, nightlyRate, postCharge, setStayRoom, takeOffNights, takePayment, type BookingDetails, type BookingExtra } from "./frontOffice";
import { endBooking } from "./cancellation";
import { updateRoom, hkStatus, hkRooms } from "./housekeeping";
import { notify } from "./notify";
import { ROOMS, roomTypeNames } from "./property";
import { heldOn } from "./groups";
import { closures } from "./roomSignals";
import { workOrder, workOrders, isOpen, moveWorkOrder, isOutOfOrder } from "./maintenance";
import { issueStayKeys, cancelStayKeys, rekeyStay, type KeyChoice } from "./access";
import { roomState } from "./rooms";
import { recordGuest, visitNumber } from "./guests";
import { chargeToRoom, closedOrders, menuItem, openOrders, orderLines, orderTotals, type OrderLine } from "./restaurant";
import { vatOf, withVat } from "./tax";
import { isLateCheckout } from "./extras";
import { bookingPolicy } from "./bookingPolicy";
import { closeRequestsOf } from "./guestRequests";
import { postWaitingTrips } from "./guestServices";

const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// True when nobody holds the room on any of the nights from checkin for that many nights.
// `except` is the booking being placed, so its own current room does not count against it.
export const roomFree = (room: string, checkin: Date, nights: number, except?: string) => {
  const from = day(checkin), to = addDays(from, nights);
  return !gridBookings().some(b => b.id !== except && b.room === room && day(b.checkin) < to && day(b.checkout) > from);
};

/** One night of one room type, or of the whole hotel with no type. Every screen that shows free rooms or a booked
 *  percentage asks here, so they always agree. `toSell` leaves out rooms Maintenance has closed that night, `taken` is
 *  bookings (with or without a room yet) plus rooms held for groups. `except` is a group whose own rooms are changing. */
export const nightOf = (night: Date, type?: string, except?: string): { total: number; toSell: number; booked: number; held: number; taken: number; free: number } => {
  if (!type) return roomTypeNames().map(t => nightOf(night, t, except)).reduce((a, b) => ({ total: a.total + b.total, toSell: a.toSell + b.toSell, booked: a.booked + b.booked,
    held: a.held + b.held, taken: a.taken + b.taken, free: a.free + b.free }), { total: 0, toSell: 0, booked: 0, held: 0, taken: 0, free: 0 });
  const n = day(night); n.setHours(12);
  const shut = closures().filter(c => day(n) >= c.from && day(n) <= c.until).map(c => c.room), rooms = ROOMS.filter(r => r.type === type);
  const toSell = rooms.filter(r => !shut.includes(r.id)).length, booked = bookedOn(type, n), held = heldOn(type, n, except).reduce((t, g) => t + g.rooms, 0);
  return { total: rooms.length, toSell, booked, held, taken: booked + held, free: Math.max(0, toSell - booked - held) };
};
const nightsFrom = (from: Date, nights: number) => Array.from({ length: Math.max(1, nights) }, (_, i) => addDays(day(from), i));
/** How much of the hotel is taken over some nights, in percent. */
export const takenPct = (from: Date, nights: number) => {
  const all = nightsFrom(from, nights).map(n => nightOf(n)), toSell = all.reduce((t, n) => t + n.toSell, 0);
  return toSell ? Math.round(Math.min(1, all.reduce((t, n) => t + n.taken, 0) / toSell) * 100) : 0;
};
// How many rooms of a type are still free on every night of a stay.
export const typeAvailable = (type: string, checkin: Date, nights: number) => Math.min(...nightsFrom(checkin, nights).map(n => nightOf(n, type).free));
/** Why a group can't hold these rooms, or null. */
export const whyNotHold = (rooms: Record<string, number>, checkin: Date, checkout: Date, except?: string) => {
  const nights = Math.round((day(checkout).getTime() - day(checkin).getTime()) / 86400000);
  if (!(nights > 0)) return "Departure must be after arrival.";
  for (const [type, n] of Object.entries(rooms)) {
    if (!(n > 0)) continue;
    const free = Math.min(...nightsFrom(checkin, nights).map(d => nightOf(d, type, except).free));
    if (n > free) return free > 0 ? `Only ${free} ${type} room${free === 1 ? " is" : "s are"} free on every one of those nights.` : `No ${type} rooms are free on every one of those nights.`;
  }
  return null;
};

/** Money the guest hands over: how much, how, and the terminal or transfer reference. */
export type PaymentIn = { amount: number; method: string; ref?: string };
export type NewBooking = { guest: string; room: string; type: string; checkin: Date; nights: number; rate: number; source: string; vip?: boolean; status?: "Confirmed" | "Pending"; extras?: BookingExtra[]; details?: BookingDetails; payment?: PaymentIn; by?: string };
// Saves a booking, or returns null when the room is already taken on one of those nights.
// A booking starting today joins today's arrivals, so Check-In offers it.
export const addBooking = (b: NewBooking) => {
  if (day(b.checkin) < day(BUSINESS_DATE)) return null; // nobody can arrive in the past
  // A chosen room must be free, and the type must have a room left once bookings with no room yet are counted.
  if (b.nights < 1 || (b.room && !roomFree(b.room, b.checkin, b.nights)) || typeAvailable(b.type, b.checkin, b.nights) < 1) return null;
  const id = nextBookingId(), status = b.status ?? "Confirmed";
  if (day(b.checkin).getTime() === day(BUSINESS_DATE).getTime())
    addArrival({ id, guest: b.guest, av: initials(b.guest), room: b.room, type: b.type, eta: b.details?.eta ?? "", nights: b.nights, rate: b.rate, vip: !!b.vip, requests: b.details?.requests ?? "", paid: 0, extras: b.extras, details: b.details, source: b.source, status, risk: false });
  else addFutureBooking({ id, room: b.room, guest: b.guest, checkin: day(b.checkin), checkout: addDays(day(b.checkin), b.nights), status, rate: b.rate, source: b.source, vip: !!b.vip, type: b.type, paid: 0, extras: b.extras, details: b.details });
  recordGuest(b.guest, b.details ?? {}, id, b.vip);
  if (b.payment) takePayment(id, b.payment.amount, b.payment.method, b.by ?? "Front desk", b.payment.ref);
  notify("booking.made", { title: `New booking: ${b.guest}`, body: `${b.room ? `Room ${b.room}` : `${b.type}, room at check-in`}, ${b.nights} night${b.nights === 1 ? "" : "s"} from ${day(b.checkin).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.`, link: { screen: "reservation-grid", label: "Reservation Grid" } });
  return id;
};

/** Someone is still in the room, even if they are due to leave today. */
const occupied = (room: string) => STAYS.some(s => s.room === room);

// Turns today's arrival into a guest in the room; Housekeeping then sees a stayover. `payment` is what the desk takes
// now; what was paid on the booking is already on it.
export const checkIn = (arrivalId: string, room: string, rate: number, payment: PaymentIn | null, by = "Front desk", keys?: KeyChoice) => {
  // The room must be empty now, free for every night of the stay, and not out of order.
  const a = ARRIVALS.find(x => x.id === arrivalId);
  if (!a || occupied(room) || isOutOfOrder(room) || !roomFree(room, BUSINESS_DATE, a.nights, a.id)) return null;
  const stay = arrivalToStay(arrivalId, room, rate);
  if (stay) {
    recordGuest(stay.guest, stay.details ?? {}, stay.id, stay.vip); // the ID checked at the desk goes on the profile
    stay.visits = visitNumber(stay.id);
    if (payment) takePayment(stay.id, payment.amount, payment.method, by, payment.ref);
    if (a.extras?.some(e => isLateCheckout(e.name))) setLateCheckout(stay.id, "14:00");
    issueStayKeys(stay.id, by, keys); // the cards and passcode chosen at the desk, valid to the departure check-out time
    issueGuestLink({ name: by, role: "FD" }, stay.id); // for the QR code on the stay pass
    postWaitingTrips(stay.id); // an airport pickup that came back before the guest was in goes on the new bill
    notify("guest.checkedIn", { title: `${stay.guest} checked in to room ${room}`, body: "Now a stayover on the Housekeeping board." });
  }
  return stay;
};

// A walk-in is a booking for tonight checked in straight away.
export const walkIn = (b: Omit<NewBooking, "checkin" | "status" | "payment">, payment: PaymentIn | null, by = "Front desk", keys?: KeyChoice) => {
  if (occupied(b.room)) return null;
  const id = addBooking({ ...b, checkin: BUSINESS_DATE });
  return id ? checkIn(id, b.room, b.rate, payment, by, keys) : null;
};

/** Room service bills still open for this guest's room. They must be charged or closed before the guest leaves. */
export const openMeals = (stayId: string) => {
  const s = STAYS.find(x => x.id === stayId);
  return s ? openOrders().filter(o => o.room === s.room && o.lines.length).map(o => ({ id: o.id, total: orderTotals(o.id).total, room: s.room, guest: s.guest })) : [];
};
export const mealToBill = (m: ReturnType<typeof openMeals>[number], by: string) => chargeToRoom(m.id, m.room, m.guest, by);

/** What leaving today does to the bill: the nights not used, their price, and the hotel's fee, all with VAT. The first
 *  night is always paid. Null when there is nothing to take off, or the room is on a company's account. */
export const earlyLeaving = (stayId: string) => {
  const s = STAYS.find(x => x.id === stayId); if (!s) return null;
  const left = Math.round((day(stayDates(s).checkout).getTime() - day(BUSINESS_DATE).getTime()) / 86400000), nights = Math.min(left, s.nights - 1);
  const room = (CHARGES[stayId] ?? []).filter(c => c.cat === "Room" && !c.reversed && !c.movedTo).reduce((n, c) => n + c.amount, 0), off = nightlyRate(s) * nights;
  if (nights < 1 || room < off) return null;
  const fee = Math.round(nightlyRate(s) * bookingPolicy().earlyPct / 100);
  return { nights, off: withVat(off), feeNet: fee, fee: withVat(fee) };
};
/** Takes the unused nights off, adds the fee and ends the stay today. Check-out follows. */
export const leaveEarly = (stayId: string, by: string): string | null => {
  const q = earlyLeaving(stayId);
  if (!q || !takeOffNights(stayId, q.nights, by)) return "There are no unused nights to take off.";
  if (q.feeNet > 0) postCharge(stayId, "Extras", "Fee for leaving early", q.feeNet, 1, by);
  return null;
};

// Ends the stay and puts the room on the Housekeeping board to be cleaned.
export const checkOut = (stayId: string, by = "Front desk") => {
  if (openMeals(stayId).length) return null;
  const s = endStay(stayId);
  if (s) {
    closeRequestsOf(s.id, by); // nothing more to do for a guest who has gone
    cancelStayKeys(s.id, by); // no key outlives the stay
    updateRoom(s.room, { hkSt: "Dirty", awaitingInspection: false, note: "", dirtiedBy: s.id });
    notify("guest.checkedOut", { title: `Room ${s.room} is free to clean`, body: `${s.guest} checked out.`, people: [attendantOf(s.room)], link: { screen: "hk-board", label: "Housekeeping Board" } });
  }
  return s;
};

const nightsFromToday = (stayId: string) => {
  const s = STAYS.find(x => x.id === stayId)!;
  return Math.max(1, Math.round((day(stayDates(s).checkout).getTime() - day(BUSINESS_DATE).getTime()) / 86400000));
};
/** More nights in the same room. The keys follow by themselves: they run to the stay's check-out time. */
export const extendStay = (stayId: string, nights: number, by: string): string | null => {
  const s = STAYS.find(x => x.id === stayId); if (!s) return "That guest is not in house.";
  if (!Number.isInteger(nights) || nights < 1 || nights > 30) return "Extend by 1 to 30 nights.";
  if (!roomFree(s.room, stayDates(s).checkout, nights, s.id)) return `Room ${s.room} is booked from ${s.checkout}. Move the guest to another room first.`;
  addNights(s.id, nights, by);
  return null;
};
/** Rooms a guest can move to: ready now and free for the rest of the stay. */
export const roomsToMoveTo = (stayId: string) => {
  const s = STAYS.find(x => x.id === stayId); if (!s) return [];
  return ROOMS.filter(r => r.id !== s.room && ["Ready", "Awaiting inspection"].includes(roomState(r.id)) && roomFree(r.id, BUSINESS_DATE, nightsFromToday(stayId), s.id));
};
/** Moves an in-house guest: new room on the stay, old keys stopped and new ones issued, old room to Housekeeping dirty.
 *  The nightly rate stays as it was; a different price is a rate change for approval. */
export const moveStay = (stayId: string, room: string, by: string, reason: string): string | null => {
  const s = STAYS.find(x => x.id === stayId); if (!s) return "That guest is not in house.";
  if (reason.trim().length < 3) return "Say why the guest is moving.";
  if (!roomsToMoveTo(stayId).some(r => r.id === room)) return `Room ${room} is not ready and free for the rest of this stay.`;
  const old = s.room;
  setStayRoom(stayId, room);
  for (const o of openOrders()) if (o.room === old) o.room = room; // a meal on its way follows the guest
  rekeyStay(stayId, by, `Moved to room ${room}`);
  updateRoom(old, { hkSt: "Dirty", awaitingInspection: false, note: "" });
  notify("guest.moved", { title: `${s.guest} moved from room ${old} to ${room}`, body: `Room ${old} is free to clean. ${reason.trim()}`, people: [attendantOf(old)], link: { screen: "hk-board", label: "Housekeeping Board" } });
  return null;
};

/** Changes the desk asks a manager for: a large discount, a different room rate, a large void. */
export const discountChange = approvable("stay.discount", (approver, stayId: string, amount: number, reason: string) => addDiscount(stayId, amount, approver, reason));
export const rateChange = approvable("stay.rate", (_, stayId: string, rate: number) => setRoomRate(stayId, rate));
const voidChange = approvable("stay.void", (_, stayId: string, line: number, by: string, reason: string) => voidCharge(stayId, line, by, reason));

/** Discounts on one stay add up, so a large one is not split into small ones under the limit. */
export const deskMayDiscount = (stayId: string, amount: number) => discountOf(stayId) + amount <= DESK_LIMIT;

// One item of a food order charged to the room. The bill shows the order as one line, so the line is reversed and the rest
// of the order posted again in its place, on the same day.
const foodOrder = (stayId: string, c?: ChargeRow) => c?.cat === "Restaurant" && !c.reversed && !c.movedTo ? closedOrders().find(o => o.stayId === stayId && c.desc.startsWith(`${o.id},`)) : undefined;
const counted = (l: OrderLine) => l.state !== "Voided" && l.state !== "Comped";
/** What can come off a food charge short of the whole of it: an item, or some of its quantity. */
export const itemsOnCharge = (stayId: string, line: number) => {
  const items = foodOrder(stayId, CHARGES[stayId]?.[line])?.lines.filter(counted) ?? [];
  return items.flatMap(l => Array.from({ length: l.qty }, (_, i) => l.qty - i)
    .filter(qty => items.length > 1 || qty < l.qty)
    .map(qty => ({ n: l.n, qty, label: `${qty}${qty < l.qty ? ` of ${l.qty}` : ""} × ${menuItem(l.itemId)?.name ?? "item"}`, total: withVat(qty * l.price) })));
};
const takeOffItem = (stayId: string, orderId: string, n: number, by: string, reason: string, qty?: number) => {
  const line = (CHARGES[stayId] ?? []).findIndex(c => foodOrder(stayId, c)?.id === orderId), c = CHARGES[stayId]?.[line];
  const o = foodOrder(stayId, c), l = o?.lines.find(x => x.n === n);
  const off = qty ?? l?.qty ?? 0;
  if (!c || !o || !l || !counted(l) || off < 1 || off > l.qty || !voidCharge(stayId, line, by, reason)) return false;
  if (off < l.qty) { // the ones taken off become a voided line of their own
    l.qty -= off;
    o.lines.push({ ...l, n: Math.max(...o.lines.map(x => x.n)) + 1, qty: off, state: "Voided", reason });
  } else Object.assign(l, { state: "Voided", reason });
  const rest = c.amount - off * l.price, tax = vatOf(rest);
  if (rest > 0) CHARGES[stayId].push({ ...c, desc: `${c.desc.split(": ")[0]}: ${orderLines(o)}`, unit: rest, amount: rest, tax, reversed: false, voidedBy: undefined, voidReason: undefined });
  Object.assign(o, { amount: rest + tax, vat: tax });
  return true;
};
const itemChange = approvable("stay.void-item", (_, stayId: string, orderId: string, n: number, by: string, reason: string, qty?: number) => takeOffItem(stayId, orderId, n, by, reason, qty));
/** Takes one item, or `qty` of it, off a food charge, under the same limit as a void. Items taken off one order add up. */
export const voidItemOrAsk = (stayId: string, line: number, n: number, by: string, reason: string, qty?: number): "Voided" | "Asked" | string => {
  const s = STAYS.find(x => x.id === stayId), o = foodOrder(stayId, CHARGES[stayId]?.[line]), l = o?.lines.find(x => x.n === n);
  if (!s || !o || !l || !counted(l)) return "That item can no longer be taken off.";
  if (reason.trim().length < 3) return "Say why the item is taken off.";
  const off = qty ?? l.qty, total = withVat(off * l.price), before = o.lines.filter(x => x.state === "Voided").reduce((t, x) => t + withVat(x.qty * x.price), 0);
  if (before + total <= DESK_LIMIT) return takeOffItem(stayId, o.id, n, by, reason, off) ? "Voided" : "That item can no longer be taken off.";
  requestApproval({ kind: "Void", dept: "Front Office", ref: `${stayId}/${o.id}/${n}`, title: `${s.guest}, room ${s.room}`, detail: `₦${total.toLocaleString()} off: ${off} × ${menuItem(l.itemId)?.name}`,
    reason: reason.trim(), requestedBy: by, change: itemChange(stayId, o.id, n, by, reason.trim(), off) });
  return "Asked";
};

/** A void up to DESK_LIMIT is done at the desk; a bigger one waits for a manager (approvals "Void").
 *  Returns "Voided", "Asked", or why it can't be done. */
export const voidOrAsk = (stayId: string, line: number, by: string, reason: string): "Voided" | "Asked" | string => {
  const s = STAYS.find(x => x.id === stayId), c = CHARGES[stayId]?.[line];
  if (!s || !c || c.reversed || c.movedTo) return "That line can no longer be voided.";
  if (reason.trim().length < 3) return "Say why the line is voided.";
  const total = c.amount + c.tax;
  if (total <= DESK_LIMIT) return voidCharge(stayId, line, by, reason) ? "Voided" : "That line can no longer be voided.";
  requestApproval({ kind: "Void", dept: "Front Office", ref: `${stayId}/${line}`, title: `${s.guest}, room ${s.room}`, detail: `₦${total.toLocaleString()} off: ${c.desc}`,
    reason, requestedBy: by, change: voidChange(stayId, line, by, reason) });
  return "Asked";
};

// Closing or cancelling the last order that held a room sends it to Housekeeping dirty, not straight to sale.
// Only a verified job can be closed; cancelling needs a reason. Returns why it was refused, if it was.
export const finishWorkOrder = (id: string, status: "Closed" | "Cancelled", by: string, note = "") => {
  const w = workOrder(id); if (!w) return { refused: "There is no such work order.", backToHousekeeping: false };
  const refused = moveWorkOrder(id, status, { by, note });
  if (refused) return { refused, backToHousekeeping: false };
  const backToHousekeeping = !!w.room && w.outOfOrder && !isOutOfOrder(w.room) && !STAYS.some(s => s.room === w.room);
  if (backToHousekeeping) {
    updateRoom(w.room!, { hkSt: "Dirty", awaitingInspection: false, note: "Back from maintenance: clean before it is sold" });
    notify("room.backFromMaintenance", { title: `Room ${w.room} is back from maintenance`, body: "Clean and inspect it before it is sold.", people: [attendantOf(w.room!)], link: { screen: "hk-board", label: "Housekeeping Board" } });
  }
  notify("workOrder.closed", { title: `${w.id} ${status === "Closed" ? "is done" : "was cancelled"}: ${w.title}`, body: status === "Closed" ? w.resolution ?? "" : note, people: [w.reportedBy], link: { screen: "work-order-detail", label: "Work Order", param: w.id } });
  return { refused: null, backToHousekeeping };
};

// Rooms a booking (today's arrival or a later one) can be given: its booked type, free for every night
// of the stay and not out of order, ready rooms first so the guest is not kept waiting.
export const roomsForBooking = (id: string) => {
  const a = ARRIVALS.find(x => x.id === id), g = a ? null : gridBookings().find(x => x.id === id);
  const b = a ? { type: a.type, checkin: BUSINESS_DATE, nights: a.nights }
    : g ? { type: g.type ?? ROOMS.find(r => r.id === g.room)?.type ?? "", checkin: g.checkin, nights: Math.round((day(g.checkout).getTime() - day(g.checkin).getTime()) / 86400000) } : null;
  if (!b) return [];
  const ready = (r: string) => ["Clean", "Inspected"].includes(hkStatus(r) ?? "") ? 0 : 1;
  return ROOMS.filter(r => r.type === b.type && !isOutOfOrder(r.id) && roomFree(r.id, b.checkin, b.nights, id))
    .map(r => r.id).sort((x, y) => ready(x) - ready(y) || x.localeCompare(y));
};
export const assignRoom = (id: string, room: string) => {
  if (!roomsForBooking(id).includes(room)) return false;
  setBookingRoom(id, room);
  return true;
};
/** The room is released, and the no-show fee in the hotel's terms is kept from what the guest paid (mock/cancellation.ts). */
export const markNoShow = (arrivalId: string, reason: string, by = "Front desk") => endBooking(arrivalId, "No Show", reason, by);
const attendantOf = (room: string) => hkRooms().find(r => r.id === room)?.attendant ?? "";

/** Takes a room off the hotel's list. Refused while anyone is in it, has booked it, or Maintenance has a job on it. */
export const removeRoom = (id: string): string | null => {
  const i = ROOMS.findIndex(r => r.id === id); if (i < 0) return `There is no room ${id}.`;
  const held = gridBookings().find(b => b.room === id && day(b.checkout) >= day(BUSINESS_DATE));
  if (held) return `Room ${id} is booked for ${held.guest}. Move them to another room first.`;
  const job = workOrders().find(w => w.room === id && isOpen(w));
  if (job) return `Room ${id} has an open work order, ${job.id}. Close it first.`;
  ROOMS.splice(i, 1);
  return null;
};

// Guests waiting for a room of a type that is full for their nights. Rooms are offered in the order of the list: two
// guests are never told about the same room. The Waitlist screen owns the list; Suite Home counts it.
import { keep } from "../saved";
import { kept } from "../suite/useKept";
import { businessDay } from "./day";
import type { BookingDetails } from "./frontOffice";
import { addBooking, roomFree, typeAvailable } from "./hotel";
import { isOutOfOrder } from "./maintenance";
import { ROOMS, roomPrice } from "./property";
import { closedOn } from "./roomSignals";

export type WLEntry = {
  id: string; guest: string; phone: string; email: string; vip?: boolean;
  type: string; from: Date; to: Date; /** The day they were put on the list. */ since: Date;
  source: string; notes: string; /** When the desk last called them. */ calledAt?: Date;
};
/** An entry whose nights have passed stays this long, so the desk can ask for new dates. */
export const KEEP_DAYS = 7;

const DAY = 86400000, on = (month: number, day: number, h = 0, m = 0) => new Date(2026, month - 1, day, h, m);
const daysFrom = (a: Date, b: Date) => Math.round((new Date(b).setHours(0, 0, 0, 0) - new Date(a).setHours(0, 0, 0, 0)) / DAY);

export const WAITLIST = kept<WLEntry>([
  { id: "WL-018", guest: "Amara Nwosu", phone: "+234 802 111 2233", email: "amara@nwosu.ng", vip: true, type: "Suite", from: on(6, 24), to: on(6, 27), since: on(6, 22), source: "Phone", notes: "Prefers a high floor" },
  { id: "WL-017", guest: "Kunle Badmus", phone: "+234 803 445 6677", email: "kunle@badmus.com", type: "Suite", from: on(6, 25), to: on(6, 27), since: on(6, 21), source: "Walk-in", notes: "Travelling with spouse", calledAt: on(6, 24, 9, 14) },
  { id: "WL-016", guest: "Sade Oladipo", phone: "+234 809 900 1122", email: "sade@gmail.com", type: "Suite", from: on(6, 25), to: on(6, 26), since: on(6, 23), source: "Online", notes: "" },
  { id: "WL-015", guest: "Emeka Obi", phone: "+234 706 334 5566", email: "emeka@nwosu.ng", type: "Suite", from: on(6, 24), to: on(6, 26), since: on(6, 19), source: "Referral", notes: "Referred by GRP-001", calledAt: on(6, 23, 16, 40) },
  { id: "WL-014", guest: "Funke Abosede", phone: "+234 812 667 8899", email: "funke@abosede.ng", type: "Standard", from: on(6, 20), to: on(6, 22), since: on(6, 18), source: "Phone", notes: "Asked for a ground-floor room" },
]);

export const nightsOf = (e: Pick<WLEntry, "from" | "to">) => daysFrom(e.from, e.to);
export const daysWaiting = (e: WLEntry) => Math.max(0, daysFrom(e.since, businessDay()));
/** Nobody can arrive on a day that has gone. */
export const datesPassed = (e: WLEntry) => daysFrom(businessDay(), e.from) < 0;
/** The list as it stands today: entries whose nights ended more than a week ago have dropped off. */
export const waiting = () => WAITLIST.value.filter(e => daysFrom(e.to, businessDay()) <= KEEP_DAYS);

const nightsFrom = (from: Date, nights: number) => Array.from({ length: nights }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i));
const closed = (room: string, from: Date, nights: number) => nightsFrom(from, nights).some(d => closedOn(room, d));
/** The room each waiting guest can be offered now, in the order of the list. A room, or the last one of its type, offered
 *  to one guest is not offered to the next guest who wants the same nights. */
export const roomsToOffer = (list = waiting()): Map<string, string> => {
  const offers = new Map<string, string>(), given: { e: WLEntry; room: string }[] = [];
  for (const e of list) {
    const nights = nightsOf(e); if (datesPassed(e) || nights < 1) continue;
    const clash = given.filter(g => g.e.type === e.type && g.e.from < e.to && g.e.to > e.from);
    // Counted night by night: two offers for stays that follow each other take one room, not two.
    if (nightsFrom(e.from, nights).some(d => typeAvailable(e.type, d, 1) - clash.filter(g => g.e.from <= d && g.e.to > d).length < 1)) continue;
    const room = ROOMS.find(r => r.type === e.type && !isOutOfOrder(r.id) && !clash.some(g => g.room === r.id) && !closed(r.id, e.from, nights) && roomFree(r.id, e.from, nights));
    if (room) { offers.set(e.id, room.id); given.push({ e, room: room.id }); }
  }
  return offers;
};

/** The guest said yes: a real booking for their nights, and they come off the list. Null when the room has just gone. */
export const bookFromWaitlist = (e: WLEntry, room: string, by: string): string | null => {
  const details: BookingDetails = { phone: e.phone, email: e.email, requests: e.notes };
  const id = addBooking({ guest: e.guest, room, type: e.type, checkin: e.from, nights: nightsOf(e), rate: roomPrice(e.type), source: e.source, vip: e.vip, details, by });
  if (id) WAITLIST.value = WAITLIST.value.filter(x => x.id !== e.id);
  return id;
};

/** Puts one guest in the place of another in the order rooms are offered; the rest move along. */
export const takePlace = (list: WLEntry[], id: string, other: string) => {
  const from = list.findIndex(e => e.id === id), to = list.findIndex(e => e.id === other); if (from < 0 || to < 0 || from === to) return list;
  const next = [...list], [one] = next.splice(from, 1); next.splice(to, 0, one); return next;
};

keep("waitlist-dates", { WAITLIST }); // a new name: entries saved before had their dates as typed words

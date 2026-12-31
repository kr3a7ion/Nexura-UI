// Guest profiles: one per person, made the first time they book and found again by phone, ID number or name. A profile
// keeps what the hotel knows about the person; their stays and money are read from the bookings, never copied.
// shortcut: held in browser memory; the hotel server stores them once it exists.
import { keep } from "../saved";
import { EMPTY_HOTEL } from "../constants";
import { STAYS, balanceOf, bookingBalance, endedStays, paidByGuest, openBookings, reservations, type BookingDetails, type Reservation } from "./frontOffice";
import { businessDay } from "./day";

/** The IDs the desk accepts, in every form that asks for one. */
export const ID_TYPES = ["International Passport", "NIN", "National ID", "Driver's Licence", "Voter's Card"];
export const NATIONALITIES = ["Nigerian", "Ghanaian", "Kenyan", "South African", "British", "American", "Other"];
/** A NIN slip and a voter's card carry no expiry date. */
export const NO_EXPIRY = ["NIN", "Voter's Card"];

export type GuestTier = "" | "Gold" | "Platinum";
export type GuestNote = { text: string; by: string; at: string };
export type GuestProfile = {
  id: string; name: string; phone: string; email: string; nationality: string; address: string;
  company: string; companyAddress: string; companyTin: string; idType: string; idNumber: string;
  vip: boolean; tier: GuestTier; blacklist: boolean; allergy: string; notes: GuestNote[];
  /** Booking numbers, oldest first. */ bookings: string[];
  /** Stays before this system kept the bookings. */ earlier: { stays: number; spent: number; last: string };
};
export type GuestContact = Pick<GuestProfile, "name" | "phone" | "email" | "nationality" | "address" | "company" | "companyAddress" | "companyTin" | "tier" | "allergy">;

const PROFILES: GuestProfile[] = [];
const digits = (s = "") => s.replace(/\D/g, "").slice(-10); // 0803… and +234 803… are the same number
const same = (a = "", b = "") => a.trim().toLowerCase() === b.trim().toLowerCase();
const nextId = () => `G-${String(Math.max(0, ...PROFILES.map(p => Number(p.id.slice(2)))) + 1).padStart(3, "0")}`;
const blank = (name: string): GuestProfile => ({ id: nextId(), name, phone: "", email: "", nationality: "", address: "", company: "", companyAddress: "", companyTin: "", idType: "", idNumber: "",
  vip: false, tier: "", blacklist: false, allergy: "", notes: [], bookings: [], earlier: { stays: 0, spent: 0, last: "" } });

/** The profile for this person, if there is one. A name alone is not enough when both have different phone numbers. */
export const findGuest = (name: string, d: BookingDetails = {}): GuestProfile | undefined => {
  const phone = digits(d.phone);
  return PROFILES.find(p => (phone && digits(p.phone) === phone && same(p.name, name)) || (d.idNumber && same(p.idNumber, d.idNumber)))
    ?? PROFILES.find(p => same(p.name, name) && (!phone || !p.phone));
};
/** Puts a booking on the person's profile, making the profile if they are new. What they gave now replaces older details. */
export const recordGuest = (name: string, d: BookingDetails, booking: string, vip = false): GuestProfile => {
  let p = PROFILES.find(x => x.bookings.includes(booking)) ?? findGuest(name, d); if (!p) PROFILES.push(p = blank(name.trim()));
  for (const k of ["phone", "email", "nationality", "address", "company", "companyAddress", "companyTin", "idType", "idNumber"] as const) if (d[k]?.trim()) p[k] = d[k]!.trim();
  p.vip ||= vip;
  if (!p.bookings.includes(booking)) p.bookings.push(booking);
  return p;
};

export type GuestRecord = GuestProfile & { history: Reservation[]; stays: number; lastStay: string; spent: number; balance: number; inHouse: boolean };
const live = (p: GuestProfile, all: Reservation[]): GuestRecord => {
  const here = STAYS.filter(s => p.bookings.includes(s.id)), gone = endedStays().filter(s => p.bookings.includes(s.id));
  return { ...p, history: p.bookings.flatMap(id => all.find(r => r.id === id) ?? []).reverse(), stays: p.earlier.stays + gone.length + here.length,
    lastStay: here.at(-1)?.checkin ?? gone.at(-1)?.checkout ?? p.earlier.last, spent: p.earlier.spent + [...here, ...gone].reduce((n, s) => n + paidByGuest(s), 0),
    balance: [...here, ...gone].reduce((n, s) => n + Math.max(0, balanceOf(s)), 0)
      + openBookings().filter(b => p.bookings.includes(b.id) && !here.some(s => s.id === b.id)).reduce((n, b) => n + Math.max(0, bookingBalance(b)), 0), inHouse: here.length > 0 };
};
export const guests = (): GuestRecord[] => { const all = reservations(); return PROFILES.map(p => live(p, all)).sort((a, b) => Number(b.inHouse) - Number(a.inHouse) || a.name.localeCompare(b.name)); };
export const guestOfBooking = (booking: string) => PROFILES.find(p => p.bookings.includes(booking));
/** Times this guest has stayed, counting the one that starts now. */
export const visitNumber = (booking: string) => { const p = guestOfBooking(booking); return p ? Math.max(1, live(p, []).stays) : 1; };

const check = (c: GuestContact) => !c.name.trim() ? "Enter the guest's name." : !c.phone.trim() && !c.email.trim() ? "Enter a phone number or an email." : null;
export const addGuest = (c: GuestContact): GuestProfile | string => {
  const why = check(c); if (why) return why;
  const twin = findGuest(c.name, { phone: c.phone }); if (twin && (!c.phone || digits(twin.phone) === digits(c.phone))) return `${twin.name} already has a profile, ${twin.id}.`;
  const p = { ...blank(c.name.trim()), ...c, vip: !!c.tier }; PROFILES.push(p); return p;
};
export const updateGuest = (id: string, c: GuestContact): string | null => {
  const p = PROFILES.find(x => x.id === id), why = check(c); if (!p || why) return why ?? "That profile no longer exists.";
  Object.assign(p, Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.trim()])), { vip: p.vip || !!c.tier }); return null;
};
export const addGuestNote = (id: string, text: string, by: string) => {
  const p = PROFILES.find(x => x.id === id); if (!p || !text.trim()) return false;
  p.notes.unshift({ text: text.trim(), by, at: businessDay().toLocaleDateString("en-GB", { day: "numeric", month: "short" }) }); return true;
};
/** Joins a duplicate into the profile that is kept. The kept profile's own details win. */
export const mergeGuests = (keepId: string, dropId: string, by: string, reason: string): string | null => {
  const keep = PROFILES.find(p => p.id === keepId), drop = PROFILES.find(p => p.id === dropId);
  if (!keep || !drop || keep === drop) return "Choose two different profiles."; if (!reason.trim()) return "Say why they are the same person.";
  for (const k of ["phone", "email", "nationality", "address", "company", "companyAddress", "companyTin", "idType", "idNumber", "allergy"] as const) keep[k] ||= drop[k];
  Object.assign(keep, { vip: keep.vip || drop.vip, tier: keep.tier || drop.tier, blacklist: keep.blacklist || drop.blacklist, notes: [...keep.notes, ...drop.notes],
    bookings: [...keep.bookings, ...drop.bookings].sort(), earlier: { stays: keep.earlier.stays + drop.earlier.stays, spent: keep.earlier.spent + drop.earlier.spent, last: keep.earlier.last || drop.earlier.last } });
  PROFILES.splice(PROFILES.indexOf(drop), 1);
  addGuestNote(keep.id, `Joined with ${drop.name}, ${drop.id}. ${reason.trim()}`, by); return null;
};

// ── The demo hotel's regulars, then a profile for everyone with a booking.
const REGULARS: [string, string, string, number, number, string, Partial<GuestProfile>][] = [
  ["Amarachi Okonkwo", "+234 803 111 2222", "a.okonkwo@corp.ng", 4, 520000, "12 May", { vip: true, tier: "Gold", allergy: "Peanuts" }],
  ["Dr. Chukwuemeka Bello", "+234 803 999 1111", "c.bello@example.com", 11, 2400000, "18 May", { vip: true, tier: "Platinum" }],
  ["Emmanuel Adeyemi", "+234 802 333 4444", "e.adeyemi@email.com", 2, 185000, "3 Apr", {}],
  ["Ibrahim Lawal", "+234 806 222 3333", "i.lawal@corp.ng", 1, 340000, "20 Mar", {}],
  ["Fatima Al-Hassan", "+234 804 777 8888", "f.alhassan@mail.com", 1, 55000, "22 Jun", {}],
  ["Chidi Eze", "+234 806 222 3344", "c.eze@example.com", 6, 480000, "15 Jun", { vip: true, tier: "Gold" }],
  ["Amara Nwachukwu", "+234 811 444 5555", "a.nwachukwu@corp.ng", 0, 0, "", { blacklist: true }],
];
if (!EMPTY_HOTEL) {
  for (const [name, phone, email, stays, spent, last, more] of REGULARS) PROFILES.push({ ...blank(name), phone, email, nationality: "Nigerian", earlier: { stays, spent, last }, ...more });
  for (const s of STAYS) { const p = recordGuest(s.guest, { phone: s.phone }, s.id, s.vip); if (!p.earlier.stays) p.earlier.stays = s.visits - 1; }
  for (const b of openBookings()) recordGuest(b.guest, b.details, b.id, b.vip);
}

keep("guests", { PROFILES });

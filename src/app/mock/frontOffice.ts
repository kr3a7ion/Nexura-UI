// Front Office made-up data. Every Front Office screen reads guests, charges and
// arrivals from here, so one guest shows the same booking, room, stay and balance
// everywhere. When the hotel server is wired, this file is the one that changes.
import type { SignCard, SignDevice } from "./signLink";
import { keep } from "../saved";
import { bookingPolicy } from "./bookingPolicy";
import { vatOf, vatRate, withVat } from "./tax";
import { BUSINESS_DATE, EMPTY_HOTEL } from "../constants";
import { methodName } from "./settle";
import { businessDay, dayNo } from "./day";
import { roomPrice, ROOMS } from "./property";

// ?state=empty shows a quiet day: nobody in house, nobody arriving.
const EMPTY = EMPTY_HOTEL;

export type ChargeRow = { date: string; cat: string; desc: string; qty: number; unit: number; amount: number; by: string; tax: number; reversed: boolean; movedTo?: string; voidedBy?: string; voidReason?: string; day?: number };

export type Stay = {
  id: string; folio: string; guest: string; av: string; room: string; type: string;
  checkin: string; checkout: string; nights: number; vip: boolean; phone: string; visits: number;
  paid: number;                       // deposits and payments so far
  method: "Cash" | "Card" | "Transfer";
  checkoutTime: string; lateCheckout: boolean;
  dnd: boolean; /** Do not disturb lifts itself then. */ dndUntil?: Date; requests: number; complaints: number;
  notes?: ArrivalNote[];              // notes and the request typed on the booking, kept through the stay
  lastActivity: string; creditLimit: boolean; unposted: boolean;
  details?: BookingDetails;           // what the guest gave when booking
  prepaid?: boolean;                  // the demo booking was paid before the payment records began
  source?: string;                    // how the booking came in
  endedDay?: number;                  // the business day the guest checked out
};

const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
/** Today as "24 Jun". A function, because the night audit moves the business date on. */
const today = () => short(BUSINESS_DATE);

const ALL_STAYS: Stay[] = [
  // Leaving today
  { id: "BK-2848", folio: "FO-2841", guest: "Emmanuel Adeyemi", av: "EA", room: "202", type: "Deluxe", checkin: "22 Jun", checkout: "24 Jun", nights: 2, vip: false, phone: "+234 802 333 4444", visits: 3, paid: 55000, method: "Cash", checkoutTime: "11:00", lateCheckout: false, dnd: false, requests: 1, complaints: 0, lastActivity: "Today 08:30", creditLimit: false, unposted: true },
  { id: "BK-2846", folio: "FO-2840", guest: "Amarachi Okonkwo", av: "AO", room: "101", type: "Deluxe", checkin: "21 Jun", checkout: "24 Jun", nights: 3, vip: true, phone: "+234 803 111 2222", visits: 5, paid: 183825, method: "Card", checkoutTime: "11:00", lateCheckout: false, dnd: false, requests: 0, complaints: 0, lastActivity: "Today 09:42", creditLimit: false, unposted: false },
  { id: "BK-2843", folio: "FO-2842", guest: "Halima Yusuf", av: "HY", room: "203", type: "Suite", checkin: "21 Jun", checkout: "24 Jun", nights: 3, vip: true, phone: "+234 802 777 8888", visits: 8, paid: 321425, method: "Transfer", checkoutTime: "14:00", lateCheckout: true, dnd: true, requests: 0, complaints: 0, lastActivity: "Today 07:10", creditLimit: false, unposted: false },
  { id: "BK-2852", folio: "FO-2846", guest: "Tunde Lawal", av: "TL", room: "118", type: "Standard", checkin: "23 Jun", checkout: "24 Jun", nights: 1, vip: false, phone: "+234 807 444 2211", visits: 2, paid: 35000, method: "Card", checkoutTime: "11:00", lateCheckout: false, dnd: false, requests: 0, complaints: 0, lastActivity: "23 Jun 21:15", creditLimit: false, unposted: false },
  // Staying on
  { id: "BK-2850", folio: "FO-2843", guest: "Chukwuemeka Obi", av: "CO", room: "304", type: "Standard", checkin: "24 Jun", checkout: "28 Jun", nights: 4, vip: false, phone: "+234 805 555 6666", visits: 1, paid: 35000, method: "Transfer", checkoutTime: "11:00", lateCheckout: false, dnd: false, requests: 2, complaints: 1, lastActivity: "Today 07:55", creditLimit: true, unposted: true },
  { id: "BK-2845", folio: "FO-2844", guest: "Ibrahim Lawal", av: "IL", room: "302", type: "Deluxe", checkin: "23 Jun", checkout: "26 Jun", nights: 3, vip: false, phone: "+234 806 222 3333", visits: 2, paid: 182965, method: "Card", checkoutTime: "11:00", lateCheckout: false, dnd: true, requests: 0, complaints: 0, lastActivity: "23 Jun 14:00", creditLimit: false, unposted: false },
  { id: "BK-2851", folio: "FO-2845", guest: "Dr. Chukwuemeka Bello", av: "CB", room: "501", type: "Suite", checkin: "24 Jun", checkout: "27 Jun", nights: 3, vip: true, phone: "+234 803 999 1111", visits: 12, paid: 301000, method: "Card", checkoutTime: "11:00", lateCheckout: false, dnd: false, requests: 1, complaints: 0, lastActivity: "Today 14:10", creditLimit: false, unposted: false },
];

// More guests so the demo hotel runs about 60% full: room, guest, check-in day in June, nights, share paid, VIP.
// These rooms have no future bookings, so nobody is double-booked.
const MORE: [string, string, number, number, number, boolean][] = [
  ["204", "Ngozi Chukwu", 22, 2, 1, false], ["205", "Babatunde Ojo", 23, 3, 0.5, false], ["206", "Aisha Bello", 21, 5, 1, false],
  ["207", "Peter Nwachukwu", 24, 2, 0.5, false], ["208", "Funmi Adebayo", 22, 4, 1, true], ["209", "Garba Usman", 23, 1, 1, false],
  ["210", "Kelechi Eze", 20, 6, 0.5, false], ["211", "Zainab Abdullahi", 24, 3, 1, false], ["212", "Olumide Bakare", 22, 2, 1, false],
  ["213", "Chinwe Okeke", 23, 4, 0.3, false], ["214", "Ahmed Musa", 21, 7, 1, true], ["216", "Tolu Ajayi", 24, 1, 1, false],
  ["217", "Uche Okonkwo", 23, 3, 0.5, false], ["301", "Hauwa Sani", 22, 4, 1, false], ["305", "Segun Oyelaran", 24, 2, 1, false],
  ["306", "Rukayat Lawal", 23, 2, 0, false], ["307", "Obinna Agu", 21, 6, 1, false], ["308", "Esther Danjuma", 24, 4, 0.5, false],
  ["310", "Yakubu Bala", 22, 2, 1, false], ["311", "Folake Ade", 23, 5, 1, true], ["312", "Ifeanyi Obi", 24, 3, 0.5, false],
  ["313", "Mariam Idris", 20, 7, 1, false], ["314", "Sunday Etim", 23, 1, 1, false], ["316", "Victoria Akpan", 22, 4, 1, false],
  ["317", "Danladi Yusuf", 24, 2, 0, false], ["503", "Chief Ayo Fashola", 22, 5, 1, true], ["504", "Dr. Amara Nnadi", 23, 3, 0.5, true],
  ["505", "Engr. Bello Kano", 24, 4, 1, false],
];
const moreStays: Stay[] = MORE.map(([room, guest, inDay, nights, share, vip], i) => {
  const type = ROOMS.find(r => r.id === room)?.type ?? "Standard", id = `BK-${2801 + i}`;
  return { id, folio: `FO-${2801 + i}`, guest, av: guest.split(" ").filter(w => !w.endsWith(".")).map(w => w[0]).join("").slice(0, 2), room, type,
    checkin: `${inDay} Jun`, checkout: `${inDay + nights} Jun`, nights, vip, phone: `+234 80${i % 10} ${String(100 + i * 7).slice(-3)} ${String(4000 + i * 13).slice(-4)}`,
    visits: 1 + (i % 4), paid: Math.round(roomPrice(type) * nights * 1.075 * share), method: (["Cash", "Card", "Transfer"] as const)[i % 3], checkoutTime: "11:00",
    lateCheckout: false, dnd: i % 9 === 4, requests: i % 5 === 0 ? 1 : 0, complaints: room === "316" ? 1 : 0, lastActivity: "Today 08:00", creditLimit: false, unposted: false };
});
ALL_STAYS.push(...moreStays);

export const STAYS: Stay[] = EMPTY ? [] : ALL_STAYS;

export const CHARGES: Record<string, ChargeRow[]> = EMPTY ? {} : {
  "BK-2848": [
    { date: "22 Jun", cat: "Room",       desc: "Deluxe Room 202 × 2 nights",   qty: 2, unit: 55000, amount: 110000, by: "System",   tax: 8250,  reversed: false },
    { date: "23 Jun", cat: "Restaurant", desc: "Room Service #RS-041",          qty: 1, unit: 8500,  amount: 8500,   by: "John A.",  tax: 638,   reversed: false },
    { date: "24 Jun", cat: "Bar",        desc: "Minibar — 2× Water, 1× Juice", qty: 3, unit: 1200,  amount: 3600,   by: "System",   tax: 270,   reversed: false },
    { date: "24 Jun", cat: "Laundry",    desc: "Express laundry — 3 items",    qty: 3, unit: 2000,  amount: 6000,   by: "HK Staff", tax: 450,   reversed: false },
  ],
  "BK-2846": [
    { date: "21 Jun", cat: "Room",       desc: "Deluxe Room 101 × 3 nights",   qty: 3, unit: 55000, amount: 165000, by: "System",   tax: 12375, reversed: false },
    { date: "23 Jun", cat: "Restaurant", desc: "Breakfast × 2 pax",            qty: 1, unit: 6000,  amount: 6000,   by: "F&B",      tax: 450,   reversed: false },
  ],
  "BK-2850": [
    { date: "24 Jun", cat: "Room",       desc: "Standard Room 304 × 4 nights", qty: 4, unit: 35000, amount: 140000, by: "System",   tax: 10500,  reversed: false },
    { date: "24 Jun", cat: "Bar",        desc: "Minibar consumption",           qty: 1, unit: 4500,  amount: 4500,   by: "System",   tax: 338,   reversed: false },
  ],
  "BK-2852": [
    { date: "23 Jun", cat: "Room",       desc: "Standard Room 118 × 1 night",  qty: 1, unit: 35000, amount: 35000,  by: "System",   tax: 2625,  reversed: false },
    { date: "23 Jun", cat: "Restaurant", desc: "Dinner and room service",        qty: 1, unit: 18500, amount: 18500,  by: "F&B",      tax: 1388,  reversed: false },
  ],
  "BK-2843": [
    { date: "21 Jun", cat: "Room",       desc: "Suite Room 203 × 3 nights",    qty: 3, unit: 85000, amount: 255000, by: "System",   tax: 19125, reversed: false },
    { date: "23 Jun", cat: "Restaurant", desc: "In-room dining × 3 meals",     qty: 3, unit: 12000, amount: 36000,  by: "F&B",      tax: 2700,  reversed: false },
    { date: "24 Jun", cat: "Laundry",    desc: "Same-day laundry — VIP",       qty: 1, unit: 8000,  amount: 8000,   by: "HK Staff", tax: 600,   reversed: false },
  ],
  "BK-2845": [
    { date: "23 Jun", cat: "Room",       desc: "Deluxe Room 302 × 3 nights",   qty: 3, unit: 55000, amount: 165000, by: "System",   tax: 12375, reversed: false },
    { date: "24 Jun", cat: "Bar",        desc: "Minibar — assorted",            qty: 1, unit: 5200,  amount: 5200,   by: "System",   tax: 390,   reversed: false },
  ],
  "BK-2851": [
    { date: "24 Jun", cat: "Room",       desc: "Suite Room 501 × 3 nights",    qty: 3, unit: 85000, amount: 255000, by: "System",   tax: 19125, reversed: false },
    { date: "24 Jun", cat: "Restaurant", desc: "Welcome dinner — VIP",          qty: 1, unit: 25000, amount: 25000,  by: "F&B",      tax: 1875,  reversed: false },
  ],
};

if (!EMPTY) for (const st of moreStays) {
  const unit = roomPrice(st.type), amount = unit * st.nights;
  CHARGES[st.id] = [{ date: st.checkin, cat: "Room", desc: `${st.type} Room ${st.room} × ${st.nights} night${st.nights === 1 ? "" : "s"}`, qty: st.nights, unit, amount, by: "System", tax: vatOf(amount), reversed: false }];
}
export const chargesTotal = (id: string) => (CHARGES[id] ?? []).filter(c => !c.reversed && !c.movedTo && c.cat !== "Discount").reduce((s, c) => s + c.amount + c.tax, 0);
export const balanceOf = (s: Stay) => chargesTotal(s.id) - s.paid - discountOf(s.id);
/** Due out today, or overdue. */
export const leavesToday = (s: Stay) => stayDates(s).checkout <= businessDay();
/** A stay's dates as real dates. They are kept as "30 Dec"; a stay never starts after today, and one that crosses
 *  New Year checks out in the year after it checked in. */
export const stayDates = (s: Pick<Stay, "checkin" | "checkout">, now = BUSINESS_DATE) => {
  const y = now.getFullYear(), tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  let checkin = new Date(`${s.checkin} ${y}`); if (checkin > tomorrow) checkin = new Date(`${s.checkin} ${y - 1}`);
  let checkout = new Date(`${s.checkout} ${checkin.getFullYear()}`); if (checkout < checkin) checkout = new Date(`${s.checkout} ${checkin.getFullYear() + 1}`);
  return { checkin, checkout };
};
const nightsLeft = (s: Stay) => Math.max(0, Math.round((stayDates(s).checkout.getTime() - BUSINESS_DATE.getTime()) / 86400000));

// Check-Out list
export const checkoutGuests = () => STAYS.map(s => ({
  id: s.id, guest: s.guest, av: s.av, room: s.room, type: s.type, nights: s.nights, checkin: s.checkin, checkout: s.checkout,
  deposit: s.paid, vip: s.vip, phone: s.phone, visits: s.visits, dueToday: leavesToday(s),
}));

// In-House Guests
export const inHouseGuests = () => STAYS.map(s => ({
  id: s.id, room: s.room, guest: s.guest, av: s.av, checkin: s.checkin, checkout: s.checkout, nights: s.nights,
  nightsLeft: nightsLeft(s), vip: s.vip, balance: balanceOf(s), dnd: s.dnd, requests: s.requests, complaints: s.complaints, type: s.type,
}));

// Departures List
const departure = (s: Stay, status: "Pending" | "Departed") => ({
  id: s.id, room: s.room, guest: s.guest, checkout: s.checkoutTime, nights: s.nights, balance: balanceOf(s),
  method: s.method as string, hkSt: "Occupied", lateFlag: s.lateCheckout, overstay: false, status: status as string,
});
/** Guests still to leave today. */
export const departures = () => STAYS.filter(leavesToday).map(s => departure(s, "Pending"));
/** Guests who have already left today, whichever screen checked them out. */
export const departedToday = () => ENDED.filter(s => s.endedDay === dayNo()).map(s => departure(s, "Departed"));

// Folio Management
export const folios = () => STAYS.map(s => {
  const charges = chargesTotal(s.id), balance = balanceOf(s);
  return {
    id: s.folio, res: s.id, guest: s.guest, av: s.av, room: s.room, checkin: s.checkin, checkout: s.checkout,
    charges, payments: s.paid, balance, daysOpen: Math.max(1, s.nights - nightsLeft(s)), lastActivity: s.lastActivity,
    flags: { highBalance: balance > 100000, noPayment: s.paid === 0, creditLimit: s.creditLimit, unposted: s.unposted },
  };
});

// Today's arrivals: none of them are in house yet. Check-In and Arrivals list both read this.
export type ArrivalNote = { kind: string; text: string; by: string; at: string };
/** What the guest told us when booking. Kept from the booking to the stay, so the desk never asks twice. */
export type BookingDetails = {
  phone?: string; email?: string; nationality?: string; idType?: string; idNumber?: string; idExpiry?: string; address?: string;
  company?: string; companyAddress?: string; companyTin?: string; // who the bill is made out to, when not the guest
  adults?: number; children?: number; requests?: string; eta?: string; vehicle?: string;
  /** The registration card: signed on screen when it has a drawing, otherwise the guest signs the printed card. */ signature?: { drawing?: string; at: Date; /** Left out on older cards, which were signed on the desk's screen. */ request?: string; method?: SignDevice; /** The card as the guest read it. Later prints use it. */ card?: SignCard };
};
/** Something ordered with the booking, priced before VAT for the whole stay. It goes on the bill at check-in. */
export type BookingExtra = { name: string; price: number };
export type Arrival = {
  id: string; guest: string; av: string; room: string; type: string; eta: string; nights: number; rate: number; vip: boolean; requests: string;
  paid: number;                       // money already received for this booking, VAT included
  extras?: BookingExtra[]; details?: BookingDetails; source?: string;
  status: string; risk: boolean; notes?: ArrivalNote[];
};
/** What a booking costs with VAT: its nights and its extras. */
export const bookingTotal = (b: { rate: number; nights: number; extras?: BookingExtra[] }) =>
  withVat(b.rate * b.nights) + (b.extras ?? []).reduce((n, e) => n + withVat(e.price), 0);
/** What is still owed on a booking, with VAT. */
export const bookingBalance = (b: { rate: number; nights: number; extras?: BookingExtra[]; paid: number }) => bookingTotal(b) - b.paid;
/** What check-in asks for: the deposit in the hotel's terms less what the guest already paid, never more than the balance. */
export const depositDue = (b: { rate: number; nights: number; extras?: BookingExtra[]; paid: number }) =>
  Math.max(0, Math.min(withVat(b.rate * Math.min(b.nights, bookingPolicy().depositNights)) - b.paid, bookingBalance(b)));
const ALL_ARRIVALS: Arrival[] = [
  { id: "BK-2855", guest: "Chief Emeka Okafor", av: "EO", room: "502", type: "Suite",    eta: "14:00", nights: 3, rate: 85000, vip: true,  requests: "Champagne + fruit basket",         paid: 274125, status: "Confirmed", risk: false },
  { id: "BK-2856", guest: "Aisha Mohammed",     av: "AM", room: "303", type: "Deluxe",   eta: "15:30", nights: 2, rate: 55000, vip: false, requests: "High floor preferred",             paid: 59125,  status: "Confirmed", risk: false },
  { id: "BK-2857", guest: "Peter Okafor",       av: "PO", room: "",    type: "Standard", eta: "12:00", nights: 1, rate: 35000, vip: false, requests: "",                                 paid: 0,      status: "Confirmed", risk: true  },
  { id: "BK-2858", guest: "Ngozi Adeyemi",      av: "NA", room: "",    type: "Deluxe",   eta: "16:00", nights: 4, rate: 55000, vip: true,  requests: "Extra pillows, no smoking floor",  paid: 236500, status: "Pending",   risk: false },
];

export const ARRIVALS: Arrival[] = EMPTY ? [] : ALL_ARRIVALS;

// Every booking the Reservation Grid draws: guests in house, today's arrivals with a room,
// and future bookings. Dates are real dates so the grid can place them on any day.
export type GridBooking = { id: string; room: string; guest: string; checkin: Date; checkout: Date; status: "Checked in" | "Confirmed" | "Pending"; rate: number; source: string; vip: boolean; type?: string; paid?: number; extras?: BookingExtra[]; details?: BookingDetails };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const DEMO_LATER: [string, string, string, string, number, GridBooking["status"], string][] = [
  // id, room, guest, check-in (ISO), nights, status, source
  ["BK-2861", "101", "Blessing Eze", "2026-06-25", 3, "Confirmed", "Phone"],
  ["BK-2874", "101", "Chioma Okafor", "2026-07-01", 3, "Confirmed", "Online"],
  ["BK-2863", "102", "Musa Ibrahim", "2026-06-26", 3, "Confirmed", "Online"],
  ["BK-2875", "102", "Kemi Suleiman", "2026-07-02", 3, "Pending", "Phone"],
  ["BK-2876", "103", "Damilola Ogunleye", "2026-06-27", 4, "Confirmed", "Walk-in"],
  ["BK-2866", "104", "Prof. Emeka Eze", "2026-06-25", 4, "Pending", "Direct"],
  ["BK-2871", "118", "Bola Adewale", "2026-06-25", 2, "Confirmed", "Online"],
  ["BK-2878", "215", "Grace Bassey", "2026-06-25", 2, "Confirmed", "Online"],
  ["BK-2849", "201", "Dr. Hassan Umar", "2026-06-26", 5, "Confirmed", "Online"],
  ["BK-2867", "202", "Fatima Garba", "2026-06-25", 3, "Confirmed", "Online"],
  ["BK-2877", "202", "Alhaji Musa Sule", "2026-07-03", 4, "Confirmed", "Phone"],
  ["BK-2869", "203", "Yemi Ogundimu", "2026-06-26", 3, "Confirmed", "Walk-in"],
  ["BK-2879", "302", "Grace Uchenna", "2026-06-27", 3, "Confirmed", "Online"],
  ["BK-2870", "303", "Dr. Afolake Oladele", "2026-06-28", 5, "Confirmed", "Direct"],
  ["BK-2880", "304", "Ade Adeleke", "2026-06-29", 3, "Pending", "Direct"],
  ["BK-2881", "501", "Ifeoma Nnaji", "2026-06-30", 4, "Confirmed", "Corporate"],
];
const roomType = (room: string) => ROOMS.find(r => r.id === room)?.type ?? "";
// Bookings for later days: the demo's, and those made in this session. A confirmed demo booking has paid its first night.
// shortcut: kept in memory until reload; the hotel server stores them.
const LATER: GridBooking[] = EMPTY ? [] : DEMO_LATER.map(([id, room, guest, iso, nights, status, source]) => {
  const checkin = new Date(`${iso}T00:00:00`), rate = roomPrice(roomType(room));
  return { id, room, guest, checkin, checkout: addDays(checkin, nights), status, rate, source, vip: false, paid: status === "Confirmed" ? withVat(rate) : 0 };
});
const DEPARTED: Reservation[] = [];
const NO_SHOWS: (Reservation & { reason: string })[] = [];
const CANCELLED: Reservation[] = [];
export const gridBookings = (): GridBooking[] => [
  ...LATER,
  ...STAYS.map(s => ({ id: s.id, room: s.room, guest: s.guest, ...stayDates(s), status: "Checked in" as const, rate: nightlyRate(s), source: s.source ?? "Front desk", vip: s.vip })),
  ...ARRIVALS.filter(a => a.room).map(a => ({ id: a.id, room: a.room, guest: a.guest, checkin: businessDay(), checkout: addDays(businessDay(), a.nights), status: (a.status === "Pending" ? "Pending" : "Confirmed") as GridBooking["status"], rate: a.rate, source: a.source ?? "Phone", vip: a.vip })),
];
const laterNights = (b: GridBooking) => Math.round((b.checkout.getTime() - b.checkin.getTime()) / 86400000);
/** After the night audit: bookings for the new day join the arrivals, so the desk can check them in. */
export const bringInArrivals = () => {
  for (let i = LATER.length - 1; i >= 0; i--) {
    const b = LATER[i]; if (b.checkin > businessDay()) continue;
    LATER.splice(i, 1);
    ARRIVALS.push({ id: b.id, guest: b.guest, av: initials(b.guest), room: b.room, type: b.type ?? roomType(b.room), eta: b.details?.eta ?? "", nights: laterNights(b), rate: b.rate, vip: b.vip,
      requests: b.details?.requests ?? "", paid: b.paid ?? 0, extras: b.extras, details: b.details, source: b.source, status: b.status, risk: false });
  }
};
/** A booking not yet checked in, for today or later, in one shape. */
export type OpenBooking = { id: string; guest: string; room: string; type: string; checkin: Date; nights: number; rate: number; paid: number; extras: BookingExtra[]; details: BookingDetails; source: string; status: string; vip: boolean };
export const openBookings = (): OpenBooking[] => [
  ...ARRIVALS.map(a => ({ id: a.id, guest: a.guest, room: a.room, type: a.type, checkin: businessDay(), nights: a.nights, rate: a.rate, paid: a.paid, extras: a.extras ?? [], details: a.details ?? {}, source: a.source ?? "Phone", status: a.status, vip: a.vip })),
  ...LATER.map(b => ({ id: b.id, guest: b.guest, room: b.room, type: b.type ?? roomType(b.room), checkin: b.checkin, nights: laterNights(b), rate: b.rate, paid: b.paid ?? 0, extras: b.extras ?? [], details: b.details ?? {}, source: b.source, status: b.status, vip: b.vip })),
];
export const openBooking = (id: string) => openBookings().find(b => b.id === id);
// Arrivals still waiting for a room; the grid shows them above the rooms.
export const unassignedArrivals = () => ARRIVALS.filter(a => !a.room);
// Rooms of a type taken on a night, counting bookings with no room yet, so "room at check-in" can't oversell a type.
export const bookedOn = (type: string, night: Date) =>
  gridBookings().filter(b => (b.type ?? roomType(b.room)) === type && b.checkin <= night && b.checkout > night).length
  + unassignedArrivals().filter(a => a.type === type && night >= BUSINESS_DATE && night < addDays(BUSINESS_DATE, a.nights)).length;

// Every booking in one list for Reservation Search, Cancellations and the dashboards.
// Built from the lists above, so it can never disagree with Front Office.
export type Reservation = { /** Paid before a booking was cancelled or missed. */ paid?: number; id: string; guest: string; room: string; type: string; checkin: string; checkout: string; status: string; source: string; nights: number; rate: number };
export const reservations = (): Reservation[] => [
  ...gridBookings().map(b => ({ id: b.id, guest: b.guest, room: b.room, type: b.type ?? roomType(b.room), checkin: short(b.checkin), checkout: short(b.checkout),
    status: b.status === "Checked in" ? "Checked In" : b.status, source: b.source, nights: Math.round((b.checkout.getTime() - b.checkin.getTime()) / 86400000), rate: b.rate })),
  ...unassignedArrivals().map(a => ({ id: a.id, guest: a.guest, room: "", type: a.type, checkin: today(), checkout: short(addDays(BUSINESS_DATE, a.nights)),
    status: a.status, source: a.source ?? "Phone", nights: a.nights, rate: a.rate })),
  ...DEPARTED,
  ...NO_SHOWS,
  ...CANCELLED,
];

// Plain record changes. mock/hotel.ts calls these and keeps the other departments in step.
const bkNum = (id: string) => Number(id.slice(3));
export const nextBookingId = () => `BK-${Math.max(...[...STAYS, ...ARRIVALS, ...LATER, ...DEPARTED, ...NO_SHOWS, ...CANCELLED].map(b => bkNum(b.id)), 2800) + 1}`;
export const initials = (name: string) => name.split(/\s+/).filter(w => !w.endsWith(".")).map(w => w[0]).join("").slice(0, 2).toUpperCase();
export const addFutureBooking = (b: GridBooking) => { LATER.push(b); };
export const addArrival = (a: Arrival) => { ARRIVALS.push(a); };
/** Turns an arrival into a stay. What was paid on the booking comes along, and the extras go on the bill. */
export const arrivalToStay = (arrivalId: string, room: string, rate: number) => {
  const i = ARRIVALS.findIndex(a => a.id === arrivalId); if (i < 0) return null;
  const [a] = ARRIVALS.splice(i, 1);
  const type = roomType(room), amount = rate * a.nights;
  const stay: Stay = { id: a.id, folio: `FO-${bkNum(a.id)}`, guest: a.guest, av: a.av, room, type, checkin: today(), checkout: short(addDays(businessDay(), a.nights)),
    nights: a.nights, vip: a.vip, phone: a.details?.phone ?? "", visits: 1, paid: a.paid, method: payKind(PAYMENTS.find(p => p.stayId === a.id)?.method), checkoutTime: "11:00", lateCheckout: false, dnd: false,
    requests: a.requests ? 1 : 0, complaints: 0, lastActivity: "Just now", creditLimit: false, unposted: false, details: a.requests ? { ...a.details, requests: a.requests } : a.details, source: a.source, prepaid: true,
    notes: [...(a.requests ? [{ kind: "Request", text: a.requests, by: "Booking", at: today() }] : []), ...(a.notes ?? [])] };
  CHARGES[a.id] = [{ date: today(), cat: "Room", desc: `${type} Room ${room} × ${a.nights} night${a.nights === 1 ? "" : "s"}`, qty: a.nights, unit: rate, amount, by: "System", tax: vatOf(amount), reversed: false, day: dayNo() }];
  STAYS.push(stay);
  for (const e of a.extras ?? []) if (e.price > 0) postCharge(stay.id, "Extras", e.name, e.price, 1, "Booking");
  return stay;
};
// Changes the nightly rate on a stay's room charge, for example after an approved rate override.
// Both return false once the guest has left: a closed bill is settled at Finance, not changed here.
export const setRoomRate = (stayId: string, rate: number) => {
  const row = CHARGES[stayId]?.find(c => c.cat === "Room" && !c.reversed); if (!row || !STAYS.some(s => s.id === stayId)) return false;
  Object.assign(row, { unit: rate, amount: rate * row.qty, tax: vatOf(rate * row.qty) });
  return true;
};
/** A charge on a guest's bill, with VAT. The bill only grows: a wrong line is reversed, never edited. */
export const postCharge = (stayId: string, cat: string, desc: string, unit: number, qty: number, by: string) => {
  if (!STAYS.some(s => s.id === stayId)) return false;
  const amount = unit * qty;
  (CHARGES[stayId] ??= []).push({ date: today(), cat, desc, qty, unit, amount, by, tax: vatOf(amount), reversed: false, day: dayNo() });
  return true;
};
/** A charge that arrives after the guest has left (an airport drop-off finished after check-out). It goes on the closed
 *  bill as a late charge for Finance to collect. Only for a booking that checked out. */
export const postLateCharge = (stayId: string, cat: string, desc: string, unit: number, by: string) => {
  if (!DEPARTED.some(d => d.id === stayId)) return false;
  (CHARGES[stayId] ??= []).push({ date: today(), cat, desc: `${desc}, after check-out`, qty: 1, unit, amount: unit, by, tax: vatOf(unit), reversed: false, day: dayNo() });
  return true;
};
/** The stay's nightly rate: its room charge's rate, else the room type's price. */
export const nightlyRate = (s: Stay) => CHARGES[s.id]?.find(c => c.cat === "Room" && !c.reversed && c.unit > 0)?.unit ?? roomPrice(s.type);
/** More nights on the same room, charged at the stay's own nightly rate. Availability is checked in hotel.ts. */
export const addNights = (stayId: string, n: number, by: string) => {
  const s = STAYS.find(x => x.id === stayId); if (!s) return null;
  const rate = nightlyRate(s);
  postCharge(stayId, "Room", `${s.type} room, ${n} more night${n === 1 ? "" : "s"}`, rate, n, by);
  Object.assign(s, { checkout: short(addDays(stayDates(s).checkout, n)), nights: s.nights + n });
  return s;
};
/** Takes nights the guest will not use off the bill, and moves the stay's end to today. The first charge stays as posted. */
export const takeOffNights = (stayId: string, n: number, by: string) => {
  const s = STAYS.find(x => x.id === stayId); if (!s || !(n > 0 && n < s.nights)) return false;
  const off = nightlyRate(s) * n;
  (CHARGES[stayId] ??= []).push({ date: today(), cat: "Room", desc: `${n} unused night${n === 1 ? "" : "s"}, left early`, qty: n, unit: -nightlyRate(s), amount: -off, by, tax: -vatOf(off), reversed: false, day: dayNo() });
  Object.assign(s, { checkout: today(), nights: s.nights - n });
  return true;
};
export const setStayRoom = (stayId: string, room: string) => {
  const s = STAYS.find(x => x.id === stayId); if (s) Object.assign(s, { room, type: roomType(room) });
  return s;
};
/** Discounts and voids up to this (₦, with VAT) the desk gives itself; above it a manager approves. */
export const DESK_LIMIT = 5000;
/** Takes a line off the guest's bill, once approved (approvals "Void"). The line stays, marked reversed, with who and why. */
export const voidCharge = (stayId: string, line: number, by: string, reason: string) => {
  const row = CHARGES[stayId]?.[line];
  if (!row || row.reversed || row.movedTo || !STAYS.some(s => s.id === stayId)) return false;
  Object.assign(row, { reversed: true, voidedBy: by, voidReason: reason }); return true;
};
/** Moves lines to another account (a company or group folio): they leave this guest's balance but stay on record. */
export const moveCharges = (stayId: string, lines: number[], to: string) => {
  const rows = lines.map(i => CHARGES[stayId]?.[i]);
  if (!STAYS.some(s => s.id === stayId) || !rows.length || rows.some(r => !r || r.reversed || r.movedTo)) return false;
  rows.forEach(r => { r!.movedTo = to; }); return true;
};
// Every payment, from the booking's deposit to the last one at check-out, with its method and reference. Only the demo's
// own bookings have money paid before these records began; paymentsFor() shows that as one line.
// shortcut: kept in memory until reload; Finance's ledger keeps them once the hotel server is wired.
export type Payment = { stayId: string; amount: number; method: string; ref?: string; by: string; at: string; day: number;
  /** The moment it was taken, and what the stay cost and had been paid just after, so its receipt never changes. */ ms?: number; total?: number; paidAfter?: number };
const PAYMENTS: Payment[] = [];
const payKind = (method = ""): Stay["method"] => /card|pos/i.test(method) ? "Card" : /transfer/i.test(method) ? "Transfer" : "Cash";
// Money can come in on a booking for any day, or on a stay.
const payer = (id: string): { paid?: number } | undefined => STAYS.find(x => x.id === id) ?? ARRIVALS.find(x => x.id === id) ?? LATER.find(x => x.id === id);
/** What the guest owes for the stay or booking in all, before anything paid. */
export const owedInAll = (id: string) => {
  const b = openBooking(id);
  return b ? bookingTotal(b) : chargesTotal(id) - discountOf(id);
};
export const takePayment = (id: string, amount: number, method: string, by: string, ref?: string) => {
  const p = payer(id);
  if (!p || !Number.isFinite(amount) || amount <= 0) return false;
  p.paid = (p.paid ?? 0) + amount;
  PAYMENTS.push({ stayId: id, amount, method: methodName(method), ref: ref?.trim() || undefined, by, at: today(), day: dayNo(), ms: Date.now(), total: owedInAll(id), paidAfter: p.paid }); return true;
};
// Money going back to a guest. A manager approves it, then someone hands it over: only then does it count as paid.
export type RefundDue = { id: string; booking: string; guest: string; amount: number; why: string; approvedBy: string; at: string; paid?: { method: string; ref?: string; by: string; at: string } };
const REFUNDS: RefundDue[] = [];
/** Approved refunds, newest first, paid or still to pay. */
export const refunds = (): readonly RefundDue[] => REFUNDS;
export const refundsToPay = (booking?: string) => REFUNDS.filter(r => !r.paid && (!booking || r.booking === booking));
/** An approved refund joins the list of money to pay back. */
export const oweRefund = (booking: string, amount: number, approvedBy: string, why: string) => {
  const b = [...STAYS, ...CANCELLED, ...NO_SHOWS].find(x => x.id === booking);
  if (!b || !(amount > 0)) return false;
  REFUNDS.unshift({ id: `RF-${String(REFUNDS.length + 1).padStart(3, "0")}`, booking, guest: b.guest, amount, why, approvedBy, at: today() }); return true;
};
/** The money has been handed over: a payment the other way, kept with the rest. Who may do it is checked in finance.ts. */
export const markRefundPaid = (id: string, method: string, by: string, ref?: string) => {
  const r = REFUNDS.find(x => x.id === id); if (!r || r.paid) return false;
  const s = STAYS.find(x => x.id === r.booking); if (s) s.paid -= r.amount;
  r.paid = { method: methodName(method), ref: ref?.trim() || undefined, by, at: today() };
  PAYMENTS.push({ stayId: r.booking, amount: -r.amount, method: r.paid.method, ref: [r.why, r.paid.ref].filter(Boolean).join(", "), by, at: today(), day: dayNo() }); return true;
};
/** A line with no tax that takes money off the bill (an approved write-off). Never edits another line. */
export const postAdjustment = (stayId: string, cat: string, desc: string, amount: number, by: string) => {
  if (!STAYS.some(s => s.id === stayId)) return false;
  (CHARGES[stayId] ??= []).push({ date: today(), cat, desc, qty: 1, unit: -amount, amount: -amount, by, tax: 0, reversed: false, day: dayNo() });
  return true;
};
export const allPayments = () => PAYMENTS;
// Money the guest paid that went with their lines to a company account. It stays a guest payment in the receipts;
// the account counts it as already settled, so it is never received twice.
const MOVED_OFF: Record<string, number> = {};
export const movePaidOff = (stayId: string, amount: number) => {
  const s = STAYS.find(x => x.id === stayId);
  if (!s || !(amount > 0)) return false;
  s.paid -= amount; MOVED_OFF[stayId] = (MOVED_OFF[stayId] ?? 0) + amount; return true;
};
/** What the guest paid for this stay in all, whoever ends up owing the rest. */
export const paidByGuest = (s: Stay) => s.paid + (MOVED_OFF[s.id] ?? 0);
/** Every payment on a booking or stay, oldest first. */
export const paymentsFor = (id: string): (Omit<Payment, "day"> & { day?: number })[] => {
  const s = STAYS.find(x => x.id === id) ?? ENDED.find(x => x.id === id), recorded = PAYMENTS.filter(p => p.stayId === id);
  const closed = [...CANCELLED, ...NO_SHOWS].find(x => x.id === id);
  // A closed booking keeps what had been paid when it closed; refunds after that are lines of their own.
  const paid = closed ? closed.paid ?? 0 : s?.paid ?? payer(id)?.paid ?? 0;
  const before = paid + (MOVED_OFF[id] ?? 0) - recorded.reduce((n, p) => n + (closed ? Math.max(p.amount, 0) : p.amount), 0);
  if (before <= 0 || (!s && !closed && !payer(id))) return recorded;
  return [{ stayId: id, amount: before, method: s?.method ?? "Deposit", by: "Front desk", at: s?.checkin ?? "", ref: !s || s.prepaid ? "Paid when booking" : "Paid at check-in" }, ...recorded];
};
export const setLateCheckout = (stayId: string, time: string) => {
  const stay = STAYS.find(x => x.id === stayId); if (stay) Object.assign(stay, { lateCheckout: true, checkoutTime: time });
};
/** A discount, small ones at the desk and larger ones once approved. `amount` is what comes off the total, VAT included,
 *  so the VAT on the bill falls with it. It is a line on the bill like any other, and shows in that day's revenue. */
export const addDiscount = (stayId: string, amount: number, by = "Front desk", why = "") => {
  if (!STAYS.some(s => s.id === stayId) || !(amount > 0)) return false;
  const net = Math.round(amount / (1 + vatRate()));
  (CHARGES[stayId] ??= []).push({ date: today(), cat: "Discount", desc: why ? `Discount: ${why}` : "Discount", qty: 1, unit: -net, amount: -net, by, tax: net - amount, reversed: false, day: dayNo() });
  return true;
};
/** Discounts on a stay, split into the part before VAT and the VAT that goes with it. */
export const discountParts = (stayId: string) => (CHARGES[stayId] ?? []).filter(c => c.cat === "Discount" && !c.reversed)
  .reduce((n, c) => ({ net: n.net - c.amount, tax: n.tax - c.tax }), { net: 0, tax: 0 });
export const discountOf = (stayId: string) => { const d = discountParts(stayId); return d.net + d.tax; };
// Today's arrivals screen: guests still to come, guests who already checked in today, and today's no-shows.
export const checkedInToday = () => STAYS.filter(s => s.checkin === today());
export const noShowsToday = () => NO_SHOWS.filter(n => n.checkin === today());
// Gives a booking its room, whether it arrives today or later.
export const setBookingRoom = (id: string, room: string) => {
  const b = ARRIVALS.find(x => x.id === id) ?? LATER.find(x => x.id === id);
  if (b) b.room = room;
};
// Later bookings made with "room at check-in", so the grid can show them and the desk can give them a room.
export const unassignedFuture = () => LATER.filter(b => !b.room);
export const addArrivalNote = (arrivalId: string, note: ArrivalNote) => { const a = ARRIVALS.find(x => x.id === arrivalId); if (a) a.notes = [...(a.notes ?? []), note]; };
// ── Bookings that end without a stay (mock/cancellation.ts works out the fee and the refund).
const asReservation = (b: OpenBooking, status: string): Reservation => ({ paid: b.paid, id: b.id, guest: b.guest, room: "", type: b.type, checkin: short(b.checkin), checkout: short(addDays(b.checkin, b.nights)), status, source: b.source, nights: b.nights, rate: b.rate });
/** Takes a booking off the arrivals and the grid, so its room can be sold again. It stays in Reservation Lookup. */
export const closeBooking = (id: string, status: "Cancelled" | "No Show", reason: string): OpenBooking | null => {
  const b = openBooking(id); if (!b) return null;
  for (const list of [ARRIVALS, LATER] as { id: string }[][]) { const i = list.findIndex(x => x.id === id); if (i >= 0) list.splice(i, 1); }
  if (status === "Cancelled") CANCELLED.push(asReservation(b, status)); else NO_SHOWS.push({ ...asReservation(b, status), reason });
  return b;
};
/** The fee kept from a closed booking, as revenue. `fee` includes VAT. */
export const postFee = (id: string, cat: "Cancellation" | "No-show", desc: string, fee: number, by: string) => {
  const amount = Math.round(fee / (1 + vatRate()));
  (CHARGES[id] ??= []).push({ date: today(), cat, desc, qty: 1, unit: amount, amount, by, tax: fee - amount, reversed: false, day: dayNo() });
};
/** Takes a waived fee off again: a line the other way today, so a day already closed keeps its figures. */
export const waiveFee = (id: string, by: string) => {
  const row = CHARGES[id]?.find(c => (c.cat === "Cancellation" || c.cat === "No-show") && c.amount > 0); if (!row) return false;
  CHARGES[id].push({ ...row, date: today(), desc: `${row.desc}, waived`, unit: -row.amount, amount: -row.amount, tax: -row.tax, by, day: dayNo() }); return true;
};
/** Adds to what is known about a booking's guest or who pays the bill, before, during or after the stay. */
export const setBookingDetails = (id: string, patch: BookingDetails) => {
  const b: { details?: BookingDetails; phone?: string } | undefined = STAYS.find(x => x.id === id) ?? ENDED.find(x => x.id === id) ?? ARRIVALS.find(x => x.id === id) ?? LATER.find(x => x.id === id);
  if (!b) return false;
  b.details = { ...b.details, ...patch };
  if (patch.phone !== undefined && "phone" in b) b.phone = patch.phone;
  return true;
};
/** Stays that have checked out, kept with their bill so Finance can still issue and look up the invoice. */
const ENDED: Stay[] = [];
export const endedStays = () => ENDED;
export const endStay = (stayId: string) => {
  const i = STAYS.findIndex(s => s.id === stayId); if (i < 0) return null;
  const [s] = STAYS.splice(i, 1);
  s.endedDay = dayNo(); ENDED.push(s);
  DEPARTED.push({ id: s.id, guest: s.guest, room: s.room, type: s.type, checkin: s.checkin, checkout: today(), status: "Checked Out", source: s.source ?? "Front desk", nights: s.nights, rate: nightlyRate(s) });
  return s;
};

/** A stay's bill in brief for the guest panel (PRD B4.2): charges by kind with VAT, discount, paid and the balance.
 *  Read from the same lines as the Folio screen, so the two always agree. */
export const folioSummary = (stayId: string) => {
  const s = STAYS.find(x => x.id === stayId);
  const lines = (CHARGES[stayId] ?? []).filter(c => !c.reversed && !c.movedTo && c.cat !== "Discount");
  const byKind = new Map<string, number>();
  for (const c of lines) byKind.set(c.cat, (byKind.get(c.cat) ?? 0) + c.amount + c.tax);
  return {
    kinds: [...byKind.entries()].map(([kind, total]) => ({ kind, total })).sort((a, b) => b.total - a.total),
    charges: chargesTotal(stayId), discount: discountOf(stayId), paid: s?.paid ?? 0, balance: s ? balanceOf(s) : 0,
  };
};

/** How far through the stay the guest is: nights spent of nights booked (0 on arrival day, all of them on departure day). */
export const stayProgress = (s: Pick<Stay, "checkin" | "checkout">) => {
  const { checkin, checkout } = stayDates(s), total = Math.max(1, Math.round((checkout.getTime() - checkin.getTime()) / 86_400_000));
  const done = Math.min(total, Math.max(0, Math.round((BUSINESS_DATE.getTime() - checkin.getTime()) / 86_400_000)));
  return { done, total };
};

// ── Room revenue, one night at a time.
// The guest's bill carries the whole stay from check-in, but the hotel earns it a night at a time. Each night audit
// books tonight's share of what is left, and check-out books whatever remains (a guest who leaves early still pays it).
type Earned = { amount: number; tax: number };
const EARNED: Record<string, Earned> = {};
const roomOnBill = (id: string): Earned => (CHARGES[id] ?? []).filter(c => c.cat === "Room" && !c.reversed).reduce((n, c) => ({ amount: n.amount + c.amount, tax: n.tax + c.tax }), { amount: 0, tax: 0 });
// The demo's guests arrived before the app started, so their earlier nights are already in the books.
for (const s of STAYS) {
  const bill = roomOnBill(s.id), { done, total } = stayProgress(s);
  EARNED[s.id] = { amount: Math.round(bill.amount * done / total), tax: Math.round(bill.tax * done / total) };
}
/** Room revenue for today on every stay: a night's share for guests staying on, the rest for guests who left today. */
export const roomNightsToday = (): (Earned & { stayId: string })[] => {
  const share = (id: string, nights: number) => {
    const bill = roomOnBill(id), had = EARNED[id] ?? { amount: 0, tax: 0 };
    return { stayId: id, amount: Math.round((bill.amount - had.amount) / nights), tax: Math.round((bill.tax - had.tax) / nights) };
  };
  return [...STAYS.filter(s => nightsLeft(s) > 0).map(s => share(s.id, nightsLeft(s))), ...ENDED.filter(s => s.endedDay === dayNo()).map(s => share(s.id, 1))].filter(r => r.amount || r.tax);
};
/** Only the night audit calls this, just before the date moves on. */
export const bookRoomNights = () => {
  for (const r of roomNightsToday()) { const had = EARNED[r.stayId] ?? { amount: 0, tax: 0 }; EARNED[r.stayId] = { amount: had.amount + r.amount, tax: had.tax + r.tax }; }
};

keep("frontOffice", { STAYS, ARRIVALS, LATER, CHARGES, DEPARTED, NO_SHOWS, CANCELLED, PAYMENTS, REFUNDS, MOVED_OFF, ENDED, EARNED });

// The papers a hotel hands a guest: booking confirmation, registration card, bill and receipt. Each is built here from
// the same records the screens show, once, so the printed page, the preview and the emailed text always agree.
// A detail the hotel or the guest has not given is left off, never filled with a sample.
import { BUSINESS_DATE, PROPERTY_PROFILE, fmtDate } from "../constants";
import { bookingPolicy } from "./bookingPolicy";
import { CHARGES, STAYS, bookingTotal, endedStays, openBooking, paymentsFor, stayDates, type BookingDetails } from "./frontOffice";
import { accounts } from "./finance";
import { planInRoom, planOf } from "./guestServices";
import { invoiceOf, invoices, receiptsFor, receipts, type Invoice } from "./invoices";
import { menuItem, order, where } from "./restaurant";
import { vatLabel, vatOf } from "./tax";

export type PaperKind = "bill" | "receipt" | "registration" | "confirmation" | "kitchen";
export type Paper = {
  kind: PaperKind;
  title: string;
  number: string;
  date: string;
  /** Who it is addressed to, one entry a line. */ to: string[];
  facts: [string, string][];
  /** A kitchen ticket's dishes, in large type. */ dishes?: string[];
  lines?: { date: string; desc: string; amount: number }[];
  totals?: { label: string; amount: number; strong?: boolean }[];
  notes: string[];
  /** Lines to sign on. */ sign?: string[];
  /** A receipt fits an 80 mm till roll. */ narrow?: boolean;
  email?: string;
};

const naira = (n: number) => `${n < 0 ? "−" : ""}₦${Math.abs(n).toLocaleString("en-NG")}`;
const known = (rows: [string, string | number | undefined][]) => rows.filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)] as [string, string]);
/** "POS / Card" reads "POS / card" inside a sentence. */
export const byMethod = (m: string) => m.replace(/[A-Z][a-z]+/g, w => w.toLowerCase());
const nightsWord = (n: number) => `${n} night${n === 1 ? "" : "s"}`;

/** The hotel's name and contacts, as set in Hotel details. */
export const hotelHeader = () => {
  const p = PROPERTY_PROFILE;
  return { name: p.name, lines: [p.legalName !== p.name ? p.legalName : "", p.address, [p.phone, p.email].filter(Boolean).join(" · "), p.tin ? `TIN ${p.tin}` : ""].filter(Boolean) };
};
const bankLine = () => {
  const { bankName, bankAccountName, bankAccountNo } = PROPERTY_PROFILE;
  return bankName && bankAccountNo ? `Pay by transfer to ${bankName}, ${bankAccountNo}${bankAccountName ? `, ${bankAccountName}` : ""}. Quote the bill number.` : "";
};

/** Payments keep "29 Dec"; a paper needs the year. A payment is never later than today. */
const withYear = (at: string) => {
  if (!at) return fmtDate(BUSINESS_DATE);
  const d = new Date(`${at} ${BUSINESS_DATE.getFullYear()}`); if (d > BUSINESS_DATE) d.setFullYear(d.getFullYear() - 1);
  return fmtDate(d);
};

/** One guest or booking in the shape papers need, whether it is still to come, in house or checked out. */
const party = (id: string) => {
  const s = STAYS.find(x => x.id === id) ?? endedStays().find(x => x.id === id);
  if (s) {
    const d = stayDates(s), rate = CHARGES[s.id]?.find(c => c.cat === "Room" && !c.reversed)?.unit ?? 0;
    return { id, guest: s.guest, room: s.room, type: s.type, checkin: d.checkin, checkout: d.checkout, nights: s.nights, rate, paid: s.paid, extras: [], details: { ...s.details, phone: s.details?.phone || s.phone } as BookingDetails };
  }
  const b = openBooking(id);
  return b && { ...b, checkout: new Date(b.checkin.getFullYear(), b.checkin.getMonth(), b.checkin.getDate() + b.nights) };
};
type Party = NonNullable<ReturnType<typeof party>>;
const roomWord = (p: Party) => (p.room ? `${p.room}, ${p.type}` : `${p.type}, given at check-in`);
const stayWord = (p: Party) => `${fmtDate(p.checkin)} to ${fmtDate(p.checkout)}, ${nightsWord(p.nights)}`;

function confirmation(id: string): Paper | undefined {
  const b = openBooking(id), p = party(id); if (!b || !p) return;
  const room = b.rate * b.nights, extras = b.extras.filter(e => e.price > 0), net = room + extras.reduce((n, e) => n + e.price, 0), total = bookingTotal(b), t = bookingPolicy();
  return {
    kind: "confirmation", title: "Booking confirmation", number: id, date: fmtDate(BUSINESS_DATE), to: [b.guest], email: b.details.email,
    facts: known([["Arriving", `${fmtDate(p.checkin)}, from ${PROPERTY_PROFILE.checkInTime}`], ["Leaving", `${fmtDate(p.checkout)}, by ${PROPERTY_PROFILE.checkOutTime}`], ["Room", roomWord(p)],
      ["Guests", b.details.adults ? `${b.details.adults} adult${b.details.adults === 1 ? "" : "s"}${b.details.children ? `, ${b.details.children} child${b.details.children === 1 ? "" : "ren"}` : ""}` : ""], ["Meals", planOf(id).plan], ["Dietary note", planOf(id).diet], ["Company", b.details.company], ["Requests", b.details.requests]]),
    lines: [{ date: "", desc: `${b.type} room, ${nightsWord(b.nights)} at ${naira(b.rate)}`, amount: room }, ...extras.map(e => ({ date: "", desc: e.name, amount: e.price }))],
    totals: [{ label: vatLabel(), amount: vatOf(net) }, { label: "Total", amount: total }, { label: "Paid", amount: -b.paid }, { label: "Still to pay", amount: total - b.paid, strong: true }],
    notes: [`Free to cancel until ${t.freeHours} hours before check-in time on the day of arrival. After that the fee is ${t.feePct}% of the first night, and ${t.noShowPct}% if you do not arrive.`],
  };
}

function registration(id: string): Paper | undefined {
  const p = party(id); if (!p) return; const d = p.details;
  return {
    kind: "registration", title: "Registration card", number: id, date: fmtDate(BUSINESS_DATE), to: [p.guest], email: d.email,
    facts: known([["Phone", d.phone], ["Email", d.email], ["Nationality", d.nationality], ["Address", d.address], ["ID", d.idNumber ? `${d.idType ?? "ID"}, ${d.idNumber}` : ""], ["Company", d.company],
      ["Room", roomWord(p)], ["Stay", stayWord(p)], ["Price a night before VAT", p.rate ? naira(p.rate) : ""], ["Requests", d.requests]]),
    notes: [`I agree to pay all charges for this stay, to leave by ${PROPERTY_PROFILE.checkOutTime} on the day of departure, to keep quiet hours of ${PROPERTY_PROFILE.quietHours}, and to pay for any damage I cause to the hotel's property.`],
    sign: ["Guest's signature and date", "Checked in by"],
  };
}

function billPaper(inv: Invoice, p?: Party): Paper {
  const rows = inv.booking ? (CHARGES[inv.booking] ?? []).filter(r => r.movedTo && !r.reversed) : [], movedTo = [...new Set(rows.map(r => r.movedTo!))];
  const payments = inv.booking ? paymentsFor(inv.booking) : [];
  const accountName = (id: string) => accounts().find(a => a.id === id)?.name ?? id;
  return {
    kind: "bill", title: inv.balance > 0 && inv.inHouse && inv.kind === "Guest" ? "Bill so far" : "Invoice", number: inv.id, date: fmtDate(BUSINESS_DATE), email: p?.details.email,
    to: [inv.billTo, ...(inv.address ? [inv.address] : []), ...(inv.tin ? [`TIN ${inv.tin}`] : [])],
    facts: known([["Booking", inv.booking], ["Guest", inv.guest], ["Room", p && roomWord(p)], ["Stay", p && stayWord(p)], ["Contact", inv.kind === "Company" ? inv.detail : ""]]),
    lines: inv.lines.map(l => ({ date: l.date, desc: `${l.guest ? `${l.guest}: ` : ""}${l.desc}`, amount: l.amount })),
    totals: [
      { label: "Before VAT", amount: inv.subtotal }, ...(inv.discount ? [{ label: "Discount", amount: -inv.discount }] : []), { label: "VAT", amount: inv.tax }, { label: "Total", amount: inv.total },
      ...(payments.length ? payments.map(x => ({ label: `${x.amount < 0 ? "Refunded" : `Paid by ${byMethod(x.method)}`}${x.at ? `, ${x.at}` : ""}`, amount: -x.amount })) : inv.paid ? [{ label: "Paid", amount: -inv.paid }] : []),
      inv.balance < 0 ? { label: "To give back", amount: -inv.balance, strong: true } : { label: "Balance to pay", amount: inv.balance, strong: true },
    ],
    notes: [
      ...movedTo.map(to => `${naira(rows.filter(r => r.movedTo === to).reduce((n, r) => n + r.amount + r.tax, 0))} of this stay is charged to ${accountName(to)} and is not on this bill.`),
      ...(inv.balance > 0 && bankLine() ? [bankLine()] : []),
    ],
  };
}

/** What the last "Send to kitchen" on a bill sent, for a kitchen that works from paper. */
function kitchenTicket(id: string): Paper | undefined {
  const o = order(id), last = Math.max(...(o?.lines ?? []).map(l => l.sentAt?.getTime() ?? 0));
  if (!o || last <= 0) return;
  return {
    kind: "kitchen", title: "Kitchen ticket", number: o.id, date: new Date(last).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    to: [where(o).replace(/^./, c => c.toUpperCase())], narrow: true, facts: known([["Opened by", o.openedBy], ["Dietary note", o.room ? planInRoom(o.room)?.diet : ""]]),
    dishes: o.lines.filter(l => l.sentAt?.getTime() === last).map(l => `${l.qty} × ${menuItem(l.itemId)?.name ?? l.itemId}`), notes: [],
  };
}

/** `id` is a bill number for a kitchen ticket, a booking number, or for a receipt its own number. A company account's invoice goes by the account number. */
export function paper(kind: PaperKind, id: string): Paper | undefined {
  if (kind === "confirmation") return confirmation(id);
  if (kind === "registration") return registration(id);
  if (kind === "kitchen") return kitchenTicket(id);
  if (kind === "bill") {
    const inv = invoiceOf(id) ?? invoices().find(i => i.ref === id);
    return inv && billPaper(inv, inv.booking ? party(inv.booking) : undefined);
  }
  const r = receipts().find(x => x.id === id); if (!r) return;
  return {
    kind, title: "Receipt", number: r.id, date: withYear(r.at), to: [r.from], narrow: true, email: r.booking ? party(r.booking)?.details.email : undefined,
    facts: known([["Booking", r.booking], ["Room", r.room], ["Bill", r.invoice], ["Paid by", r.method], ["Reference", r.ref], ["Taken by", r.by]]),
    totals: [{ label: "Amount received", amount: r.amount, strong: true }], notes: ["Thank you."],
  };
}
/** The newest receipt on a booking, to hand over straight after a payment. */
export const lastReceipt = (booking: string) => receiptsFor(booking).at(-1)?.id;

/** The same paper as plain text, for an email. */
export const paperText = (p: Paper) => {
  const h = hotelHeader();
  return [
    h.name, ...h.lines, "", `${p.title} ${p.number}`, p.date, "", ...p.to, "",
    ...p.facts.map(([k, v]) => `${k}: ${v}`), "", ...(p.dishes ?? []),
    ...(p.lines ?? []).map(l => `${l.date ? `${l.date}  ` : ""}${l.desc}: ${naira(l.amount)}`), ...(p.lines?.length ? [""] : []),
    ...(p.totals ?? []).map(t => `${t.label}: ${naira(t.amount)}`), "", ...p.notes,
  ].join("\n").replace(/\n{3,}/g, "\n\n").trim();
};

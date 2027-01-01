// The papers a hotel hands a guest: booking confirmation, registration card, bill, receipt and the stay pass slip. Each is built here from
// the same records the screens show, once, so the printed page, the preview and the emailed text always agree.
// A detail the hotel or the guest has not given is left off, never filled with a sample.
import type { SignDevice } from "./signLink";
import { BUSINESS_DATE, PROPERTY_PROFILE, fmtDate } from "../constants";
import { bookingPolicy } from "./bookingPolicy";
import { CHARGES, STAYS, bookingTotal, endedStays, owedInAll, openBooking, paymentsFor, stayDates, type BookingDetails } from "./frontOffice";
import { accounts } from "./finance";
import { planInRoom, planOf } from "./guestServices";
import { invoiceOf, invoices, receiptsFor, receipts, type Invoice, type Receipt } from "./invoices";
import { NO_EXPIRY } from "./guests";
import { checkOutRecord, keysFor } from "./access";
import { guestLinkUrl, linkOf } from "./guestLinks";
import { demoTime } from "./maintenance";
import { receiptHead } from "./receiptLook";
import { menuItem, order, where } from "./restaurant";
import { ROOMS } from "./property";
import { vatLabel, vatOf, vatRate } from "./tax";

export type PaperKind = "bill" | "receipt" | "registration" | "confirmation" | "kitchen" | "pass";
/** The stay as every paper and the stay pass draw it: the room, then arrival to departure. */
export type StayLeg = { room: string; type: string; floor?: number; nights: number; from: { word: string; day: Date; note: string }; to: { word: string; day: Date; note: string } };
export type Paper = {
  kind: PaperKind;
  title: string;
  number: string;
  date: string;
  /** Who it is addressed to, one entry a line. */ to: string[];
  facts: [string, string][];
  /** A kitchen ticket's dishes, in large type. */ dishes?: string[];
  lines?: { date: string; desc: string; /** The line under it, such as "2 nights × ₦55,000". */ detail?: string; amount: number; tax?: number }[];
  totals?: { label: string; amount: number; strong?: boolean; /** Money received or given back, listed apart from the sums on a bill. */ payment?: boolean }[];
  /** The band across the top. */ stay?: StayLeg;
  /** A form to complete: an empty value prints as a line to write on. `span` is out of 3 columns. */ fields?: { label: string; value: string; span: 1 | 2 | 3 }[];
  /** The money agreed on a registration card. */ agreed?: [string, string][];
  /** What the guest signs for. */ terms?: string[];
  /** A receipt's amount, large. */ amount?: number;
  /** The number in the barcode. */ code?: string;
  /** The guest's own page, for the QR code. */ link?: string;
  notes: string[];
  /** Lines to sign on, with the name when it is known. */ sign?: { label: string; name?: string; /** The signature drawn on screen, as an SVG path. */ drawing?: string }[];
  /** Prints on a till roll. */ narrow?: boolean;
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

export const clock = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
/** Who checked a stay in and when: its first key was made at that moment. */
export const checkInRecord = (id: string) => { const k = keysFor(id)[0]; return k && { at: k.issuedAt, by: k.issuedBy }; };
/** One booking or stay as a leg from arrival to departure. */
export const legOf = (id: string): StayLeg | undefined => {
  const p = party(id); if (!p) return;
  const came = checkInRecord(id), left = checkOutRecord(id), { checkInTime, checkOutTime } = PROPERTY_PROFILE;
  const until = STAYS.find(s => s.id === id)?.checkoutTime ?? checkOutTime;
  return {
    room: p.room, type: p.type, floor: ROOMS.find(r => r.id === p.room)?.floor, nights: p.nights,
    from: { word: left ? "Arrived" : "Arrives", day: p.checkin, note: came ? `Checked in ${clock(came.at)}` : `From ${checkInTime}` },
    to: left ? { word: "Left", day: left.at, note: `At ${clock(left.at)}` } : { word: "Leaves", day: p.checkout, note: `By ${until}` },
  };
};
export const guestsWord = (d: BookingDetails) => d.adults ? `${d.adults} adult${d.adults === 1 ? "" : "s"}${d.children ? `, ${d.children} child${d.children === 1 ? "" : "ren"}` : ""}` : "";
const roomWord = (p: Party) => (p.room ? `${p.room}, ${p.type}` : `${p.type}, given at check-in`);
const stayWord = (p: Party) => `${fmtDate(p.checkin)} to ${fmtDate(p.checkout)}, ${nightsWord(p.nights)}`;

function confirmation(id: string): Paper | undefined {
  const b = openBooking(id), p = party(id); if (!b || !p) return;
  const room = b.rate * b.nights, extras = b.extras.filter(e => e.price > 0), net = room + extras.reduce((n, e) => n + e.price, 0), total = bookingTotal(b), t = bookingPolicy();
  return {
    kind: "confirmation", title: "Booking confirmation", number: id, date: fmtDate(BUSINESS_DATE), to: [b.guest], email: b.details.email, stay: legOf(id), code: id,
    facts: known([["Arriving", `${fmtDate(p.checkin)}, from ${PROPERTY_PROFILE.checkInTime}`], ["Leaving", `${fmtDate(p.checkout)}, by ${PROPERTY_PROFILE.checkOutTime}`], ["Room", roomWord(p)],
      ["Guests", guestsWord(b.details)], ["Meals", planOf(id).plan], ["Dietary note", planOf(id).diet], ["Company", b.details.company], ["Requests", b.details.requests]]),
    lines: [{ date: "", desc: `${b.type} room, ${nightsWord(b.nights)} at ${naira(b.rate)}`, amount: room }, ...extras.map(e => ({ date: "", desc: e.name, amount: e.price }))],
    totals: [{ label: vatLabel(), amount: vatOf(net) }, { label: "Total", amount: total }, { label: "Paid", amount: -b.paid, payment: true }, { label: "Still to pay", amount: total - b.paid, strong: true }],
    notes: [`Free to cancel until ${t.freeHours} hours before check-in time on the day of arrival. After that the fee is ${t.feePct}% of the first night, and ${t.noShowPct}% if you do not arrive.`],
  };
}

/** What the guest agreed to pay for the stay itself: its nights and what was ordered with the booking, with VAT. */
const agreedTotal = (p: Party) => {
  const b = openBooking(p.id); if (b) return bookingTotal(b);
  return (CHARGES[p.id] ?? []).filter(c => !c.reversed && (c.cat === "Room" || c.by === "Booking")).reduce((n, c) => n + c.amount + c.tax, 0);
};

/** What the guest agrees to on the registration card. */
export const stayTerms = (leaves?: Date) => ["Pay all charges for this stay.", `Leave by ${PROPERTY_PROFILE.checkOutTime} on ${leaves ? fmtDate(leaves) : "the day of departure"}.`,
  `Keep quiet hours, ${PROPERTY_PROFILE.quietHours.replace(/\s*[–-]\s*/, " to ")}.`, "Pay for any damage I cause to hotel property."];
/** Where a card was signed: "on the tablet". */
export const signedWhere = (method: SignDevice = "screen") => ({ tablet: "on the tablet", pad: "on the signature pad", screen: "on screen" })[method];

function registration(id: string): Paper | undefined {
  const live = party(id); if (!live) return;
  // A signed card prints as the guest read it, whatever has changed since: the room, the dates, the price and the terms.
  const card = live.details.signature?.card, leg = legOf(id);
  const p = card ? { ...live, guest: card.guest, room: card.room, type: card.type, checkin: card.from, checkout: card.to, nights: card.nights, rate: card.nightly,
    details: { ...live.details, phone: card.phone, idType: card.idType, idNumber: card.idNumber, adults: card.adults, children: card.children } as BookingDetails } : live;
  const stay = card && leg ? { ...leg, room: card.room, type: card.type, floor: card.floor, nights: card.nights, from: { ...leg.from, day: card.from }, to: { word: "Leaves", day: card.to, note: `By ${PROPERTY_PROFILE.checkOutTime}` } } : leg;
  const d = p.details, total = card?.total ?? agreedTotal(p), later = card ? ", added after signing" : "", left = Math.max(0, total - p.paid);
  const expiry = d.idExpiry ? fmtDate(d.idExpiry) : d.idNumber && NO_EXPIRY.includes(d.idType ?? "") ? "Does not expire" : "";
  const terms = card?.terms ?? stayTerms();
  const agreed: [string, string][] = [["A night, before VAT", p.rate ? naira(p.rate) : ""], [`Stay with ${vatLabel()}`, naira(total)], [`Paid so far${later}`, naira(p.paid)], [`Left to pay${later}`, naira(left)]];
  return {
    kind: "registration", title: "Registration card", number: id, date: fmtDate(BUSINESS_DATE), to: [p.guest], email: d.email, stay, code: id,
    facts: known([["Phone", d.phone], ["Email", d.email], ["Nationality", d.nationality], ["Address", d.address], ["ID", d.idNumber ? `${d.idType ?? "ID"}, ${d.idNumber}` : ""], ["Guests", guestsWord(d)], ["Company", d.company], ["Vehicle plate", d.vehicle],
      ["Room", roomWord(p)], ["Stay", stayWord(p)], ...agreed, ["Requests", d.requests]]),
    fields: ([["Full name, as on the ID", p.guest, 2], ["Nationality", d.nationality, 1], ["Phone", d.phone, 1], ["Email", d.email, 2], ["Home address", d.address, 3],
      ["ID", d.idNumber ? d.idType : "", 1], ["ID number", d.idNumber, 1], ["Expires", expiry, 1], ["Adults and children", guestsWord(d), 1], ["Company", d.company, 1], ["Vehicle plate", d.vehicle, 1]] as [string, string | undefined, 1 | 2 | 3][])
      .map(([label, value, span]) => ({ label, value: value ?? "", span })),
    agreed, terms, notes: [],
    sign: [d.signature?.drawing ? { label: `Guest's signature, signed ${signedWhere(d.signature.method)} ${fmtDate(d.signature.at)}, ${clock(d.signature.at)}`, drawing: d.signature.drawing } : { label: "Guest's signature and date" }, { label: "Checked in by", name: checkInRecord(id)?.by }],
  };
}

/** The slip a guest keeps in a pocket. It never carries the room number or the door code: found on the floor, it opens nothing. */
function stayPass(id: string): Paper | undefined {
  const s = STAYS.find(x => x.id === id), p = party(id), stay = legOf(id); if (!s || !p || !stay) return;
  const link = linkOf(id), quiet = PROPERTY_PROFILE.quietHours.replace(/\s*[–-]\s*/, " to ");
  return {
    kind: "pass", title: "Stay pass", number: id, date: fmtDate(BUSINESS_DATE), to: [p.guest], narrow: true, email: p.details.email,
    stay: { ...stay, room: "" }, link: link && guestLinkUrl(link.token),
    facts: known([["Room type", p.type], ["Meals", planOf(id).plan], ["Quiet hours", quiet], ["Booking", id]]),
    notes: ["For your safety the room number and door code are not printed. The front desk tells you both."],
  };
}

/** A charge in plain words, with what it is made of on a line of its own. */
export const plainLine = (l: Pick<Invoice["lines"][number], "desc" | "qty" | "unit" | "amount"> & { guest?: string }) => {
  const night = /^(\w+) Room (\w+) × (\d+) nights?$/.exec(l.desc), meal = /^(ORD-\d+), (room service|table \w+): (.+)$/.exec(l.desc), tray = /^Room Service #(.+)$/.exec(l.desc), [name, ...rest] = l.desc.split(" — "), who = l.guest ? `${l.guest}: ` : "";
  if (night) return { desc: `${who}${night[1]} room ${night[2]}`, detail: `${nightsWord(Number(night[3]))} × ${naira(l.unit ?? l.amount / Number(night[3]))}` };
  if (meal) return { desc: `${who}${meal[2] === "room service" ? "Room service" : "Restaurant"}`, detail: `${meal[3]}, ${meal[2] === "room service" ? "" : `${meal[2]}, `}order ${meal[1]}` };
  if (tray) return { desc: `${who}Room service`, detail: `Order ${tray[1]}` };
  return { desc: `${who}${name}`, detail: rest.join(", ") || ((l.qty ?? 1) > 1 ? `${l.qty} × ${naira(l.unit!)}` : undefined) };
};

/** Names the rate only when every line was charged at it: a changed rate never touches lines already on a bill. */
const vatWord = (inv: Invoice) => inv.lines.every(l => Math.abs(l.tax - l.amount * vatRate()) <= 1) ? vatLabel() : "VAT";

function billPaper(inv: Invoice, p?: Party): Paper {
  const rows = inv.booking ? (CHARGES[inv.booking] ?? []).filter(r => r.movedTo && !r.reversed) : [], movedTo = [...new Set(rows.map(r => r.movedTo!))];
  const payments = inv.booking ? paymentsFor(inv.booking) : [];
  const accountName = (id: string) => accounts().find(a => a.id === id)?.name ?? id;
  return {
    kind: "bill", title: inv.balance > 0 && inv.inHouse && inv.kind === "Guest" ? "Bill so far" : "Invoice", number: inv.id, date: fmtDate(BUSINESS_DATE), email: p?.details.email,
    to: [inv.billTo, ...(inv.address ? [inv.address] : []), ...(inv.tin ? [`TIN ${inv.tin}`] : [])],
    facts: known([["Booking", inv.booking], ["Guest", inv.guest], ["Room", p && roomWord(p)], ["Stay", p && stayWord(p)], ["Contact", inv.kind === "Company" ? inv.detail : ""]]),
    lines: inv.lines.map(l => ({ date: l.date, ...plainLine(l), amount: l.amount, tax: l.tax })), stay: inv.booking ? legOf(inv.booking) : undefined, code: inv.id,
    totals: [
      { label: "Before VAT", amount: inv.subtotal }, ...(inv.discount ? [{ label: "Discount", amount: -inv.discount }] : []), { label: vatWord(inv), amount: inv.tax }, { label: "Total", amount: inv.total },
      ...(payments.length ? payments.map(x => ({ label: `${x.amount < 0 ? "Refunded" : `Paid by ${byMethod(x.method)}`}${x.at ? `, ${x.at}` : ""}`, amount: -x.amount, payment: true })) : inv.paid ? [{ label: "Paid", amount: -inv.paid, payment: true }] : []),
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
  if (kind === "pass") return stayPass(id);
  const r = receipts().find(x => x.id === id); return r && receiptPaper(r);
}

function receiptPaper(r: Receipt): Paper {
  const p = r.booking ? party(r.booking) : undefined, mine = r.booking ? receiptsFor(r.booking) : [];
  // A payment remembers how the bill stood just after it. One made before the records began is read from the bill today,
  // and only while it is the newest: anything older would show money the guest had not paid yet.
  const newest = mine.at(-1)?.id === r.id, stay = r.booking ? STAYS.find(s => s.id === r.booking) : undefined, open = r.booking ? openBooking(r.booking) : undefined;
  const total = r.total ?? (newest && (stay || open) ? owedInAll(r.booking!) : undefined), paid = r.paidAfter ?? (newest ? stay?.paid ?? open?.paid : undefined);
  const left = total !== undefined && paid !== undefined ? total - paid : undefined;
  const what = !r.booking ? "Company account" : left !== undefined && left <= 0 ? "The stay, paid in full" : mine[0]?.id === r.id ? `Deposit, ${nightsWord(p?.nights ?? 0)}` : "Part payment";
  return {
    kind: "receipt", title: "Receipt", number: r.id, date: `${withYear(r.at)}${r.ms ? `, ${clock(demoTime(r.ms))}` : ""}`, to: [], narrow: true, email: p?.details.email, amount: r.amount, stay: r.booking ? legOf(r.booking) : undefined, code: r.booking ?? r.invoice,
    facts: known([["From", r.from], ["For", what], ["Room", p ? roomWord(p) : r.room], ["Stay", p && `${fmtDate(p.checkin)} to ${fmtDate(p.checkout)}`], ["Booking", r.booking], ["Bill", r.invoice], ["Paid by", r.method], ["Reference", r.ref], ["Taken by", r.by]]),
    totals: [{ label: "Amount received", amount: r.amount, strong: true },
      ...(left !== undefined ? [{ label: "Stay with VAT", amount: total! }, { label: "Paid so far", amount: paid! }, { label: left < 0 ? "Paid over the bill" : "Left to pay", amount: Math.abs(left), strong: true }] : [])],
    notes: [checkOutRecord(r.booking ?? "") ? "Thank you for staying with us." : "Thank you. Enjoy your stay."],
  };
}
/** The newest receipt on a booking, to hand over straight after a payment. */
export const lastReceipt = (booking: string) => receiptsFor(booking).at(-1)?.id;

/** The same paper as plain text, for an email. */
export const paperText = (p: Paper) => {
  const look = p.kind === "receipt" ? receiptHead() : undefined, h = look ? { name: look.name, lines: [look.under, ...look.lines].filter(Boolean) } : hotelHeader();
  return [
    h.name, ...h.lines, "", `${p.title} ${p.number}`, p.date, "", ...p.to, "",
    ...p.facts.map(([k, v]) => `${k}: ${v}`), "", ...(p.dishes ?? []),
    ...(p.lines ?? []).map(l => `${l.date ? `${l.date}  ` : ""}${l.desc}${l.detail ? `, ${l.detail}` : ""}: ${naira(l.amount)}`), ...(p.lines?.length ? [""] : []),
    ...(p.totals ?? []).map(t => `${t.label}: ${naira(t.amount)}`), "", ...(p.kind === "pass" && p.stay ? [`${p.stay.from.word} ${fmtDate(p.stay.from.day)}. ${p.stay.to.word} ${fmtDate(p.stay.to.day)}, ${p.stay.to.note.toLowerCase()}.`, ""] : []),
    ...(p.terms ? ["I agree to:", ...p.terms.map((t, i) => `${i + 1}. ${t}`), ""] : []), ...(p.link ? [`Your stay page: ${p.link}`, ""] : []), ...(look?.message ? [look.message] : p.notes),
  ].join("\n").replace(/\n{3,}/g, "\n\n").trim();
};

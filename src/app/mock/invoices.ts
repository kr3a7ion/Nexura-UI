// Invoices, receipts and credit notes (PRD E2), read from the same bills Finance already keeps. Nothing here is typed in
// twice: a guest's invoice is their folio, a company's invoice is its city-ledger account, a receipt is a payment, and a
// credit note is a void, an approved write-off or an approved refund. So the register always agrees with the folios.
import {
  CHARGES,
  STAYS,
  balanceOf,
  discountParts,
  endedStays,
  paymentsFor,
  reservations,
  type ChargeRow,
  type Stay,
} from "./frontOffice";
import {
  accountBalance,
  accountLines,
  accountReceipts,
  accounts,
} from "./finance";

export type InvoiceStatus = "Unpaid" | "Part paid" | "Paid" | "Overpaid";
export type InvoiceLine = {
  date: string;
  desc: string;
  amount: number;
  tax: number;
  guest?: string;
  cat?: string;
  qty?: number;
  unit?: number;
};
export type Invoice = {
  id: string;
  kind: "Guest" | "Company";
  ref: string;
  /** Who pays: the company named on the booking, else the guest. */ billTo: string;
  /** The payer's address and tax number, when known. */ address?: string;
  tin?: string;
  booking?: string;
  guest?: string;
  detail: string;
  lines: InvoiceLine[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  paid: number;
  balance: number;
  status: InvoiceStatus;
  inHouse: boolean;
};

const statusOf = (
  total: number,
  paid: number,
  balance: number,
): InvoiceStatus =>
  balance < 0
    ? "Overpaid"
    : balance === 0 && total > 0
      ? "Paid"
      : paid > 0
        ? "Part paid"
        : "Unpaid";
const live = (r: ChargeRow) => !r.reversed && !r.movedTo;
/** The invoice number for a folio or account: FO-2802 becomes INV-2802, CL-001 becomes INV-CL-001. */
const invNo = (ref: string) =>
  ref.startsWith("FO-") ? `INV-${ref.slice(3)}` : `INV-${ref}`;

/** The invoice for one booking, in house or checked out. */
export function invoiceOf(booking: string): Invoice | undefined {
  const s = STAYS.find((x) => x.id === booking);
  if (s) return guestInvoice(s, true);
  const e = endedStays().find((x) => x.id === booking);
  return e && guestInvoice(e, false);
}

function guestInvoice(s: Stay, inHouse: boolean): Invoice {
  const rows = (CHARGES[s.id] ?? []).filter((r) => live(r) && r.cat !== "Discount");
  const subtotal = rows.reduce((n, r) => n + r.amount, 0),
    off = discountParts(s.id),
    tax = rows.reduce((n, r) => n + r.tax, 0) - off.tax;
  const discount = off.net, // before VAT; its VAT is already out of `tax`
    total = subtotal - discount + tax,
    balance = balanceOf(s);
  return {
    id: invNo(s.folio),
    kind: "Guest",
    ref: s.folio,
    billTo: s.details?.company || s.guest,
    address: (s.details?.company ? s.details.companyAddress : s.details?.address) || undefined,
    tin: s.details?.companyTin || undefined,
    booking: s.id,
    guest: s.guest,
    detail: `Room ${s.room}, ${s.checkin} to ${s.checkout}`,
    lines: rows.map((r) => ({
      date: r.date,
      desc: r.desc,
      amount: r.amount,
      tax: r.tax,
      cat: r.cat,
      qty: r.qty,
      unit: r.unit,
    })),
    subtotal,
    tax,
    discount,
    total,
    paid: s.paid,
    balance,
    status: statusOf(total, s.paid, balance),
    inHouse,
  };
}

/** Every invoice: guests in house, guests who have left, and each company account with anything on it. */
export function invoices(): Invoice[] {
  const guests = [
    ...STAYS.map((s) => guestInvoice(s, true)),
    ...endedStays().map((s) => guestInvoice(s, false)),
  ];
  const companies = accounts()
    .map((a): Invoice | null => {
      const rows = accountLines(a.id);
      if (!rows.length && !accountReceipts(a.id).length) return null;
      const guestOf = (id: string) =>
        [...STAYS, ...endedStays()].find((s) => s.id === id)?.guest;
      const subtotal = rows.reduce((n, r) => n + r.amount, 0),
        tax = rows.reduce((n, r) => n + r.tax, 0),
        total = subtotal + tax;
      const paid = accountReceipts(a.id).reduce((n, r) => n + r.amount, 0),
        balance = accountBalance(a.id);
      return {
        id: invNo(a.id),
        kind: "Company",
        ref: a.id,
        billTo: a.name,
        detail: a.contact,
        lines: rows.map((r) => ({
          date: r.date,
          desc: r.desc,
          amount: r.amount,
          tax: r.tax,
          guest: guestOf(r.stayId),
        })),
        subtotal,
        tax,
        discount: 0,
        total,
        paid,
        balance,
        status: statusOf(total, paid, balance),
        inHouse: true,
      };
    })
    .filter((x): x is Invoice => !!x);
  return [...guests, ...companies];
}

export type Receipt = {
  id: string;
  invoice: string;
  booking?: string;
  room?: string;
  from: string;
  method: string;
  ref?: string;
  amount: number;
  at: string;
  by: string;
  /** When it was taken, and the stay's cost and payments just after it. */ ms?: number;
  total?: number;
  paidAfter?: number;
};

/** Every booking with its bill number, for the search box: a scanned barcode carries one or the other. */
export const bookingsToFind = () => {
  const bills = new Map(invoices().map(i => [i.booking, i.id]));
  return reservations().map(r => ({ ...r, bill: bills.get(r.id) ?? "" }));
};

/** Receipts for one booking, from its first deposit on. The number is the booking's own and never changes. */
export const receiptsFor = (booking: string, all = reservations()): Receipt[] => {
  const s = [...STAYS, ...endedStays()].find((x) => x.id === booking), who = s ?? all.find((x) => x.id === booking);
  if (!who) return [];
  return paymentsFor(booking)
    .map((p, i) => ({ p, id: `RCT-${booking.slice(3)}-${i + 1}` }))
    .filter(({ p }) => p.amount > 0)
    .map(({ p, id }) => ({ id, invoice: s ? invNo(s.folio) : "", booking, room: who.room, from: who.guest, method: p.method, ref: p.ref, amount: p.amount, at: p.at, by: p.by, ms: p.ms, total: p.total, paidAfter: p.paidAfter }));
};

/** Every amount received: against each stay, each booking not yet checked in, and each company account. Refunds are credit notes. */
export function receipts(): Receipt[] {
  const all = reservations(); // every booking, whatever became of it
  return [
    ...all.flatMap((b) => receiptsFor(b.id, all)),
    ...accounts().flatMap((a) =>
      accountReceipts(a.id)
        .map((r, i) => ({ r, id: `RCT-${a.id}-${i + 1}` }))
        // Guest money moved with the lines is already listed under the guest's own invoice.
        .filter(({ r }) => !r.fromGuest)
        .map(({ r, id }) => ({ id, invoice: invNo(a.id), from: a.name, method: r.method, ref: r.ref, amount: r.amount, at: r.at.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), by: r.by })),
    ),
  ];
}

export type CreditKind = "Void" | "Write-off" | "Refund";
export type CreditNote = {
  id: string;
  kind: CreditKind;
  invoice: string;
  guest: string;
  amount: number;
  reason: string;
  at: string;
  by: string;
};

/** Credit notes: a charge voided at the desk, a write-off or a refund a manager approved. Each takes money off an invoice. */
export function creditNotes(): CreditNote[] {
  const out: Omit<CreditNote, "id">[] = [];
  for (const s of [...STAYS, ...endedStays()]) {
    const inv = invNo(s.folio);
    for (const r of CHARGES[s.id] ?? []) {
      if (r.reversed)
        out.push({
          kind: "Void",
          invoice: inv,
          guest: s.guest,
          amount: r.amount + r.tax,
          reason: r.voidReason ?? r.desc,
          at: r.date,
          by: r.voidedBy ?? r.by,
        });
      else if (r.cat === "Write-off")
        out.push({
          kind: "Write-off",
          invoice: inv,
          guest: s.guest,
          amount: -r.amount,
          reason: r.desc,
          at: r.date,
          by: r.by,
        });
    }
    for (const p of paymentsFor(s.id))
      if (p.amount < 0)
        out.push({
          kind: "Refund",
          invoice: inv,
          guest: s.guest,
          amount: -p.amount,
          reason: p.ref ?? "Refund",
          at: p.at,
          by: p.by,
        });
  }
  return out.map((c, i) => ({
    ...c,
    id: `CN-${String(i + 1).padStart(4, "0")}`,
  }));
}

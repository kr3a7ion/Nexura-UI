// Accounting export (PRD E2): each business day as journal lines an accounting package can import. Built from the same
// day totals the night audit keeps, so the export always matches the audit. Every journal balances by construction:
//  - sales: debit the guest ledger, credit each revenue account and VAT payable;
//  - payments: debit where the money went (cash, card settlements, bank), credit the guest ledger.
// A refund (a negative payment) runs the other way.
import { keep } from "../saved";
import { toCsv } from "./csv";
import { closedDays, dayTotals, type DayTotals } from "./finance";
import { businessDay } from "./day";
import { now } from "./maintenance";

export type GlKey =
  | "cash"
  | "card"
  | "bank"
  | "guestLedger"
  | "vat"
  | "rooms"
  | "restaurant"
  | "bar"
  | "laundry"
  | "other";
export type GlAccount = {
  key: GlKey;
  name: string;
  code: string;
  kind: "Asset" | "Liability" | "Revenue";
};
const ACCOUNTS: GlAccount[] = [
  { key: "cash", name: "Cash on hand", code: "1100", kind: "Asset" },
  { key: "card", name: "Card settlements", code: "1110", kind: "Asset" },
  {
    key: "bank",
    name: "Bank (transfers and cheques)",
    code: "1120",
    kind: "Asset",
  },
  { key: "guestLedger", name: "Guest ledger", code: "1200", kind: "Asset" },
  { key: "vat", name: "VAT payable", code: "2310", kind: "Liability" },
  { key: "rooms", name: "Room revenue", code: "4100", kind: "Revenue" },
  {
    key: "restaurant",
    name: "Restaurant revenue",
    code: "4200",
    kind: "Revenue",
  },
  { key: "bar", name: "Bar revenue", code: "4300", kind: "Revenue" },
  { key: "laundry", name: "Laundry revenue", code: "4400", kind: "Revenue" },
  { key: "other", name: "Other revenue", code: "4900", kind: "Revenue" },
];
export const glAccounts = () => ACCOUNTS.map((a) => ({ ...a }));
const acc = (k: GlKey) => ACCOUNTS.find((a) => a.key === k)!;

/** Match a code to the hotel's own chart of accounts. Codes are 2 to 12 digits, dashes allowed, and never shared. */
export function setGlCode(
  role: string,
  key: GlKey,
  code: string,
): string | null {
  if (role !== "MGT" && role !== "FIN")
    return "Only Finance and managers change account codes";
  const c = code.trim();
  if (!/^\d[\d-]{1,11}$/.test(c))
    return "Enter a code of 2 to 12 digits, dashes allowed";
  const other = ACCOUNTS.find((a) => a.code === c && a.key !== key);
  if (other) return `${c} is already used for ${other.name}`;
  acc(key).code = c;
  return null;
}

const REVENUE: Record<string, GlKey> = {
  Room: "rooms",
  Rooms: "rooms",
  Restaurant: "restaurant",
  Bar: "bar",
  Laundry: "laundry",
};
/** Where a payment's money went, from the method's name as the desk recorded it ("POS / Card", "Bank Transfer", ...).
 *  A mixed "Cash + POS" payment is one amount with no split recorded, so it goes to card settlements, which
 *  Finance reconciles against the POS slips. Refunds were paid out by transfer. */
export const moneyIn = (method: string): GlKey =>
  /transfer|bank|cheque|refund/i.test(method) ? "bank" : /card|pos/i.test(method) ? "card" : /cash/i.test(method) ? "cash" : "bank";

export type JournalLine = {
  date: string;
  ref: string;
  code: string;
  account: string;
  desc: string;
  debit: number;
  credit: number;
};
export type Period = {
  key: string;
  date: Date;
  label: string;
  closed: boolean;
  totals: DayTotals;
};

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const long = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** Closed days, newest first, then today so far (not closed yet). */
export function periods(): Period[] {
  const today = businessDay();
  return [
    {
      key: iso(today),
      date: today,
      label: `${long(today)} (not closed yet)`,
      closed: false,
      totals: dayTotals(),
    },
    ...closedDays()
      .slice()
      .reverse()
      .map((d) => ({
        key: iso(d.date),
        date: d.date,
        label: long(d.date),
        closed: true,
        totals: d.totals,
      })),
  ];
}

export function journal(p: Period): JournalLine[] {
  const date = iso(p.date),
    out: JournalLine[] = [];
  const line = (
    n: number,
    k: GlKey,
    desc: string,
    debit: number,
    credit: number,
  ) =>
    out.push({
      date,
      ref: `JNL-${date.replace(/-/g, "")}-${String(n).padStart(2, "0")}`,
      code: acc(k).code,
      account: acc(k).name,
      desc,
      debit,
      credit,
    });
  const sales = Object.entries(p.totals.revenue)
    .filter(([, v]) => v !== 0)
    .sort();
  const gross = sales.reduce((n, [, v]) => n + v, 0) + p.totals.vat;
  if (gross) {
    line(1, "guestLedger", "Charges to guests", gross, 0);
    // A write-off is a negative sale: it goes out as a debit, never as a negative credit.
    for (const [cat, v] of sales)
      if (v > 0) line(1, REVENUE[cat] ?? "other", `${cat} revenue`, 0, v);
      else line(1, REVENUE[cat] ?? "other", cat === "Discount" ? "Discounts given" : `${cat} taken back`, -v, 0);
    if (p.totals.vat) line(1, "vat", "VAT on charges", 0, p.totals.vat);
  }
  Object.entries(p.totals.payments)
    .filter(([, v]) => v !== 0)
    .sort()
    .forEach(([method, v], i) => {
      const k = moneyIn(method),
        n = i + 2,
        desc = v > 0 ? `${method} received` : `${method} paid out`;
      if (v > 0) {
        line(n, k, desc, v, 0);
        line(n, "guestLedger", desc, 0, v);
      } else {
        line(n, "guestLedger", desc, -v, 0);
        line(n, k, desc, 0, -v);
      }
    });
  return out;
}

export const totalsOf = (lines: JournalLine[]) => ({
  debit: lines.reduce((n, l) => n + l.debit, 0),
  credit: lines.reduce((n, l) => n + l.credit, 0),
});

export type ExportRecord = {
  id: string;
  period: string;
  closed: boolean;
  lines: number;
  by: string;
  at: Date;
};
const HISTORY: ExportRecord[] = [];
let seq = 0;
export const exportHistory = () => HISTORY.slice().reverse();

/** The CSV for one day, and a record of who exported it. Refuses a journal that doesn't balance. */
export function exportJournal(
  by: string,
  role: string,
  key: string,
): { csv: string; filename: string } | string {
  if (role !== "MGT" && role !== "FIN")
    return "Only Finance and managers export the books";
  const p = periods().find((x) => x.key === key);
  if (!p) return "Choose a day to export";
  const lines = journal(p);
  if (!lines.length) return "Nothing was charged or paid that day";
  const t = totalsOf(lines);
  if (t.debit !== t.credit)
    return `The journal does not balance: debits ₦${t.debit.toLocaleString()}, credits ₦${t.credit.toLocaleString()}`;
  const csv = toCsv([
    [
      "Date",
      "Reference",
      "Account code",
      "Account",
      "Description",
      "Debit",
      "Credit",
    ],
    ...lines.map((l) => [
      l.date,
      l.ref,
      l.code,
      l.account,
      l.desc,
      l.debit || "",
      l.credit || "",
    ]),
  ]);
  HISTORY.push({
    id: `EXP-${String(++seq).padStart(4, "0")}`,
    period: p.label,
    closed: p.closed,
    lines: lines.length,
    by,
    at: now(),
  });
  return {
    csv,
    filename: `journal-${p.key}${p.closed ? "" : "-not-closed"}.csv`,
  };
}

keep("ledgerExport", { ACCOUNTS, HISTORY, get seq() { return seq; }, set seq(v) { seq = v; } });

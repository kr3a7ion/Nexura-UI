// Accounts payable (PRD E2): what the hotel owes its suppliers. A bill appears when the store house receives a purchase
// order, so Finance never types it in: the supplier, the lines and the total come from the order, and the due date from
// the supplier's terms ("Net 30" is due 30 days after receiving, "COD" on the day). Finance pays it in one or more parts.
import { keep } from "../saved";
import { isFinance } from "./finance";
import {
  purchaseOrders,
  raisePO,
  receivePO,
  suppliers,
  type POLine,
} from "./purchasing";
import { now } from "./maintenance";

export type BillStatus = "Due" | "Overdue" | "Part paid" | "Paid";
export type BillPayment = {
  amount: number;
  method: string;
  ref?: string;
  by: string;
  at: Date;
};
export type Bill = {
  id: string;
  po: string;
  supplier: string;
  terms: string;
  lines: POLine[];
  total: number;
  receivedAt: Date;
  due: Date;
  paid: number;
  owed: number;
  payments: BillPayment[];
  status: BillStatus;
};

export const PAY_METHODS = ["Transfer", "Cheque", "Cash"] as const;
export type BillMethod = (typeof PAY_METHODS)[number];
const PAID: Record<string, BillPayment[]> = {};

/** Days to pay from a supplier's terms: "Net 14" is 14, "COD" (cash on delivery) is 0. Unknown terms count as 30. */
export const termsDays = (terms: string) =>
  /^cod$/i.test(terms.trim())
    ? 0
    : Number(/net\s*(\d+)/i.exec(terms)?.[1] ?? 30);
const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

export function bills(): Bill[] {
  return purchaseOrders()
    .filter((p) => p.status === "Received" && p.receivedAt)
    .map((p) => {
      const terms =
        suppliers().find((s) => s.name === p.supplier)?.terms ?? "Net 30";
      const due = startOfDay(p.receivedAt!);
      due.setDate(due.getDate() + termsDays(terms));
      const payments = PAID[p.id] ?? [],
        paid = payments.reduce((n, x) => n + x.amount, 0),
        owed = p.total - paid;
      const status: BillStatus =
        owed <= 0
          ? "Paid"
          : startOfDay(now()) > due
            ? "Overdue"
            : paid > 0
              ? "Part paid"
              : "Due";
      return {
        id: `BILL-${p.id.slice(3)}`,
        po: p.id,
        supplier: p.supplier,
        terms,
        lines: p.lines,
        total: p.total,
        receivedAt: p.receivedAt!,
        due,
        paid,
        owed,
        payments,
        status,
      };
    });
}
export const bill = (id: string) => bills().find((b) => b.id === id);

/** Pay all or part of a supplier's bill. A transfer or cheque needs its reference, so the bank statement can be matched. */
export function payBill(
  by: string,
  role: string,
  id: string,
  amount: number,
  method: BillMethod,
  ref = "",
): string | null {
  if (!isFinance(by, role)) return "Only Finance pays suppliers";
  const b = bill(id);
  if (!b) return "There is no such bill";
  if (b.owed <= 0) return "This bill is already paid";
  if (!(Number.isInteger(amount) && amount > 0)) return "Enter the amount paid";
  if (amount > b.owed)
    return `That is more than the ₦${b.owed.toLocaleString()} owed`;
  if (!PAY_METHODS.includes(method)) return "Choose how it was paid";
  if (method !== "Cash" && !ref.trim())
    return `Enter the ${method === "Cheque" ? "cheque number" : "transfer reference"}`;
  (PAID[b.po] ??= []).push({
    amount,
    method,
    ref: ref.trim() || undefined,
    by,
    at: now(),
  });
  return null;
}

// Demo: three deliveries the store house received over the last fortnight, so Finance has bills to pay: one paid,
// one overdue (Eko Gas, Net 7) and one due later this month.
export const seedDemoPayables = () => {
  const by = "Halima Bako",
    days = (n: number) => new Date(now().getTime() - n * 864e5);
  const deliver = (supplier: string, lines: POLine[], ago: number) => {
    const p = raisePO(by, "STH", supplier, lines);
    if (typeof p === "string") return undefined;
    return receivePO(p.id, by, "STH", days(ago)) ? undefined : p.id;
  };
  const paidPo = deliver(
    "CleanPro Laundry",
    [{ sku: "STK-0018", qty: 6, unitCost: 3500 }],
    12,
  );
  deliver(
    "Eko Gas Supplies",
    [{ sku: "STK-0044", qty: 4, unitCost: 8500 }],
    10,
  );
  deliver(
    "FoodstuffPro Ltd",
    [
      { sku: "STK-0041", qty: 10, unitCost: 2200 },
      { sku: "STK-0063", qty: 8, unitCost: 1800 },
    ],
    3,
  );
  if (paidPo)
    PAID[paidPo] = [
      {
        amount: 21000,
        method: "Transfer",
        ref: "TRF-88214",
        by: "Bello Musa",
        at: days(5),
      },
    ];
};

keep("payables", { PAID });

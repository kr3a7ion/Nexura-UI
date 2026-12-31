import { describe, expect, it } from "vitest";
import { exportHistory, exportJournal, glAccounts, journal, periods, setGlCode, totalsOf } from "./ledgerExport";
import { addLine, menu, openOrder, orderOnTable, payOrder, seedDemoBills, tables, type Order } from "./restaurant";
import { ARRIVALS } from "./frontOffice";
import { checkIn } from "./hotel";
import { dayTotals, paymentsToday } from "./finance";
import { setTaxSettings } from "./tax";
import { moneyIn } from "./ledgerExport";

describe("accounting export", () => {
  it("every day's journal balances, and sales debit the guest ledger", () => {
    seedDemoBills();
    const today = periods()[0];
    expect(today.closed).toBe(false);
    const lines = journal(today);
    const t = totalsOf(lines);
    expect(t.debit).toBe(t.credit);
    expect(t.debit).toBeGreaterThan(0);
    const first = lines[0];
    expect(first.account).toBe("Guest ledger");
    expect(first.debit).toBeGreaterThan(0);
    expect(lines.filter(l => l.account.endsWith("revenue")).every(l => l.credit > 0 && l.debit === 0)).toBe(true);
  });

  it("only Finance exports, and the CSV carries the account codes", () => {
    const key = periods()[0].key;
    expect(exportJournal("Halima Bako", "STH", key)).toBe("Only Finance and managers export the books");
    const r = exportJournal("Bello Musa", "FIN", key);
    if (typeof r === "string") throw new Error(r);
    expect(r.filename).toBe(`journal-${key}-not-closed.csv`);
    expect(r.csv.split("\n")[0]).toBe("Date,Reference,Account code,Account,Description,Debit,Credit");
    expect(r.csv).toContain(",1200,Guest ledger,");
    expect(exportHistory()[0].by).toBe("Bello Musa");
  });

  it("account codes can be matched to the hotel's chart, never shared", () => {
    expect(setGlCode("FIN", "rooms", "x")).toMatch(/^Enter a code/);
    expect(setGlCode("FIN", "rooms", "1100")).toBe("1100 is already used for Cash on hand");
    expect(setGlCode("FIN", "rooms", "410-001")).toBeNull();
    expect(glAccounts().find(a => a.key === "rooms")!.code).toBe("410-001");
  });

  it("the desk's payment names go to the right money account", () => {
    expect(moneyIn("POS / Card")).toBe("card");
    expect(moneyIn("Cash + POS")).toBe("card");
    expect(moneyIn("Bank Transfer")).toBe("bank");
    expect(moneyIn("Cash")).toBe("cash");
    expect(moneyIn("Refund")).toBe("bank");
  });

  it("a deposit taken at check-in is in the day's payments, so the guest ledger is not overstated", () => {
    const a = ARRIVALS.find(x => x.room);
    if (!a) return;
    const before = paymentsToday().filter(p => p.source === `Front desk, ${a.guest}`).length;
    expect(checkIn(a.id, a.room!, a.rate, { amount: 30000, method: "Cash" })).toBeTruthy();
    const dep = paymentsToday().filter(p => p.source === `Front desk, ${a.guest}`);
    expect(dep.length).toBe(before + 1);
    expect(dep.at(-1)!.amount).toBe(30000);
    const t = totalsOf(journal(periods()[0]));
    expect(t.debit).toBe(t.credit);
  });

  it("a restaurant bill keeps the VAT it was charged when the rate later changes", () => {
    const free = tables().find(t => !orderOnTable(t.id));
    const o = openOrder("Chika Obi", { table: free?.id ?? tables()[0].id, covers: 2 }) as Order;
    const dish = menu().find(m => m.available && !m.stock) ?? menu()[0];
    expect(addLine(o.id, dish.id, 1, "Chika Obi")).toBeNull();
    const vatBefore = dayTotals().vat;
    expect(payOrder(o.id, "Cash", "Chika Obi")).toBeNull();
    const charged = Math.round(dish.price * 0.075);
    expect(dayTotals().vat - vatBefore).toBe(charged);
    expect(setTaxSettings({ name: "Tunde Afolabi", role: "IT" }, { vatPct: 10 })).toBeNull();
    expect(dayTotals().vat - vatBefore).toBe(charged);
    expect(setTaxSettings({ name: "Tunde Afolabi", role: "IT" }, { vatPct: 7.5 })).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { exportHistory, exportJournal, glAccounts, journal, periods, setGlCode, totalsOf } from "./ledgerExport";
import { seedDemoBills } from "./restaurant";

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
});

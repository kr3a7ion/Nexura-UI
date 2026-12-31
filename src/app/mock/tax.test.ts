import { afterEach, describe, expect, it } from "vitest";
import { setTaxSettings, taxSettings, vatLabel, vatOf, withVat } from "./tax";
import { CHARGES, STAYS, postCharge } from "./frontOffice";

describe("tax settings", () => {
  afterEach(() => { setTaxSettings({ name: "Tunde Afolabi", role: "IT" }, { vatPct: 7.5 }); });

  it("VAT is 7.5% by default and rounds to the naira", () => {
    expect(vatOf(10000)).toBe(750);
    expect(vatOf(333)).toBe(25);
    expect(withVat(10000)).toBe(10750);
    expect(vatLabel()).toBe("VAT 7.5%");
  });

  it("only Finance and managers change it, within sensible limits", () => {
    expect(setTaxSettings({ name: "Ngozi", role: "FIN" }, { vatPct: 10 })).toMatch(/only IT and hotel managers/i);
    expect(setTaxSettings({ name: "Tunde Afolabi", role: "IT" }, { vatPct: 30 })).toMatch(/^Set VAT between/);
    expect(setTaxSettings({ name: "Tunde Afolabi", role: "IT" }, { tin: "123" })).toMatch(/^Enter the TIN/);
    expect(setTaxSettings({ name: "Tunde Afolabi", role: "IT" }, { tin: "12345678-0001" })).toBeNull();
    expect(taxSettings().tin).toBe("12345678-0001");
  });

  it("a new rate applies to new lines only; lines already billed keep their VAT", () => {
    const s = STAYS[0];
    const before = (CHARGES[s.id] ?? []).map(r => r.tax);
    expect(setTaxSettings({ name: "Tunde Afolabi", role: "IT" }, { vatPct: 10 })).toBeNull();
    postCharge(s.id, "Laundry", "Shirts", 2000, 1, "Front desk");
    const rows = CHARGES[s.id]!;
    expect(rows.slice(0, before.length).map(r => r.tax)).toEqual(before);
    expect(rows.at(-1)!.tax).toBe(200);
    expect(vatLabel()).toBe("VAT 10%");
  });
});

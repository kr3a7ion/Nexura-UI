import { describe, expect, test } from "vitest";
import { accountRows, folioRows, ledgerFigures, rateRows } from "./financeHome";
import { STAYS, balanceOf } from "./frontOffice";
import { dayTotals } from "./finance";
import { roomsTonight } from "./rooms";
import { ROOMS } from "./property";

describe("finance ledger", () => {
  test("the figures agree with the day's totals and tonight's rooms", () => {
    const f = ledgerFigures(), t = dayTotals(), r = roomsTonight();
    expect(f.due).toBe(t.balancesDue);
    expect(f.adr * r.sold).toBeCloseTo(r.revenue, -2);
    expect(f.revpar).toBeLessThanOrEqual(f.adr);
  });
  test("one row per folio, its balance the folio's, leaving today first", () => {
    const rows = folioRows();
    expect(rows).toHaveLength(STAYS.length);
    rows.forEach(r => expect(r.due).toBe(balanceOf(STAYS.find(s => s.id === r.stayId)!)));
    expect(rows.findIndex(r => !r.leaving)).toBeGreaterThanOrEqual(rows.filter(r => r.leaving).length);
  });
  test("accounts show how much of their credit is used", () => {
    accountRows().forEach(a => expect(a.state === "Over limit").toBe(a.balance >= a.creditLimit && a.creditLimit > 0));
  });
  test("every room is counted under its type", () => {
    expect(rateRows().reduce((n, r) => n + r.rooms, 0)).toBe(ROOMS.length);
    expect(rateRows().reduce((n, r) => n + r.sold, 0)).toBe(roomsTonight().sold);
  });
});

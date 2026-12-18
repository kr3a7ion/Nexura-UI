import { describe, expect, test } from "vitest";
import { STAYS, balanceOf, folioSummary, stayProgress } from "./frontOffice";

describe("guest panel figures", () => {
  test("the bill in brief adds up to the same balance as the folio", () => {
    for (const s of STAYS) {
      const b = folioSummary(s.id);
      expect(b.kinds.reduce((n, k) => n + k.total, 0)).toBe(b.charges);
      expect(b.charges - b.discount - b.paid).toBe(balanceOf(s));
      expect(b.balance).toBe(balanceOf(s));
    }
  });
  test("a guest leaving today has spent every night; one who arrived today none", () => {
    const leaving = STAYS.find(s => s.id === "BK-2843")!; // Halima Yusuf, 21 to 24 Jun
    expect(stayProgress(leaving)).toEqual({ done: 3, total: 3 });
    const arrived = STAYS.find(s => s.checkin === "24 Jun");
    if (arrived) expect(stayProgress(arrived).done).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { financeToday } from "./financeHome";
import { auditBlockers, dayTotals, refund } from "./finance";
import { STAYS, balanceOf, takePayment } from "./frontOffice";

describe("finance home", () => {
  it("shows the audit's blockers, the day's totals and what waits on a manager", () => {
    const f = financeToday();
    expect(f.blockers).toEqual(auditBlockers());
    expect(f.totals).toEqual(dayTotals());
    const s = STAYS.find(x => x.room === "101")!;
    takePayment(s.id, Math.max(balanceOf(s), 0) + 10000, "Card", "Chioma Nwosu");
    expect(financeToday().overpaid.map(x => x.room)).toContain("101");
    expect(refund("Ngozi Eze", "FIN", s.id, 10000, "Overpaid")).toBe("Asked");
    expect(financeToday().waiting).toBe(f.waiting + 1);
    expect(financeToday().owing[0].due).toBeGreaterThanOrEqual(financeToday().owing.at(-1)!.due);
  });
});

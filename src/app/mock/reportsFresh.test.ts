// A fresh hotel (#fresh): no stays, no closed days, no demo money; every figure is 0 or no figure, never NaN.
import { expect, it, vi } from "vitest";

it("a fresh hotel shows no demo revenue and divides by nothing as no figure", async () => {
  vi.resetModules();
  vi.doMock("../constants", async orig => ({ ...(await orig<typeof import("../constants")>()), EMPTY_HOTEL: true }));
  const r = await import("./reports");
  expect(r.history()).toEqual([]);
  expect(r.today().other).toEqual({});
  expect(r.today().roomRevenue).toBe(0);
  const t = r.tonight();
  expect(t.sold).toBe(0);
  expect(t.rate).toBeNull();
  const total = r.dailyReport().rows.find(x => x.figure === "Total revenue")!.cells;
  expect(total[0]).toBe(0);
  expect(total[1]).toBeNull();
  expect(JSON.stringify(r.dailyReport())).not.toMatch(/NaN|Infinity/);
  vi.doUnmock("../constants");
});

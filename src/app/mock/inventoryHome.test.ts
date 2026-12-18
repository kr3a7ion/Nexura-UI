import { describe, expect, it } from "vitest";
import { reorderList, storeFigures, storeHouseToDo, storeSummary, waitingRequests } from "./inventoryHome";
import { askForStock } from "./requisitions";
import { available, lowStock } from "./stores";

describe("store house home", () => {
  it("counts low items and waiting requests per store", () => {
    const before = storeSummary().find(s => s.store === "Housekeeping supplies")!;
    expect(before.dept).toBe("Housekeeping");
    expect(before.low).toBe(lowStock().filter(l => l.store === "Housekeeping supplies").length);
    const r = askForStock("Fatima Musa", "HK", "Housekeeping supplies", [{ sku: "AMN-001", qty: 5 }]);
    expect(typeof r).not.toBe("string");
    const after = storeSummary().find(s => s.store === "Housekeeping supplies")!;
    expect(after.waitingRequests).toBe(before.waitingRequests + 1);
    expect(storeSummary().find(s => s.store === "Store house")!.waitingRequests).toBe(storeHouseToDo().waitingRequests);
    expect(storeSummary().find(s => s.store === "Kitchen")!.value).toBe(3 * 78000 + 2 * 52000);
  });
});


describe("store house home figures", () => {
  it("adds up every store and counts low items here and elsewhere", () => {
    const f = storeFigures(), rows = storeSummary();
    expect(f.value).toBe(rows.reduce((n, r) => n + r.value, 0));
    expect(f.lowHere + f.lowElsewhere).toBe(rows.reduce((n, r) => n + r.low, 0));
  });
  it("lists the emptiest items first and flags requests the store house cannot cover", () => {
    const list = reorderList();
    list.slice(1).forEach((x, i) => expect(x.left / Math.max(x.min, 1)).toBeGreaterThanOrEqual(list[i].left / Math.max(list[i].min, 1)));
    waitingRequests().forEach(r => r.lines.forEach(l => expect(r.short.length > 0 || available("Store house", l.sku) >= l.qty).toBe(true)));
  });
});

import { describe, expect, it } from "vitest";
import { storeHouseToDo, storeSummary } from "./inventoryHome";
import { askForStock } from "./requisitions";
import { lowStock } from "./stores";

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

// Fixes from the independent review of Store House part 2 and Restaurant & POS (PR after #84).
import { describe, expect, it } from "vitest";
import { askForStock, issueRequisition, requisitions } from "./requisitions";
import { onHand, available, addItem, removeItem, startCount, recordCount, countDifferences, cancelCount, adjustAs } from "./stores";
import { raisePO, receivePO } from "./purchasing";
import { addLine, chargeToRoom, compBill, menu, openOrder, orderTotals, sendToKitchen, setLineQty, setMenuItem, voidLine } from "./restaurant";
import { decide, waitingFor } from "./approvals";

const B = "Biodun Adeyemi", idOf = (n: string) => menu().find(m => m.name === n)!.id;
const bill = (table: string) => { const o = openOrder(B, { table, covers: 2 }); if (typeof o === "string") throw new Error(o); return o; };

describe("review fixes", () => {
  it("1. the same item twice on a request is merged and issued whole or not at all", () => {
    const house = onHand("Store house", "AMN-001");
    const r = askForStock("Fatima Musa", "HK", "Housekeeping supplies", [{ sku: "AMN-001", qty: house - 100 }, { sku: "AMN-001", qty: 200 }]);
    if (typeof r === "string") throw new Error(r);
    expect(r.lines).toEqual([{ sku: "AMN-001", qty: house + 100 }]);
    expect(issueRequisition(r.id, "Halima Bako", "STH")).toMatch(/^Only \d+ Bath soap 40 g in the store house$/);
    expect(onHand("Store house", "AMN-001")).toBe(house);
    expect(requisitions().find(x => x.id === r.id)?.status).toBe("Waiting");
  });

  it("2. tapping an item again adds to its line, and voids add up against the desk limit", () => {
    const o = bill("T01"), jollof = idOf("Jollof Rice + Chicken");
    addLine(o.id, jollof, 1, B); addLine(o.id, jollof, 1, B);
    expect(o.lines).toHaveLength(1);
    expect(o.lines[0].qty).toBe(2);
    expect(addLine(o.id, idOf("Zobo"), 1, B)).toBeNull();
    sendToKitchen(o.id, B);
    expect(voidLine(o.id, 2, B, "Spilt drink")).toBe("Voided"); // ₦1,075
    expect(voidLine(o.id, 1, B, "Guest left")).toBe("Asked");   // ₦9,675 on top
  });

  it("3. nothing can be added to a bill being given free", () => {
    const o = bill("T02");
    addLine(o.id, idOf("Suya"), 1, B); sendToKitchen(o.id, B);
    expect(compBill(o.id, B, "Long wait for food")).toBe("Asked");
    expect(addLine(o.id, idOf("Grilled Fish"), 5, B)).toBe("This bill is being given free; open a new bill for anything else");
    const ask = waitingFor("MGT", "Adaeze Okonkwo").find(a => a.ref === `${o.id}/bill`)!;
    decide(ask.id, true, "Adaeze Okonkwo", "MGT");
    expect(addLine(o.id, idOf("Grilled Fish"), 5, B)).toBe("This bill is being given free; open a new bill for anything else");
    expect(orderTotals(o.id).total).toBe(0);
  });

  it("4. an item on an open order cannot be removed, and receiving checks every line first", () => {
    const it = addItem({ name: "Hand towel", cat: "Bath linen", unit: "pcs", store: "Store house" });
    if (typeof it === "string") throw new Error(it);
    const po = raisePO("Halima Bako", "STH", "CleanPro Laundry", [{ sku: "AMN-002", qty: 10, unitCost: 180 }, { sku: it.sku, qty: 5, unitCost: 1200 }]);
    if (typeof po === "string") throw new Error(po);
    expect(removeItem(it.sku)).toBe(`Hand towel is on ${po.id}; receive or cancel it first.`);
    const before = onHand("Store house", "AMN-002");
    expect(receivePO(po.id, "Halima Bako", "STH")).toBeNull();
    expect(onHand("Store house", "AMN-002")).toBe(before + 10);
  });

  it("5. a count compares the shelf with the books, not with what open bills hold", () => {
    const o = bill("T04");
    addLine(o.id, idOf("Lager beer"), 2, B);
    const books = onHand("Bar", "BAR-001");
    expect(available("Bar", "BAR-001")).toBe(books - 2);
    expect(startCount("Bar", "Halima Bako")).not.toBeTypeOf("string");
    expect(recordCount("BAR-001", books)).toBeNull();
    expect(countDifferences().find(d => d.sku === "BAR-001")?.diff).toBe(0);
    cancelCount();
  });

  it("6. a room service bill is charged to its own room only", () => {
    const o = openOrder(B, { room: "101" }); if (typeof o === "string") throw new Error(o);
    addLine(o.id, idOf("Zobo"), 1, B);
    expect(chargeToRoom(o.id, "202", "Emmanuel Adeyemi", B)).toBe("This bill is for room 101");
  });

  it("7. an open bill keeps the price it was rung up at", () => {
    const o = bill("T05"), id = idOf("Fried Plantain");
    addLine(o.id, id, 1, B);
    setMenuItem("Grace Ojo", "RT", id, { price: 2000 });
    expect(orderTotals(o.id).subtotal).toBe(1500);
    expect(setLineQty(o.id, 1, 2, B)).toBeNull();
    expect(orderTotals(o.id).subtotal).toBe(3000);
  });

  it("10. only a store's keepers adjust its count", () => {
    expect(adjustAs("Amaka Osei", "HK", "Housekeeping supplies", "AMN-001", -5, "Damaged in store")).toBe("Only this store's keepers change its count");
  });
});

import { describe, expect, it } from "vitest";
import { addSupplier, purchaseOrders, raisePO, receivePO, suppliers } from "./purchasing";
import { addItem, onHand } from "./stores";
import { decide, waitingFor } from "./approvals";
import { money } from "./setup";

const HALIMA = ["Halima Bako", "STH"] as const;

describe("purchasing on the shared item list", () => {
  it("only the store house raises orders and adds suppliers", () => {
    expect(raisePO("Fatima Musa", "HK", "CleanPro Laundry", [{ sku: "AMN-001", qty: 10, unitCost: 150 }])).toBe("Only the store house raises purchase orders");
    expect(addSupplier("Fatima Musa", "HK", { name: "X", contact: "", phone: "", cat: "", terms: "" })).toBe("Only the store house adds suppliers");
    expect(addSupplier(...HALIMA, { name: " CleanPro Laundry ", contact: "", phone: "", cat: "", terms: "" })).toBe("That supplier is already on the list");
    const s = addSupplier(...HALIMA, { name: "Wuse Paper Co", contact: "Mr Ade", phone: "0803", cat: "Stationery", terms: "Net 14" });
    expect(typeof s !== "string" && suppliers().some(x => x.id === s.id)).toBe(true);
  });

  it("checks the supplier and the lines", () => {
    expect(raisePO(...HALIMA, "Nobody Ltd", [{ sku: "AMN-001", qty: 1, unitCost: 150 }])).toBe("Choose a supplier from the list");
    expect(raisePO(...HALIMA, "CleanPro Laundry", [])).toBe("Add at least one item");
    expect(raisePO(...HALIMA, "CleanPro Laundry", [{ sku: "AMN-001", qty: 0, unitCost: 150 }])).toBe("Enter how many of each item and what each costs");
  });

  it("an item added in setup can be ordered, and a small order received into the store house", () => {
    const it = addItem({ name: "Toilet roll", cat: "Guest amenities", unit: "roll", store: "Store house", min: 100 });
    if (typeof it === "string") throw new Error(it);
    const po = raisePO(...HALIMA, "CleanPro Laundry", [{ sku: it.sku, qty: 200, unitCost: 120 }]);
    if (typeof po === "string") throw new Error(po);
    expect(po.total).toBe(24000);
    expect(po.status).toBe("Ordered");
    expect(receivePO(po.id, ...HALIMA)).toBeNull();
    expect(onHand("Store house", it.sku)).toBe(200);
    expect(purchaseOrders().find(p => p.id === po.id)?.status).toBe("Received");
    expect(receivePO(po.id, ...HALIMA)).toBe("This order is already received");
    expect(onHand("Store house", it.sku)).toBe(200);
  });

  it("a large order waits for approval and cannot be received until approved", () => {
    const qty = Math.ceil(money().supervisorLimit / 150) + 10;
    const po = raisePO(...HALIMA, "CleanPro Laundry", [{ sku: "AMN-001", qty, unitCost: 150 }]);
    if (typeof po === "string") throw new Error(po);
    expect(po.status).toBe("Waiting for approval");
    expect(receivePO(po.id, ...HALIMA)).toBe("This order is waiting for approval");
    const ask = waitingFor("MGT", "Adaeze Okonkwo").find(a => a.ref === po.id)!;
    expect(ask.kind).toBe("Purchase");
    expect(decide(ask.id, true, "Adaeze Okonkwo", "MGT")).toBeNull();
    expect(purchaseOrders().find(p => p.id === po.id)?.status).toBe("Ordered");
    const before = onHand("Store house", "AMN-001");
    expect(receivePO(po.id, ...HALIMA)).toBeNull();
    expect(onHand("Store house", "AMN-001")).toBe(before + qty);
  });

  it("a declined order cannot be received", () => {
    const po = raisePO(...HALIMA, "CleanPro Laundry", [{ sku: "AMN-002", qty: 1000, unitCost: 180 }]);
    if (typeof po === "string") throw new Error(po);
    const ask = waitingFor("MGT", "Adaeze Okonkwo").find(a => a.ref === po.id)!;
    expect(decide(ask.id, false, "Adaeze Okonkwo", "MGT", "Too much at once")).toBeNull();
    expect(purchaseOrders().find(p => p.id === po.id)?.status).toBe("Declined");
    expect(receivePO(po.id, ...HALIMA)).toBe("This order was declined");
  });
});

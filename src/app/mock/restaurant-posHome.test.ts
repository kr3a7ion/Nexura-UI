import { describe, expect, it } from "vitest";
import { restaurantToday } from "./restaurant-posHome";
import { addLine, compLine, menu, openOrder, payOrder, sendToKitchen, chargeToRoom } from "./restaurant";

const BIODUN = "Biodun Adeyemi";
const idOf = (name: string) => menu().find(m => m.name === name)!.id;
const bill = (table: string, item: string, qty: number) => {
  const o = openOrder(BIODUN, { table, covers: 2 }); if (typeof o === "string") throw new Error(o);
  addLine(o.id, idOf(item), qty, BIODUN); sendToKitchen(o.id, BIODUN); return o;
};

describe("restaurant today", () => {
  it("today's takings add up by method, with open bills, tickets and approvals counted", () => {
    const before = restaurantToday();
    const a = bill("T01", "Suya", 2);          // 6,000 + VAT 450
    const b = bill("T02", "Zobo", 1);          // 1,000 + VAT 75
    const c = bill("T05", "Chapman", 1);       // 2,000 + VAT 150
    expect(restaurantToday().openBills).toBe(before.openBills + 3);
    expect(restaurantToday().ticketsWaiting).toBe(before.ticketsWaiting + 3);
    expect(payOrder(a.id, "Cash", BIODUN)).toBeNull();
    expect(payOrder(b.id, "Transfer", BIODUN)).toBeNull();
    expect(chargeToRoom(c.id, "101", "Adaeze Okonkwo", BIODUN)).toBeNull();
    const t = restaurantToday();
    expect(t.takings.Cash - before.takings.Cash).toBe(6450);
    expect(t.takings.Transfer - before.takings.Transfer).toBe(1075);
    expect(t.takings.Room - before.takings.Room).toBe(2150);
    expect(t.openBills).toBe(before.openBills);
    const d = bill("T06", "Fruit Salad", 1);
    compLine(d.id, 1, BIODUN, "Birthday treat");
    expect(restaurantToday().waitingApprovals).toBe(before.waitingApprovals + 1);
  });
});

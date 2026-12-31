import { describe, expect, it } from "vitest";
import { billMood, floorCards, kitchenLine, restaurantToday, roomServiceBills } from "./restaurant-posHome";
import { addLine, compLine, menu, moveTicket, openOrder, order, payOrder, sendToKitchen, chargeToRoom } from "./restaurant";
import { STAYS } from "./frontOffice";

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
    expect(chargeToRoom(c.id, "101", "Amarachi Okonkwo", BIODUN)).toBeNull();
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

describe("the floor and the kitchen line", () => {
  const card = (id: string) => floorCards().find(t => t.id === id)!;
  it("a table moves from free to seated, the kitchen, ready, and back to free when the bill closes", () => {
    expect(card("T04").mood).toBe("free");
    const o = openOrder(BIODUN, { table: "T04", covers: 3 }); if (typeof o === "string") throw new Error(o);
    expect(card("T04")).toMatchObject({ mood: "seated", covers: 3, total: 0, orderId: o.id });
    addLine(o.id, idOf("Suya"), 1, BIODUN);
    expect(card("T04").total).toBe(3225);
    const before = kitchenLine();
    sendToKitchen(o.id, BIODUN);
    expect(card("T04").mood).toBe("kitchen");
    expect(kitchenLine().waiting).toBe(before.waiting + 1);
    moveTicket(o.id, 1, "Cooking", BIODUN);
    expect(kitchenLine()).toMatchObject({ waiting: before.waiting, cooking: before.cooking + 1 });
    moveTicket(o.id, 1, "Ready", BIODUN);
    expect(card("T04").mood).toBe("ready");
    expect(kitchenLine().ready).toBe(before.ready + 1);
    moveTicket(o.id, 1, "Served", BIODUN);
    expect(card("T04").mood).toBe("seated");
    expect(payOrder(o.id, "Card", BIODUN)).toBeNull();
    expect(card("T04").mood).toBe("free");
  });

  it("a bill waiting on a manager comes before anything else, and room service bills are listed apart", () => {
    const o = openOrder(BIODUN, { table: "T08", covers: 2 }); if (typeof o === "string") throw new Error(o);
    addLine(o.id, idOf("Zobo"), 1, BIODUN); sendToKitchen(o.id, BIODUN); moveTicket(o.id, 1, "Ready", BIODUN);
    compLine(o.id, 1, BIODUN, "Long wait");
    expect(billMood(order(o.id)!)).toBe("approval");
    const r = openOrder(BIODUN, { room: STAYS[0].room }); if (typeof r === "string") throw new Error(r);
    expect(roomServiceBills().map(b => b.id)).toContain(r.id);
    expect(floorCards().some(t => t.orderId === r.id)).toBe(false);
  });

  it("a ticket left with the kitchen past 20 minutes counts as late", () => {
    const o = openOrder(BIODUN, { table: "T10", covers: 2 }); if (typeof o === "string") throw new Error(o);
    addLine(o.id, idOf("Grilled Fish"), 1, BIODUN); sendToKitchen(o.id, BIODUN);
    const before = kitchenLine().late;
    order(o.id)!.lines[0].sentAt = new Date(Date.now() - 1e12);
    expect(kitchenLine().late).toBe(before + 1);
    expect(kitchenLine().oldest).toBeGreaterThan(20);
  });
});

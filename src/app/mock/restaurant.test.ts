import { describe, expect, it } from "vitest";
import {
  addLine, chargeToRoom, compBill, compLine, kitchenTickets, menu, moveTicket, openOrder, openOrders, orderTotals,
  payOrder, removeLine, sendToKitchen, setLineQty, setMenuItem, tableState, voidLine, type Order,
} from "./restaurant";
import { CHARGES, STAYS } from "./frontOffice";
import { available, ledger, onHand } from "./stores";
import { decide, waitingFor } from "./approvals";
import { noticesFor } from "./notify";
import { checkOut } from "./hotel";

const BIODUN = "Biodun Adeyemi";
const idOf = (name: string) => menu().find(m => m.name === name)!.id;
const open = (table: string): Order => { const o = openOrder(BIODUN, { table, covers: 2 }); if (typeof o === "string") throw new Error(o); return o; };
const stayIn = (room: string) => STAYS.find(s => s.room === room)!;

describe("restaurant", () => {
  it("one open bill per table", () => {
    open("T01");
    expect(tableState("T01")).toBe("Bill open");
    expect(openOrder(BIODUN, { table: "T01", covers: 2 })).toBe("Table T01 already has an open bill");
    expect(openOrder(BIODUN, { table: "T99", covers: 2 })).toBe("There is no table T99");
  });

  it("items not sent are removed, sent items are voided at the till or with approval", () => {
    const o = open("T05");
    expect(addLine(o.id, idOf("Jollof Rice + Chicken"), 1, BIODUN)).toBeNull();
    expect(addLine(o.id, idOf("Grilled Fish"), 1, BIODUN)).toBeNull();
    expect(addLine(o.id, idOf("Suya"), 1, BIODUN)).toBeNull();
    expect(removeLine(o.id, 3, BIODUN)).toBeNull();
    expect(sendToKitchen(o.id, BIODUN)).toBeNull();
    expect(removeLine(o.id, 1, BIODUN)).toBe("This item is with the kitchen; void it instead");
    expect(voidLine(o.id, 1, BIODUN, "no")).toBe("Say why the item is voided");
    expect(voidLine(o.id, 1, BIODUN, "Guest changed order")).toBe("Voided");
    expect(voidLine(o.id, 2, BIODUN, "Guest changed order")).toBe("Asked");
    expect(waitingFor("MGT", "Adaeze Okonkwo").some(a => a.kind === "Void" && a.dept === "Restaurant & POS" && a.ref.startsWith(o.id))).toBe(true);
    expect(orderTotals(o.id).subtotal).toBe(6800);
  });

  it("a comp always waits for approval and blocks closing until decided", () => {
    const o = open("T08");
    addLine(o.id, idOf("Chapman"), 2, BIODUN); sendToKitchen(o.id, BIODUN);
    expect(compLine(o.id, 1, BIODUN, "x")).toBe("Say why it is given free");
    expect(compLine(o.id, 1, BIODUN, "Birthday treat")).toBe("Asked");
    expect(payOrder(o.id, "Cash", BIODUN)).toBe("A comp on this bill is waiting for approval");
    const ask = waitingFor("MGT", "Adaeze Okonkwo").find(a => a.kind === "Comp" && a.ref.startsWith(o.id))!;
    expect(decide(ask.id, true, "Adaeze Okonkwo", "MGT")).toBeNull();
    expect(orderTotals(o.id).total).toBe(0);
    expect(payOrder(o.id, "Cash", BIODUN)).toBeNull();
  });

  it("a whole-bill comp is approved like a line", () => {
    const o = open("T11");
    addLine(o.id, idOf("Fruit Salad"), 1, BIODUN); sendToKitchen(o.id, BIODUN);
    expect(compBill(o.id, BIODUN, "Long wait for food")).toBe("Asked");
    expect(chargeToRoom(o.id, "101", "Amarachi Okonkwo", BIODUN)).toBe("A comp on this bill is waiting for approval");
  });

  it("charging to a room posts one folio line and tells the front desk, once", () => {
    const o = open("T02");
    addLine(o.id, idOf("Egusi Soup + Pounded Yam"), 2, BIODUN); sendToKitchen(o.id, BIODUN);
    const stay = stayIn("101"), before = (CHARGES[stay.id] ?? []).length;
    expect(chargeToRoom(o.id, "101", " amarachi okonkwo ", BIODUN)).toBeNull();
    const lines = CHARGES[stay.id]!;
    expect(lines.length).toBe(before + 1);
    expect(lines.at(-1)).toMatchObject({ cat: "Restaurant", amount: 10400 });
    expect(noticesFor("Chioma Nwosu", "FD").some(n => n.event === "restaurant.roomCharge")).toBe(true);
    expect(chargeToRoom(o.id, "101", "Amarachi Okonkwo", BIODUN)).toBe("This bill is already closed");
    expect(payOrder(o.id, "Cash", BIODUN)).toBe("This bill is already closed");
    expect(CHARGES[stay.id]!.length).toBe(before + 1);
  });

  it("room charge refused for a wrong name, a guest not in house, and a stay over its credit limit", () => {
    const o = open("T03");
    addLine(o.id, idOf("Zobo"), 1, BIODUN);
    expect(chargeToRoom(o.id, "101", "Someone Else", BIODUN)).toBe("The name does not match the guest in room 101");
    expect(chargeToRoom(o.id, "999", "Nobody", BIODUN)).toBe("Nobody is staying in room 999");
    expect(chargeToRoom(o.id, "304", stayIn("304").guest, BIODUN)).toBe("Room 304 is over its credit limit; take payment instead");
    checkOut(stayIn("118").id);
    expect(chargeToRoom(o.id, "118", "Tunde Lawal", BIODUN)).toBe("Nobody is staying in room 118");
    expect(openOrders().some(x => x.id === o.id)).toBe(true);
  });

  it("bottled water is held by an open bill and comes off the bar when the bill closes", () => {
    const water = idOf("Bottled Water");
    const bar = onHand("Bar", "MNB-001"), free = available("Bar", "MNB-001");
    expect(bar).toBeGreaterThan(0);
    const o = open("T06");
    expect(addLine(o.id, water, 2, BIODUN)).toBeNull();
    expect(available("Bar", "MNB-001")).toBe(free - 2);
    expect(onHand("Bar", "MNB-001")).toBe(bar);
    expect(payOrder(o.id, "Card", BIODUN)).toBeNull();
    expect(onHand("Bar", "MNB-001")).toBe(bar - 2);
    expect(ledger("Bar")[0]).toMatchObject({ kind: "Issue", qty: -2, reason: o.id });
  });

  it("two open bills cannot together take more than the store holds", () => {
    const beer = idOf("Lager beer"), free = available("Bar", "BAR-001");
    const a = open("T09"), b = open("T10");
    expect(addLine(a.id, beer, free - 1, BIODUN)).toBeNull();
    expect(addLine(b.id, beer, 2, BIODUN)).toBe("Only 1 left in the Bar");
  });

  it("kitchen ticket moves to ready and tells the restaurant", () => {
    const o = open("T12");
    addLine(o.id, idOf("Suya"), 1, BIODUN, "Extra pepper"); sendToKitchen(o.id, BIODUN);
    expect(kitchenTickets().some(t => t.orderId === o.id && t.line.note === "Extra pepper")).toBe(true);
    expect(moveTicket(o.id, 1, "Ready", "Chef Bayo")).toBeNull();
    expect(noticesFor(BIODUN, "RT").some(n => n.event === "order.ready")).toBe(true);
    expect(moveTicket(o.id, 1, "Served", BIODUN)).toBeNull();
    expect(kitchenTickets().some(t => t.orderId === o.id)).toBe(false);
  });

  it("only a restaurant lead or manager changes a price", () => {
    const id = idOf("Moi Moi");
    expect(setMenuItem(BIODUN, "RT", id, { price: 1300 })).toBe("Only the restaurant's supervisors and managers change the menu");
    expect(setMenuItem("Grace Ojo", "RT", id, { price: 1300, available: true })).toBeNull();
    expect(menu().find(m => m.id === id)).toMatchObject({ price: 1300, available: true });
    expect(setMenuItem("Grace Ojo", "RT", id, { price: 0 })).toBe("Set a price in whole naira, above zero");
  });

  it("an unavailable item cannot be added", () => {
    const o = open("T04");
    setMenuItem("Grace Ojo", "RT", idOf("Moi Moi"), { available: false });
    expect(addLine(o.id, idOf("Moi Moi"), 1, BIODUN)).toBe("Moi Moi is not available");
  });

  it("changing how many of a new item checks the store, and 0 removes it", () => {
    const o = open("T07");
    expect(addLine(o.id, idOf("Bottled Water"), 1, BIODUN)).toBeNull();
    const free = available("Bar", "MNB-001");
    expect(setLineQty(o.id, 1, free + 2, BIODUN)).toBe(`Only ${free + 1} left in the Bar`);
    expect(setLineQty(o.id, 1, 3, BIODUN)).toBeNull();
    expect(available("Bar", "MNB-001")).toBe(free - 2);
    expect(setLineQty(o.id, 1, 0, BIODUN)).toBeNull();
    expect(o.lines.length).toBe(0);
  });
});

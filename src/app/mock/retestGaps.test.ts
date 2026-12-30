// What the second guest-stay test found (30 Dec 2026): one test for each rule that was wrong.
import { describe, expect, it } from "vitest";
import { BUSINESS_DATE } from "../constants";
import { CHARGES, STAYS, balanceOf, leavesToday, takePayment, allPayments } from "./frontOffice";
import { checkOut, earlyLeaving, itemsOnCharge, leaveEarly, mealToBill, openMeals, roomFree, voidItemOrAsk, walkIn } from "./hotel";
import { addLine, chargeToRoom, menu, moveTicket, openOrder, order, readPrice, sendToKitchen } from "./restaurant";
import { bookingPolicy } from "./bookingPolicy";
import { airports, extraLineProblem, extraPrice, extras, setExtraLines } from "./extras";
import { vatOf, withVat } from "./tax";
import { methodName } from "./settle";
import { roleOptions } from "./accounts";
import { boardMove, updateRoom, whyNotInspect } from "./housekeeping";
import { addVendor, vendors } from "./vendors";

const DESK = "Chioma Nwosu", WAITER = "Biodun Adeyemi";
const free = (nights: number) => ["110", "111", "113", "114", "115", "116", "119", "120", "105", "106", "107"].find(r => roomFree(r, BUSINESS_DATE, nights) && !STAYS.some(s => s.room === r))!;
const stayFor = (guest: string, nights: number) => walkIn({ guest, room: free(nights), type: "Deluxe", nights, rate: 40000, source: "Walk-in" }, { amount: withVat(40000 * nights), method: "Cash" })!;
const meal = (room: string, qty: number) => {
  const o = openOrder(WAITER, { room }); if (typeof o === "string") throw new Error(o);
  const dish = [...menu()].filter(m => m.available).sort((a, b) => a.price - b.price)[0];
  expect(addLine(o.id, dish.id, qty, WAITER)).toBeNull(); sendToKitchen(o.id, WAITER);
  for (const l of order(o.id)!.lines) for (const to of ["Cooking", "Ready", "Served"] as const) moveTicket(o.id, l.n, to, WAITER);
  return { id: o.id, dish };
};

describe("found by the second guest-stay test", () => {
  it("a guest leaving early pays for the nights used and the hotel's fee, and the stay ends today", () => {
    const s = stayFor("Leaves Early", 4), q = earlyLeaving(s.id)!;
    const fee = Math.round(40000 * bookingPolicy().earlyPct / 100);
    expect(q).toEqual({ nights: 3, off: withVat(120000), feeNet: fee, fee: withVat(fee) });
    expect(leaveEarly(s.id, DESK)).toBeNull();
    expect(balanceOf(s)).toBe(withVat(40000) + withVat(fee) - withVat(160000)); // the rest is owed back
    expect(leavesToday(s)).toBe(true);
    expect(earlyLeaving(s.id)).toBeNull(); // only once
    // The room is free tonight, but nobody else checks in while this guest is still in it.
    expect(walkIn({ guest: "Too Soon", room: s.room, type: "Deluxe", nights: 1, rate: 40000, source: "Walk-in" }, null)).toBeNull();
  });

  it("a guest can't leave while room service is off the bill", () => {
    const s = stayFor("Open Meal", 1), { dish } = meal(s.room, 1);
    expect(checkOut(s.id, DESK)).toBeNull();
    const [m] = openMeals(s.id);
    expect(m.total).toBe(withVat(dish.price));
    expect(mealToBill(m, DESK)).toBeNull();
    expect(openMeals(s.id)).toEqual([]);
    takePayment(s.id, balanceOf(s), "Cash", DESK);
    expect(checkOut(s.id, DESK)?.guest).toBe("Open Meal");
  });

  it("takes one of two off a food charge and says so on the bill", () => {
    const s = stayFor("Two Waters", 1), { id, dish } = meal(s.room, 2), before = balanceOf(s);
    expect(chargeToRoom(id, s.room, s.guest, WAITER)).toBeNull();
    const line = CHARGES[s.id].findIndex(c => c.desc.startsWith(`${id},`)), [one] = itemsOnCharge(s.id, line);
    expect(one).toMatchObject({ qty: 1, label: `1 of 2 × ${dish.name}` });
    expect(voidItemOrAsk(s.id, line, one.n, DESK, "Only one came", 1)).toBe("Voided");
    expect(balanceOf(s)).toBe(before + dish.price + vatOf(dish.price));
    expect(CHARGES[s.id].at(-1)!.desc).toBe(`${id}, room service: 1 × ${dish.name}`);
    expect(voidItemOrAsk(s.id, line, one.n, DESK, "Too many", 5)).not.toBe("Voided");
  });

  it("extras and airport fares come from the hotel's own list, with nightly ones charged for every night", () => {
    expect(airports().length).toBeGreaterThan(0);
    setExtraLines(["Fruit basket 3,500", "Breakfast 4500 a night", "Extra pillows 0"]);
    expect(extras().map(e => e.name)).toEqual(["Fruit basket", "Breakfast", "Extra pillows"]);
    expect([extraPrice("Fruit basket", 3), extraPrice("Breakfast", 3), extraPrice("Gone", 3)]).toEqual([3500, 13500, 0]);
    expect(extraLineProblem("Fruit basket")).toMatch(/price/);
  });

  it("records every transfer and card payment under one name", () => {
    expect(["Transfer", "Bank Transfer", "Card", "POS", "Cash"].map(methodName)).toEqual(["Bank Transfer", "Bank Transfer", "POS / Card", "POS / Card", "Cash"]);
    const s = stayFor("One Name", 1); takePayment(s.id, 100, "Transfer", DESK, "T1");
    expect(allPayments().find(p => p.stayId === s.id && p.ref === "T1")?.method).toBe("Bank Transfer");
  });

  it("reads a typed price as naira, never ten or a hundred times more", () => {
    expect([readPrice("1500"), readPrice("1,500"), readPrice("1500.00")]).toEqual([1500, 1500, 1500]);
    for (const bad of ["-1500", "15.50", "", "0", "abc"]) expect(readPrice(bad), bad).toBeNaN();
  });

  it("offers only the roles of departments the hotel uses", () => {
    const codes = roleOptions(["housekeeping"]).map(r => r.code);
    expect(codes).toContain("HK"); expect(codes).toContain("MGT"); expect(codes).not.toContain("FD");
  });

  it("whoever marked a room clean can't inspect it, even when it was assigned to someone else", () => {
    updateRoom("104", { hkSt: "In Progress", attendant: "Amaka Osei", awaitingInspection: false });
    expect(boardMove("104", "Clean", "Fatima Musa")).toBeNull();
    expect(whyNotInspect("104", "Fatima Musa")).toMatch(/You cleaned room 104/);
    expect(whyNotInspect("104", "Amaka Osei")).toMatch(/You cleaned/);
    expect(whyNotInspect("104", "Blessing Eze")).toBeNull();
  });

  it("adds a contractor once, with the details a call-out needs", () => {
    const v = { company: "Coal City Lifts", cat: "Lifts", contact: "", phone: "0803 555 0101", email: "", services: "", contractEnds: "2027-12-31" };
    expect(addVendor({ ...v, phone: "" })).toMatch(/phone/);
    expect(addVendor(v)).toBeNull(); expect(addVendor(v)).toMatch(/already/);
    expect(vendors().at(-1)).toMatchObject({ company: "Coal City Lifts", contact: "Coal City Lifts" });
  });
});

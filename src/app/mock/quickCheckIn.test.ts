import { describe, expect, test } from "vitest";
import { pendingArrival, paymentAtCheckIn, quote, roomsForArrival, stepProblem, suggestedRoom, type QuickState } from "./quickCheckIn";
import { roomPrice } from "./property";

const base: QuickState = { idNumber: "A123", idSeen: true, signed: true, room: "502", ready: true, keys: "both", cards: 1, encoded: true, code: "123456", method: "Cash", cash: 85000, reference: "", po: "" };

describe("slide-in check-in", () => {
  test("offers only rooms free for the whole stay, the booked room first", () => {
    const a = pendingArrival("BK-2855")!;
    const rooms = roomsForArrival(a);
    expect(rooms[0]).toMatchObject({ id: "502", booked: true });
    expect(new Set(rooms.map(r => r.id)).size).toBe(rooms.length);
  });
  test("suggests a ready room of the booked type when none is booked", () => {
    const a = pendingArrival("BK-2857")!;
    const id = suggestedRoom(a);
    if (id) expect(roomsForArrival(a).find(r => r.id === id)).toMatchObject({ ready: true, type: a.type });
  });
  test("a dearer room is charged at its own rate, plus 7.5% VAT", () => {
    const a = pendingArrival("BK-2857")!;
    const q = quote(a, "Suite");
    expect(q.nightly).toBe(roomPrice("Suite"));
    expect(q.upgrade).toBe(true);
    expect(q.vat).toBe(Math.round(q.rooms * 0.075));
    expect(quote(a, a.type)).toMatchObject({ nightly: a.rate, upgrade: false });
  });
  test("a lower room drops the price to that room's own, but never raises one booked for less", () => {
    const a = { ...pendingArrival("BK-2857")!, type: "Suite", rate: roomPrice("Suite") };
    expect(quote(a, "Deluxe")).toMatchObject({ nightly: roomPrice("Deluxe"), lower: true, upgrade: false });
    expect(quote({ ...a, rate: 20000 }, "Deluxe")).toMatchObject({ nightly: 20000, lower: true });
    expect(quote({ ...a, type: "Standard", rate: 20000 }, "Standard")).toMatchObject({ nightly: 20000, lower: false });
  });
  test("asks only for what the booking has not paid yet", () => {
    expect(quote(pendingArrival("BK-2855")!)).toMatchObject({ balance: 0, deposit: 0 }); // paid in full when booking
    expect(quote(pendingArrival("BK-2857")!).deposit).toBe(37625); // nothing paid: one night with VAT
    expect(stepProblem(3, { ...base, cash: 0 }, 0)).toBeNull();
  });
  test("records no payment when a company pays later or nothing is due", () => {
    expect(paymentAtCheckIn(1000, "Corporate")).toBeNull();
    expect(paymentAtCheckIn(0, "Cash")).toBeNull();
    expect(paymentAtCheckIn(1000, "Card", "T1")).toEqual({ amount: 1000, method: "Card", ref: "T1" });
  });
  test("each step says what is missing", () => {
    expect(stepProblem(1, { ...base, idSeen: false }, 85000)).toMatch(/seen the ID/);
    expect(stepProblem(2, { ...base, ready: false }, 85000)).toMatch(/not clean/);
    expect(stepProblem(2, { ...base, keys: "pin", code: "" }, 85000)).toMatch(/passcode/);
    expect(stepProblem(2, { ...base, encoded: false, cards: 2 }, 85000)).toMatch(/2 cards/);
    expect(stepProblem(3, { ...base, cash: 1000 }, 85000)).toMatch(/deposit/);
    expect(stepProblem(3, { ...base, method: "Corporate" }, 85000)).toMatch(/purchase order/);
    expect(stepProblem(3, { ...base, method: "Card" }, 85000)).toMatch(/card terminal/);
    expect([1, 2, 3].map(s => stepProblem(s as 1 | 2 | 3, base, 85000))).toEqual([null, null, null]);
  });
});

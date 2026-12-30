import { describe, expect, test } from "vitest";
import { BUSINESS_DATE } from "../constants";
import { ARRIVALS, CHARGES, STAYS, addDiscount, allPayments, balanceOf, discountParts, leavesToday, openBookings, paymentsFor, refundsToPay, reservations } from "./frontOffice";
import { addBooking, checkIn, checkOut, extendStay, markNoShow, roomFree, walkIn } from "./hotel";
import { endBooking, endedBookings, endQuote } from "./cancellation";
import { openBooking } from "./frontOffice";
import { decide, waitingFor } from "./approvals";
import { auditBlockers, closedDays, dayTotals, payRefund, paymentsToday, runNightAudit } from "./finance";
import { openOrders, payOrder } from "./restaurant";
import { journal, periods, totalsOf } from "./ledgerExport";
import { today as rosterToday } from "./roster";
import { now } from "./maintenance";

const plus = (n: number) => { const d = new Date(BUSINESS_DATE); d.setDate(d.getDate() + n); return d; };
const free = (nights: number, from = 0) => ["110", "111", "113", "114", "115", "116", "119", "120", "105", "106", "107"].find(r => roomFree(r, plus(from), nights))!;
const base = { type: "Deluxe", nights: 2, rate: 40000, source: "Phone" };
const approve = (ref: string) => decide(waitingFor("MGT").find(a => a.ref === ref)!.id, true, "Grace Mensah", "MGT");

/** Finance hands back every refund approved on a booking. */
const payBack = (id: string) => { for (const r of refundsToPay(id)) expect(payRefund("Grace Mensah", "MGT", r.id, "Cash", "")).toBeNull(); };

describe("booking payments reach the bill", () => {
  test("a deposit by transfer is kept with its method and reference, and check-in adds nothing to it", () => {
    const room = free(2), id = addBooking({ ...base, guest: "Paid Ahead", room, checkin: plus(0), payment: { amount: 43000, method: "Bank Transfer", ref: "NGBT-1" }, extras: [{ name: "Breakfast included", price: 9000 }], details: { phone: "0803" } })!;
    const s = checkIn(id, room, 40000, null)!;
    expect(s).toMatchObject({ paid: 43000, method: "Transfer", phone: "0803" });
    expect(paymentsFor(id)).toMatchObject([{ amount: 43000, method: "Bank Transfer", ref: "NGBT-1" }]);
    expect(CHARGES[id].map(c => c.desc)).toContain("Breakfast included");
    expect(balanceOf(s)).toBe(86000 + 9675 - 43000);
    expect(paymentsToday().some(p => p.source.includes("Paid Ahead") && p.amount === 43000)).toBe(true);
  });
  test("a booking can't start in the past", () => {
    expect(addBooking({ ...base, guest: "Past", room: "", checkin: plus(-1) })).toBeNull();
  });
  test("a discount takes its VAT off too", () => {
    const s = walkIn({ ...base, guest: "Discounted", room: free(2) }, null)!;
    addDiscount(s.id, 10538);
    expect(discountParts(s.id)).toEqual({ net: 9803, tax: 735 });
    expect(balanceOf(s)).toBe(86000 - 10538);
  });
});

describe("cancellation and no-show", () => {
  test("nine days ahead is free and gives back everything, once approved", () => {
    const room = free(2, 9), id = addBooking({ ...base, guest: "Early Cancel", room, checkin: plus(9), payment: { amount: 80625, method: "Cash" } })!;
    expect(endBooking(id, "Cancelled", "Guest asked", "Chioma Nwosu")).toMatchObject({ kept: 0, refund: 80625 });
    expect(reservations().find(r => r.id === id)?.status).toBe("Cancelled");
    expect(roomFree(room, plus(9), 2)).toBe(true);
    expect(allPayments().filter(p => p.stayId === id)).toHaveLength(1);
    expect(approve(`${id}/refund`)).toBeFalsy(); payBack(id);
    expect(allPayments().filter(p => p.stayId === id).reduce((n, p) => n + p.amount, 0)).toBe(0);
    expect(endBooking(id, "Cancelled", "Again", "Chioma Nwosu")).toBe("That booking is no longer open.");
  });
  test("inside the window keeps half the first night; a waiver is a separate approval", () => {
    const id = addBooking({ ...base, guest: "Late Cancel", room: "", checkin: plus(1), payment: { amount: 43000, method: "Cash" } })!;
    expect(endBooking(id, "Cancelled", "Ill", "Chioma Nwosu", { waive: "Hospital letter seen" })).toMatchObject({ kept: 20000, refund: 23000, waiverAsked: true });
    expect(CHARGES[id].reduce((n, c) => n + c.amount + c.tax, 0)).toBe(20000);
    approve(`${id}/refund`); approve(`${id}/fee`); payBack(id);
    expect(endedBookings().find(e => e.id === id)).toMatchObject({ kept: 0, refund: 43000 }); // the history follows the waiver
    expect(CHARGES[id].reduce((n, c) => n + c.amount + c.tax, 0)).toBe(0);
    expect(allPayments().filter(p => p.stayId === id).reduce((n, p) => n + p.amount, 0)).toBe(0);
  });
  test("a no-show costs the first night, but never more than was paid", () => {
    const id = addBooking({ ...base, guest: "Never Came", room: "", checkin: plus(0), payment: { amount: 10000, method: "Cash" } })!;
    expect(endQuote(openBooking(id)!, "No Show")).toMatchObject({ fee: 40000, kept: 10000, refund: 0 });
    expect(markNoShow(id, "No answer")).toMatchObject({ kept: 10000 });
  });
});

describe("the date and the money move on together", () => {
  test("three nights are earned one at a time, and every screen's date follows", () => {
    const s = walkIn({ ...base, guest: "Three Nights", room: free(3), nights: 2 }, { amount: 43000, method: "Cash" })!;
    const earned: number[] = [], start = now().getDate();
    const later = openBookings().filter(b => b.checkin.getTime() === plus(1).getTime()).map(b => b.id);
    expect(later.length).toBeGreaterThan(0);
    for (let night = 0; night < 3; night++) {
      for (const a of [...ARRIVALS]) markNoShow(a.id, "Did not arrive");
      expect(STAYS.some(leavesToday) ? auditBlockers().some(b => b.kind === "departures") : true).toBe(true);
      if (night === 1) expect(extendStay(s.id, 1, "Chioma Nwosu")).toBeNull();
      for (const x of STAYS.filter(leavesToday)) checkOut(x.id);
      for (const o of [...openOrders()]) payOrder(o.id, "Cash", "Biodun Ogunleye");
      for (const a of waitingFor("MGT")) decide(a.id, true, "Grace Mensah", "MGT");
      const before = dayTotals().revenue.Room, own = CHARGES[s.id].reduce((n, c) => n + (c.cat === "Room" ? c.amount : 0), 0);
      expect(own).toBe(night === 0 ? 80000 : 120000);
      const lines = journal(periods()[0]), t = totalsOf(lines);
      expect(t.debit).toBe(t.credit);
      const day = runNightAudit("Grace Mensah", "MGT");
      if (typeof day === "string") throw new Error(day);
      expect(day.totals.revenue.Room).toBe(before);
      earned.push(before);
      if (night === 0) expect(later.every(id => ARRIVALS.some(a => a.id === id))).toBe(true);
    }
    expect(closedDays().map(d => d.date.getDate())).toEqual([24, 25, 26]);
    expect(earned.every(n => n > 0)).toBe(true);
    expect(BUSINESS_DATE.getDate()).toBe(27);
    expect(rosterToday()).toBe("2026-06-27");
    expect(now().getDate()).toBe(start + 3);
    expect(leavesToday(s)).toBe(true);
  });
});

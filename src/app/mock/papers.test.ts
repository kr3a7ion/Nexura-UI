import { describe, expect, it } from "vitest";
import { BUSINESS_DATE, PROPERTY_PROFILE } from "../constants";
import { CHARGES, STAYS, balanceOf, openBooking, reservations, setBookingDetails, takePayment } from "./frontOffice";
import { addBooking, checkIn, checkOut, roomFree } from "./hotel";
import { accounts, billCompany } from "./finance";
import { addGuest, findGuest, guestOfBooking, guests, mergeGuests } from "./guests";
import { invoices, receiptsFor } from "./invoices";
import { hkRooms } from "./housekeeping";
import { lastReceipt, paper, paperText } from "./papers";
import { ROOMS } from "./property";

const book = (guest: string, phone: string, more = {}) => {
  const room = ROOMS.find(r => roomFree(r.id, BUSINESS_DATE, 2) && hkRooms().some(h => h.id === r.id && h.guestState === "Vacant"))!;
  return { room, id: addBooking({ guest, room: room.id, type: room.type, checkin: BUSINESS_DATE, nights: 2, rate: 40000, source: "Phone", by: "Ada",
    details: { phone, email: "kemi@firm.ng", idType: "NIN", idNumber: `N${phone}`, adults: 2, eta: "16:00", requests: "Quiet room", ...more }, payment: { amount: 20000, method: "Bank Transfer", ref: "TRF-77" } })! };
};

describe("papers", () => {
  it("a booking's receipt keeps its number, reference and booking from the deposit to after check-out", () => {
    const { id, room } = book("Kemi Balogun", "0803 700 1111");
    const first = lastReceipt(id)!, before = paper("receipt", first)!;
    expect(first).toBe(`RCT-${id.slice(3)}-1`);
    expect(Object.fromEntries(before.facts)).toMatchObject({ Booking: id, Reference: "TRF-77" });
    expect(paper("confirmation", id)!.totals!.at(-1)).toMatchObject({ amount: 86000 - 20000 });
    const s = checkIn(id, room.id, 40000, null, "Ada")!;
    takePayment(id, balanceOf(s), "Cash", "Ada");
    checkOut(id, "Ada");
    expect(paper("receipt", first)!.totals).toEqual(before.totals);
    expect(before.stay).toMatchObject({ room: expect.any(String), nights: expect.any(Number) }); // the receipt is drawn as a pass
    expect(receiptsFor(id)).toHaveLength(2);
  });

  it("the bill is made out to the company, with its tax number, and agrees with the invoice", () => {
    const { id, room } = book("Tobi Ade", "0803 700 2222", { company: "Ade & Co", companyTin: "11112222-0001" });
    checkIn(id, room.id, 40000, null, "Ada");
    const bill = paper("bill", id)!, inv = invoices().find(i => i.booking === id)!;
    expect(bill.to).toEqual(["Ade & Co", "TIN 11112222-0001"]);
    expect(bill.totals!.at(-1)!.amount).toBe(inv.balance);
    expect(bill.totals!.filter(t => !t.strong && t.label !== "Total").reduce((n, t) => n + t.amount, 0)).toBe(inv.balance);
    expect(bill.notes.join()).toContain(PROPERTY_PROFILE.bankAccountNo);
    setBookingDetails(id, { company: "", companyAddress: "", companyTin: "" });
    expect(paper("bill", id)!.to).toEqual(["Tobi Ade"]);
  });

  it("leaves off what the hotel has not given, and never prints another hotel's bank", () => {
    const keep = { ...PROPERTY_PROFILE }, s = STAYS.find(x => balanceOf(x) > 0)!;
    Object.assign(PROPERTY_PROFILE, { legalName: "", tin: "", bankName: "", bankAccountName: "", bankAccountNo: "" });
    const text = paperText(paper("bill", s.id)!);
    expect(text).not.toMatch(/TIN|transfer to|undefined/);
    Object.assign(PROPERTY_PROFILE, keep);
  });

  it("says who pays when the stay is billed to a company account", () => {
    const s = STAYS.find(x => (CHARGES[x.id] ?? []).some(r => !r.movedTo) && balanceOf(x) > 0 && balanceOf(x) < 1_000_000)!, a = accounts()[0];
    expect(billCompany("Ada", s.id, a.id)).toBeNull();
    expect(paper("bill", s.id)!.notes.join()).toContain(a.name);
  });
});

describe("guest profiles", () => {
  it("a booking makes one profile, a second booking by the same person joins it, and the profile outlives the stay", () => {
    const a = book("Sade Cole", "0803 700 3333"), n = guests().length, b = book("Sade Cole", "+234 803 700 3333");
    expect(guests()).toHaveLength(n);
    const p = guestOfBooking(b.id)!;
    expect(p.bookings).toEqual([a.id, b.id]);
    expect(p.email).toBe("kemi@firm.ng");
    const s = checkIn(a.id, a.room.id, 40000, null, "Ada")!;
    takePayment(s.id, balanceOf(s), "Cash", "Ada"); checkOut(s.id, "Ada");
    const after = guests().find(g => g.id === p.id)!;
    expect(after).toMatchObject({ stays: 1, spent: 86000, inHouse: false });
    expect(checkIn(b.id, b.room.id, 40000, null, "Ada")!.visits).toBe(2);
    expect(reservations().find(r => r.id === a.id)!.source).toBe("Phone");
  });

  it("two people with one name and different phones stay apart until joined", () => {
    const x = book("Musa Bala", "0803 700 4444"), y = book("Musa Bala", "0803 700 5555");
    const p = guestOfBooking(x.id)!, q = guestOfBooking(y.id)!;
    expect(p.id).not.toBe(q.id);
    expect(mergeGuests(p.id, q.id, "Ada", "")).toMatch(/why/i);
    expect(mergeGuests(p.id, q.id, "Ada", "Same ID card")).toBeNull();
    expect(guestOfBooking(y.id)!.id).toBe(p.id);
    expect(findGuest("Musa Bala", { phone: "08037004444" })!.id).toBe(p.id);
  });

  it("refuses a second profile for the same phone, and keeps the booking's own details", () => {
    const { id } = book("Ini Udo", "0803 700 6666");
    expect(openBooking(id)!.details).toMatchObject({ adults: 2, eta: "16:00", requests: "Quiet room", idType: "NIN" });
    expect(addGuest({ name: "Ini Udo", phone: "08037006666", email: "", nationality: "", address: "", company: "", companyAddress: "", companyTin: "", tier: "", allergy: "" })).toMatch(/already has a profile/);
  });
});

describe("the kitchen's paper ticket", () => {
  it("lists only what the last send sent, and comes up by itself only when the printer is set to", async () => {
    const r = await import("./restaurant"), { printers, printsItself, savePrinters } = await import("./hotelPrefs"), { vi } = await import("vitest");
    const o = r.openOrder("Biodun Adeyemi", { table: "T04", covers: 2 }) as { id: string }, [a, b] = r.menu().filter(m => m.available && !r.outOfStock(m));
    expect(paper("kitchen", o.id)).toBeUndefined();
    r.addLine(o.id, a.id, 2, "Biodun Adeyemi"); r.sendToKitchen(o.id, "Biodun Adeyemi");
    vi.useFakeTimers({ now: Date.now() + 60_000 });
    r.addLine(o.id, b.id, 1, "Biodun Adeyemi"); r.sendToKitchen(o.id, "Biodun Adeyemi");
    vi.useRealTimers();
    expect(paper("kitchen", o.id)).toMatchObject({ to: ["Table T04"], dishes: [`1 × ${b.name}`] });
    const sent = "Kitchen ticket when an order is sent" as const;
    expect(printsItself(sent)).toBe(false);
    savePrinters({ name: "Tunde Bakare", role: "IT" }, printers().map(p => p.id === "kitchen" ? { ...p, triggers: [sent] } : p));
    expect(printsItself(sent)).toBe(true);
  });
});

import { describe, expect, test } from "vitest";
import { addBooking, nightOf, takenPct, typeAvailable, whyNotHold } from "./hotel";
import { GROUPS, holdRooms } from "./groups";
import { businessDay } from "./day";
import { planRate, RATE_PLANS, ROOMS } from "./property";
import { priceFields, priceLine } from "./priceLines";
import { extraLineProblem, extraLines } from "./extras";
import { plainLine } from "./papers";

const day = (n: number) => { const d = businessDay(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); };

describe("one count of the rooms on a night", () => {
  test("the whole hotel is the sum of its room types, and closed rooms are never for sale", () => {
    const all = nightOf(day(0));
    expect(all.total).toBe(ROOMS.length);
    expect(all.toSell).toBeLessThan(all.total); // Maintenance has rooms closed tonight
    expect(all.taken).toBe(all.booked + all.held);
    expect(takenPct(day(0), 1)).toBe(Math.round(all.taken / all.toSell * 100));
  });

  test("rooms held for a group can't be sold to anyone else, and are free again once it has departed", () => {
    const before = typeAvailable("Suite", day(12), 1);
    holdRooms({ name: "Test Group", type: "Suite", rooms: before, checkin: "2026-07-06", checkout: "2026-07-07", nights: 1 });
    expect(typeAvailable("Suite", day(12), 1)).toBe(0);
    expect(addBooking({ guest: "Late Caller", room: "", type: "Suite", checkin: day(12), nights: 1, rate: 85000, source: "Phone" })).toBeNull();
    expect(whyNotHold({ Suite: 1 }, day(12), day(13))).toMatch(/No Suite rooms are free/);
    const g = GROUPS.value.at(-1)!;
    expect(whyNotHold({ Suite: before }, day(12), day(13), g.id)).toBeNull(); // its own rooms don't count against it
    expect(new Set(GROUPS.value.map(x => x.id)).size).toBe(GROUPS.value.length);
    g.status = "Departed";
    expect(typeAvailable("Suite", day(12), 1)).toBe(before);
  });
});

test("the Christmas plan sells a suite at its own price", () => {
  expect(planRate(RATE_PLANS.find(p => p.name === "Christmas Promo")!, "Suite")).toBe(110000);
});

test("a price row keeps its name, price and nightly mark, also half filled", () => {
  for (const l of [...extraLines(), "Room 2 ", " ", "Breakfast  a night"]) expect(priceLine(priceFields(l))).toBe(l);
  expect(priceFields("Breakfast 4500 a night")).toEqual({ name: "Breakfast", price: "4500", nightly: true });
  expect(extraLineProblem("Breakfast ")).toMatch(/give "Breakfast" a price/);
});

test("a food order reads as a restaurant charge, with the order number under it", () => {
  expect(plainLine({ desc: "ORD-0003, table T06: 1 × Egusi Soup", amount: 5200 })).toEqual({ desc: "Restaurant", detail: "1 × Egusi Soup, table T06, order ORD-0003" });
});

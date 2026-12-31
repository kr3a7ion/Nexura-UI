import { describe, expect, it } from "vitest";
import { openBooking } from "./frontOffice";
import { roomFree } from "./hotel";
import { WAITLIST, bookFromWaitlist, datesPassed, takePlace, nightsOf, roomsToOffer, waiting, type WLEntry } from "./waitlist";

const entry = (p: Partial<WLEntry>): WLEntry => ({ ...WAITLIST.value[0], ...p });

describe("waitlist", () => {
  it("offers rooms in the order of the list, never one room to two guests for the same nights", () => {
    const list = waiting(), offers = roomsToOffer(list), rooms = [...offers.values()];
    expect(offers.has(list[0].id)).toBe(true);
    expect(new Set(rooms).size).toBe(rooms.length);
    expect(list.some(e => !datesPassed(e) && !offers.has(e.id))).toBe(true); // suites run out
    for (const e of list) if (offers.has(e.id)) expect(roomFree(offers.get(e.id)!, e.from, nightsOf(e))).toBe(true);
    const last = list.filter(e => !datesPassed(e)).at(-1)!;
    expect(roomsToOffer(takePlace(list, last.id, list[0].id)).has(last.id)).toBe(true); // moved to the front, offered first
  });
  it("drops an entry a week after its nights ended, and never offers one for days gone", () => {
    const before = WAITLIST.value;
    WAITLIST.value = [entry({ id: "old", from: new Date(2026, 5, 14), to: new Date(2026, 5, 16) }), entry({ id: "recent", from: new Date(2026, 5, 15), to: new Date(2026, 5, 17) })];
    expect(waiting().map(e => e.id)).toEqual(["recent"]);
    expect(roomsToOffer().size).toBe(0);
    WAITLIST.value = before;
  });
  it("a guest who says yes gets a real booking and leaves the list", () => {
    const e = waiting()[0], room = roomsToOffer().get(e.id)!, id = bookFromWaitlist(e, room, "Ada")!;
    expect(openBooking(id)).toMatchObject({ guest: e.guest, type: e.type, nights: nightsOf(e) });
    expect(roomFree(room, e.from, 1)).toBe(false);
    expect(WAITLIST.value.some(x => x.id === e.id)).toBe(false);
    expect(bookFromWaitlist(e, room, "Ada")).toBeNull();
  });
});

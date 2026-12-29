import { describe, expect, it } from "vitest";
import { ARRIVALS, STAYS, gridBookings } from "./frontOffice";
import { FOUND_ITEMS, hkRooms, updateRoom } from "./housekeeping";
import { assignRoom, roomsForBooking } from "./hotel";
import { notices } from "./notify";
import {
  announceWelfareChecks,
  closedOn,
  closureOf,
  heldFor,
  moveOutOfClosedRoom,
  outOfOrderConflicts,
  recordWelfareCheck,
  requestRush,
  roomToMoveTo,
  rushOf,
  setDnd,
  welfareDue,
  whyNotRush,
} from "./roomSignals";

const stay = (id: string) => STAYS.find((s) => s.id === id)!;

describe("H1 rush: Front Office asks Housekeeping to turn a room first", () => {
  it("only a room that isn't ready, booked for a guest arriving today, can be rushed, and only once", () => {
    expect(rushOf("303")?.guest).toBe("Aisha Mohammed"); // seeded
    expect(whyNotRush("303", "BK-2856")).toMatch(/already has room 303/);
    expect(whyNotRush("502", "BK-2855")).toMatch(/already ready/); // inspected
    expect(whyNotRush("303", "BK-2848")).toMatch(/arriving today/); // an in-house guest, not an arrival
  });

  it("a rush tells Housekeeping, goes on the room, and ends when the room passes inspection", () => {
    const a = ARRIVALS.find((x) => x.id === "BK-2857")!; // Standard, no room yet
    const room = roomsForBooking(a.id).find(
      (r) => hkRooms().find((h) => h.id === r)?.hkSt !== "Inspected",
    )!;
    expect(assignRoom(a.id, room)).toBe(true);
    expect(requestRush(room, a.id, "Chioma Nwosu")).toBeNull();
    expect(rushOf(room)?.by).toBe("Chioma Nwosu");
    expect(notices()[0]).toMatchObject({
      event: "arrival.rushRoom",
      title: `Rush: room ${room}`,
    });
    updateRoom(room, { hkSt: "Inspected" });
    expect(rushOf(room)).toBeUndefined();
  });
});

describe("H1 rush follows the booking", () => {
  it("reads the arrival's own time, and ends when the booking moves to another room", () => {
    expect(rushOf("303")?.eta).toBe("15:30");
    const other = roomsForBooking("BK-2856").find(r => r !== "303")!;
    expect(assignRoom("BK-2856", other)).toBe(true);
    expect(rushOf("303")).toBeUndefined();
  });
});

describe("H5 Lost & Found: what Housekeeping holds shows where the desk meets the guest", () => {
  it("finds held items by booking or by name, and leaves claimed ones out", () => {
    expect(
      heldFor({ id: "BK-2848", guest: "Emmanuel Adeyemi" }).map((i) => i.id),
    ).toEqual(["LF-0042"]);
    expect(heldFor({ guest: "emmanuel adeyemi " }).map((i) => i.id)).toEqual([
      "LF-0042",
    ]);
    expect(heldFor({ guest: "Dr. Emeka Chukwu" })).toEqual([]); // claimed
    FOUND_ITEMS.find((i) => i.id === "LF-0042")!.status = "Claimed";
    expect(heldFor({ id: "BK-2848", guest: "Emmanuel Adeyemi" })).toEqual([]);
  });
});

describe("H6 long Do not disturb: 24 hours asks Security for a welfare check", () => {
  it("is due after 24 hours until someone sees the guest well; No answer doesn't count", () => {
    expect(welfareDue(stay("BK-2845"))).toBe(true); // since yesterday 09:00, last check "No answer"
    expect(welfareDue(stay("BK-2843"))).toBe(false); // about 12 hours
    expect(
      recordWelfareCheck("BK-2845", "Kemi Adebayo", "No answer", ""),
    ).toMatch(/Say what you did/);
    expect(
      recordWelfareCheck(
        "BK-2845",
        "Kemi Adebayo",
        "No answer",
        "Knocked twice, called the room.",
      ),
    ).toBeNull();
    expect(welfareDue(stay("BK-2845"))).toBe(true);
    expect(
      recordWelfareCheck(
        "BK-2845",
        "Kemi Adebayo",
        "Guest answered, all well",
        "",
      ),
    ).toBeNull();
    expect(welfareDue(stay("BK-2845"))).toBe(false);
  });

  it("tells Security once per stay, and turning DND off and on starts the clock again", () => {
    setDnd("302", false);
    setDnd("302", true);
    expect(welfareDue(stay("BK-2845"))).toBe(false);
    const before = notices().filter((n) => n.event === "dnd.welfare").length;
    announceWelfareChecks();
    announceWelfareChecks();
    expect(
      notices().filter((n) => n.event === "dnd.welfare").length - before,
    ).toBe(0); // nothing due now
  });
});

describe("H8 out of order: a room Maintenance closed can't be sold, and a booking in it is a conflict", () => {
  it("blocks the nights from the report to the job's due date", () => {
    const c = closureOf("215")!;
    expect(c.job.id).toBe("WO-0093");
    expect(closedOn("215", new Date(2026, 5, 25))).toBeTruthy();
    expect(closedOn("215", new Date(2026, 6, 10))).toBeUndefined();
    expect(closedOn("101", new Date(2026, 5, 24))).toBeUndefined();
  });

  it("an overdue job keeps the room closed on later nights until Maintenance clears it", () => {
    const c = closureOf("215")!;
    const due = c.job.resolveBy;
    c.job.resolveBy = new Date(2026, 5, 23, 9, 0); // past due, still open
    expect(closureOf("215")!.overdue).toBe(true);
    expect(closedOn("215", new Date(2026, 6, 10))).toBeTruthy();
    c.job.resolveBy = due;
  });

  it("flags the booking and moves it to a free room of the same type that isn't closed", () => {
    const c = outOfOrderConflicts().find((x) => x.booking.id === "BK-2878")!;
    expect(c.closure.room).toBe("215");
    const to = roomToMoveTo(c)!;
    expect(closureOf(to)).toBeUndefined();
    expect(moveOutOfClosedRoom(c, "112", "Chioma Nwosu")).toMatch(
      /out of order too/,
    );
    expect(moveOutOfClosedRoom(c, to, "Chioma Nwosu")).toBeNull();
    expect(gridBookings().find((b) => b.id === "BK-2878")!.room).toBe(to);
    expect(outOfOrderConflicts().some((x) => x.booking.id === "BK-2878")).toBe(
      false,
    );
  });
});

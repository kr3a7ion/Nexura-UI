import { describe, expect, test } from "vitest";
import { arrivingToday, leavingRows, notReady, occupancyCard, tapeRooms, tapeStays } from "./front-officeHome";
import { hkStatus } from "./housekeeping";
import { liveCounts } from "../suite/live";
import { ARRIVALS, gridBookings } from "./frontOffice";
import { ROOMS } from "./property";
import { businessDay } from "./day";

describe("Front Office home reads the record", () => {
  test("the top bar and the occupancy card give the same percentage", () => {
    expect(liveCounts()[0].value).toBe(`${occupancyCard().percent}%`);
  });
  test("every booking with a room is on the tape chart, once", () => {
    const ids = tapeStays().map(s => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(gridBookings().filter(b => b.room).map(b => b.id).sort());
  });
  test("tape chart rows are rooms with a booking in the window, in room order", () => {
    const rows = tapeRooms(new Date(businessDay().getTime() - 2 * 86_400_000), 14).map(r => r.room);
    expect(rows).toEqual(ROOMS.map(r => r.id).filter(id => rows.includes(id)));
    expect(rows).toContain("502");
  });
  test("every arrival is listed once, and one without a room says so", () => {
    const rows = arrivingToday();
    expect(rows.map(r => r.id).sort()).toEqual(ARRIVALS.map(a => a.id).sort());
    expect(rows.find(r => r.guest === "Peter Okafor")).toMatchObject({ hasRoom: false, room: { word: "No room" } });
  });
  test("a clean room nobody has checked is not called ready", () => {
    const a = ARRIVALS.find(x => x.room && hkStatus(x.room) === "Clean")!;
    expect(arrivingToday().find(r => r.id === a.id)!.room.word).toBe("Awaiting inspection");
    expect(notReady().toInspect).toBeGreaterThan(0);
  });
  test("guests who still owe money are listed before those who have paid", () => {
    const owes = leavingRows().filter(r => !r.late).map(r => r.owes);
    expect(owes).toEqual([...owes].sort((a, b) => b - a));
    expect(owes[0]).toBeGreaterThan(0);
  });
});

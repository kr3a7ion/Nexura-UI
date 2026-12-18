import { describe, expect, test } from "vitest";
import { deskQueue, housekeepingLive, matrixStatus, occupancyCard, tapeRooms, tapeStays, vipAlerts } from "./front-officeHome";
import { liveCounts } from "../suite/live";
import { ARRIVALS, gridBookings } from "./frontOffice";
import { ROOMS } from "./property";
import { isOutOfOrder } from "./maintenance";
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
  test("the queue counts every arrival once", () => {
    const q = deskQueue();
    expect(q.count).toBe(ARRIVALS.length);
    expect(q.ready + q.notReady + q.noRoom).toBe(ARRIVALS.length);
  });
  test("an out-of-order room shows as out of order, and is counted", () => {
    const ooo = ROOMS.filter(r => isOutOfOrder(r.id));
    expect(housekeepingLive().outOfOrder).toBe(ooo.length);
    for (const r of ooo) expect(matrixStatus(r.id).status).toBe("outOfOrder");
  });
  test("VIP arrivals come first, and an arrival without a room is asked to get one", () => {
    const alerts = vipAlerts();
    expect(alerts[0].name).toBe("Chief Emeka Okafor");
    expect(alerts.find(a => a.name === "Peter Okafor")?.action.screen).toBe("room-assignment");
  });
});

// Reports (PRD E6) read the records: a check-in, a room out of order and the night audit all move the figures.
import { describe, expect, it } from "vitest";
import { ARRIVALS, STAYS, arrivalToStay, bookedOn, leavesToday } from "./frontOffice";
import { auditBlockers, runNightAudit } from "./finance";
import { openOrders, payOrder } from "./restaurant";
import { checkOut, markNoShow } from "./hotel";
import { decide, waitingFor } from "./approvals";
import { businessDay } from "./day";
import { addWorkOrder } from "./maintenance";
import { ROOMS, roomTypeNames } from "./property";
import { roomState, staysTonight } from "./rooms";
import { departmentsOn, setDepartmentsOn } from "../suite/departments";
import { stayDates } from "./frontOffice";
import { toCsv } from "./csv";
import { dayKey } from "./roster";
import { dailyReport, dailyReportCsv, departmentCards, history, nights, pct, today, tonight } from "./reports";

describe("occupancy (PRD E6)", () => {
  it("checking in one more guest raises tonight's rooms sold and occupancy", () => {
    const before = tonight(), row = () => dailyReport().rows.find(r => r.figure === "Occupancy")!.cells[0];
    const occBefore = row();
    const a = ARRIVALS.find(x => x.room && roomState(x.room) !== "Occupied")!;
    expect(arrivalToStay(a.id, a.room, a.rate, 0)).not.toBeNull();
    const after = tonight();
    expect(after.sold).toBe(before.sold + 1);
    expect(after.occupancy!).toBeGreaterThan(before.occupancy!);
    expect(row()!).toBeGreaterThan(occBefore!);
    expect(after.revenue).toBe(before.revenue + a.rate);
  });

  it("a room taken out of order leaves the rooms that can be sold", () => {
    const before = tonight();
    const free = ROOMS.find(r => roomState(r.id) === "Ready")!;
    addWorkOrder({ title: "Burst pipe", location: `Room ${free.id}`, room: free.id, cat: "Plumbing", priority: "P1", reportedBy: "Yusuf Garba", desc: "Water on the floor", outOfOrder: true } as never);
    const after = tonight();
    expect(after.toSell).toBe(before.toSell - 1);
    expect(after.occupancy!).toBeGreaterThanOrEqual(before.occupancy!);
  });

  it("works out average rate and revenue per room from tonight's stays", () => {
    const t = tonight();
    expect(t.rate).toBe(Math.round(t.revenue / t.sold));
    expect(t.revPerRoom).toBe(Math.round(t.revenue / t.toSell));
    expect(t.byType.reduce((n, x) => n + x.sold, 0)).toBeLessThanOrEqual(t.sold);
  });

  it("coming nights are what is booked, and tonight is who sleeps here tonight", () => {
    const rows = nights(14, 14);
    expect(rows.filter(r => r.kind === "tonight")).toHaveLength(1);
    expect(rows.filter(r => r.kind === "closed")).toHaveLength(14);
    for (const r of rows.filter(x => x.kind === "booked"))
      expect(r.sold).toBe(Math.min(r.toSell, roomTypeNames().reduce((n, t) => n + bookedOn(t, r.date), 0)));
  });

  it("shows nothing to divide by as no figure, never 0% or NaN", () => {
    expect(pct(3, 0)).toBeNull();
  });
});

describe("tonight and out of order", () => {
  it("a guest due out today is not sold tonight; one checked in today is", () => {
    const leaving = STAYS.filter(s => stayDates(s, businessDay()).checkout <= businessDay());
    expect(leaving.length).toBeGreaterThan(0);
    expect(tonight().sold).toBe(new Set(staysTonight().map(s => s.room)).size);
    expect(staysTonight().some(s => leaving.includes(s))).toBe(false);
  });
  it("an occupied room going out of order leaves the rooms that can be sold, counted one way", () => {
    const stay = staysTonight()[0], before = tonight();
    addWorkOrder({ title: "Ceiling leak", location: `Room ${stay.room}`, room: stay.room, cat: "Plumbing", priority: "P1", reportedBy: "Yusuf Garba", desc: "Water", outOfOrder: true } as never);
    const after = tonight();
    expect(after.toSell).toBe(before.toSell - 1);
    expect(after.toSell).toBe(after.rooms - after.outOfOrder);
    expect(after.sold).toBeLessThanOrEqual(after.toSell);
  });
  it("a room type name with a comma stays in one CSV cell", () => {
    expect(toCsv([["Garden, east", 3]])).toContain('"Garden, east",3');
  });
});

describe("the daily report", () => {
  it("compares today with yesterday, last week and month to date from closed days", () => {
    const r = dailyReport(), sold = r.rows.find(x => x.figure === "Rooms sold")!.cells;
    const h = history();
    expect(sold[0]).toBe(today().sold);
    expect(sold[1]).toBe(h[h.length - 1].sold);
    expect(sold[2]).toBe(h[h.length - 7].sold);
    const month = h.filter(n => n.date.getMonth() === businessDay().getMonth()).reduce((a, n) => a + n.sold, 0) + today().sold;
    expect(sold[3]).toBe(month);
    expect(r.live).toBe(true);
  });
  it("exports one row per figure", () => {
    const csv = dailyReportCsv().trim().split("\n");
    expect(csv[0]).toBe(`Figure,${dayKey(businessDay())},Yesterday,Same day last week,Month to date,"Last month, same days"`);
    expect(csv.length).toBe(dailyReport().rows.length + 1);
  });
});

describe("departments", () => {
  it("only shows departments that are switched on", () => {
    expect(departmentCards(["front-office", "fleet"]).map(c => c.id)).toEqual(["front-office", "fleet"]);
    setDepartmentsOn(["front-office"]);
    const ids = departmentCards(departmentsOn().map(d => d.id)).map(c => c.id);
    expect(ids).toContain("front-office");
    expect(ids).not.toContain("fleet");
    setDepartmentsOn(["front-office", "access-security", "housekeeping", "maintenance", "restaurant-pos", "finance", "inventory", "hr", "communications", "fleet", "reports", "it-system"]);
    const fo = departmentCards().find(c => c.id === "front-office")!;
    expect(fo.figures[0]).toEqual({ label: "in house", value: String(STAYS.length) });
  });
});

describe("the night audit", () => {
  it("after the audit, yesterday is the day just closed and today starts from the live records", () => {
    [...ARRIVALS].forEach(a => markNoShow(a.id, "Did not arrive"));
    STAYS.filter(leavesToday).forEach(s => checkOut(s.id));
    openOrders().forEach(o => payOrder(o.id, "Cash", "Biodun Adeyemi"));
    waitingFor("MGT", "Adaeze Okonkwo").forEach(a => decide(a.id, true, "Adaeze Okonkwo", "MGT"));
    expect(auditBlockers()).toEqual([]);
    const before = today(), length = history().length;
    const closed = runNightAudit("Ngozi Eze", "FIN");
    if (typeof closed === "string") throw new Error(closed);
    expect(history()).toHaveLength(length + 1);
    expect(history().at(-1)!.sold).toBe(before.sold);
    expect(history().at(-1)!.roomRevenue).toBe(before.roomRevenue);
    expect(dailyReport().rows.find(r => r.figure === "Rooms sold")!.cells[1]).toBe(before.sold);
    expect(today().payments).toBe(0);
  });
});

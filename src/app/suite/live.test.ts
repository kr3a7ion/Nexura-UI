import { describe, expect, test } from "vitest";
import { changeMark, changesSince, netState, urgentFor } from "./live";
import { clearAlarm, recordDoorEvent } from "../mock/doors";
import { notify, recordRoute, resetRoutes } from "../mock/notify";

describe("where the hotel's data stands (guide v2.1, 1.4 and 6)", () => {
  test("an unreachable hotel server beats offline, offline beats syncing", () => {
    expect(netState({ serverDown: true, offline: true, syncing: 3 })).toBe("lanError");
    expect(netState({ serverDown: false, offline: true, syncing: 3 })).toBe("offline");
    expect(netState({ serverDown: false, offline: false, syncing: 3 })).toBe("syncing");
    expect(netState({ serverDown: false, offline: false, syncing: 0 })).toBe("online");
  });

  test("changes made while offline are counted from the moment the internet dropped", () => {
    const mark = changeMark();
    expect(changesSince(mark)).toBe(0);
    notify("door.alarm", { title: "Test change", by: "Test" });
    expect(changesSince(mark)).toBe(1);
  });

  test("an open door alarm shows on Security's and managers' banner until it is cleared, never on Housekeeping's", () => {
    const e = recordDoorEvent("102", "Forced")!;
    expect(urgentFor("SEC").map(u => u.id)).toContain(e.id);
    expect(urgentFor("MGT").map(u => u.id)).toContain(e.id);
    expect(urgentFor("HK").map(u => u.id)).not.toContain(e.id);
    clearAlarm(e.id, "Ibrahim Danladi", "SEC", "Wind slammed it");
    expect(urgentFor("SEC").map(u => u.id)).not.toContain(e.id);
  });

  test("an offline lock is Urgent for IT and Security until it is back", () => {
    recordDoorEvent("104", "Offline");
    expect(urgentFor("IT").map(u => u.id)).toContain("lock-104");
    recordRoute("lock.offline", { level: "High", roles: ["IT", "SEC"] });
    expect(urgentFor("IT").map(u => u.id)).not.toContain("lock-104");
    resetRoutes();
    recordDoorEvent("104", "Back online");
    expect(urgentFor("IT").map(u => u.id)).not.toContain("lock-104");
  });
});

describe("the power line shows only to the people who run power (Gideon, 19 Dec)", () => {
  test("Maintenance, Store House and managers see it; Front Desk and Housekeeping don't", async () => {
    const { seesPowerStrip } = await import("../PlantScreens");
    expect(["MX", "STH", "MGT"].every(r => seesPowerStrip(r as never))).toBe(true);
    expect(seesPowerStrip("FD")).toBe(false);
    expect(seesPowerStrip("HK")).toBe(false);
  });
});

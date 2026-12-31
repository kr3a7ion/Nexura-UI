import { describe, expect, test } from "vitest";
import { PROPERTY_PROFILE } from "../constants";
import { CHECKLIST } from "./housekeeping";
import { kitchenLateMinutes } from "./restaurant-posHome";
import { readsTeamSetup, saveSetup, sectionsFor, valuesFor } from "./deptSetup";
import { shortShifts, today } from "./teamRoster";
import { TEAMS } from "./teams";

const MGR = { name: "Adaeze Okonkwo", role: "MGT" };

describe("department setup (guide v2.1, 5.3)", () => {
  test("every department has its own settings, and shift cover for its roster", () => {
    for (const t of TEAMS) {
      const titles = sectionsFor(t.id).map((s) => s.title);
      // Security needs people by post, set on Security posts, so it has no plain number per shift.
      if (t.id !== "access-security") expect(titles).toContain("Shift cover");
      expect(titles.length).toBeGreaterThan(1);
    }
  });

  test("IT and hotel managers change it; the department's manager reads it; supervisors don't open it", () => {
    const fatima = { name: "Fatima Ibrahim", role: "FD" }; // Reservations Manager
    expect(readsTeamSetup(fatima, "front-office")).toBe(true);
    expect(readsTeamSetup(fatima, "housekeeping")).toBe(false);
    expect(saveSetup(fatima, "front-office", { checkIn: "13:00" })).toMatch(/only IT and hotel managers/i);
    expect(readsTeamSetup({ name: "Ibrahim Danladi", role: "SEC" }, "access-security")).toBe(false); // supervisor
    expect(saveSetup({ name: "Tunde Afolabi", role: "IT" }, "front-office", { checkIn: PROPERTY_PROFILE.checkInTime })).toBeNull();
  });

  test("a wrong value saves nothing", () => {
    const before = PROPERTY_PROFILE.checkInTime;
    expect(
      saveSetup(MGR, "front-office", {
        checkIn: "15:00",
        "cancel.feePct": 150,
      }),
    ).toMatch(/0 to 100/);
    expect(PROPERTY_PROFILE.checkInTime).toBe(before);
    expect(saveSetup(MGR, "front-office", { checkOut: "25:00" })).toMatch(
      /24-hour time/,
    );
  });

  test("settings change what the app already uses: check-in time, kitchen red edge, checklist wording, shift cover", () => {
    expect(saveSetup(MGR, "front-office", { checkIn: "13:00" })).toBeNull();
    expect(PROPERTY_PROFILE.checkInTime).toBe("13:00");
    expect(saveSetup(MGR, "restaurant-pos", { "kitchen.late": 25 })).toBeNull();
    expect(kitchenLateMinutes()).toBe(25);
    const list = [...CHECKLIST];
    list[0] = "Bed made, corners tucked";
    expect(
      saveSetup(MGR, "housekeeping", { checklist: list.slice(0, 11) }),
    ).toMatch(/exactly 12/);
    expect(saveSetup(MGR, "housekeeping", { checklist: list })).toBeNull();
    expect(CHECKLIST[0]).toBe("Bed made, corners tucked");
    // Store House runs no night shift; asking for one makes every night short on its roster.
    const T = today();
    expect(
      shortShifts("inventory", T, T).some((s) => s.shift === "Night"),
    ).toBe(false);
    expect(saveSetup(MGR, "inventory", { "cover.Night": 1 })).toBeNull();
    expect(
      shortShifts("inventory", T, T).some((s) => s.shift === "Night"),
    ).toBe(true);
    expect(valuesFor("inventory")["cover.Night"]).toBe(1);
    saveSetup(MGR, "inventory", { "cover.Night": 0 });
  });
});

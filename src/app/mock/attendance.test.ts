import { describe, expect, it } from "vitest";
import { attendanceToday, clockIn, clockOut, isInToday, markAbsent, stateOf } from "./attendance";
import { startNextDay } from "./day";
import { assignRoom, attendantsToday, hkAttendants, hkRooms } from "./housekeeping";
import { addStaff, staffRecord, updateStaff } from "./staff";
import { businessDay } from "./day";

const MANAGER = { name: "Adaeze Okonkwo", role: "MGT" };
const at = (h: number, m: number) => { const d = businessDay(); d.setHours(h, m, 0, 0); return d; };

describe("staff records", () => {
  const base = { name: "Kemi Ade", jobTitle: "Housekeeping Attendant", dept: "Housekeeping", phone: "0803 123 4567", empType: "Full-time", hireDate: "2026-06-01", shift: "Morning 07:00–15:00" };

  it("adds a person with the next id", () => {
    const r = addStaff(MANAGER, base);
    expect(typeof r).not.toBe("string");
    expect(staffRecord("Kemi Ade")?.id).toMatch(/^EMP-\d{3}$/);
    expect(staffRecord("Kemi Ade")?.status).toBe("Active");
  });

  it("checks the name, phone, duplicates and who may add", () => {
    expect(addStaff(MANAGER, { ...base, name: " " })).toBe("Enter the person's name.");
    expect(addStaff(MANAGER, { ...base, name: "New Person", phone: "123" })).toBe("Enter a phone number like 0803 123 4567.");
    expect(addStaff(MANAGER, base)).toBe("Someone with that name is already on the staff list.");
    expect(addStaff({ name: "Chioma Nwosu", role: "FD" }, { ...base, name: "New Person" })).toBe("Only HR or a manager can add people.");
  });

  it("edits a record, but leaving goes through Mark as left", () => {
    const id = staffRecord("Kemi Ade")!.id;
    expect(updateStaff(MANAGER, id, { phone: "0803 999 0000" })).toBeNull();
    expect(staffRecord("Kemi Ade")?.phone).toBe("0803 999 0000");
    expect(updateStaff(MANAGER, id, { status: "Left" })).toBe("Use Mark as left.");
  });
});

describe("attendance", () => {
  it("starts the demo day with the morning in, one late and one absent", () => {
    expect(stateOf("Chioma Nwosu")).toBe("In");
    expect(stateOf("Fatima Musa")).toBe("Late");
    expect(stateOf("Sani Abdullahi")).toBe("Absent");
    expect(stateOf("Samuel Okafor")).toBe("Not in yet"); // night shift, not due yet
    expect(stateOf("Chidi Ike")).toBe("Off"); // rotating, no fixed shift today
    expect(stateOf("Ngozi Okonkwo")).toBe("On leave");
  });

  it("clocks in late after 15 minutes", () => {
    expect(clockIn("Kemi Ade", at(7, 10), MANAGER)).toBeNull();
    expect(stateOf("Kemi Ade")).toBe("In");
    expect(isInToday("Kemi Ade")).toBe(true);
  });

  it("refuses leave, yourself, twice, and people outside a supervisor's department", () => {
    expect(clockIn("Ngozi Okonkwo", at(7, 0), MANAGER)).toBe("Ngozi Okonkwo is on leave today.");
    expect(clockIn("Adaeze Okonkwo", at(7, 0), MANAGER)).toBe("Nobody marks their own attendance.");
    expect(clockIn("Kemi Ade", at(7, 0), MANAGER)).toBe("Kemi Ade is already in.");
    expect(clockIn("Emeka Obi", at(7, 0), { name: "Chioma Nwosu", role: "FD" })).toBe("Only HR, a manager or their own supervisor marks attendance.");
    expect(markAbsent("John Abubakar", MANAGER, " ")).toBe("Say why they are absent.");
  });

  it("a supervisor marks their own department", () => {
    expect(markAbsent("Musa Danladi", { name: "Yusuf Garba", role: "MX" }, "Called in sick")).toBeNull();
    expect(stateOf("Musa Danladi")).toBe("Absent");
  });

  it("clocking out ends the day's time in", () => {
    expect(clockOut("Kemi Ade", at(15, 0), MANAGER)).toBeNull();
    expect(isInToday("Kemi Ade")).toBe(false);
    expect(attendanceToday().find(r => r.name === "Kemi Ade")?.outAt).toBeDefined();
  });
});

describe("housekeeping assigns from who is in", () => {
  it("offers attendants who are in, and refuses one who is not", () => {
    expect(attendantsToday()).toEqual(expect.arrayContaining(["Fatima Musa", "Amaka Osei", "Ngozi Ike"]));
    expect(attendantsToday()).not.toContain("Ngozi Okonkwo"); // a supervisor, and on leave
    expect(hkAttendants()).toContain("Kemi Ade");
    expect(attendantsToday()).not.toContain("Kemi Ade"); // clocked out
    const room = hkRooms()[0].id;
    expect(assignRoom(room, "Kemi Ade")).toBe("Kemi Ade is not in today. HR's attendance shows who is.");
    expect(assignRoom(room, "Fatima Musa")).toBeNull();
    expect(assignRoom(room, null)).toBeNull();
  });

  it("a new business day starts with nobody in", () => {
    startNextDay();
    expect(attendanceToday().some(r => r.state === "In" || r.state === "Late")).toBe(false);
    expect(attendantsToday()).toEqual([]);
  });
});

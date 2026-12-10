// Cases from the separate review of HR and Staff (#96, #97).
import { describe, expect, it } from "vitest";
import { accountOf, accountStatus, createAccount, setAccountRole } from "./accounts";
import { clockIn, clockOut, isInToday, stateOf } from "./attendance";
import { businessDay, startNextDay } from "./day";
import { markLeft } from "./hr";
import { assignRoom, attendantsToday, roomsFor } from "./housekeeping";
import { hkAttendants } from "./housekeeping";
import { staffRecord, updateStaff } from "./staff";
import { roleReaches } from "../suite/departments";

const MANAGER = { name: "Adaeze Okonkwo", role: "MGT" };
const at = (h: number, m: number, plusDays = 0) => { const d = businessDay(); d.setDate(d.getDate() + plusDays); d.setHours(h, m, 0, 0); return d; };

describe("who can move people into HR", () => {
  it("a department manager can't put someone in HR, or move them to another department", () => {
    const john = staffRecord("John Abubakar")!.id;
    const fatima = { name: "Fatima Ibrahim", role: "RSV" }; // Reservations Manager
    expect(updateStaff(fatima, john, { dept: "HR" })).toBe("Only HR or a hotel manager moves someone to another department.");
    expect(staffRecord("John Abubakar")?.dept).toBe("Front Desk");
    expect(updateStaff(fatima, john, { phone: "0803 111 2222" })).toBeNull(); // her own department's records she may still edit
  });
});

describe("leavers and Housekeeping", () => {
  it("a leaver who is clocked in is no longer in, can't be given rooms, and their rooms are freed", () => {
    expect(isInToday("Fatima Musa")).toBe(true);
    expect(roomsFor("Fatima Musa").length).toBeGreaterThan(0);
    expect(markLeft(MANAGER, "Fatima Musa", { date: "2026-06-24", reason: "Resigned" })).toBeNull();
    expect(isInToday("Fatima Musa")).toBe(false);
    expect(attendantsToday()).not.toContain("Fatima Musa");
    expect(roomsFor("Fatima Musa")).toEqual([]);
    expect(assignRoom("202", "Fatima Musa")).toBe("Fatima Musa is not a Housekeeping attendant.");
    expect(hkAttendants()).not.toContain("Fatima Musa");
  });

  it("only Housekeeping attendants take rooms", () => {
    expect(assignRoom("202", "Chioma Nwosu")).toBe("Chioma Nwosu is not a Housekeeping attendant.");
  });

  it("refuses impossible and far-off last days", () => {
    expect(markLeft(MANAGER, "Amaka Osei", { date: "2099-02-30", reason: "Resigned" })).toBe("Enter the last day as YYYY-MM-DD.");
    expect(markLeft(MANAGER, "Amaka Osei", { date: "2099-02-28", reason: "Resigned" })).toBe("Mark someone as left at most 90 days ahead.");
  });

  it("a leaver can't act any more, even while still signed in", () => {
    createAccount(MANAGER, { name: "Temp Manager", username: "temp.manager", role: "MGT" });
    expect(markLeft(MANAGER, "Temp Manager", { date: "2026-06-24", reason: "Contract ended" })).toBeNull();
    const temp = { name: "Temp Manager", role: "MGT" };
    expect(markLeft(temp, "Amaka Osei", { date: "2026-06-24", reason: "x" })).toBe("Only HR or a manager can mark someone as left.");
    expect(setAccountRole(temp, "chioma.nwosu", "HK")).toBe("Only HR or a manager can change roles.");
    expect(clockIn("Ngozi Ike", at(9, 0), temp)).toBe("You are no longer on the staff list.");
    expect(accountStatus("temp.manager")).toBe("Closed");
  });
});

describe("sign-in roles move the record with them", () => {
  it("an HK account moved to Front Desk is no longer an attendant", () => {
    createAccount(MANAGER, { name: "Moving Person", username: "moving.person", role: "HK" });
    expect(hkAttendants()).toContain("Moving Person");
    expect(setAccountRole(MANAGER, "moving.person", "FD")).toBeNull();
    expect(staffRecord("Moving Person")?.dept).toBe("Front Desk");
    expect(hkAttendants()).not.toContain("Moving Person");
    expect(setAccountRole(MANAGER, "moving.person", "MGT")).toBeNull();
    expect(staffRecord("Moving Person")?.level).toBe("Manager");
    expect(accountOf("Moving Person")?.role).toBe("MGT");
  });

  it("never moves the last manager off the manager role", () => {
    // Adaeze, Moving Person: two managers. Move one off, then the other can't be.
    expect(setAccountRole(MANAGER, "moving.person", "FD")).toBeNull();
    expect(setAccountRole({ name: "Hr Lead", role: "MGT" }, "adaeze.okonkwo", "FD")).toBe("The hotel needs at least one manager account.");
  });
});

describe("clocking back in, and night shifts", () => {
  it("someone back from a break is clocked in again", () => {
    expect(clockOut("Ngozi Ike", at(12, 0), MANAGER)).toBeNull();
    expect(isInToday("Ngozi Ike")).toBe(false);
    expect(clockIn("Ngozi Ike", at(12, 30), MANAGER)).toBeNull();
    expect(isInToday("Ngozi Ike")).toBe(true);
  });

  it("a night shift runs across the night audit and is clocked out next morning", () => {
    expect(clockIn("Samuel Okafor", at(23, 5), MANAGER)).toBeNull(); // 23:00 start, 5 minutes in
    expect(stateOf("Samuel Okafor")).toBe("In");
    startNextDay();
    expect(stateOf("Samuel Okafor")).toBe("In");
    expect(isInToday("Samuel Okafor")).toBe(true);
    expect(clockOut("Samuel Okafor", at(7, 0, 1), MANAGER)).toBeNull();
    expect(stateOf("Samuel Okafor")).toBe("Not in yet"); // tonight's shift
  });

  it("arriving at 00:50 for a 23:00 start is late", () => {
    expect(clockIn("Samuel Okafor", at(0, 50, 2), MANAGER)).toBeNull();
    expect(stateOf("Samuel Okafor")).toBe("Late");
  });
});

describe("screens a role can reach", () => {
  it("refuses HR screens to IT and Front Desk, and lets anyone open account-menu screens", () => {
    expect(roleReaches("IT", "staff-directory")).toBe(false);
    expect(roleReaches("FD", "attendance")).toBe(false);
    expect(roleReaches("MGT", "attendance")).toBe(true);
    expect(roleReaches("FD", "my-store-requests")).toBe(true);
    expect(roleReaches("HK", "department-levels")).toBe(true);
    expect(roleReaches("IT", "user-management")).toBe(true); // IT keeps Staff accounts
  });
});

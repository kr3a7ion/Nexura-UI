import { afterEach, describe, expect, test } from "vitest";
import { departmentsForRole, roleReaches } from "../suite/departments";
import { approverPeople, decide, approvable, requestApproval, waitingFor } from "./approvals";
import { addWorkOrder, PRIORITIES, setTarget } from "./maintenance";
import { noticesFor, notify, resetRoutes, route, ROUTES, setCurrentUser } from "./notify";
import { activity } from "./activity";
import { resetRoleAccess } from "./roleAccess";
import { canEditSettings, resetSettingsLog, setApprovers, setEventRoute, setPriorityTargets, setRoleDepartment, setRoleScreen, settingsLog } from "./settings";

const GM = { name: "Adaeze Okonkwo", role: "MGT" as const };
const IT = { name: "Tunde Afolabi", role: "IT" as const };
const menu = (role: Parameters<typeof departmentsForRole>[0]) => departmentsForRole(role).map(d => d.id);

afterEach(() => { resetRoleAccess(); resetRoutes(); resetSettingsLog(); });

describe("role access", () => {
  test("taking Store House from Housekeeping takes it off their menu and the router refuses it", () => {
    expect(setRoleDepartment(GM, "HK", "inventory", true)).toBeNull();
    expect(menu("HK")).toContain("inventory");
    expect(roleReaches("HK", "dept-inventory")).toBe(true);
    expect(setRoleDepartment(GM, "HK", "inventory", false)).toBeNull();
    expect(menu("HK")).not.toContain("inventory");
    expect(roleReaches("HK", "dept-inventory")).toBe(false);
    expect(settingsLog()[0]).toMatchObject({ by: GM.name, area: "Role access", what: "Housekeeping: Store House", after: "Doesn't open it" });
  });

  test("a screen switched off leaves the menu and is refused, the rest of the department stays", () => {
    expect(setRoleScreen(GM, "IT", "error-log", false)).toBeNull();
    const it = departmentsForRole("IT").find(d => d.id === "it-system")!;
    expect(it.screens.flatMap(g => g.items).some(i => i.screen === "error-log")).toBe(false);
    expect(roleReaches("IT", "error-log")).toBe(false);
    expect(roleReaches("IT", "audit-log")).toBe(true);
    setRoleScreen(GM, "IT", "error-log", true);
    setRoleScreen(GM, "HK", "my-store-requests", false);
    expect(roleReaches("HK", "my-store-requests")).toBe(false);
    expect(roleReaches("FD", "my-store-requests")).toBe(true);
    expect(roleReaches("IT", "error-log")).toBe(true);
  });

  test("managers can't lose a department or a screen, and only they change who opens what and who approves", () => {
    expect(setRoleDepartment(GM, "MGT", "finance", false)).toMatch(/managers always/i);
    expect(setRoleScreen(GM, "MGT", "payroll", false)).toMatch(/managers always/i);
    expect(menu("MGT")).toContain("it-system");
    expect(canEditSettings("MGT")).toBe(true);
    expect(canEditSettings("IT")).toBe(false);
    expect(setRoleDepartment(IT, "HK", "inventory", true)).toMatch(/only managers/i);
    expect(setEventRoute({ name: "Chioma Nwosu", role: "FD" }, "door.alarm", "Low", ["SEC"])).toMatch(/only IT and hotel managers/i);
    expect(setPriorityTargets({ name: "Chioma Nwosu", role: "FD" }, "P2", 30, 600)).toMatch(/only IT and hotel managers/i);
    expect(setApprovers(IT, "Front Office", ["FD"], [])).toMatch(/only managers/i);
    expect(settingsLog()).toHaveLength(0);
  });

  test("no change, no log line", () => {
    setRoleDepartment(GM, "HK", "housekeeping", true);
    expect(settingsLog()).toHaveLength(0);
  });
});

describe("who is told", () => {
  test("adding Front Office to the door alarm sends the next alarm to Front Office's bell", () => {
    setCurrentUser("Ibrahim Danladi", "SEC");
    notify("door.alarm", { title: "Before" });
    expect(noticesFor("Chioma Nwosu", "FD").some(n => n.title === "Before")).toBe(false);
    expect(setEventRoute(GM, "door.alarm", "Urgent", ["SEC", "MGT", "FD"])).toBeNull();
    notify("door.alarm", { title: "Door alarm: room 214" });
    const got = noticesFor("Chioma Nwosu", "FD").find(n => n.title === "Door alarm: room 214");
    expect(got?.level).toBe("Urgent");
    expect(settingsLog()[0]).toMatchObject({ area: "Who is told", what: "A door alarm goes off" });
  });

  test("a level set in Settings beats the one the sender suggests; left alone, the sender's level is used", () => {
    setCurrentUser("Chioma Nwosu", "FD");
    notify("workOrder.raised", { title: "Default", level: "Urgent" });
    expect(noticesFor("Bola", "MX").find(n => n.title === "Default")?.level).toBe("Urgent");
    setEventRoute(GM, "workOrder.raised", "Low", ["MX"]);
    notify("workOrder.raised", { title: "Set", level: "Urgent" });
    expect(noticesFor("Bola", "MX").find(n => n.title === "Set")?.level).toBe("Low");
  });

  test("an Urgent event can't be left with no roles", () => {
    expect(setEventRoute(GM, "door.alarm", "Urgent", [])).toMatch(/at least one role/i);
    expect(route("door.alarm").roles.length).toBeGreaterThan(0);
    expect(setEventRoute(GM, "door.alarm", "High", [])).toBeNull();
  });
});

describe("deadlines", () => {
  test("a new P2 resolve time applies to the next job; jobs already raised keep theirs", () => {
    const keep = { ...PRIORITIES.P2 };
    const before = addWorkOrder({ title: "Before", location: "Room 101", cat: "Plumbing", priority: "P2", reportedBy: "Fatima Musa", desc: "" });
    const was = before.resolveBy.getTime();
    expect(setPriorityTargets(GM, "P2", 60, 12 * 60)).toBeNull();
    const after = addWorkOrder({ title: "After", location: "Room 102", cat: "Electrical", priority: "P2", reportedBy: "Fatima Musa", desc: "" });
    expect(after.resolveBy.getTime() - after.reportedAt.getTime()).toBe(12 * 3600000);
    expect(before.resolveBy.getTime()).toBe(was);
    expect(settingsLog()[0]).toMatchObject({ area: "Deadlines", after: "Respond 1 h, fix 12 h" });
    expect(setPriorityTargets(GM, "P2", 0, 60)).toMatch(/more than zero/i);
    expect(setPriorityTargets(GM, "P2", 600, 60)).toMatch(/can't be longer/i);
    setTarget("P2", keep.respondMin, keep.resolveMin);
  });
});

describe("approvers", () => {
  test("a named Housekeeping supervisor approves the next request, but not their own", () => {
    setApprovers(GM, "Housekeeping", [], ["Fatima Musa"]);
    const a = requestApproval({ kind: "Comp", dept: "Housekeeping", ref: "HK-T1", title: "T", detail: "", reason: "R", requestedBy: "Chioma Nwosu", change: approvable("test.1", () => true)() });
    expect(waitingFor("HK", "Fatima Musa").some(x => x.id === a.id)).toBe(true);
    const own = requestApproval({ kind: "Comp", dept: "Housekeeping", ref: "HK-T2", title: "T", detail: "", reason: "R", requestedBy: "Fatima Musa", change: approvable("test.2", () => true)() });
    expect(decide(own.id, true, "Fatima Musa", "HK")).toMatch(/someone else/i);
    expect(settingsLog()[0]).toMatchObject({ area: "Approvers", what: "Housekeeping" });
    setApprovers(GM, "Housekeeping", [], []);
  });

  test("naming people on Maintenance keeps the head of department approving", () => {
    const head = approverPeople("Maintenance");
    setApprovers(GM, "Maintenance", ["MX"], ["Fatima Musa"]);
    expect(approverPeople("Maintenance")).toEqual(expect.arrayContaining([...head, "Fatima Musa"]));
    setApprovers(GM, "Maintenance", [], []);
    expect(approverPeople("Maintenance")).toEqual(head);
  });
});

describe("a fresh start", () => {
  test("the rules start from the defaults with an empty change log, and changes show in the activity log", () => {
    expect(settingsLog()).toHaveLength(0);
    expect(route("lock.offline")).toEqual(ROUTES["lock.offline"]);
    expect(menu("HK")).not.toContain("inventory");
    setRoleDepartment(GM, "HK", "inventory", true);
    expect(activity({ source: "Settings" })[0]).toMatchObject({ who: GM.name, what: "Housekeeping: Store House: Opens it" });
  });
});

describe("hotel details", () => {
  test("a manager changes the hotel's details; each changed field is logged; bad input is refused", async () => {
    const { hotelDetails, setHotelDetails } = await import("./settings");
    const { PROPERTY_PROFILE } = await import("../constants");
    const keep = hotelDetails();
    expect(setHotelDetails({ name: "Chioma Nwosu", role: "FD" }, { ...keep, name: "X" })).toMatch(/only IT and hotel managers/i);
    expect(setHotelDetails(GM, { ...keep, checkOutTime: "25:00" })).toMatch(/check-out/i);
    expect(setHotelDetails(GM, { ...keep, quietHours: "22:00" })).toMatch(/quiet hours/i);
    expect(setHotelDetails(GM, { ...keep, email: "nope" })).toMatch(/email/i);
    expect(setHotelDetails(GM, { ...keep, name: "  " })).toMatch(/name, address and city/i);
    expect(settingsLog()).toHaveLength(0);
    expect(setHotelDetails(GM, { ...keep, name: "Grand Palms Ikoyi", checkOutTime: "12:00" })).toBeNull();
    expect(PROPERTY_PROFILE.name).toBe("Grand Palms Ikoyi");
    expect(PROPERTY_PROFILE.checkOutTime).toBe("12:00");
    expect(settingsLog().map(c => c.what).sort()).toEqual(["Check-out time", "Hotel name"]);
    setHotelDetails(GM, keep);
  });
});

describe("printouts", () => {
  test("print templates show the hotel details saved in Settings", async () => {
    const { hotelDetails, setHotelDetails } = await import("./settings");
    const { HOTEL_PRINT_DETAILS } = await import("./printTemplates");
    const keep = hotelDetails();
    setHotelDetails(GM, { ...keep, legalName: "Palms Ltd", tin: "999-1", email: "desk@palms.ng" });
    expect(HOTEL_PRINT_DETAILS).toMatchObject({ legalEntity: "Palms Ltd", tin: "999-1", email: "desk@palms.ng", address: keep.address });
    setHotelDetails(GM, keep);
  });
});

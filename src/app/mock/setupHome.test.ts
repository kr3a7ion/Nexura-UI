import { beforeEach, describe, expect, it } from "vitest";
import { DEPARTMENTS, departmentsForRole, holdsScreen, roleReaches } from "../suite/departments";
import { activity } from "./activity";
import { saveSetup, valuesFor } from "./deptSetup";
import { noticesFor, setCurrentUser } from "./notify";
import { resetRoleAccess } from "./roleAccess";
import { resetSettingsLog, setRoleScreen, settingsLog } from "./settings";
import { answerAsk, askForChange, asksOf, waitingAsks } from "./setupAsks";
import { findSettings, setupGroups, setupOpens } from "./setupHome";

const IT = { name: "Tunde Afolabi", role: "IT" as const }, GM = { name: "Adaeze Okonkwo", role: "MGT" as const };
const fatima = { name: "Fatima Ibrahim", role: "FD" as const }; // Reservations Manager
const cards = () => setupGroups().flatMap(g => g.cards);
const menu = (role: Parameters<typeof departmentsForRole>[0]) => departmentsForRole(role).flatMap(d => d.screens.flatMap(g => g.items.map(i => i.screen as string)));

beforeEach(() => { resetSettingsLog(); resetRoleAccess(); });

describe("all setup is in one place, under IT", () => {
  it("IT and managers open every card, and moving there never leaves IT & System", () => {
    for (const role of ["IT", "MGT"] as const) for (const c of cards()) {
      expect(roleReaches(role, c.screen), `${role} ${c.screen}`).toBe(true); expect(setupOpens("Anyone", role, c.screen)).toBe(true);
      expect(departmentsForRole(role).filter(d => holdsScreen(d, c.screen)).map(d => d.id)).toEqual(["it-system"]);
    }
    expect(DEPARTMENTS.find(d => d.id === "it-system")!.inside!.filter(s => !cards().some(c => c.screen === s))).toEqual([]);
  });
  it("the departments' own menus no longer list it for them", () => {
    // Devices is IT's own list, in IT's menu. Its setup card only opens it at the front desk.
    expect(menu("MGT").filter(s => cards().some(c => c.screen === s))).toEqual(["device-management"]);
    expect(menu("MGT")).toContain("setup");
  });
  it("a department's manager opens only their own page; staff and supervisors open none", () => {
    expect(setupOpens(fatima.name, "FD", "fo-setup")).toBe(true); expect(roleReaches("FD", "fo-setup")).toBe(true);
    for (const s of ["setup", "hotel-config", "settings-roles", "hk-setup", "tax-config"]) expect(setupOpens(fatima.name, "FD", s)).toBe(false);
    expect(setupOpens("Chioma Nwosu", "FD", "fo-setup")).toBe(false);
    expect(setupOpens("Ibrahim Danladi", "SEC", "door-lock-settings")).toBe(false);
    expect(setupOpens("Chioma Nwosu", "FD", "check-in")).toBe(true);
  });
  it("taking Setup from IT takes every page inside it", () => {
    expect(setRoleScreen(GM, "IT", "setup", false)).toBeNull();
    expect(roleReaches("IT", "hotel-config")).toBe(false); expect(roleReaches("IT", "settings-roles")).toBe(false);
  });
});

describe("Security is a department on its own", () => {
  it("the front desk keeps guest keys, in its own menu, and loses the rest", () => {
    expect(departmentsForRole("FD").map(d => d.id)).not.toContain("access-security");
    for (const s of ["key-card", "pin-management", "key-card-log"]) expect(roleReaches("FD", s)).toBe(true);
    for (const s of ["staff-keys", "room-access", "vehicle-log", "sec-roster"]) expect(roleReaches("FD", s)).toBe(false);
    expect(roleReaches("RSV", "key-card")).toBe(false);
  });
});

describe("finding a setting", () => {
  it("finds one by a word in its name and says which page holds it", () => {
    expect(findSettings("vat")[0]).toMatchObject({ label: "VAT", screen: "tax-config" });
    expect(findSettings("check-in").some(f => f.screen === "fo-setup" && f.param)).toBe(true);
    expect(findSettings("v")).toEqual([]); expect(findSettings("zebra")).toEqual([]);
  });
});

describe("changes are recorded, and managers ask for them", () => {
  it("a saved setting is in the record with who, before and after, and in the activity log", () => {
    const was = valuesFor("front-office").checkIn;
    expect(saveSetup(IT, "front-office", { checkIn: "13:30" })).toBeNull();
    expect(settingsLog()).toHaveLength(1);
    expect(settingsLog()[0]).toMatchObject({ by: IT.name, area: "Front Office setup", before: was, after: "13:30" });
    expect(activity({ source: "Settings" })[0].what).toContain("13:30");
    saveSetup(IT, "front-office", { checkIn: was }); 
  });
  it("a manager asks, IT hears it, answers, and the manager is told", () => {
    setCurrentUser(fatima.name, "FD");
    expect(askForChange(IT, "fo-setup", "Front Office Setup", "Check-in at 13:00")).toMatch(/yourself/);
    expect(askForChange(fatima, "fo-setup", "Front Office Setup", "no")).toMatch(/say what/i);
    expect(askForChange(fatima, "fo-setup", "Front Office Setup", "Check-in at 13:00")).toBeNull();
    expect(noticesFor(IT.name, "IT").some(n => n.event === "setup.asked")).toBe(true);
    const a = waitingAsks()[0];
    expect(answerAsk(fatima, a.id, true)).toMatch(/only IT/i); expect(answerAsk(IT, a.id, false)).toMatch(/say why/i);
    setCurrentUser(IT.name, "IT");
    expect(answerAsk(IT, a.id, false, "Housekeeping needs until 14:00")).toBeNull(); expect(answerAsk(IT, a.id, true)).toMatch(/already/);
    expect(asksOf(fatima.name, "fo-setup")[0]).toMatchObject({ status: "Turned down", answeredBy: IT.name });
    expect(noticesFor(fatima.name, "FD").some(n => n.event === "setup.answered")).toBe(true);
  });
});

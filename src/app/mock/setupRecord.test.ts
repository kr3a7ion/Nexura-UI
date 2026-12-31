import { beforeEach, describe, expect, it } from "vitest";
import { lockSystem, setLockSystem } from "./access";
import { printers, savePrinters } from "./hotelPrefs";
import { logMaintenance, maintenanceSettings } from "./maintenanceSetup";
import { addTrade } from "./maintenance";
import { holdersOf } from "./roster";
import { resetSettingsLog, settingsLog } from "./settingsLog";
import { money, setMoney } from "./setup";
import { setupOpens } from "./setupHome";

const by = "Tunde Afolabi", lines = () => settingsLog().map(c => [c.what, c.before, c.after]);
beforeEach(resetSettingsLog);

describe("Setup's record says what really changed", () => {
  it("Maintenance: the setting, from what, to what; nothing when nothing changed", () => {
    const before = maintenanceSettings();
    expect(setMoney({ ...money(), labourRate: 6000 })).toBeNull(); expect(addTrade("Lifts")).toBeNull();
    const now = logMaintenance(by, before);
    expect(lines()).toEqual(expect.arrayContaining([["Labour rate", "₦5000 per hour", "₦6000 per hour"], ["Trades", before.Trades, `${before.Trades}, Lifts`]]));
    expect(lines()).toHaveLength(2);
    logMaintenance(by, now); expect(lines()).toHaveLength(2);
  });
  it("printers: a new template is a change", () => {
    expect(savePrinters({ name: by, role: "IT" }, printers().map(p => (p.id === "folio" ? { ...p, template: "Branded" } : p)))).toBeNull();
    expect(lines()).toHaveLength(1); expect(lines()[0][2]).toContain("Branded");
  });
  it("lock system: names each field, never a secret, and nothing for a save without changes", () => {
    const s = lockSystem();
    setLockSystem(by, "IT", s); expect(lines()).toEqual([]);
    setLockSystem(by, "IT", { ...s, queueBufferMinutes: 30, credentials: { ...s.credentials, clientId: "abc", password: "hunter2" } });
    expect(lines()).toEqual(expect.arrayContaining([["Client ID", "Empty", "abc"], ["Account password", "Hidden", "New one saved"], ["Wait after check-out", "15 minutes", "30 minutes"]]));
    expect(JSON.stringify(settingsLog())).not.toContain("hunter2");
  });
  it("Maintenance Setup opens for its head, not its supervisors", () => {
    expect(setupOpens(holdersOf("Head of department")[0], "MX", "mx-setup")).toBe(true);
    expect(setupOpens(holdersOf("Supervisor")[0], "MX", "mx-setup")).toBe(false);
  });
});

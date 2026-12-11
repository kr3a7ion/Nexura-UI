// IT & System (PRD E7): one list of what needs IT, read from locks, sign-ins, backups, the server, devices and errors.
import { describe, expect, it, vi } from "vitest";
import { lockedUntil, signIn, unlockUsername } from "./accounts";
import { activity } from "./activity";
import { addDevice, device, deviceState, devices, giveDevice, heartbeat, markFound, markLost } from "./devices";
import { recordDoorEvent } from "./doors";
import { errorsLog, recordError } from "./errors";
import { itAttention } from "./itHome";
import { addStaff } from "./staff";
import { markLeft } from "./hr";
import { noticesFor } from "./notify";
import { backupAge, recordFailedBackup, runBackup, setDiskUsed } from "./system";

const TUNDE = { name: "Tunde Afolabi", role: "IT" };

describe("needs attention (PRD E7)", () => {
  it("a lock marked offline is first on IT's list as Urgent, and leaves it when back online", () => {
    recordDoorEvent("305", "Offline");
    const first = itAttention()[0];
    expect(first.level).toBe("Urgent");
    expect(itAttention().some(i => i.title === "Room 305 lock is offline" && i.level === "Urgent")).toBe(true);
    expect(noticesFor("Tunde Afolabi", "IT").find(n => n.title === "Room 305's lock is offline")?.level).toBe("Urgent");
    recordDoorEvent("305", "Back online");
    expect(itAttention().some(i => i.title === "Room 305 lock is offline")).toBe(false);
  });

  it("a username locked after five wrong passwords shows, and unlocking lets the right password in", () => {
    for (let i = 0; i < 5; i++) signIn("chioma.nwosu", "wrong", "staff");
    expect(lockedUntil("chioma.nwosu")).toBeGreaterThan(0);
    expect(itAttention().some(i => i.title === "Username chioma.nwosu is locked" && i.level === "High")).toBe(true);
    expect(unlockUsername({ name: "Chioma Nwosu", role: "FD" }, "chioma.nwosu")).toBe("Only IT or a manager unlocks a username.");
    expect(unlockUsername(TUNDE, "chioma.nwosu")).toBeNull();
    expect(signIn("chioma.nwosu", "demo123", "staff").ok).toBe(true);
    expect(itAttention().some(i => i.title.startsWith("Username chioma.nwosu"))).toBe(false);
  });

  it("a failed or old backup is High; running one clears it; a full disk refuses it", () => {
    expect(itAttention().find(i => i.key === "backup")?.title).toBe("The last backup did not finish");
    expect(runBackup({ name: "Chioma Nwosu", role: "FD" })).toBe("Only IT or a manager runs a backup.");
    setDiskUsed(97);
    expect(runBackup(TUNDE)).toBe("The server disk is 97% full. Make room before backing up.");
    expect(itAttention().some(i => i.key === "disk")).toBe(true);
    setDiskUsed(61);
    expect(typeof runBackup(TUNDE)).not.toBe("string");
    expect(backupAge()!).toBeLessThan(1);
    expect(itAttention().some(i => i.key === "backup")).toBe(false);
    recordFailedBackup("The backup drive was unplugged.");
    expect(itAttention().find(i => i.key === "backup")?.detail).toMatch(/unplugged/);
    expect(noticesFor("Tunde Afolabi", "IT").some(n => n.title === "The backup did not finish")).toBe(true);
  });

  it("errors from screens show on the list", () => {
    recordError("Daily report", "Cannot read properties of undefined", "Ngozi Eze");
    expect(errorsLog()[0]).toMatchObject({ screen: "Daily report", who: "Ngozi Eze" });
    expect(itAttention().find(i => i.key === "errors")?.detail).toMatch(/Daily report/);
  });
});

describe("devices", () => {
  it("a device not seen for 15 minutes shows; reporting in clears it; an old version shows", () => {
    const hk2 = devices().find(d => d.name === "HK-Mobile-02")!;
    expect(deviceState(hk2)).toBe("Not seen");
    expect(itAttention().some(i => i.target === hk2.id)).toBe(true);
    heartbeat(hk2.id, "2.14.1");
    expect(deviceState(hk2)).toBe("Seen");
    expect(deviceState(devices().find(d => d.name === "Bar terminal")!)).toBe("Old version");
  });

  it("gives a device only to someone on the staff list; a lost one can't be given out", () => {
    const d = addDevice(TUNDE, { name: "FO-Tablet-01", kind: "Tablet", place: "Front Office" });
    if (typeof d === "string") throw new Error(d);
    expect(addDevice(TUNDE, { name: "fo-tablet-01", kind: "Tablet", place: "Front Office" })).toBe("There is already a device called fo-tablet-01.");
    expect(giveDevice(d.id, "Nobody Here", TUNDE)).toBe("Nobody Here is not on the staff list.");
    expect(giveDevice(d.id, "Chioma Nwosu", { name: "Chioma Nwosu", role: "FD" })).toBe("Only IT gives out devices.");
    expect(giveDevice(d.id, "Chioma Nwosu", TUNDE)).toBeNull();
    expect(markLost(d.id, TUNDE, "x")).toBe("Say where it was last seen.");
    expect(markLost(d.id, TUNDE, "Left in the lobby")).toBeNull();
    expect(deviceState(device(d.id)!)).toBe("Lost");
    expect(giveDevice(d.id, "Chioma Nwosu", TUNDE)).toBe("FO-Tablet-01 is lost, so it can't be given out.");
    expect(noticesFor("Adaeze Okonkwo", "MGT").some(n => n.title === "FO-Tablet-01 marked lost")).toBe(true);
    expect(markFound(d.id, TUNDE)).toBeNull();
    expect(device(d.id)!.givenTo).toBeUndefined();
  });

  it("a leaver's device shows as one to collect", () => {
    const ADAEZE = { name: "Adaeze Okonkwo", role: "MGT" };
    const s = addStaff(ADAEZE, { name: "Kemi Ade", jobTitle: "Receptionist", dept: "Front Desk", phone: "0801-555-0101", empType: "Full-time", hireDate: "2026-06-01", shift: "Morning 07:00–15:00" });
    expect(typeof s === "string" ? s : null).toBeNull();
    const d = addDevice(TUNDE, { name: "FO-Phone-09", kind: "Phone", place: "Front Office" }) as { id: string };
    expect(giveDevice(d.id, "Kemi Ade", TUNDE)).toBeNull();
    expect(markLeft(ADAEZE, "Kemi Ade", { date: "2026-06-24", reason: "Resigned" })).toBeNull();
    expect(deviceState(device(d.id)!)).toBe("To collect");
    expect(itAttention().some(i => i.title === "Collect FO-Phone-09 from Kemi Ade")).toBe(true);
  });
});

describe("the activity log", () => {
  it("shows door events and notices in time order, newest first, and filters", () => {
    recordDoorEvent("101", "Forced");
    const all = activity();
    expect(all[0].at.getTime()).toBeGreaterThanOrEqual(all[all.length - 1].at.getTime());
    expect(activity({ source: "Doors" }).some(l => l.where === "Room 101" && l.what.startsWith("Forced"))).toBe(true);
    expect(activity({ text: "room 101: door forced" }).some(l => l.source === "Notices")).toBe(true);
  });
});

it("a fresh hotel has no devices or backups, and its list asks for the first backup", async () => {
  vi.resetModules();
  vi.doMock("../constants", async orig => ({ ...(await orig<typeof import("../constants")>()), EMPTY_HOTEL: true }));
  const dev = await import("./devices"), sys = await import("./system"), home = await import("./itHome");
  expect(dev.devices()).toEqual([]);
  expect(sys.backups()).toEqual([]);
  expect(home.itAttention().map(i => i.title)).toEqual(["No backup yet"]);
  vi.doUnmock("../constants");
});

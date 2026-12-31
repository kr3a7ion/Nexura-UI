import { describe, expect, it } from "vitest";
import { prefsOf, printers, savePrefs, savePrinters, saveSync, syncSetup } from "./hotelPrefs";

const it_ = { name: "Tunde Bakare", role: "IT" };
const desk = { name: "Ngozi Eze", role: "FO" };

describe("hotel settings that save", () => {
  it("only IT or a manager changes sync, and the address must be https", () => {
    const now = syncSetup();
    expect(saveSync(desk, { ...now, timeoutSec: 45 })).toMatch(/Only IT and hotel managers/);
    expect(saveSync(it_, { ...now, url: "http://api.hadadesk.com/sync" })).toMatch(/https/);
    expect(saveSync(it_, { ...now, timeoutSec: 2 })).toMatch(/5 to 120/);
    expect(saveSync(it_, { ...now, interval: "Every 30 minutes", timeoutSec: 45 })).toBeNull();
    expect(syncSetup()).toMatchObject({ interval: "Every 30 minutes", timeoutSec: 45 });
  });

  it("checks each printer's address, paper and copies before saving any of them", () => {
    const list = printers();
    const bad = list.map(p => (p.id === "kitchen" ? { ...p, copies: 9 } : { ...p, copies: 2 }));
    expect(savePrinters(it_, bad)).toMatch(/Kitchen tickets: copies/);
    expect(printers().find(p => p.id === "folio")!.copies).toBe(1);
    expect(savePrinters(it_, list.map(p => (p.id === "receipt" ? { ...p, paper: "A5" } : p)))).toMatch(/paper size/);
    expect(savePrinters(it_, list.map(p => (p.id === "receipt" ? { ...p, address: "not an address!" } : p)))).toMatch(/network address/);
    expect(savePrinters(desk, list)).toMatch(/Only IT and hotel managers/);
    // Receipts can go to a card terminal's 58 mm roll.
    expect(savePrinters(it_, list.map(p => (p.id === "receipt" ? { ...p, paper: "58mm roll" } : p)))).toBeNull();
    expect(printers().find(p => p.id === "receipt")!.paper).toBe("58mm roll");
    expect(savePrinters(it_, list.map(p => (p.id === "regcard" ? { ...p, copies: 3, address: "frontdesk-printer" } : p)))).toBeNull();
    expect(printers().find(p => p.id === "regcard")).toMatchObject({ copies: 3, address: "frontdesk-printer" });
  });

  it("keeps each person's preferences apart", () => {
    expect(savePrefs("ngozi.eze", { ...prefsOf("ngozi.eze"), timeFormat: "12-hour (AM/PM)", muted: ["Low stock", "Made up"] })).toBeNull();
    expect(prefsOf("Ngozi.Eze")).toMatchObject({ timeFormat: "12-hour (AM/PM)", muted: ["Low stock"] });
    expect(prefsOf("tunde.bakare").timeFormat).toBe("24-hour");
    expect(savePrefs("", prefsOf(""))).toMatch(/Sign in/);
  });
});

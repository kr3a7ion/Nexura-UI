import { describe, expect, it } from "vitest";
import { finishSetup, isSetUp, saveDepartments, saveOwner, saveProperty, saveRooms, setupDraft, startFresh } from "./hotelSetup";
import { signIn } from "./accounts";
import { ROOMS, roomTypeNames } from "./property";
import { PROPERTY_PROFILE } from "../constants";

const OWNER = { name: "Kemi Adebayo", username: "kemi.adebayo", password: "palmview2026" };

describe("first-run setup", () => {
  it("demo hotel counts as set up", () => {
    expect(isSetUp()).toBe(true);
  });

  it("fresh server is not set up", () => {
    startFresh();
    expect(isSetUp()).toBe(false);
    expect(ROOMS).toHaveLength(0);
    expect(signIn("halima.bako", "demo123", "staff").ok).toBe(false);
  });

  it("owner needs a name, username and an 8-character password", () => {
    expect(saveOwner({ ...OWNER, password: "short" })).toBe("Use at least 8 characters");
    expect(saveOwner({ ...OWNER, name: " " })).toBe("Enter the owner's name and a username");
    expect(saveOwner(OWNER)).toBeNull();
  });

  it("finish needs every step", () => {
    expect(finishSetup()).toBe("Finish the property step first");
  });

  it("property needs a name, an address and a date", () => {
    expect(saveProperty({ name: "", address: "Wuse 2, Abuja", currency: "NGN", businessDate: "2026-12-10" })).toBe("Enter the property name and address");
    expect(saveProperty({ name: "Palm View Lodge", address: "Wuse 2, Abuja", currency: "NGN", businessDate: "10/12/2026" })).toBe("Enter the business date as YYYY-MM-DD");
    expect(saveProperty({ name: "Palm View Lodge", address: "Wuse 2, Abuja", currency: "NGN", businessDate: "2026-12-10" })).toBeNull();
  });

  it("duplicate room numbers refused", () => {
    expect(saveRooms([{ name: "Standard", base: 25000, rooms: ["101", "101"] }])).toBe("Room 101 is listed twice");
    expect(saveRooms([{ name: "Standard", base: 25000, rooms: ["101"] }, { name: "Deluxe", base: 40000, rooms: [" 101 "] }])).toBe("Room 101 is listed twice");
  });

  it("room type with no rooms, no name or no price refused", () => {
    expect(saveRooms([{ name: "Standard", base: 25000, rooms: [] }])).toBe("Add at least one room to Standard");
    expect(saveRooms([{ name: " ", base: 25000, rooms: ["101"] }])).toBe("Name every room type");
    expect(saveRooms([{ name: "Standard", base: 0, rooms: ["101"] }])).toBe("Set a price for Standard");
    expect(saveRooms([])).toBe("Add at least one room type");
  });

  it("departments need at least one, and shifts need times", () => {
    expect(saveDepartments([], [])).toBe("Choose at least one department");
    expect(saveDepartments(["front-office"], [{ name: "Morning", start: "7am", end: "15:00" }])).toBe("Enter shift times as HH:MM");
  });

  it("finished setup signs the owner in and applies the property", () => {
    expect(saveRooms([{ name: "Standard", base: 25000, rooms: ["101", "102"] }, { name: "Deluxe", base: 40000, rooms: ["201"] }])).toBeNull();
    expect(saveDepartments(["front-office", "housekeeping"], [{ name: "Morning", start: "07:00", end: "15:00" }])).toBeNull();
    expect(finishSetup()).toBeNull();
    expect(isSetUp()).toBe(true);
    expect(PROPERTY_PROFILE.name).toBe("Palm View Lodge");
    expect(roomTypeNames()).toEqual(["Standard", "Deluxe"]);
    expect(ROOMS.map(r => r.id)).toEqual(["101", "102", "201"]);
    const result = signIn(OWNER.username, OWNER.password, "staff");
    expect(result.ok && result.account.role === "MGT" && !result.mustChange).toBe(true);
    expect(setupDraft().departments).toEqual(["front-office", "housekeeping"]);
  });
});

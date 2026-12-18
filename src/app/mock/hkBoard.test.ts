import { describe, expect, test } from "vitest";
import { boardMove, hkRooms, updateRoom, vipRooms } from "./housekeeping";
import { STAYS } from "./frontOffice";

const roomIn = (st: string, dnd = false) => hkRooms().find(r => r.hkSt === st && r.dnd === dnd)!;

describe("housekeeping board moves", () => {
  test("a room moves on one step at a time", () => {
    const r = roomIn("Dirty");
    expect(boardMove(r.id, "Clean")).toMatch(/one step at a time. Next for it: cleaning/);
    expect(boardMove(r.id, "In Progress")).toBeNull();
    expect(hkRooms().find(x => x.id === r.id)!.hkSt).toBe("In Progress");
    expect(boardMove(r.id, "Clean")).toBeNull();
    expect(hkRooms().find(x => x.id === r.id)).toMatchObject({ hkSt: "Clean", awaitingInspection: true });
  });
  test("ready only comes through the inspection checklist", () => {
    const r = roomIn("Clean");
    expect(boardMove(r.id, "Inspected")).toBe("inspect");
    expect(hkRooms().find(x => x.id === r.id)!.hkSt).toBe("Clean");
  });
  test("any room can go back to dirty, and do not disturb stops cleaning", () => {
    const r = roomIn("Inspected");
    expect(boardMove(r.id, "Dirty")).toBeNull();
    expect(hkRooms().find(x => x.id === r.id)).toMatchObject({ hkSt: "Dirty", awaitingInspection: false });
    const d = hkRooms().find(x => x.dnd)!;
    updateRoom(d.id, { hkSt: "Dirty" });
    expect(boardMove(d.id, "In Progress")).toMatch(/Do not disturb/);
  });
  test("VIP rooms include every VIP in house", () => {
    const v = vipRooms();
    STAYS.filter(s => s.vip).forEach(s => expect(v.has(s.room)).toBe(true));
  });
});

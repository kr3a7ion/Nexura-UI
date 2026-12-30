import { describe, expect, it } from "vitest";
import { approvalFor, decide } from "./approvals";
import { CHARGES, STAYS, addDiscount, balanceOf } from "./frontOffice";
import { deskMayDiscount, itemsOnCharge, voidItemOrAsk } from "./hotel";
import { hkRooms, whyNotInspect } from "./housekeeping";
import { addWorkOrder, moveWorkOrder, now, VENDOR, workOrder } from "./maintenance";
import { notices } from "./notify";
import { addLine, chargeToRoom, menu, openOrder, order, orderTotals, sendToKitchen, moveTicket } from "./restaurant";
import { canVerify } from "./roster";
import { clockAt, liftDueDnd, setDnd } from "./roomSignals";

const BOSS = "Adaeze Okonkwo", DESK = "Chioma Nwosu";

describe("what the front desk could not do", () => {
  it("takes one item off a food order, and asks a manager once items add up past the limit", () => {
    const s = STAYS.find(x => !x.creditLimit)!, o = openOrder("Biodun Adeyemi", { room: s.room });
    if (typeof o === "string") throw new Error(o);
    const dishes = [...menu()].filter(m => m.available).sort((a, b) => a.price - b.price), cheap = dishes[0], dear = dishes.at(-1)!;
    for (const d of [cheap, dear]) expect(addLine(o.id, d.id, 1, "Biodun Adeyemi")).toBeNull();
    sendToKitchen(o.id, "Biodun Adeyemi");
    for (const l of order(o.id)!.lines) for (const to of ["Cooking", "Ready", "Served"] as const) moveTicket(o.id, l.n, to, "Biodun Adeyemi");
    const before = balanceOf(s), bill = orderTotals(o.id).total;
    expect(chargeToRoom(o.id, s.room, s.guest, "Biodun Adeyemi")).toBeNull();
    expect(balanceOf(s)).toBe(before + bill);
    const line = () => CHARGES[s.id].findIndex(c => c.desc.startsWith(`${o.id},`) && !c.reversed);
    const [first, second] = itemsOnCharge(s.id, line());
    expect(voidItemOrAsk(s.id, line(), first.n, DESK, "Never arrived")).toBe("Voided");
    expect(balanceOf(s)).toBe(before + second.total);
    expect(order(o.id)!.amount).toBe(second.total);
    expect(itemsOnCharge(s.id, line())).toEqual([]); // one item left: the whole line is voided instead
    expect(voidItemOrAsk(s.id, line(), first.n, DESK, "Again")).toBe("That item can no longer be taken off.");
    expect(first.total + second.total).toBeGreaterThan(5000);
    expect(voidItemOrAsk(s.id, line(), second.n, DESK, "Cold food")).toBe("Asked");
    expect(decide(approvalFor("Void", `${s.id}/${o.id}/${second.n}`)!.id, true, BOSS, "MGT")).toBeNull();
    expect(balanceOf(s)).toBe(before);
  });

  it("counts every discount on the stay towards the desk's limit", () => {
    const s = STAYS[1]; expect(deskMayDiscount(s.id, 3000)).toBe(true);
    addDiscount(s.id, 3000, DESK, "Noise");
    expect(deskMayDiscount(s.id, 2000)).toBe(true); expect(deskMayDiscount(s.id, 2001)).toBe(false);
  });

  it("turns do not disturb on until a time, then lifts it", () => {
    const s = STAYS[2], soon = new Date(now().getTime() + 60_000);
    setDnd(s.room, true, soon); liftDueDnd(); expect(s.dnd).toBe(true);
    s.dndUntil = new Date(now().getTime() - 1000); liftDueDnd(); expect([s.dnd, s.dndUntil]).toEqual([false, undefined]);
    expect(clockAt("00:00", 0)).toBe(null); expect(clockAt("00:00", 2)!.getTime() - now().getTime()).toBeGreaterThan(24 * 3600_000);
  });

  it("lets a manager sign a repair off, and tells whoever reported it", () => {
    expect([canVerify(BOSS), canVerify(DESK)]).toEqual([true, false]);
    const made = addWorkOrder({ title: "AC not cooling", location: "Room 101", cat: "HVAC", priority: "P2", reportedBy: DESK, desc: "Warm air" });
    const id = (typeof made === "string" ? made : made.id), told = () => notices().filter(n => n.people.includes(DESK) && n.link?.param === id).map(n => n.title);
    expect(moveWorkOrder(id, "Assigned", { by: BOSS, tech: VENDOR })).toBeNull();
    expect(moveWorkOrder(id, "Accepted", { by: "Yusuf Garba" })).toBeNull();
    expect(moveWorkOrder(id, "In progress", { by: "Yusuf Garba" })).toBeNull();
    expect(moveWorkOrder(id, "Completed", { by: "Yusuf Garba", note: "Gas refilled" })).toBeNull();
    expect(moveWorkOrder(id, "Verified", { by: BOSS })).toBeNull();
    expect(workOrder(id)!.verifiedBy).toBe(BOSS);
    expect(told()).toEqual(expect.arrayContaining(["External vendor is coming to Room 101", "Fixed: AC not cooling"]));
  });

  it("has a second person inspect a room", () => {
    const r = hkRooms().find(x => x.attendant)!;
    expect(whyNotInspect(r.id, r.attendant!)).toContain("You cleaned room");
    expect(whyNotInspect(r.id, "Grace Mensah")).toBeNull();
  });
});

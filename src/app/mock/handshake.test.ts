import { describe, expect, it } from "vitest";
import { originOfCharge, originOfJob } from "./handshake";
import { addLine, chargeToRoom, menu, openOrder, sendToKitchen, type Order } from "./restaurant";
import { CHARGES, STAYS } from "./frontOffice";
import { faultReports, makeJob, reportFault } from "./maintenance";

const BIODUN = "Biodun Adeyemi";
const idOf = (name: string) => menu().find(m => m.name === name)!.id;

describe("where a record came from (guide v2.1 handshake chips)", () => {
  it("a job made from Housekeeping's fault report shows From: Housekeeping and the room", () => {
    reportFault({ title: "Tap dripping", location: "Room 204", room: "204", desc: "Basin tap drips.", reportedBy: "Fatima Musa", dept: "Housekeeping", guestCannotUse: false, danger: false });
    const r = faultReports().find(x => x.title === "Tap dripping")!;
    const job = makeJob(r.id, { priority: "P3", outOfOrder: false, cat: "Plumbing", by: "Emeka Obi" });
    expect(typeof job).not.toBe("string");
    const o = originOfJob(job as { id: string })!;
    expect(o).toMatchObject({ dept: "Housekeeping", detail: "Rm 204" });
    expect(o.rows.find(([k]) => k === "Reported by")?.[1]).toMatch(/^Fatima Musa/);
  });

  it("a job nobody reported has no chip", () => {
    expect(originOfJob({ id: "WO-NOPE" })).toBeUndefined();
  });

  it("a restaurant bill charged to a room shows From: Restaurant on that folio line, with the bill behind it", () => {
    const o = openOrder(BIODUN, { table: "T03", covers: 1 }) as Order;
    addLine(o.id, idOf("Fruit Salad"), 1, BIODUN); sendToKitchen(o.id, BIODUN);
    const stay = STAYS.find(s => s.room === "101")!;
    expect(chargeToRoom(o.id, "101", "Amarachi Okonkwo", BIODUN)).toBeNull();
    const line = CHARGES[stay.id]!.at(-1)!;
    const origin = originOfCharge(line)!;
    expect(origin.dept).toBe("Restaurant");
    expect(origin.title).toBe(`Bill ${o.id}`);
    expect(origin.rows.find(([k]) => k === "Items")?.[1]).toBe("1 × Fruit Salad");
  });

  it("a room night or a desk charge has no chip", () => {
    expect(originOfCharge({ cat: "Room", desc: "Deluxe Room 101 × 2 nights" })).toBeUndefined();
    expect(originOfCharge({ cat: "Restaurant", desc: "Typed at the desk" })).toBeUndefined();
  });
});

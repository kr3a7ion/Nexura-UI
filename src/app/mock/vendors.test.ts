import { describe, expect, it } from "vitest";
import { VENDOR, workOrder } from "./maintenance";
import { callsWith, contractState, daysLeft, handToVendor, jobsWith, logCall, vendor } from "./vendors";

describe("vendor contacts (MX-07)", () => {
  it("reads contracts by date, not by their wording", () => {
    expect(contractState(vendor("VND-006")!)).toBe("Ended"); // 31 May 2026, before the business day
    expect(contractState(vendor("VND-005")!)).toBe("Renew soon"); // 15 Jul 2026
    expect(daysLeft(vendor("VND-005")!)).toBe(21);
    expect(contractState(vendor("VND-002")!)).toBe("In force");
  });
  it("keeps the calls logged, and asks what was agreed", () => {
    expect(logCall("VND-001", "Visit booked", "", "Yusuf Garba")).toMatch(/what was agreed/);
    expect(typeof logCall("VND-001", "No answer", "", "Yusuf Garba")).toBe("object");
    expect(typeof logCall("VND-001", "Visit booked", "Thursday 10:00, room 207", "Yusuf Garba")).toBe("object");
    expect(callsWith("VND-001").map(c => c.outcome)).toEqual(["Visit booked", "No answer"]);
  });
  it("hands a job to a vendor as a work order in the giver's name, and never to an ended contract", () => {
    expect(handToVendor("VND-006", { title: "Service the van", location: "Fleet yard", priority: "P3" }, "Yusuf Garba")).toMatch(/contract ended/);
    const w = handToVendor("VND-001", { title: "AC not cooling", location: "Room 207", priority: "P2" }, "Yusuf Garba");
    if (typeof w === "string") throw new Error(w);
    expect(workOrder(w.id)).toMatchObject({ reportedBy: "Yusuf Garba", tech: VENDOR, status: "Assigned" });
    expect(jobsWith("VND-001").map(x => x!.id)).toEqual([w.id]);
  });
});

import { describe, expect, test } from "vitest";
import { assignee, woBoardDrop, woColumn, woStage, workOrder, workOrders } from "./maintenance";

describe("maintenance work board", () => {
  test("every open or finished job has one column; cancelled ones are left off", () => {
    workOrders().forEach(w => expect(woColumn(w) === null).toBe(w.status === "Cancelled"));
  });
  test("the bar counts on hold as being fixed", () => {
    const w = workOrders().find(x => x.status === "In progress")!;
    expect(woStage(w)).toEqual({ done: 4, total: 7 });
  });
  test("dropping an assigned job on 'being fixed' accepts it, but only for its technician", () => {
    const w = workOrders().find(x => x.status === "Assigned" && x.tech)!;
    expect(woBoardDrop(w.id, "doing", "Somebody Else")).toMatch(/Only .* can accept/);
    expect(woBoardDrop(w.id, "doing", w.tech!)).toBeNull();
    expect(workOrder(w.id)!.status).toBe("Accepted");
    expect(assignee(workOrder(w.id)!)).toBe(w.tech);
  });
  test("steps that need a note or a check send the person to the job", () => {
    const doing = workOrders().find(x => x.status === "In progress")!;
    expect(woBoardDrop(doing.id, "check", "x")).toEqual({ open: expect.stringMatching(/Say what was done/) });
    expect(workOrder(doing.id)!.status).toBe("In progress");
    expect(woBoardDrop(doing.id, "done", "x")).toEqual({ open: expect.stringMatching(/cannot jump/) });
  });
});

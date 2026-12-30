import { describe, expect, it } from "vitest";
import { bill, bills, payBill, seedDemoPayables, termsDays } from "./payables";
import { purchaseOrders, raisePO, receivePO } from "./purchasing";

const FIN = ["Bello Musa", "FIN"] as const;

describe("accounts payable", () => {
  it("reads the days to pay from the supplier's terms", () => {
    expect(termsDays("Net 30")).toBe(30);
    expect(termsDays("Net 7")).toBe(7);
    expect(termsDays("COD")).toBe(0);
    expect(termsDays("Pay when you can")).toBe(30);
  });

  it("a bill appears only once the store house receives the order", () => {
    const p = raisePO("Halima Bako", "STH", "CleanPro Laundry", [{ sku: "STK-0018", qty: 2, unitCost: 3500 }]);
    if (typeof p === "string") throw new Error(p);
    expect(bills().some(b => b.po === p.id)).toBe(false);
    expect(receivePO(p.id, "Halima Bako", "STH")).toBeNull();
    const b = bills().find(x => x.po === p.id)!;
    expect(b.total).toBe(7000);
    expect(b.status).toBe("Due");
    expect(b.due.getTime() - b.receivedAt.getTime()).toBeGreaterThan(13 * 864e5);
  });

  it("only Finance pays, never more than is owed, and a transfer needs its reference", () => {
    seedDemoPayables();
    const due = bills().find(b => b.status !== "Paid")!;
    expect(payBill("Halima Bako", "STH", due.id, 1000, "Cash")).toBe("Only Finance pays suppliers");
    expect(payBill(...FIN, due.id, due.owed + 1, "Cash")).toMatch(/^That is more than/);
    expect(payBill(...FIN, due.id, 1000, "Transfer")).toBe("Enter the transfer reference");
    expect(payBill(...FIN, due.id, 1000, "Transfer", "TRF-1")).toBeNull();
    expect(bill(due.id)!.paid).toBe(due.paid + 1000);
    expect(payBill(...FIN, due.id, bill(due.id)!.owed, "Cheque", "CHQ-7")).toBeNull();
    expect(bill(due.id)!.status).toBe("Paid");
    expect(payBill(...FIN, due.id, 1, "Cash")).toBe("This bill is already paid");
  });

  it("the demo has a paid bill and an overdue one", () => {
    const st = bills().map(b => b.status);
    expect(st).toContain("Paid");
    expect(st).toContain("Overdue");
    expect(purchaseOrders().filter(p => p.status === "Received").length).toBeGreaterThanOrEqual(3);
  });
});

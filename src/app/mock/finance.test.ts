import { describe, expect, it } from "vitest";
import {
  accountBalance, accounts, auditBlockers, closedDays, dayTotals, moveToAccount, paymentsToday,
  payRefund, receiveOnAccount, refund, runNightAudit, writeOff,
} from "./finance";
import { ARRIVALS, STAYS, balanceOf, leavesToday, takePayment, refundsToPay } from "./frontOffice";
import { checkOut, markNoShow } from "./hotel";
import { openOrders, payOrder } from "./restaurant";
import { seedDemoBills } from "./restaurant";
import { decide, waitingFor } from "./approvals";
import { restaurantToday } from "./restaurant-posHome";
import { BUSINESS_DATE } from "../constants";
import { businessDay } from "./day";

const NGOZI = ["Ngozi Eze", "FIN"] as const, MANAGER = "Adaeze Okonkwo";
const approveAll = () => waitingFor("MGT", MANAGER).forEach(a => decide(a.id, true, MANAGER, "MGT"));
const stayIn = (room: string) => STAYS.find(s => s.room === room)!;

describe("finance", () => {
  it("only Finance moves a balance to an account, once, within its credit limit", () => {
    const shell = accounts()[0], s = stayIn("202"), due = balanceOf(s);
    expect(due).toBeGreaterThan(0);
    expect(moveToAccount("Chioma Nwosu", "FD", s.id, shell.id)).toBe("Only Finance moves balances to an account");
    expect(moveToAccount(...NGOZI, s.id, shell.id)).toBeNull();
    expect(accountBalance(shell.id)).toBe(due);
    expect(balanceOf(s)).toBe(0);
    expect(moveToAccount(...NGOZI, s.id, shell.id)).toBe("Nothing left to move");
    const tiny = accounts()[1], big = stayIn("210");
    expect(balanceOf(big)).toBeGreaterThan(tiny.creditLimit);
    expect(moveToAccount(...NGOZI, big.id, tiny.id)).toBe(`Over ${tiny.name}'s credit limit of ₦${tiny.creditLimit.toLocaleString()}`);
  });

  it("a payment on the account reduces its balance", () => {
    const shell = accounts()[0], before = accountBalance(shell.id);
    expect(receiveOnAccount(...NGOZI, shell.id, 50000, "Transfer", "TRF-881")).toBeNull();
    expect(accountBalance(shell.id)).toBe(before - 50000);
    expect(receiveOnAccount(...NGOZI, shell.id, before, "Transfer")).toBe(`The account owes only ₦${(before - 50000).toLocaleString()}`);
    expect(paymentsToday().some(p => p.amount === 50000 && p.source.includes(shell.name))).toBe(true);
  });

  it("a refund is limited to what was overpaid and waits for approval", () => {
    const s = stayIn("101"), due = balanceOf(s);
    takePayment(s.id, Math.max(due, 0) + 20000, "Card", "Chioma Nwosu");
    expect(balanceOf(s)).toBe(-20000);
    expect(refund(...NGOZI, s.id, 25000, "Overpaid at check-out")).toBe("You can refund at most ₦20,000");
    expect(refund(...NGOZI, s.id, 20000, "x")).toBe("Say why");
    expect(refund(...NGOZI, s.id, 20000, "Overpaid at check-out")).toBe("Asked");
    expect(balanceOf(s)).toBe(-20000);
    const ask = waitingFor("MGT", MANAGER).find(a => a.kind === "Refund")!;
    expect(decide(ask.id, true, MANAGER, "MGT")).toBeNull();
    // Approved is not paid: the bill changes only when someone records how the money went back.
    expect(balanceOf(s)).toBe(-20000);
    expect(refund(...NGOZI, s.id, 20000, "Overpaid at check-out")).toBe("You can refund at most ₦0");
    const [due2] = refundsToPay(s.id);
    expect(payRefund("Biodun Adeyemi", "RT", due2.id, "Cash", "")).toBe("Finance pays this refund");
    expect(payRefund("Chioma Nwosu", "FD", due2.id, "Bank Transfer", " ")).toMatch(/reference/);
    expect(payRefund("Chioma Nwosu", "FD", due2.id, "Bank Transfer", "TRF-9")).toBeNull();
    expect(balanceOf(s)).toBe(0);
    expect(payRefund("Chioma Nwosu", "FD", due2.id, "Cash", "")).toBe("This refund was already paid");
  });

  it("a write-off waits for approval and is declined if the balance was paid meanwhile", () => {
    const s = stayIn("304"), due = balanceOf(s);
    expect(due).toBeGreaterThan(5000);
    expect(writeOff(...NGOZI, s.id, due + 1, "Disputed minibar")).toBe(`The balance is only ₦${due.toLocaleString()}`);
    expect(writeOff(...NGOZI, s.id, 5000, "Disputed minibar")).toBe("Asked");
    takePayment(s.id, due, "Cash", "Chioma Nwosu");
    const ask = waitingFor("MGT", MANAGER).find(a => a.kind === "Write-off")!;
    expect(decide(ask.id, true, MANAGER, "MGT")).toMatch(/could no longer be done/);
    expect(balanceOf(s)).toBe(0);
    const s2 = stayIn("213"), due2 = balanceOf(s2);
    expect(writeOff(...NGOZI, s2.id, 1000, "Rounding")).toBe("Asked");
    expect(decide(waitingFor("MGT", MANAGER).find(a => a.kind === "Write-off")!.id, true, MANAGER, "MGT")).toBeNull();
    expect(balanceOf(s2)).toBe(due2 - 1000);
  });

  it("audit is blocked until arrivals, departures, restaurant bills and approvals are dealt with", () => {
    seedDemoBills();
    const texts = auditBlockers().map(b => b.text);
    expect(texts).toContain(`${ARRIVALS.length} arrivals not checked in or marked no-show`);
    const leaving = STAYS.filter(leavesToday).length;
    expect(texts).toContain(`${leaving} guests due out not checked out or extended`);
    expect(texts).toContain(`${openOrders().length} restaurant bills still open`);
    // Each blocker names its checklist row, so the audit screen ticks the right one.
    expect(auditBlockers().map(b => b.kind)).toEqual(expect.arrayContaining(["arrivals", "departures", "bills"]));
    expect(runNightAudit(...NGOZI)).toMatch(/^The day is not finished: /);
  });

  it("only Finance and managers run the audit; after it the day moves on, totals are kept, and takings start again", () => {
    [...ARRIVALS].forEach(a => markNoShow(a.id, "Did not arrive"));
    openOrders().forEach(o => payOrder(o.id, "Cash", "Biodun Adeyemi")); // a guest can't leave while a meal is off their bill
    STAYS.filter(leavesToday).forEach(s => checkOut(s.id));
    approveAll();
    expect(auditBlockers()).toEqual([]);
    expect(restaurantToday().takings.Cash).toBeGreaterThan(0);
    const totals = dayTotals();
    expect(runNightAudit("Chioma Nwosu", "FD")).toBe("Only Finance and managers run the night audit");
    const date = BUSINESS_DATE.getDate();
    const day = runNightAudit(...NGOZI);
    if (typeof day === "string") throw new Error(day);
    expect(day.date.getDate()).toBe(date);
    expect(day.totals).toEqual(totals);
    expect(businessDay().getDate()).toBe(date + 1);
    expect(BUSINESS_DATE.getDate()).toBe(date + 1); // every screen reads this one date
    expect(restaurantToday().takings.Cash).toBe(0);
    expect(paymentsToday()).toEqual([]);
    // The new day has its own arrivals and departures, so it can't be closed straight away.
    expect(runNightAudit(...NGOZI)).toMatch(/arrivals not checked in.*due out/);
    expect(closedDays().map(d => d.date.getDate())).toEqual([date]);
  });
});

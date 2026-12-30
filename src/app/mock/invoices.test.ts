import { describe, expect, it } from "vitest";
import { creditNotes, invoices, receipts } from "./invoices";
import { STAYS, balanceOf, takePayment, voidCharge, CHARGES } from "./frontOffice";
import { checkOut } from "./hotel";
import { accounts, moveToAccount } from "./finance";

describe("invoices", () => {
  it("each guest's invoice is their folio: the same total, payments and balance", () => {
    const s = STAYS[0];
    const inv = invoices().find(i => i.ref === s.folio)!;
    expect(inv.billTo).toBe(s.guest);
    expect(inv.balance).toBe(balanceOf(s));
    expect(inv.total).toBe(inv.subtotal + inv.tax - inv.discount);
    expect(takePayment(s.id, 1000, "Cash", "Front desk")).toBe(true);
    expect(invoices().find(i => i.ref === s.folio)!.paid).toBe(inv.paid + 1000);
    expect(receipts().some(r => r.from === s.guest && r.amount === 1000 && r.method === "Cash")).toBe(true);
  });

  it("a voided charge becomes a credit note", () => {
    const s = STAYS.find(x => (CHARGES[x.id] ?? []).some(r => !r.reversed && !r.movedTo))!;
    const before = creditNotes().length;
    const line = (CHARGES[s.id] ?? []).findIndex(r => !r.reversed && !r.movedTo);
    expect(voidCharge(s.id, line, "Bello Musa", "Charged twice")).toBe(true);
    const notes = creditNotes();
    expect(notes.length).toBe(before + 1);
    expect(notes.at(-1)).toMatchObject({ kind: "Void", guest: s.guest, reason: "Charged twice" });
  });

  it("a guest who checks out keeps their invoice", () => {
    const s = STAYS.find(x => balanceOf(x) <= 0) ?? STAYS[STAYS.length - 1];
    if (balanceOf(s) > 0) takePayment(s.id, balanceOf(s), "Card", "Front desk");
    const r = checkOut(s.id, "Front desk");
    expect(r).toBeTruthy();
    const inv = invoices().find(i => i.ref === s.folio)!;
    expect(inv.inHouse).toBe(false);
    expect(inv.status).toMatch(/Paid|Overpaid/);
    // The check-in deposit is still a receipt after check-out, so receipts add up to what the invoice says was paid.
    const got = receipts().filter(x => x.invoice === inv.id).reduce((n, x) => n + x.amount, 0);
    expect(got).toBe(inv.paid);
  });

  it("a payment moved to a company account with the guest's lines is listed once", () => {
    const s = STAYS.find(x => balanceOf(x) > 5000 && (CHARGES[x.id] ?? []).some(r => !r.reversed && !r.movedTo && r.amount > 0))!;
    expect(takePayment(s.id, 2000, "Transfer", "Front desk", "TRF-1")).toBe(true);
    const count = () => receipts().filter(r => r.ref === "TRF-1").length;
    expect(count()).toBe(1);
    const a = accounts().find(x => x.creditLimit > 5_000_000) ?? accounts()[0];
    expect(moveToAccount("Ngozi Eze", "FIN", s.id, a.id)).toBeNull();
    expect(count()).toBe(1);
    const total = receipts().reduce((n, r) => n + r.amount, 0);
    expect(receipts().filter(r => r.method === "Paid by the guest").length).toBe(0);
    expect(total).toBeGreaterThan(0);
  });
});

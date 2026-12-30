import { describe, expect, it } from "vitest";
import { PAY_METHODS, paymentCovers, type PayEvidence } from "./settle";

const none: PayEvidence = { cash: 0, card: 0, cardRef: "", bankRef: "", account: "", accountRef: "" };
/** Everything a method could ask for. Cash and transfer takes part in cash and the rest by transfer. */
const full = (m: string): PayEvidence => ({ cash: m === "Cash + Transfer" ? 20000 : 50000, card: 50000, cardRef: "POS-1", bankRef: "TRN-1", account: "Lagos Corp Group", accountRef: "PO-1" });

describe("settling the bill at check-out", () => {
  it("every method on the screen can settle a bill when its evidence is given", () => {
    // Check-Out once offered "Bank transfer" while the rule only knew "Bank Transfer", so a transfer could never settle.
    for (const m of PAY_METHODS) expect(paymentCovers(m.value, 50000, full(m.value)), m.value).toBe(true);
  });
  it("nothing settles a balance without its evidence", () => {
    for (const m of PAY_METHODS) expect(paymentCovers(m.value, 50000, none), m.value).toBe(false);
  });
  it("a zero balance needs no payment", () => {
    expect(paymentCovers("Cash", 0, none)).toBe(true);
  });
  it("cash short of the balance does not settle it, and card needs its POS reference", () => {
    expect(paymentCovers("Cash", 50000, { ...none, cash: 49999 })).toBe(false);
    expect(paymentCovers("POS / Card", 50000, { ...none, card: 50000 })).toBe(false);
    expect(paymentCovers("Cash + POS", 50000, { ...none, cash: 20000, card: 30000, cardRef: "POS-9" })).toBe(true);
  });
});

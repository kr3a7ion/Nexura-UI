// How a guest settles the bill at check-out, and whether what the desk recorded covers the balance.
// The method's value is what the bill records (takePayment); the label is what the desk reads on the button.
export const PAY_METHODS = [
  { value: "Cash", label: "Cash" },
  { value: "POS / Card", label: "Card (POS)" },
  { value: "Cash + POS", label: "Cash and card" },
  { value: "Bank Transfer", label: "Bank transfer" },
  { value: "Corporate Account", label: "Company account" },
] as const;
export type PayMethod = (typeof PAY_METHODS)[number]["value"];

export type PayEvidence = { cash: number; card: number; cardRef: string; bankRef: string; account: string; accountRef: string };

/** True when the payment recorded for `method` settles `balance`. Cash and card must reach the balance; card needs its
 *  POS reference, a transfer its reference, a company account the account and its purchase order number. */
export function paymentCovers(method: string, balance: number, e: PayEvidence): boolean {
  if (balance <= 0) return true;
  switch (method) {
    case "Cash": return e.cash >= balance;
    case "POS / Card": return e.card >= balance && !!e.cardRef.trim();
    case "Cash + POS": return e.cash > 0 && e.card > 0 && e.cash + e.card >= balance && !!e.cardRef.trim();
    case "Bank Transfer": return !!e.bankRef.trim();
    case "Corporate Account": return !!e.account && !!e.accountRef.trim();
    default: return false;
  }
}

import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { receipts } from "../mock/invoices";
import { paper } from "../mock/papers";
import { receiptHead, receiptLook } from "../mock/receiptLook";
import { ReceiptSheet } from "./ReceiptPass";

it("every style says what the payment was for, on a roll and on A4", () => {
  const doc = paper("receipt", receipts()[0].id)!, what = doc.facts.find(([k]) => k === "For")![1];
  for (const style of ["pass", "outline", "classic", "short"] as const) for (const narrow of [true, false]) {
    const text = renderToStaticMarkup(<ReceiptSheet doc={doc} head={receiptHead({ ...receiptLook(), style })} narrow={narrow} />).replace(/<[^>]+>/g, "|");
    expect(text, `${style}, ${narrow ? "roll" : "A4"}`).toContain(`|${what}|`);
  }
});

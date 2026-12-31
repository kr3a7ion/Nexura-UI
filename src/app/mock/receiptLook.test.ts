import { beforeEach, describe, expect, it } from "vitest";
import { PROPERTY_PROFILE } from "../constants";
import { receiptHead, receiptLook, saveReceiptLook } from "./receiptLook";
import { receipts } from "./invoices";
import { paper, paperText } from "./papers";
import { resetSettingsLog, settingsLog } from "./settingsLog";

const it_ = { name: "Tunde Afolabi", role: "IT" }, first = receiptLook();
beforeEach(() => { saveReceiptLook(it_, first); resetSettingsLog(); });

describe("how receipts look", () => {
  it("starts with everything the approved receipt prints", () => {
    const h = receiptHead();
    expect(h).toMatchObject({ style: "pass", color: "night", name: PROPERTY_PROFILE.name, words: true, logo: undefined });
    expect(h.lines).toEqual([PROPERTY_PROFILE.legalName, PROPERTY_PROFILE.address, `${PROPERTY_PROFILE.phone} · ${PROPERTY_PROFILE.email}`, `TIN ${PROPERTY_PROFILE.tin}`]);
  });
  it("only IT and managers change it, and each change is on record", () => {
    expect(saveReceiptLook({ name: "Ngozi Eze", role: "ACCT" }, { ...first, style: "short" })).toMatch(/Only IT/);
    expect(receiptLook().style).toBe("pass");
    expect(saveReceiptLook(it_, { ...first, style: "classic", under: " Wuse 2, Abuja " })).toBeNull();
    expect(receiptLook().under).toBe("Wuse 2, Abuja");
    expect(settingsLog().map(c => [c.what, c.before, c.after])).toEqual(expect.arrayContaining([["Style", "Boarding pass", "Classic"], ["Line under the name", "None", "Wuse 2, Abuja"]]));
    expect(settingsLog()).toHaveLength(2);
  });
  it("keeps the tax number whatever is turned off", () => {
    for (const style of ["pass", "outline", "classic", "short"] as const)
      expect(receiptHead({ ...first, style, address: false, phone: false, email: false }).lines).toContain(`TIN ${PROPERTY_PROFILE.tin}`);
  });
  it("refuses a logo that is not a picture, or is too large", () => {
    expect(saveReceiptLook(it_, { ...first, logo: "https://example.com/a.png" })).toMatch(/must be a picture/);
    expect(saveReceiptLook(it_, { ...first, logo: `data:image/png;base64,${"A".repeat(200_001)}` })).toMatch(/too large/);
  });
  it("the emailed receipt uses the same header and message, and other papers do not", () => {
    saveReceiptLook(it_, { ...first, name: "The Palms", message: "Safe journey.", email: false });
    const text = paperText(paper("receipt", receipts()[0].id)!);
    expect(text.startsWith("The Palms\n")).toBe(true);
    expect(text).toContain("Safe journey."); expect(text).not.toContain(PROPERTY_PROFILE.email);
    const booking = receipts().find(r => r.booking && paper("bill", r.booking))!.booking!;
    expect(paperText(paper("bill", booking)!).startsWith(PROPERTY_PROFILE.name)).toBe(true);
  });
});

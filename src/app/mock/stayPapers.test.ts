import { describe, expect, it } from "vitest";
import { ARRIVALS, STAYS, balanceOf, owedInAll, takePayment } from "./frontOffice";
import { activeKeysFor } from "./access";
import { barsOf } from "./code39";
import { linkOf } from "./guestLinks";
import { checkIn, checkOut, roomFree } from "./hotel";
import { hkRooms } from "./housekeeping";
import { bookingsToFind } from "./invoices";
import { lastReceipt, legOf, paper, paperText } from "./papers";
import { nairaInWords } from "./words";
import { BUSINESS_DATE } from "../constants";

const arrive = () => {
  const a = ARRIVALS[0], room = hkRooms().find(r => r.guestState === "Vacant" && r.type === a.type && roomFree(r.id, BUSINESS_DATE, a.nights, a.id))!;
  return checkIn(a.id, room.id, a.rate, { amount: 10000, method: "Cash" }, "Ada", { cards: 1, passcode: true })!;
};

describe("the stay pass and the papers around it", () => {
  it("the guest's slip carries their page but never the room number or the door code", () => {
    const s = arrive(), slip = paper("pass", s.id)!, code = activeKeysFor(s.id).find(k => k.kind === "Passcode")!.code!;
    expect(slip.link).toContain(linkOf(s.id)!.token);
    const said = JSON.stringify(slip) + paperText(slip);
    expect(said).not.toContain(code);
    expect(said).not.toContain(`"room":"${s.room}"`);
    expect(paperText(slip).split("\n").some(l => l.includes("Room") && l.includes(s.room))).toBe(false);
  });

  it("a receipt keeps what was left to pay when it was given", () => {
    const s = arrive(), id = lastReceipt(s.id)!, total = owedInAll(s.id), left = balanceOf(s);
    const first = paper("receipt", id)!;
    expect(first.totals!.map(t => t.amount)).toEqual([10000, total, s.paid, left]);
    takePayment(s.id, left, "Cash", "Ada");
    expect(paper("receipt", id)).toEqual(first);
    const last = paper("receipt", lastReceipt(s.id)!)!;
    expect(last.totals!.at(-1)!.amount).toBe(0);
    expect(Object.fromEntries(last.facts).For).toBe("The stay, paid in full");
  });

  it("the registration card leaves a line for what is missing and agrees with the bill", () => {
    const s = arrive(), card = paper("registration", s.id)!;
    expect(card.fields!.find(f => f.label === "Full name, as on the ID")!.value).toBe(s.guest);
    expect(card.fields!.some(f => f.value === "undefined")).toBe(false);
    expect(Object.fromEntries(card.agreed!)["Left to pay"]).toBe(`₦${balanceOf(s).toLocaleString("en-NG")}`);
    // Signed on paper there is a line; signed on screen the drawing prints there.
    expect(card.sign![0].drawing).toBeUndefined();
    s.details = { ...s.details, signature: { drawing: "M1 1L2 2", at: BUSINESS_DATE } };
    expect(paper("registration", s.id)!.sign![0]).toMatchObject({ drawing: "M1 1L2 2", label: expect.stringContaining("signed on screen") });
  });

  it("a signed card prints what the guest read, whatever changes afterwards", () => {
    const s = arrive(), card = { guest: "Aisha As Signed", idType: "Passport", idNumber: "A1", phone: "0803", adults: 2, children: 0, room: "999", type: "Deluxe", from: BUSINESS_DATE, to: BUSINESS_DATE, nights: 2, nightly: 1234, total: 5678, terms: ["Only this"] };
    s.details = { ...s.details, signature: { drawing: "M1 1L2 2", at: BUSINESS_DATE, method: "tablet", card } };
    const said = JSON.stringify(paper("registration", s.id)!);
    for (const word of ["Aisha As Signed", "999", "1,234", "5,678", "Only this", "signed on the tablet"]) expect(said).toContain(word);
  });

  it("the line from arrival to departure closes when the guest checks out", () => {
    const s = STAYS.find(x => balanceOf(x) > 0)!;
    expect(legOf(s.id)!.to.word).toBe("Leaves");
    takePayment(s.id, balanceOf(s), "Cash", "Ada");
    checkOut(s.id, "Ada");
    expect(legOf(s.id)!.to.word).toBe("Left");
  });
});

it("the search box finds a stay by the number on its bill", () => {
  const bill = paper("bill", STAYS[0].id)!;
  expect(bookingsToFind().find(b => b.bill === bill.number)!.id).toBe(STAYS[0].id);
});

it("writes naira in words", () => {
  expect(nairaInWords(59125)).toBe("Fifty-nine thousand, one hundred and twenty-five naira only");
  expect(nairaInWords(1000005)).toBe("One million and five naira only");
  expect(nairaInWords(143298)).toBe("One hundred and forty-three thousand, two hundred and ninety-eight naira only");
  expect(nairaInWords(0)).toBe("Zero naira only");
});

it("draws a Code 39 barcode with its start and stop marks", () => {
  // Nine elements a character and one gap between: five bars each, for * B K - 1 *.
  expect(barsOf("BK-1").bars).toHaveLength(6 * 5);
  expect(barsOf("BK-1").width).toBe(6 * (6 + 3 * 2.5) + 5);
});

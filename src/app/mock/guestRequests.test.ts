import { describe, expect, it } from "vitest";
import { CHARGES, STAYS, balanceOf } from "./frontOffice";
import { withVat } from "./tax";
import { noticesFor } from "./notify";
import { moveStay, roomsToMoveTo } from "./hotel";
import { openItems } from "./teamHandover";
import { addGuestRequest, dropRequest, finishRequest, guestRequests, laundryLineProblem, nextTime, openRequestsFor, requestRoom, setLaundryLines, laundryPrices } from "./guestRequests";

const stay = () => STAYS.find(s => s.room === "304")!;
const ask = (x: Partial<Parameters<typeof addGuestRequest>[1]>) => addGuestRequest("Chioma Nwosu", { stayId: stay().id, kind: "Towels or toiletries", note: "", ...x });

describe("guest requests", () => {
  it("asks for the detail a stay extension or allergy can't do without, and sends them to the desk", () => {
    expect(ask({ kind: "Extend my stay" })).toMatch(/until which day/);
    expect(ask({ kind: "Allergy or diet note" })).toMatch(/allergy or diet/);
    const r = ask({ kind: "Allergy or diet note", note: "No peanuts" }); if (typeof r === "string") throw new Error(r);
    expect(r.dept).toBe("Front Desk");
    const pay = ask({ kind: "Pay my bill", note: "Card, in my room" }); if (typeof pay === "string") throw new Error(pay);
    expect(pay.dept).toBe("Front Desk");
    dropRequest("Chioma Nwosu", "FD", r.id, "test");
    dropRequest("Chioma Nwosu", "FD", pay.id, "test");
  });

  it("the sample guests' counts match the list", () => {
    for (const s of STAYS) expect(openRequestsFor(s.id).length, s.room).toBe(s.requests);
  });

  it("tells the department that delivers it and counts on the guest's card until it is done", () => {
    const before = stay().requests, r = ask({}); if (typeof r === "string") throw new Error(r);
    expect(r.dept).toBe("Housekeeping");
    expect(stay().requests).toBe(before + 1);
    expect(noticesFor("Fatima Musa", "HK").some(n => n.event === "guest.request" && n.title.includes("304"))).toBe(true);
    expect(openItems("housekeeping").some(i => i.id === r.id)).toBe(true);
    expect(finishRequest("Biodun Adeyemi", "RT", r.id)).toMatch(/Housekeeping handles/);
    expect(finishRequest("Fatima Musa", "HK", r.id)).toBeNull();
    expect(stay().requests).toBe(before);
    expect(finishRequest("Fatima Musa", "HK", r.id)).toMatch(/already closed/);
  });

  it("puts laundry on the bill once, with VAT, when it is done", () => {
    expect(ask({ kind: "Laundry" })).toBe("Say what is in the laundry");
    const s = stay(), owed = balanceOf(s), lines = CHARGES[s.id].length;
    const r = ask({ kind: "Laundry", laundry: [{ item: "Shirt", qty: 3, price: 1500 }] }); if (typeof r === "string") throw new Error(r);
    expect(CHARGES[s.id]).toHaveLength(lines);
    finishRequest("Fatima Musa", "HK", r.id); finishRequest("Fatima Musa", "HK", r.id);
    expect(CHARGES[s.id]).toHaveLength(lines + 1);
    expect(balanceOf(s) - owed).toBeCloseTo(withVat(4500));
  });

  it("a wake-up call needs a time, and an earlier clock time means tomorrow", () => {
    expect(ask({ kind: "Wake-up call" })).toBe("Say what time to call");
    const tenAtNight = new Date(2026, 11, 31, 22, 0);
    expect(nextTime("05:30", tenAtNight)).toEqual(new Date(2027, 0, 1, 5, 30));
    expect(nextTime("23:15", tenAtNight).getDate()).toBe(31);
  });

  it("closing one undone needs a reason, and a moved guest is found in the new room", () => {
    const r = ask({}); if (typeof r === "string") throw new Error(r);
    expect(dropRequest("Fatima Musa", "HK", r.id, " ")).toBe("Say why it was not done");
    expect(dropRequest("Fatima Musa", "HK", r.id, "None left")).toBeNull();
    const room = roomsToMoveTo(stay().id)[0]?.id, id = stay().id;
    if (room) { moveStay(id, room, "Chioma Nwosu", "Noise"); expect(requestRoom(guestRequests().find(x => x.id === r.id)!)).toBe(room); }
  });

  it("reads the laundry price list one piece per line", () => {
    expect(laundryLineProblem("Shirt")).toMatch(/end "Shirt" with its price/);
    expect(laundryLineProblem("Shirt 0")).toBeTruthy();
    setLaundryLines(["Suit, two piece ₦6,000"]);
    expect(laundryPrices()).toEqual([{ item: "Suit, two piece", price: 6000 }]);
  });
});

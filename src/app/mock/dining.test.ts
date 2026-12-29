import { describe, expect, it } from "vitest";
import {
  addBooking,
  bookings,
  cancelBooking,
  completeBooking,
  coversBySlot,
  freeTablesFor,
  markNoShow,
  seatBooking,
  seatWalkIn,
  type Booking,
} from "./dining";
import { addLine, menu, order, orderOnTable, payOrder } from "./restaurant";
import { now } from "./maintenance";

const BIODUN = "Biodun Adeyemi";
const later = (mins: number) => new Date(now().getTime() + mins * 60000);
const book = (table: string, mins: number, party = 2): Booking => {
  const b = addBooking(BIODUN, {
    at: later(mins),
    party,
    guest: "Test guest",
    table,
  });
  if (typeof b === "string") throw new Error(b);
  return b;
};

describe("dining reservations", () => {
  it("checks the table, the party size and the time before booking", () => {
    expect(
      addBooking(BIODUN, { at: later(60), party: 2, guest: " ", table: "T01" }),
    ).toBe("Enter the guest's name");
    expect(
      addBooking(BIODUN, { at: later(-5), party: 2, guest: "A", table: "T01" }),
    ).toBe("That time has already passed");
    expect(
      addBooking(BIODUN, { at: later(60), party: 2, guest: "A", table: "T99" }),
    ).toBe("There is no table T99");
    expect(
      addBooking(BIODUN, { at: later(60), party: 5, guest: "A", table: "T01" }),
    ).toBe("Table T01 seats 2. Choose a bigger table");
    expect(
      addBooking(BIODUN, { at: later(60), party: 0, guest: "A", table: "T01" }),
    ).toBe("Enter a party of 1 to 20");
  });

  it("a booking holds its table for two hours", () => {
    book("T01", 300);
    expect(
      addBooking(BIODUN, {
        at: later(360),
        party: 2,
        guest: "B",
        table: "T01",
      }),
    ).toMatch(/^Table T01 is held for Test guest/);
    expect(
      typeof addBooking(BIODUN, {
        at: later(430),
        party: 2,
        guest: "B",
        table: "T01",
      }),
    ).toBe("object");
  });

  it("seating opens the bill on the till, and the party completes only once it is paid", () => {
    const b = book("T05", 1);
    expect(seatBooking(BIODUN, b.id)).toBeNull();
    expect(b.status).toBe("Seated");
    const bill = orderOnTable("T05")!;
    expect(b.orderId).toBe(bill.id);
    expect(bill.covers).toBe(2);
    expect(completeBooking(b.id)).toBe(
      `Bill ${bill.id} is still open. Take payment on the till first`,
    );
    addLine(bill.id, menu()[0].id, 1, BIODUN);
    order(bill.id)!.lines.forEach((l) => {
      l.state = "Served";
    });
    expect(payOrder(bill.id, "Cash", BIODUN)).toBeNull();
    expect(completeBooking(b.id)).toBeNull();
    expect(b.status).toBe("Completed");
  });

  it("won't seat a party at a table that still has an open bill", () => {
    const b = book("T12", 400, 2);
    b.at = later(1); // move it to now, past the clash check
    expect(seatWalkIn(BIODUN, 2, "T12")).toMatch(/held for/);
    b.at = later(400);
    expect(seatWalkIn(BIODUN, 2, "T12")).toBeNull();
    b.at = later(1);
    expect(seatBooking(BIODUN, b.id)).toBe(
      "Table T12 still has an open bill. Close it or seat the party at another table",
    );
  });

  it("a no-show only after the booked time, a cancel needs a reason", () => {
    const b = book("T09", 30);
    expect(markNoShow(b.id)).toMatch(/^Their table is booked for/);
    expect(cancelBooking(b.id, " ")).toBe("Enter the reason");
    expect(cancelBooking(b.id, "Plans changed")).toBeNull();
    expect(markNoShow(b.id)).toBe("Only a booked party can be a no-show");
  });

  it("walk-ins see only free tables big enough for them, and covers count live bookings", () => {
    const free = freeTablesFor(6).map((t) => t.id);
    expect(free.every((id) => !orderOnTable(id))).toBe(true);
    expect(free).not.toContain("T01");
    const day = now();
    const total = coversBySlot(day).reduce((s, c) => s + c.covers, 0);
    const expected = bookings()
      .filter(
        (b) =>
          (b.status === "Booked" || b.status === "Seated") &&
          b.at.toDateString() === day.toDateString(),
      )
      .reduce((s, b) => s + b.party, 0);
    expect(total).toBe(expected);
  });
});

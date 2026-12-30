// A guest's profile adds up their money from the bookings, wherever that money now sits.
import { describe, expect, it } from "vitest";
import { guests } from "./guests";
import { STAYS, balanceOf, bookingBalance, openBookings } from "./frontOffice";
import { accounts, moveToAccount } from "./finance";

describe("guest profile totals", () => {
  it("still counts what the guest paid after the rest moves to their company", () => {
    const stay = STAYS.find(s => s.paid > 0 && balanceOf(s) > 0 && balanceOf(s) < 1_000_000)!;
    const mine = () => guests().find(g => g.bookings.includes(stay.id))!;
    const spent = mine().spent;
    expect(moveToAccount("Ngozi Eze", "FIN", stay.id, accounts()[0].id)).toBeNull();
    expect(stay.paid).toBe(0);
    expect(mine().spent).toBe(spent);
  });

  it("shows what is still owed on a booking that has not arrived", () => {
    const booking = openBookings().find(b => bookingBalance(b) > 0 && guests().some(g => g.bookings.includes(b.id) && !g.inHouse))!;
    expect(guests().find(g => g.bookings.includes(booking.id))!.balance).toBeGreaterThanOrEqual(bookingBalance(booking));
  });
});

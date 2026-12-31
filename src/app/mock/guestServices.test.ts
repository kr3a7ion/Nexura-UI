import { PROPERTY_PROFILE } from "../constants";
import { airports } from "./extras";
import { describe, expect, it } from "vitest";
import { ARRIVALS, CHARGES } from "./frontOffice";
import { fleetDecide } from "./fleet";
import { assignTrip, completeTrip, dispatchTrip } from "./dispatch";
import { checkIn, checkOut } from "./hotel";
import {
  bookPickup,
  livePickup,
  mealPlanBoard,
  pickupsFor,
  planInRoom,
  planOf,
  postTripToFolio,
  setGuestPlan,
  whyNotPickup,
} from "./guestServices";
import { originOfCharge, originOfGuestTrip } from "./handshake";
import {
  addLine,
  eightySixed,
  menu,
  openOrder,
  outOfStock,
} from "./restaurant";
import { receive } from "./stores";
import { vehicle } from "./vehicles";

const KUNLE = { name: "Kunle Bello", role: "FLT" };

describe("H3 meal plan and dietary note reach Restaurant", () => {
  it("a booking's plan shows for its room, and the board counts covers and lists every note", () => {
    expect(planOf("BK-2843")).toEqual({
      plan: "Bed & breakfast",
      diet: "Halal, no pork",
    });
    expect(planOf("BK-2848").plan).toBe("Room only"); // none set
    expect(planInRoom("501")).toMatchObject({
      plan: "Half board",
      diet: "Diabetic, low sugar",
    });
    const b = mealPlanBoard();
    expect(b.dinner).toBeGreaterThanOrEqual(3); // 501, 304, and Chief Okafor arriving
    expect(b.diets.map((d) => d.booking)).toContain("BK-2855");
  });

  it("the desk can change it, within limits", () => {
    expect(setGuestPlan("BK-2848", "Half board", "No shellfish")).toBeNull();
    expect(planInRoom("202")).toMatchObject({
      plan: "Half board",
      diet: "No shellfish",
    });
    expect(setGuestPlan("BK-9999", "Half board", "")).toMatch(
      /no such booking/,
    );
    expect(setGuestPlan("BK-2848", "Half board", "x".repeat(121))).toMatch(
      /under 120/,
    );
  });
});

describe("H4 airport pickup: Front Office books it, Fleet drives it, the fare goes on the bill", () => {
  it("checks the booking, the time, the flight and the party size, and one trip per guest", () => {
    const base = {
      booking: "BK-2858",
      airport: airports()[0].item,
      direction: "To the hotel" as const,
      time: "15:00",
      flight: "ET902",
      pax: 2,
    };
    expect(whyNotPickup({ ...base, booking: "BK-9999" })).toMatch(
      /arriving today or staying/,
    );
    expect(whyNotPickup({ ...base, time: "3pm" })).toMatch(/HH:MM/);
    expect(whyNotPickup({ ...base, flight: "soon" })).toMatch(/flight number/);
    expect(whyNotPickup({ ...base, pax: 0 })).toMatch(/1 to 14/);
    expect(whyNotPickup({ ...base, booking: "BK-2855" })).toMatch(
      /already has an airport trip/,
    ); // seeded TRP-0040
    const t = bookPickup(base, "Chioma Nwosu", "FD");
    expect(typeof t).toBe("object");
    if (typeof t === "string") return;
    expect(t).toMatchObject({
      status: "waiting-fleet",
      reservationRef: "BK-2858",
      chargeType: "folio",
      dropoff: PROPERTY_PROFILE.name,
    });
    expect(livePickup("BK-2858")?.id).toBe(t.id);
    expect(originOfGuestTrip(t)).toMatchObject({
      dept: "Front Office",
      detail: "BK-2858",
    });
    expect(fleetDecide(t.id, "Kunle Bello", "FLT", true)).toBeNull();
  });

  it("a pickup that comes back before check-in goes on the bill at check-in, once, with a Fleet chip", () => {
    const odo = vehicle("ABJ-001E")!.odometer;
    expect(dispatchTrip("TRP-0040", odo + 1, KUNLE)).toBeNull();
    expect(completeTrip("TRP-0040", odo + 40, KUNLE)).toBeNull();
    expect(CHARGES["BK-2855"]?.some((c) => c.cat === "Transport")).toBeFalsy(); // not in house yet
    expect(checkIn("BK-2855", "502", 85000, null, "Chioma Nwosu")).toBeTruthy();
    const lines = CHARGES["BK-2855"].filter((c) => c.cat === "Transport");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      amount: 18000,
      desc: "TRP-0040, airport pickup (QR842)",
    });
    expect(originOfCharge(lines[0])).toMatchObject({
      dept: "Fleet",
      detail: "TRP-0040",
    });
  });
});

describe("H9 out of stock: the till holds back a dish whose store has run out", () => {
  it("dims and refuses Spring Rolls while the Kitchen has no wrappers, and frees them once stock comes in", () => {
    const rolls = menu().find((m) => m.name === "Spring Rolls (6pc)")!;
    expect(outOfStock(rolls)).toMatchObject({
      store: "Kitchen",
      sku: "KIT-003",
      left: 0,
    });
    expect(eightySixed().map((o) => o.item.name)).toContain(
      "Spring Rolls (6pc)",
    );
    const o = openOrder("Biodun Adeyemi", { table: "T05", covers: 2 });
    if (typeof o === "string") throw new Error(o);
    expect(addLine(o.id, rolls.id, 1, "Biodun Adeyemi")).toMatch(/86'd/);
    expect(typeof receive("Kitchen", "KIT-003", 20, 1500, "Halima Bako")).toBe(
      "object",
    );
    expect(outOfStock(rolls)).toBeUndefined();
    expect(addLine(o.id, rolls.id, 1, "Biodun Adeyemi")).toBeNull();
  });
});

describe("review fixes", () => {
  it("a drop-off that finishes after check-out goes on the closed bill as a late charge, once", () => {
    const id = "TRP-0041"; // seeded and approved: Adaeze Okonkwo, BK-2846, to the airport at 11:30
    checkOut("BK-2846", "Chioma Nwosu");
    const odo = vehicle("ABJ-001E")!.odometer;
    expect(assignTrip(id, "ABJ-001E", "Uche Obi", KUNLE)).toBeNull();
    expect(dispatchTrip(id, odo + 1, KUNLE)).toBeNull();
    expect(completeTrip(id, odo + 30, KUNLE)).toBeNull();
    const late = CHARGES["BK-2846"].filter(c => c.cat === "Transport");
    expect(late).toHaveLength(1);
    expect(late[0].desc).toMatch(/after check-out/);
    expect(postTripToFolio(id)).toBe(false); // not twice
  });
  it("a free pickup costs the guest nothing and keeps the desk's own note", () => {
    const g = ARRIVALS.find(a => !pickupsFor(a.id).length)!;
    const t = bookPickup({ booking: g.id, airport: airports()[0].item, direction: "To the hotel", time: "15:30", flight: "et902", pax: 1, chargeType: "complimentary", priority: "Urgent", notes: "Meet at arrivals" }, "Chioma Nwosu", "FD");
    expect(t).toMatchObject({ chargeType: "complimentary", quotedFare: 0, priority: "Urgent", notes: "Meet at arrivals", flight: "ET902" });
  });
});

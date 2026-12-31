// What the front desk books for a guest that another department delivers (guide v2.1, section 4, handshakes H3, H4 and H9).
//   H3 Meal plan and dietary note   set on the booking; Restaurant sees them on the till, the room service bill and its home.
//   H4 Airport pickup               booked from the arrival; Fleet gets the trip, and its fare goes on the guest's folio
//                                   when the trip is back (or at check-in, if the guest isn't in yet).
// H9 (out of stock, "86'd") lives with the menu in mock/restaurant.ts, because the till's own add-to-bill check needs it.
// Each is read from the record that owns it: the booking or the trip. Kept by booking id, which a stay keeps.
// shortcut: kept in memory like the rest of the demo; the hotel server stores them with the booking.
import { keep } from "../saved";
import { EMPTY_HOTEL, PROPERTY_PROFILE, type Role } from "../constants";
import { airports } from "./extras";
import { ARRIVALS, CHARGES, STAYS, gridBookings, postCharge, postLateCharge } from "./frontOffice";
import { notify } from "./notify";
import { requestTrip, trip, trips, type ChargeType, type Trip, type TripPriority } from "./fleet";

// ── H3 Meal plan and dietary note ─────────────────────────────────────────────────────────────────
export const MEAL_PLANS = [
  "Room only",
  "Bed & breakfast",
  "Half board",
  "Full board",
] as const;
export type MealPlan = (typeof MEAL_PLANS)[number];
/** Which meals each plan includes, so Restaurant can count covers. */
export const PLAN_MEALS: Record<
  MealPlan,
  ("Breakfast" | "Lunch" | "Dinner")[]
> = {
  "Room only": [],
  "Bed & breakfast": ["Breakfast"],
  "Half board": ["Breakfast", "Dinner"],
  "Full board": ["Breakfast", "Lunch", "Dinner"],
};
export type GuestPlan = { plan: MealPlan; diet: string };

const PLANS: Record<string, GuestPlan> = EMPTY_HOTEL
  ? {}
  : {
      "BK-2843": { plan: "Bed & breakfast", diet: "Halal, no pork" }, // Halima Yusuf, 203
      "BK-2851": { plan: "Half board", diet: "Diabetic, low sugar" }, // Dr. Chukwuemeka Bello, 501
      "BK-2845": { plan: "Bed & breakfast", diet: "" }, // Ibrahim Lawal, 302
      "BK-2850": { plan: "Full board", diet: "Vegetarian" }, // Chukwuemeka Obi, 304
      "BK-2855": {
        plan: "Half board",
        diet: "Nut allergy: no groundnuts or cashews",
      }, // Chief Emeka Okafor, arriving to 502
      "BK-2858": { plan: "Bed & breakfast", diet: "" }, // Ngozi Adeyemi, arriving
    };

/** The booking's plan. A booking with none set is room only. */
export const planOf = (booking: string): GuestPlan =>
  PLANS[booking] ?? { plan: "Room only", diet: "" };
export const setGuestPlan = (
  booking: string,
  plan: MealPlan,
  diet: string,
): string | null => {
  if (!MEAL_PLANS.includes(plan)) return "Choose a meal plan.";
  if (
    !STAYS.some((s) => s.id === booking) &&
    !ARRIVALS.some((a) => a.id === booking) &&
    !gridBookings().some((b) => b.id === booking)
  )
    return "There is no such booking.";
  if (diet.trim().length > DIET_MAX)
    return `Keep the dietary note under ${DIET_MAX} characters.`;
  PLANS[booking] = { plan, diet: diet.trim() };
  return null;
};
/** Plan tags for the stay in a room tonight, for the till and room service. */
export const planInRoom = (room: string) => {
  const s = STAYS.find((x) => x.room === room);
  return s ? { stay: s, ...planOf(s.id) } : undefined;
};

/** Tonight's dinner and tomorrow's breakfast for guests in house and arriving, with every dietary note. */
export const mealPlanBoard = () => {
  const guests = [
    ...STAYS.map((s) => ({
      booking: s.id,
      guest: s.guest,
      room: s.room,
      inHouse: true,
    })),
    ...ARRIVALS.map((a) => ({
      booking: a.id,
      guest: a.guest,
      room: a.room,
      inHouse: false,
    })),
  ].map((g) => ({ ...g, ...planOf(g.booking) }));
  const count = (meal: "Breakfast" | "Lunch" | "Dinner") =>
    guests.filter((g) => PLAN_MEALS[g.plan].includes(meal)).length;
  return {
    dinner: count("Dinner"),
    breakfast: count("Breakfast"),
    lunch: count("Lunch"),
    diets: guests
      .filter((g) => g.diet)
      .sort((a, b) => (a.room || "999").localeCompare(b.room || "999")),
  };
};

// ── H4 Airport pickup ─────────────────────────────────────────────────────────────────────────────
/** Longest dietary note the kitchen ticket shows in full. */
export const DIET_MAX = 120;
/** A trip's status in the desk's words. */
export const TRIP_WORD: Partial<Record<Trip["status"], string>> = {
  "waiting-fleet": "Waiting for Fleet", requested: "Approved, no car yet", assigned: "Car and driver given", dispatched: "On the way",
  "en-route": "On the way", "in-transit": "Guest on board", completed: "Done", cancelled: "Cancelled", "turned-down": "Turned down",
};
/** The hotel's fare for an airport. Fleet can change the final fare when the trip comes back. */
export const pickupFare = (airport: string) => airports().find(a => a.item === airport)?.price ?? 0;
const tripWord = (t: Trip) => t.serviceL === "Charter" ? `${t.id}, car with driver` : `${t.id}, airport ${t.pickup === PROPERTY_PROFILE.name ? "drop-off" : "pickup"}${t.flight ? ` (${t.flight})` : ""}`;

/** The airport trips booked for a guest, newest first. Cancelled and turned-down trips stay on the list so the desk can see why. */
export const pickupsFor = (booking: string): Trip[] =>
  trips().filter(
    (t) => t.reservationRef === booking && t.serviceL === "Airport Transfer",
  );
export const livePickup = (booking: string) =>
  pickupsFor(booking).find(
    (t) => !["cancelled", "turned-down"].includes(t.status),
  );

export type PickupInput = {
  booking: string;
  airport: string;
  direction: "To the hotel" | "To the airport";
  time: string;
  flight: string;
  pax: number;
  /** Left out: on the guest's bill, normal priority, and a note naming the booking. */
  chargeType?: ChargeType;
  priority?: TripPriority;
  notes?: string;
};
/** The most people one airport trip carries. */
export const PICKUP_MAX = 14;
export const whyNotPickup = (p: PickupInput): string | null => {
  const g =
    ARRIVALS.find((a) => a.id === p.booking) ??
    STAYS.find((s) => s.id === p.booking);
  if (!g)
    return "Only a guest arriving today or staying with us can have a pickup booked.";
  if (!airports().length)
    return "No airport fare is set yet. A manager adds it in Front Office Setup.";
  if (!pickupFare(p.airport)) return "Choose the airport.";
  if (livePickup(p.booking))
    return `${g.guest} already has an airport trip booked.`;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time))
    return "Enter the pickup time as HH:MM.";
  if (!/^[A-Z0-9]{2}\s?\d{1,4}$/i.test(p.flight.trim()))
    return "Enter the flight number, for example ET902.";
  if (!(Number.isInteger(p.pax) && p.pax >= 1 && p.pax <= PICKUP_MAX))
    return `Enter how many are travelling (1 to ${PICKUP_MAX}).`;
  return null;
};
/** The desk books the trip. It goes straight to Fleet (a guest trip needs no department sign-off), charged to the folio. */
export const bookPickup = (
  p: PickupInput,
  by: string,
  role: Role | string,
): Trip | string => {
  const why = whyNotPickup(p);
  if (why) return why;
  const g = (ARRIVALS.find((a) => a.id === p.booking) ??
    STAYS.find((s) => s.id === p.booking))!;
  const toHotel = p.direction === "To the hotel";
  return requestTrip(
    {
      serviceL: "Airport Transfer",
      priority: p.priority ?? "Normal",
      guest: g.guest,
      reservationRef: p.booking,
      pickup: toHotel ? p.airport : PROPERTY_PROFILE.name,
      dropoff: toHotel ? PROPERTY_PROFILE.name : p.airport,
      scheduledTime: p.time,
      pax: p.pax,
      flight: p.flight.trim().toUpperCase(),
      terminal: "International",
      tripMode: "one-way",
      chargeType: p.chargeType ?? "folio",
      quotedFare: p.chargeType === "complimentary" ? 0 : pickupFare(p.airport),
      notes: p.notes ?? `Booked by the front desk for ${p.booking}.`,
    },
    by,
    role,
  );
};

/** Puts a finished folio trip's fare on the guest's bill, once. A guest not yet checked in is charged when they check in.
 *  Returns true when it posted. */
export const postTripToFolio = (id: string, by = "Fleet"): boolean => {
  const t = trip(id);
  if (
    !t ||
    t.status !== "completed" ||
    t.chargeType !== "folio" ||
    t.postedToFolio ||
    !t.reservationRef
  )
    return false;
  const fare = t.finalFare ?? t.quotedFare; // a waiting surcharge is already in the final fare
  const what = tripWord(t);
  if (!STAYS.some((s) => s.id === t.reservationRef)) {
    // Gone already (a drop-off that ends after check-out): a late charge on the closed bill, and Finance is told.
    if (!postLateCharge(t.reservationRef, "Transport", what, fare, by)) return false; // not in house yet: check-in posts it
    notify("folio.lateCharge", {
      title: `Late charge for ${t.guest}: ${t.id}`,
      body: `₦${fare.toLocaleString()} for the trip went on ${t.reservationRef} after check-out. Collect it from the guest or their company.`,
      link: { screen: "finance-folio", label: "Folios" },
    });
    t.postedToFolio = true;
    t.folioRef = t.reservationRef;
    return true;
  }
  if (
    !postCharge(
      t.reservationRef,
      "Transport",
      tripWord(t),
      fare,
      1,
      by,
    )
  )
    return false;
  t.postedToFolio = true;
  t.folioRef = t.reservationRef;
  return true;
};
/** Called at check-in: trips that came back before the guest was in go on the new bill. */
export const postWaitingTrips = (booking: string) =>
  trips()
    .filter((t) => t.reservationRef === booking)
    .map((t) => postTripToFolio(t.id, "System"))
    .filter(Boolean).length;
/** The trip behind a Transport line on the folio (its number starts the line). */
export const tripOfCharge = (desc: string) => trip(desc.split(",")[0].trim());
export const transportOnFolio = (booking: string) =>
  (CHARGES[booking] ?? []).filter((c) => c.cat === "Transport" && !c.reversed);

keep("guestServices", { PLANS });

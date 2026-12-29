// Dispatch (PRD E5): an approved request gets a vehicle and a driver, goes out with a start reading, and comes
// back with an end reading. Screens call these steps; nothing edits a trip directly.
import { toCsv } from "./csv";
import { businessDay } from "./day";
import { nowStr, trip, trips, type Trip } from "./fleet";
import { notify } from "./notify";
import { postTripToFolio } from "./guestServices";
import { dayKey } from "./roster";
import { isOut, setOdometer, vehicle, vehicleState, whyNotDriver, whyNotReading, workshopJob } from "./vehicles";

type By = { name: string; role: string };
const isFleet = (by: By) => by.role === "FLT" || by.role === "MGT";
const stamp = (t: Trip, event: string, actor: string, note?: string) => t.events.push({ time: nowStr(), event, actor, note });
export const today = () => dayKey(businessDay());
const tell = (t: Trip, event: "trip.dispatched" | "trip.back" | "trip.cancelled", title: string, body: string, by: string) => {
  if (t.requestedBy && t.requestedBy !== by) notify(event, { title, body, people: [t.requestedBy], link: { screen: "vehicle-requests", label: "Vehicle requests" }, by });
};

export const assignTrip = (id: string, vehicleId: string, driver: string, by: By): string | null => {
  const t = trip(id); if (!t) return "There is no such request.";
  if (!isFleet(by)) return "Only Fleet gives a request a vehicle.";
  if (t.status !== "requested") return "Only an approved request can be given a vehicle.";
  const v = vehicle(vehicleId); if (!v) return "Choose a vehicle.";
  const state = vehicleState(v.id);
  if (state === "Maintenance") return `${v.plate} is in maintenance: ${workshopJob(v.id)!.title.split(": ").slice(1).join(": ") || "in the workshop"}.`;
  if (state !== "Available") { const on = trips().find(x => x.vehicle === v.id && x.id !== id && (isOut(x) || x.status === "assigned")); return state === "Out" ? `${v.plate} is out on ${on?.id}.` : `${v.plate} is already given to ${on?.id}.`; }
  if (t.pax > v.seats) return `${v.plate} seats ${v.seats}; this trip is for ${t.pax}.`;
  const why = whyNotDriver(driver); if (why) return why;
  Object.assign(t, { status: "assigned", vehicle: v.id, driver }); stamp(t, "Vehicle and driver given", by.name, `${v.plate}, ${driver}`);
  return null;
};

export const dispatchTrip = (id: string, odomStart: number, by: By): string | null => {
  const t = trip(id); if (!t) return "There is no such trip.";
  if (!isFleet(by) && t.driver !== by.name) return "Only Fleet or the trip's driver can start it.";
  if (t.status !== "assigned") return "Only a trip with a vehicle and driver can go out.";
  const v = vehicle(t.vehicle); if (!v) return "This trip's vehicle is no longer on the register.";
  if (workshopJob(v.id)) return `${v.plate} is in the workshop. Give the trip another vehicle.`;
  const bad = whyNotReading(v, odomStart, "start reading"); if (bad) return bad;
  Object.assign(t, { status: "dispatched", odomStart, day: today() }); setOdometer(v.id, odomStart); stamp(t, "Out", by.name, `${odomStart.toLocaleString()} km`);
  tell(t, "trip.dispatched", `${t.id} is on its way`, `${v.plate} with ${t.driver}, left at ${nowStr()}.`, by.name);
  return null;
};

export const completeTrip = (id: string, odomEnd: number, by: By): string | null => {
  const t = trip(id); if (!t) return "There is no such trip.";
  if (!isFleet(by) && t.driver !== by.name) return "Only Fleet or the trip's driver can close it.";
  if (!isOut(t)) return "Only a trip that is out can come back.";
  const v = vehicle(t.vehicle); if (!v) return "This trip's vehicle is no longer on the register.";
  const bad = whyNotReading(v, odomEnd, "end reading", Math.max(t.odomStart ?? 0, v.odometer)); if (bad) return bad;
  Object.assign(t, { status: "completed", odomEnd, day: today() }); setOdometer(v.id, odomEnd);
  stamp(t, "Back", by.name, `${odomEnd.toLocaleString()} km, ${(odomEnd - (t.odomStart ?? odomEnd)).toLocaleString()} km driven`);
  // H4: a guest trip charged to the folio goes on the bill now, or at check-in if the guest isn't in yet.
  const posted = postTripToFolio(t.id, by.name);
  tell(t, "trip.back", `${t.id} is back`, `${distanceKm(t)} km.${posted ? ` ₦${(t.finalFare ?? t.quotedFare).toLocaleString()} is on ${t.guest}'s bill.` : ""}`, by.name);
  return null;
};

/** Fleet cancels any trip not yet back; the requester can cancel theirs until it goes out. The vehicle is free again. */
export const cancelTrip = (id: string, reason: string, by: By): string | null => {
  const t = trip(id); if (!t) return "There is no such trip.";
  if (["completed", "cancelled", "turned-down"].includes(t.status)) return "This trip is already finished.";
  if (!isFleet(by) && !(t.requestedBy === by.name && !isOut(t))) return "Only Fleet can cancel a trip that is out.";
  if (reason.trim().length < 3) return "Say why it is cancelled.";
  Object.assign(t, { status: "cancelled", cancelNote: reason.trim(), day: today() }); stamp(t, "Cancelled", by.name, reason.trim());
  tell(t, "trip.cancelled", `${t.id} cancelled`, `${by.name}: ${reason.trim()}`, by.name);
  return null;
};

export const distanceKm = (t: Trip) => t.odomEnd !== undefined && t.odomStart !== undefined ? t.odomEnd - t.odomStart : undefined;

/** The PRD's export: one row per trip that got a vehicle. */
export const tripsCsv = (list: Trip[] = trips()) => toCsv([
  ["Trip", "Day", "Status", "Service", "Requested by", "Guest", "From", "To", "Time", "Vehicle", "Driver", "Start km", "End km", "Distance km", "Charge", "Notes"],
  ...list.filter(t => t.vehicle).map(t => [t.id, t.day, t.status, t.serviceL, t.requestedBy, t.guest, t.pickup, t.dropoff, t.scheduledTime,
    vehicle(t.vehicle)?.plate ?? t.vehicle, t.driver, t.odomStart, t.odomEnd, distanceKm(t), t.chargeType, [t.notes, t.cancelNote].filter(Boolean).join(" / ")]),
]);

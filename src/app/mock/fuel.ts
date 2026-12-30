// Fuel (PRD E5): each fill with litres, price and the odometer, so cost per km comes from real trips.
import { keep } from "../saved";
import { EMPTY_HOTEL } from "../constants";
import { toCsv } from "./csv";
import { businessDay } from "./day";
import { trips } from "./fleet";
import { dayKey } from "./roster";
import { setOdometer, vehicle, whyNotReading } from "./vehicles";

export type Fill = { id: number; vehicle: string; litres: number; pricePerLitre: number; total: number; odometer: number; station?: string; by: string; day: string; at: number };
let FILLS: Fill[] = [];
let nextId = 1;

export const logFuel = (by: { name: string; role: string }, f: { vehicle: string; litres: number; pricePerLitre: number; odometer: number; station?: string }): Fill | string => {
  if (!["FLT", "MGT", "DRV"].includes(by.role)) return "Only Fleet records fuel.";
  const v = vehicle(f.vehicle); if (!v) return "Choose a vehicle.";
  if (!(f.litres > 0)) return "Enter the litres filled.";
  if (f.litres > 400) return "That is more than any of the hotel's tanks hold. Check the litres.";
  if (!(f.pricePerLitre > 0)) return "Enter the price per litre.";
  const bad = whyNotReading(v, f.odometer, "odometer reading"); if (bad) return bad;
  const fill: Fill = { id: nextId++, vehicle: v.id, litres: f.litres, pricePerLitre: f.pricePerLitre, total: Math.round(f.litres * f.pricePerLitre), odometer: f.odometer,
    station: f.station?.trim() || undefined, by: by.name, day: dayKey(businessDay()), at: Date.now() };
  FILLS = [fill, ...FILLS];
  setOdometer(v.id, f.odometer);
  return fill;
};
export const fills = (vehicleId?: string) => FILLS.filter(f => !vehicleId || f.vehicle === vehicleId);
/** Fuel spent per km driven on finished trips; null until the vehicle has both a finished trip and a fill. */
export const costPerKm = (vehicleId: string) => {
  const km = trips().filter(t => t.vehicle === vehicleId && t.status === "completed" && t.odomEnd !== undefined && t.odomStart !== undefined)
    .reduce((s, t) => s + (t.odomEnd! - t.odomStart!), 0);
  const spent = fills(vehicleId).reduce((s, f) => s + f.total, 0);
  return km > 0 && spent > 0 ? Math.round(spent / km) : null;
};
export const fuelCsv = (list: Fill[] = FILLS) => toCsv([
  ["Day", "Vehicle", "Litres", "Price per litre", "Total", "Odometer km", "Station", "Recorded by"],
  ...list.map(f => [f.day, vehicle(f.vehicle)?.plate ?? f.vehicle, f.litres, f.pricePerLitre, f.total, f.odometer, f.station, f.by]),
]);

// The demo's camry filled up yesterday evening.
if (!EMPTY_HOTEL) FILLS.push({ id: nextId++, vehicle: "ABJ-001E", litres: 45, pricePerLitre: 1080, total: 48600, odometer: 47963, station: "NNPC Wuse", by: "Kunle Bello", day: dayKey(businessDay()), at: Date.now() - 15 * 3600000 });

keep("fuel", { get FILLS() { return FILLS; }, set FILLS(v) { FILLS = v; }, get nextId() { return nextId; }, set nextId(v) { nextId = v; } });

// Fleet's vehicles and drivers (PRD E5). A vehicle's state comes from the trips and from Maintenance: an open job
// on the vehicle puts it in the workshop. Drivers are HR's Fleet drivers, and "in" is HR's attendance.
// shortcut: plates, papers and licences are the demo's; the hotel server keeps the real register.
import { keep } from "../saved";
import { EMPTY_HOTEL, sample } from "../constants";
import { isInToday } from "./attendance";
import { businessDay } from "./day";
import { trips, type Trip } from "./fleet";
import { addWorkOrder, isOpen, workOrders } from "./maintenance";
import { dayKey } from "./roster";
import { staffAll } from "./staff";

export type Vehicle = { id: string; plate: string; make: string; model: string; type: string; seats: number; odometer: number;
  papers: { licence: string; insurance: string; roadworthiness: string } };
export type VehicleState = "Available" | "Assigned" | "Out" | "Maintenance";

const VEHICLES: Vehicle[] = EMPTY_HOTEL ? [] : [
  { id: "ABJ-001E", plate: "ABJ 123 XA", make: "Toyota", model: "Camry", type: "Saloon", seats: 4, odometer: 47963, papers: { licence: "2027-03-31", insurance: "2027-01-15", roadworthiness: "2026-11-30" } },
  { id: "ABJ-002E", plate: "ABJ 456 YB", make: "Toyota", model: "HiAce", type: "Van", seats: 12, odometer: 90962, papers: { licence: "2027-02-28", insurance: "2026-12-31", roadworthiness: "2027-01-20" } },
  { id: "ABJ-003V", plate: "ABJ 789 ZC", make: "Toyota", model: "Land Cruiser", type: "SUV", seats: 7, odometer: 31380, papers: { licence: "2027-05-10", insurance: "2026-07-02", roadworthiness: "2027-04-01" } },
  { id: "ABJ-004V", plate: "ABJ 321 WD", make: "Mercedes", model: "Sprinter", type: "Bus", seats: 18, odometer: 120317, papers: { licence: "2026-06-01", insurance: "2027-02-01", roadworthiness: "2026-12-15" } },
];
const LICENCES: Record<string, { no: string; expires: string }> = sample({
  "Uche Obi": { no: "FCT/DL/2019/04821", expires: "2026-11-23" },
  "Emeka Eze": { no: "FCT/DL/2020/07114", expires: "2027-06-13" },
  "Blessing Okafor": { no: "FCT/DL/2022/11540", expires: "2027-10-29" },
  "Sani Abdullahi": { no: "FCT/DL/2021/03390", expires: "2026-04-02" },
});

export const vehicles = () => VEHICLES;
export const vehicle = (id?: string) => VEHICLES.find(v => v.id === id);
const OUT: Trip["status"][] = ["dispatched", "en-route", "in-transit"];
export const isOut = (t: Trip) => OUT.includes(t.status);
const today = () => dayKey(businessDay());

/** The Maintenance job keeping this vehicle in the workshop, if any. */
export const workshopJob = (id: string) => workOrders().find(w => w.asset === id && isOpen(w));
export const tripOn = (id: string) => trips().find(t => t.vehicle === id && (isOut(t) || t.status === "assigned"));
export const vehicleState = (id: string): VehicleState => {
  if (workshopJob(id)) return "Maintenance";
  const t = tripOn(id);
  return !t ? "Available" : isOut(t) ? "Out" : "Assigned";
};
/** Papers that have run out, or run out within 30 days. */
export const papersDue = (v: Vehicle) => Object.entries(v.papers).filter(([, d]) => d <= dayKey(new Date(businessDay().getTime() + 30 * 86400000)))
  .map(([what, d]) => ({ what, date: d, expired: d < today() }));

export const licenceOf = (name: string) => LICENCES[name];
/** Fleet's drivers on HR's staff list (decision 3: only Fleet drivers drive). */
export const fleetDrivers = () => staffAll().filter(s => s.dept === "Fleet" && /driver/i.test(s.role) && s.status !== "Left").map(s => s.name);
/** The trip a driver is out on, or has waiting to go. */
export const driverTrip = (name: string) => trips().find(t => t.driver === name && (isOut(t) || t.status === "assigned"));
export const whyNotDriver = (name: string): string | null => {
  if (!fleetDrivers().includes(name)) return `${name} is not one of Fleet's drivers.`;
  if (!isInToday(name)) return `${name} is not in today. HR's attendance shows who is.`;
  const l = licenceOf(name);
  if (!l) return `${name} has no driving licence on file.`;
  if (l.expires < today()) return `${name}'s driving licence expired on ${l.expires}.`;
  const t = driverTrip(name); if (t) return isOut(t) ? `${name} is out on ${t.id}.` : `${name} already has ${t.id} waiting to go.`;
  return null;
};
export type DriverState = "Free" | "Booked" | "On a trip" | "Not in" | "Can't drive";
export const driversToday = () => fleetDrivers().map(name => { const t = driverTrip(name), why = whyNotDriver(name);
  const state: DriverState = !isInToday(name) ? "Not in" : t ? (isOut(t) ? "On a trip" : "Booked") : why ? "Can't drive" : "Free";
  return { name, licence: licenceOf(name), state, why }; });

/** Fleet sends a vehicle to the workshop by raising a Maintenance job on it (decision 2). */
export const sendToWorkshop = (id: string, problem: string, by: { name: string; role: string }): string | null => {
  const v = vehicle(id); if (!v) return "There is no such vehicle.";
  if (by.role !== "FLT" && by.role !== "MGT") return "Only Fleet sends a vehicle to the workshop.";
  const state = vehicleState(id), t = tripOn(id);
  if (state === "Out") return `Bring ${v.plate} back before sending it to the workshop.`;
  if (state === "Assigned") return `${v.plate} is given to ${t?.id}. Cancel that trip or give it another vehicle first.`;
  if (state === "Maintenance") return `${v.plate} is already in the workshop.`;
  if (problem.trim().length < 3) return "Say what is wrong with it.";
  addWorkOrder({ title: `${v.make} ${v.model} ${v.plate}: ${problem.trim()}`, location: "Fleet yard", cat: "Mechanical", priority: "P3", reportedBy: by.name, desc: problem.trim(), asset: id });
  return null;
};
// ─── Adding to the register ────────────────────────────────────────────────────────────────────────────────
// A new hotel starts with no vehicles and no licences, so Fleet (or a manager) enters the first ones here.
type By = { name: string; role: string };
const canEdit = (by: By) => by.role === "FLT" || by.role === "MGT";
const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
const PAPER_NAMES = { licence: "Vehicle licence", insurance: "Insurance", roadworthiness: "Roadworthiness" } as const;
const whyNotPapers = (p: Vehicle["papers"]): string | null => {
  for (const [k, label] of Object.entries(PAPER_NAMES)) if (!isDate(p[k as keyof Vehicle["papers"]])) return `Give the date the ${label.toLowerCase()} runs out.`;
  return null;
};
export type NewVehicle = { plate: string; make: string; model: string; type: string; seats: number; odometer: number; papers: Vehicle["papers"] };
/** Adds a vehicle to the register. Plates are unique (spaces and case ignored). Returns the vehicle or why not. */
export const addVehicle = (by: By, v: NewVehicle): Vehicle | string => {
  if (!canEdit(by)) return "Only Fleet or a manager adds vehicles.";
  const plate = v.plate.trim().toUpperCase().replace(/\s+/g, " ");
  if (plate.replace(/\s/g, "").length < 4) return "Give the vehicle's plate number.";
  const key = (x: string) => x.replace(/\s/g, "").toUpperCase();
  if (VEHICLES.some(x => key(x.plate) === key(plate))) return `${plate} is already on the register.`;
  if (!v.make.trim() || !v.model.trim()) return "Give the make and model.";
  if (!Number.isInteger(v.seats) || v.seats < 1 || v.seats > 80) return "Seats must be a whole number from 1 to 80.";
  if (!Number.isFinite(v.odometer) || v.odometer < 0) return "Give the odometer reading in km.";
  const why = whyNotPapers(v.papers); if (why) return why;
  let n = VEHICLES.length + 1, id = `VEH-${String(n).padStart(3, "0")}`;
  while (VEHICLES.some(x => x.id === id)) id = `VEH-${String(++n).padStart(3, "0")}`;
  const made: Vehicle = { id, plate, make: v.make.trim(), model: v.model.trim(), type: v.type.trim() || "Saloon", seats: v.seats, odometer: Math.round(v.odometer), papers: { ...v.papers } };
  VEHICLES.push(made);
  return made;
};
/** Renews a vehicle's papers, for example when the new insurance comes in. */
export const updatePapers = (by: By, id: string, papers: Vehicle["papers"]): string | null => {
  if (!canEdit(by)) return "Only Fleet or a manager changes a vehicle's papers.";
  const v = vehicle(id); if (!v) return "There is no such vehicle.";
  const why = whyNotPapers(papers); if (why) return why;
  v.papers = { ...papers };
  return null;
};
/** Records or renews a driver's licence. Only Fleet's drivers (HR's staff list) can hold one here. */
export const setLicence = (by: By, name: string, no: string, expires: string): string | null => {
  if (!canEdit(by)) return "Only Fleet or a manager records driving licences.";
  if (!fleetDrivers().includes(name)) return `${name} is not one of Fleet's drivers. HR adds drivers to the staff list.`;
  if (no.trim().length < 5) return "Give the licence number as it is on the card.";
  if (!isDate(expires)) return "Give the date the licence runs out.";
  LICENCES[name] = { no: no.trim().toUpperCase(), expires };
  return null;
};

/** The furthest a vehicle can go between two readings; more is a typing mistake. */
export const MAX_JUMP_KM = 2000;
export const whyNotReading = (v: Vehicle, km: number, what: string, from = v.odometer): string | null =>
  !Number.isFinite(km) || km < from ? `The ${what} can't be below ${from === v.odometer ? "the vehicle's last reading" : "the start"} (${from.toLocaleString()} km).`
  : km - from > MAX_JUMP_KM ? `That ${what} is ${(km - from).toLocaleString()} km past ${from.toLocaleString()} km. Check the number.` : null;
/** A reading moves the odometer on, never back. */
export const setOdometer = (id: string, km: number) => { const v = vehicle(id); if (v && km > v.odometer) v.odometer = km; };

// The demo's bus is in the workshop with worn brake pads.
if (!EMPTY_HOTEL) addWorkOrder({ title: "Mercedes Sprinter ABJ 321 WD: brake pads worn", location: "Fleet yard", cat: "Mechanical", priority: "P3", reportedBy: "Kunle Bello", desc: "Grinding when braking. Off the road until fixed.", asset: "ABJ-004V" });

keep("vehicles", { VEHICLES, LICENCES });

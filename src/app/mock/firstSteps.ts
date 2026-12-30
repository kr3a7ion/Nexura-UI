// What a new hotel's manager still has to do after setup, shown on Suite Home until it is done or put away. Each step
// ticks itself from the records, so doing the work anywhere counts.
import { keep } from "../saved";
import { EMPTY_HOTEL, PROPERTY_PROFILE, type Screen } from "../constants";
import type { DepartmentId } from "../suite/departments";
import { accountsAll } from "./accounts";
import { ARRIVALS, STAYS, endedStays, openBookings } from "./frontOffice";
import { menu, tables } from "./restaurant";
import { items } from "./stores";
import { vehicles } from "./vehicles";

type Step = { title: string; why: string; screen: Screen; label: string; dept?: DepartmentId; done: () => boolean };
const STEPS: Step[] = [
  { title: "Fill in the details for bills", why: "Company name, phone and bank account print on every bill.", screen: "hotel-config", label: "Hotel Configuration", done: () => !!(PROPERTY_PROFILE.legalName && PROPERTY_PROFILE.phone && PROPERTY_PROFILE.bankAccountNo) },
  { title: "Give your staff a sign-in", why: "Everyone works under their own name.", screen: "user-management", label: "Staff accounts", done: () => accountsAll().length > 1 },
  { title: "Add the store's items", why: "Stock counts and purchase orders start from this list.", screen: "products", label: "Products", dept: "inventory", done: () => items().length > 0 },
  { title: "Write the menu", why: "The restaurant can't open a bill without dishes and prices.", screen: "menu-management", label: "Menu", dept: "restaurant-pos", done: () => menu().length > 0 },
  { title: "Add the restaurant's tables", why: "Waiters open bills by table.", screen: "menu-management", label: "Menu", dept: "restaurant-pos", done: () => tables().length > 0 },
  { title: "Register the hotel's vehicles", why: "Airport pickups need a vehicle and a driver.", screen: "vehicle-register", label: "Vehicles", dept: "fleet", done: () => vehicles().length > 0 },
  { title: "Take the first booking", why: "Then check the guest in from Arrivals.", screen: "new-reservation", label: "New Reservation", dept: "front-office", done: () => ARRIVALS.length + STAYS.length + openBookings().length + endedStays().length > 0 },
];

let hidden = !EMPTY_HOTEL;
/** The steps for the departments this hotel runs, or none once all are done or the manager put the list away. */
export const firstSteps = (departments: DepartmentId[]) => {
  if (hidden) return [];
  const steps = STEPS.filter(s => !s.dept || departments.includes(s.dept)).map(s => ({ title: s.title, why: s.why, screen: s.screen, label: s.label, done: s.done() }));
  return steps.every(s => s.done) ? [] : steps;
};
export const hideFirstSteps = () => { hidden = true; };

keep("firstSteps", { get hidden() { return hidden; }, set hidden(v) { hidden = v; } });

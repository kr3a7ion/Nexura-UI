// Role access: what Properties & Settings has changed about which departments and screens each role opens.
// suite/departments.ts holds the starting access and reads these changes, so the sidebar and the router move together (PRD A6).
// shortcut: kept in memory; the hotel server stores the changes and every device reads them at its next screen change.
import { keep } from "../saved";
import type { Role } from "../constants";

type Changes = { given: Set<string>; taken: Set<string>; hidden: Set<string> };
const CHANGES = new Map<Role, Changes>();
let version = 0;

const of = (role: Role) => {
  let c = CHANGES.get(role);
  if (!c) { c = { given: new Set(), taken: new Set(), hidden: new Set() }; CHANGES.set(role, c); }
  return c;
};

/** Plain names for each role, used on the settings screens. */
export const ROLE_NAMES: Record<Role, string> = {
  MGT: "Managers", FD: "Front desk", RSV: "Reservations", HK: "Housekeeping", MX: "Maintenance", RT: "Restaurant",
  FIN: "Finance", STH: "Store house", SEC: "Security", IT: "IT", FLT: "Fleet", DRV: "Drivers", HR: "HR",
};
export const ALL_ROLES = Object.keys(ROLE_NAMES) as Role[];

/** Did settings give this role a department it doesn't start with, or take one it does? null: no change. */
export const departmentChange = (role: Role, dept: string): boolean | null =>
  CHANGES.get(role)?.given.has(dept) ? true : CHANGES.get(role)?.taken.has(dept) ? false : null;
/** Screens switched off for a role inside departments it still opens. */
export const isScreenHidden = (role: Role, screen: string) => !!CHANGES.get(role)?.hidden.has(screen);

/** Low level: record a change. Use mock/settings.ts, which checks and logs it. */
export const recordDepartment = (role: Role, dept: string, on: boolean, startsWith: boolean) => {
  const c = of(role);
  c.given.delete(dept); c.taken.delete(dept);
  if (on && !startsWith) c.given.add(dept);
  if (!on && startsWith) c.taken.add(dept);
  version++;
};
export const recordScreen = (role: Role, screen: string, on: boolean) => {
  const c = of(role);
  if (on) c.hidden.delete(screen); else c.hidden.add(screen);
  version++;
};

/** Bumps on every change, so a screen that caches a role's menu knows to work it out again. */
export const accessVersion = () => version;
/** Back to the starting access (tests). */
export const resetRoleAccess = () => { CHANGES.clear(); version++; };

keep("roleAccess", { CHANGES });

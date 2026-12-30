// Properties & Settings: the one place the hotel's rules are changed. Each change is checked here, made in the module
// that owns the rule, and written to the change log with who, when, and the before and after.
// shortcut: kept in memory; the hotel server stores the rules and the log.
import { keep } from "../saved";
import { PROPERTY_PROFILE, type Role } from "../constants";
import { DEPARTMENTS, roleOpens, type DepartmentId } from "../suite/departments";
import { approverNames, approverRoles, setApproverNames, setApproverRoles } from "./approvals";
import { now, PRIORITIES, setTarget, type WOPriority } from "./maintenance";
import { EVENT_NAMES, recordRoute, route, type Level, type NoticeEvent, ROUTES } from "./notify";
import { isScreenHidden, recordDepartment, recordScreen, ROLE_NAMES } from "./roleAccess";

export type SettingArea = "Role access" | "Who is told" | "Deadlines" | "Approvers" | "Hotel details";
export type SettingChange = { at: Date; by: string; area: SettingArea; what: string; before: string; after: string };

let LOG: SettingChange[] = [];
const log = (c: Omit<SettingChange, "at">) => { LOG = [{ ...c, at: now() }, ...LOG]; };
/** Every change to the hotel's rules, newest first. */
export const settingsLog = () => LOG;
/** Empties the log (tests). */
export const resetSettingsLog = () => { LOG = []; };

/** Who may change the rules. Everyone else who opens Properties & Settings sees them read-only. */
export const canEditSettings = (role: Role) => role === "MGT";
/** The person making a change. Every change below is refused unless they may edit settings. */
export type Editor = { name: string; role: Role };
const NOT_ALLOWED = "Only managers can change the hotel's rules.";

const names = (roles: Role[]) => roles.length ? roles.map(r => ROLE_NAMES[r]).join(", ") : "nobody";
/** Minutes as people say them: "15 min", "4 h", "1 h 30 min". */
export const fmtMinutes = (min: number) => min < 60 ? `${min} min` : min % 60 === 0 ? `${min / 60} h` : `${Math.floor(min / 60)} h ${min % 60} min`;

// ── Role access
/** Give a role a department, or take it away. Managers always open every department. */
export const setRoleDepartment = (by: Editor, role: Role, dept: DepartmentId, on: boolean): string | null => {
  if (!canEditSettings(by.role)) return NOT_ALLOWED;
  if (role === "MGT") return "Managers always open every department.";
  const d = DEPARTMENTS.find(x => x.id === dept);
  if (!d) return "There is no such department.";
  if (roleOpens(role, d) === on) return null;
  recordDepartment(role, dept, on, d.roles.includes(role));
  log({ by: by.name, area: "Role access", what: `${ROLE_NAMES[role]}: ${d.name}`, before: on ? "Doesn't open it" : "Opens it", after: on ? "Opens it" : "Doesn't open it" });
  return null;
};

/** Switch one screen on or off for a role, inside a department it opens. */
export const setRoleScreen = (by: Editor, role: Role, screen: string, on: boolean): string | null => {
  if (!canEditSettings(by.role)) return NOT_ALLOWED;
  if (role === "MGT") return "Managers always open every screen.";
  const item = DEPARTMENTS.flatMap(d => d.screens.flatMap(g => g.items)).find(i => i.screen === screen);
  if (!item) return "There is no such screen.";
  if (isScreenHidden(role, screen) === !on) return null;
  recordScreen(role, screen, on);
  log({ by: by.name, area: "Role access", what: `${ROLE_NAMES[role]}: ${item.label}`, before: on ? "Off" : "On", after: on ? "On" : "Off" });
  return null;
};

// ── Who is told
/** Change how loudly an event is told and to which roles. An Urgent event that goes to roles can't be left with none. */
export const setEventRoute = (by: Editor, event: NoticeEvent, level: Level, roles: Role[]): string | null => {
  if (!canEditSettings(by.role)) return NOT_ALLOWED;
  const e = EVENT_NAMES[event];
  if (!e) return "There is no such event.";
  const startedWithRoles = ROUTES[event].roles.length > 0;
  if (level === "Urgent" && roles.length === 0 && (startedWithRoles || !e.people)) return `"${e.name}" is Urgent, so at least one role must hear it.`;
  const was = route(event);
  const same = was.level === level && was.roles.length === roles.length && roles.every(r => was.roles.includes(r));
  if (same) return null;
  recordRoute(event, { level, roles });
  log({ by: by.name, area: "Who is told", what: e.name, before: `${was.level}, ${names(was.roles)}`, after: `${level}, ${names(roles)}` });
  return null;
};

// ── Deadlines
/** Change a priority's respond and resolve times. Jobs already raised keep the deadlines they were given. */
export const setPriorityTargets = (by: Editor, p: WOPriority, respondMin: number, resolveMin: number): string | null => {
  if (!canEditSettings(by.role)) return NOT_ALLOWED;
  if (!Number.isInteger(respondMin) || !Number.isInteger(resolveMin) || respondMin <= 0 || resolveMin <= 0) return "Enter both times as whole minutes or hours, more than zero.";
  if (respondMin > resolveMin) return `${p}: the time to respond can't be longer than the time to fix.`;
  const was = { ...PRIORITIES[p] };
  if (was.respondMin === respondMin && was.resolveMin === resolveMin) return null;
  const refused = setTarget(p, respondMin, resolveMin);
  if (refused) return refused;
  log({ by: by.name, area: "Deadlines", what: `${p} · ${was.name}`, before: `Respond ${fmtMinutes(was.respondMin)}, fix ${fmtMinutes(was.resolveMin)}`, after: `Respond ${fmtMinutes(respondMin)}, fix ${fmtMinutes(resolveMin)}` });
  return null;
};

// ── Approvers
/** Set who approves a department's requests: roles, plus people named one by one. Managers always can, and so do
 *  people who approve by their post (Maintenance's head of department, Security's leads): those aren't changed here. */
export const setApprovers = (by: Editor, dept: string, roles: Role[], people: string[]): string | null => {
  if (!canEditSettings(by.role)) return NOT_ALLOWED;
  const show = () => `${names(approverRoles(dept))}${approverNames(dept).length ? `; ${approverNames(dept).join(", ")}` : ""}`;
  const before = show();
  setApproverRoles(dept, roles);
  setApproverNames(dept, people);
  const after = show();
  if (before !== after) log({ by: by.name, area: "Approvers", what: dept, before, after });
  return null;
};

// ── Hotel details
export type HotelDetails = Pick<typeof PROPERTY_PROFILE, "name" | "legalName" | "tin" | "address" | "city" | "phone" | "email" | "bankName" | "bankAccountName" | "bankAccountNo" | "checkInTime" | "checkOutTime" | "quietHours">;
const DETAIL_NAMES: Record<keyof HotelDetails, string> = {
  name: "Hotel name", legalName: "Legal name", tin: "Tax number (TIN)", address: "Address", city: "City", phone: "Phone", email: "Email",
  bankName: "Bank", bankAccountName: "Bank account name", bankAccountNo: "Bank account number",
  checkInTime: "Check-in time", checkOutTime: "Check-out time", quietHours: "Quiet hours",
};
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
/** The hotel's details as set now. */
export const hotelDetails = (): HotelDetails => {
  const p = PROPERTY_PROFILE;
  return { name: p.name, legalName: p.legalName, tin: p.tin, address: p.address, city: p.city, phone: p.phone, email: p.email, bankName: p.bankName, bankAccountName: p.bankAccountName, bankAccountNo: p.bankAccountNo, checkInTime: p.checkInTime, checkOutTime: p.checkOutTime, quietHours: p.quietHours };
};
/** Change the hotel's details. The name shows in the sidebar, on registration cards and printouts; the times on
 *  arrivals, stays and check-out. Each field that changes gets its own line in the change log. */
export const setHotelDetails = (by: Editor, input: HotelDetails): string | null => {
  if (!canEditSettings(by.role)) return NOT_ALLOWED;
  const d = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, String(v).trim()])) as HotelDetails;
  if (!d.name || !d.address || !d.city) return "Enter the hotel's name, address and city.";
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return "Enter the email as name@example.com, or leave it empty.";
  if (d.bankAccountNo && !/^\d{10}$/.test(d.bankAccountNo)) return "Enter the 10-digit bank account number, or leave it empty.";
  if (!TIME.test(d.checkInTime) || !TIME.test(d.checkOutTime)) return "Enter check-in and check-out as times, such as 14:00.";
  const [from, to] = d.quietHours.split("–");
  if (!TIME.test(from ?? "") || !TIME.test(to ?? "")) return "Enter quiet hours as two times, such as 22:00 to 07:00.";
  const was = hotelDetails();
  (Object.keys(DETAIL_NAMES) as (keyof HotelDetails)[]).forEach(k => {
    if (was[k] === d[k]) return;
    PROPERTY_PROFILE[k] = d[k];
    log({ by: by.name, area: "Hotel details", what: DETAIL_NAMES[k], before: was[k] || "empty", after: d[k] || "empty" });
  });
  return null;
};

keep("settings", { get LOG() { return LOG; }, set LOG(v) { LOG = v; } });

// Properties & Settings: the one place the hotel's rules are changed. Each change is checked here, made in the module
// that owns the rule, and written to the change log with who, when, and the before and after.
// shortcut: kept in memory; the hotel server stores the rules and the log.
import type { Role } from "../constants";
import { DEPARTMENTS, roleOpens, type DepartmentId } from "../suite/departments";
import { approverPeople, approverRoles, setApproverNames, setApproverRoles } from "./approvals";
import { now, PRIORITIES, setTarget, type WOPriority } from "./maintenance";
import { EVENT_NAMES, recordRoute, route, type Level, type NoticeEvent, ROUTES } from "./notify";
import { isScreenHidden, recordDepartment, recordScreen, ROLE_NAMES } from "./roleAccess";

export type SettingArea = "Role access" | "Who is told" | "Deadlines" | "Approvers";
export type SettingChange = { at: Date; by: string; area: SettingArea; what: string; before: string; after: string };

let LOG: SettingChange[] = [];
const log = (c: Omit<SettingChange, "at">) => { LOG = [{ ...c, at: now() }, ...LOG]; };
/** Every change to the hotel's rules, newest first. */
export const settingsLog = () => LOG;
/** Empties the log (tests). */
export const resetSettingsLog = () => { LOG = []; };

/** Who may change the rules. Everyone else who opens Properties & Settings sees them read-only. */
export const canEditSettings = (role: Role) => role === "MGT";

const names = (roles: Role[]) => roles.length ? roles.map(r => ROLE_NAMES[r]).join(", ") : "nobody";
const hours = (min: number) => min % 60 === 0 ? `${min / 60} h` : `${min} min`;

// ── Role access
/** Give a role a department, or take it away. Managers always open every department. */
export const setRoleDepartment = (by: string, role: Role, dept: DepartmentId, on: boolean): string | null => {
  if (role === "MGT") return "Managers always open every department.";
  const d = DEPARTMENTS.find(x => x.id === dept);
  if (!d) return "There is no such department.";
  if (roleOpens(role, d) === on) return null;
  recordDepartment(role, dept, on, d.roles.includes(role));
  log({ by, area: "Role access", what: `${ROLE_NAMES[role]}: ${d.name}`, before: on ? "Doesn't open it" : "Opens it", after: on ? "Opens it" : "Doesn't open it" });
  return null;
};

/** Switch one screen on or off for a role, inside a department it opens. */
export const setRoleScreen = (by: string, role: Role, screen: string, on: boolean): string | null => {
  if (role === "MGT") return "Managers always open every screen.";
  const item = DEPARTMENTS.flatMap(d => d.screens.flatMap(g => g.items)).find(i => i.screen === screen);
  if (!item) return "There is no such screen.";
  if (isScreenHidden(role, screen) === !on) return null;
  recordScreen(role, screen, on);
  log({ by, area: "Role access", what: `${ROLE_NAMES[role]}: ${item.label}`, before: on ? "Off" : "On", after: on ? "On" : "Off" });
  return null;
};

// ── Who is told
/** Change how loudly an event is told and to which roles. An Urgent event that goes to roles can't be left with none. */
export const setEventRoute = (by: string, event: NoticeEvent, level: Level, roles: Role[]): string | null => {
  const e = EVENT_NAMES[event];
  if (!e) return "There is no such event.";
  const startedWithRoles = ROUTES[event].roles.length > 0;
  if (level === "Urgent" && roles.length === 0 && (startedWithRoles || !e.people)) return `"${e.name}" is Urgent, so at least one role must hear it.`;
  const was = route(event);
  const same = was.level === level && was.roles.length === roles.length && roles.every(r => was.roles.includes(r));
  if (same) return null;
  recordRoute(event, { level, roles });
  log({ by, area: "Who is told", what: e.name, before: `${was.level}, ${names(was.roles)}`, after: `${level}, ${names(roles)}` });
  return null;
};

// ── Deadlines
/** Change a priority's respond and resolve times. Jobs already raised keep the deadlines they were given. */
export const setPriorityTargets = (by: string, p: WOPriority, respondMin: number, resolveMin: number): string | null => {
  const was = { ...PRIORITIES[p] };
  if (was.respondMin === respondMin && was.resolveMin === resolveMin) return null;
  const refused = setTarget(p, respondMin, resolveMin);
  if (refused) return refused;
  log({ by, area: "Deadlines", what: `${p} · ${was.name}`, before: `Respond ${hours(was.respondMin)}, fix ${hours(was.resolveMin)}`, after: `Respond ${hours(respondMin)}, fix ${hours(resolveMin)}` });
  return null;
};

// ── Approvers
/** Set who approves a department's requests: roles, plus named people. Managers always can. */
export const setApprovers = (by: string, dept: string, roles: Role[], people: string[]): string | null => {
  const before = `${names(approverRoles(dept))}${approverPeople(dept).length ? `; ${approverPeople(dept).join(", ")}` : ""}`;
  setApproverRoles(dept, roles);
  setApproverNames(dept, people);
  const after = `${names(approverRoles(dept))}${approverPeople(dept).length ? `; ${approverPeople(dept).join(", ")}` : ""}`;
  if (before !== after) log({ by, area: "Approvers", what: dept, before, after });
  return null;
};

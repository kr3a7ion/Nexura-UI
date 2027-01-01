import { DEPARTMENT_ACCENT } from "../tokens";
import { keep } from "../saved";
import type { ElementType } from "react";
import { Banknote, Bed, Building2, Car, ChartColumn, Key, MessageSquare, Package, Settings, Shield, Users, UtensilsCrossed, Wrench } from "lucide-react";
import type { Role, Screen } from "../constants";
import { departmentChange, isScreenHidden } from "../mock/roleAccess";
import { canChangeSetup } from "../mock/settingsLog";

export type DepartmentId =
  | "front-office"
  | "access-security"
  | "housekeeping"
  | "maintenance"
  | "restaurant-pos"
  | "finance"
  | "inventory"
  | "hr"
  | "communications"
  | "fleet"
  | "reports"
  | "it-system";

export type DepartmentScreen = { label: string; screen: Screen };
export type DepartmentGroup = {
  /** Only these roles see the group. Left out: everyone who opens the department. */
  roles?: Role[]; label: string; items: DepartmentScreen[] };
export type DepartmentFlowStep = { label: string; screen: Screen };

export type Department = {
  id: DepartmentId;
  name: string;
  icon: ElementType;
  accent: string;
  roles: Role[];
  home: `dept-${DepartmentId}`;
  screens: DepartmentGroup[];
  /** The steps of the department's main job, shown as a panel on its home (Maintenance, Security). */
  flow?: DepartmentFlowStep[];
  /** Screens opened from this department's Setup page, not from the menu. */
  inside?: Screen[];
  /** A shared tool every department uses (Communications), not a department: no store, no team, listed apart. */
  shared?: true;
};

const group = (label: string, items: Array<[string, Screen]>): DepartmentGroup => ({
  label,
  items: items.map(([itemLabel, screen]) => ({ label: itemLabel, screen })),
});

/** Every setup page. They all belong to IT & System; a department's manager also finds their own one in their menu. */
const SETUP_SCREENS: Screen[] = ["hotel-config", "print-templates", "print-settings", "tax-config", "settings-sync", "door-lock-settings", "security-posts", "security-company",
  "settings-roles", "settings-told", "settings-approvers", "settings-deadlines",
  "fo-setup", "hk-setup", "mx-setup", "rt-setup", "fin-setup", "sth-setup", "fleet-setup", "sec-setup"];

export const DEPARTMENTS: Department[] = [
  {
    id: "front-office", name: "Front Office", icon: Building2, accent: DEPARTMENT_ACCENT["front-office"],
    roles: ["MGT", "FD", "RSV"], home: "dept-front-office",
    screens: [
      group("Overview", [["Management Overview", "dashboard-mgmt"]]),
      group("Reservations", [["Reservation Grid", "reservation-grid"], ["New Reservation", "new-reservation"], ["Group Bookings", "group-bookings"], ["Waitlist", "waitlist"], ["Rate Management", "rate-management"], ["Reservation Lookup", "reservation-search"], ["Cancellation & Refund", "cancellation"], ["Room Types", "room-types"], ["Rate Calendar", "rate-calendar"], ["Availability Board", "availability-board"]]),
      group("Guest Journey", [["Check-In", "check-in"], ["Check-Out", "check-out"], ["In-House Guests", "in-house-guests"], ["Guest Requests", "guest-requests"], ["Do Not Disturb Log", "dnd-log"], ["Arrivals List", "arrivals"], ["Departures List", "departures"], ["Guest Profiles", "guest-profiles"], ["Room Assignment", "room-assignment"], ["Walk-In Registration", "walk-in"], ["Folio Management", "folio"], ["Fault Reports", "fault-reports"]]),
      { ...group("Room Keys", [["Guest Keys", "key-card"], ["Door Passcodes", "pin-management"], ["Key Log", "key-card-log"]]), roles: ["MGT", "FD"] },
      group("Shifts", [["Roster", "fo-roster"], ["Shift Handover", "fo-handover"]]), group("Configuration", [["Front Office Setup", "fo-setup"]]),
    ],
  },
  {
    id: "access-security", name: "Security", icon: Key, accent: DEPARTMENT_ACCENT["access-security"],
    roles: ["MGT", "IT", "SEC"], home: "dept-access-security", flow: [
      { label: "Check-in", screen: "check-in" },
      { label: "Encode key", screen: "key-card" },
      { label: "Generate PIN", screen: "pin-management" },
      { label: "Monitor", screen: "key-card-log" },
      { label: "Doors", screen: "room-access" },
    ],
    screens: [group("Today", [["Security Log", "security-log"]]), group("Gate", [["Gate", "gate"], ["Vehicle Log", "vehicle-log"]]), group("Guest Access", [["Guest Keys", "key-card"], ["Door Passcodes", "pin-management"], ["Key Log", "key-card-log"]]), group("Doors", [["Locks & Doors", "room-access"], ["Staff Keys", "staff-keys"], ["Door History", "door-history"]]), group("Team", [["Roster", "sec-roster"], ["Guards", "sec-guards"], ["Shift Handover", "sec-handover"], ["Store requests", "my-store-requests"]]), group("Configuration", [["Security Setup", "sec-setup"], ["Security Posts", "security-posts"], ["Who Provides Security", "security-company"], ["Door Lock Settings", "door-lock-settings"]])],
  },
  {
    id: "housekeeping", name: "Housekeeping", icon: Bed, accent: DEPARTMENT_ACCENT.housekeeping,
    roles: ["MGT", "HK"], home: "dept-housekeeping",
    screens: [group("Rooms", [["Housekeeping Board", "hk-board"], ["My Tasks", "hk-tasks"], ["Guest Requests", "guest-requests"], ["Schedule", "hk-schedule"], ["Inspection Log", "hk-inspection"], ["Fault Reports", "fault-reports"], ["Store requests", "my-store-requests"]]), group("Logs & Supplies", [["Lost & Found", "lost-found"], ["Linen & Supplies", "linen-supplies"], ["Do Not Disturb Log", "dnd-log"]]), group("Shifts", [["Roster", "hk-roster"], ["Shift Handover", "hk-handover"]]), group("Configuration", [["Housekeeping Setup", "hk-setup"]])],
  },
  {
    id: "maintenance", name: "Maintenance", icon: Wrench, accent: DEPARTMENT_ACCENT.maintenance,
    roles: ["MGT", "MX"], home: "dept-maintenance", flow: [
      { label: "Report", screen: "fault-reports" },
      { label: "Triage", screen: "fault-reports" },
      { label: "Assign", screen: "work-orders" },
      { label: "Fix", screen: "work-order-detail" },
      { label: "Verify", screen: "work-order-detail" },
      { label: "Close", screen: "work-orders" },
    ],
    screens: [group("Engineering", [["Fault Reports", "fault-reports"], ["Work Orders", "work-orders"], ["Asset Register", "asset-register"], ["Planned Work", "preventive-schedule"], ["Vendor Contacts", "vendor-contacts"], ["Permits to Work", "mx-permits"], ["Safety", "mx-safety"], ["Maintenance Store", "mx-stores"], ["Power & Diesel", "generator-diesel"], ["Store requests", "my-store-requests"]]), group("Shifts", [["Roster", "mx-roster"], ["Shift Handover", "mx-handover"]]), group("Configuration", [["Maintenance Setup", "mx-setup"]])],
  },
  {
    id: "restaurant-pos", name: "Restaurant & POS", icon: UtensilsCrossed, accent: DEPARTMENT_ACCENT["restaurant-pos"],
    roles: ["MGT", "RT"], home: "dept-restaurant-pos",
    screens: [group("Service", [["POS Terminal", "pos-terminal"], ["Kitchen Display", "kitchen-display"], ["Dining Reservations", "dining-reservations"], ["Room Service Orders", "room-service"], ["Store requests", "my-store-requests"]]), group("Management", [["Menu", "menu-management"], ["Room charges", "room-charges"], ["Takings", "cash-drawer"]]), group("Shifts", [["Roster", "rt-roster"], ["Shift Handover", "rt-handover"]]), group("Configuration", [["Restaurant Setup", "rt-setup"]])],
  },
  {
    id: "finance", name: "Finance", icon: Banknote, accent: DEPARTMENT_ACCENT.finance,
    roles: ["MGT", "FIN"], home: "dept-finance",
    screens: [group("Daily Control", [["Night audit", "night-audit"], ["Payments", "daily-summary"], ["City ledger", "city-ledger"], ["Folios", "finance-folio"], ["Invoice & Receipts", "invoices"], ["Credit Notes", "credit-notes"], ["Refunds and write-offs", "refund-processing"], ["Store requests", "my-store-requests"]]), group("Accounting", [["Tax Configuration", "tax-config"], ["Accounts Payable", "accounts-payable"], ["Accounting Export", "accounting-export"], ["Revenue Reports", "revenue-reports"]]), group("Shifts", [["Roster", "fin-roster"], ["Shift Handover", "fin-handover"]]), group("Configuration", [["Finance Setup", "fin-setup"]])],
  },
  {
    id: "inventory", name: "Store House", icon: Package, accent: DEPARTMENT_ACCENT.inventory,
    roles: ["MGT", "STH", "FIN"], home: "dept-inventory",
    screens: [group("Stock & Procurement", [["Requests", "store-requests"], ["Products", "products"], ["Suppliers", "suppliers"], ["Purchase Orders", "purchase-orders"], ["Stores", "inv-stores"], ["Power & Diesel", "generator-diesel"]]), group("Shifts", [["Roster", "sth-roster"], ["Shift Handover", "sth-handover"]]), group("Configuration", [["Store House Setup", "sth-setup"]])],
  },
  {
    id: "hr", name: "HR & Staff", icon: Users, accent: DEPARTMENT_ACCENT.hr,
    // Shift scheduler and Payroll stay off the menu until they run on the data (plan, decision 1). Role access lives in Setup.
    roles: ["MGT", "HR"], home: "dept-hr",
    screens: [group("People", [["Staff", "staff-directory"], ["Attendance", "attendance"], ["Staff accounts", "user-management"], ["Leave", "leave-management"], ["Department team", "department-levels"], ["Store requests", "my-store-requests"]])],
  },
  {
    id: "communications", name: "Communications", icon: MessageSquare, accent: DEPARTMENT_ACCENT.communications,
    // Not a department: the way every department talks to the others and to guest relations. Nobody runs it, so it has
    // no store, roster or setup. Complaints stay off the menu until they run on the data (plan, decision 1).
    roles: ["MGT", "FD", "HK", "MX", "FIN", "RT", "RSV", "IT", "DRV", "FLT", "SEC", "STH", "HR"], home: "dept-communications", shared: true,
    screens: [group("Talk", [["Inbox", "inbox"], ["Announcements", "announcements"]])],
  },
  {
    id: "fleet", name: "Fleet", icon: Car, accent: DEPARTMENT_ACCENT.fleet,
    // New trip, Trip detail, Driver roster, Driver access log and Fleet costing stay off the menu until they run on the data (plan).
    roles: ["MGT", "FLT", "DRV"], home: "dept-fleet",
    screens: [group("Fleet", [["Vehicle requests", "vehicle-requests"], ["Dispatch", "dispatch-board"], ["Trips", "fleet-trips"], ["Vehicles", "vehicle-register"], ["Fuel", "fuel-log"], ["Store requests", "my-store-requests"]]), group("Shifts", [["Roster", "fleet-roster"], ["Shift Handover", "fleet-handover"]]), group("Configuration", [["Fleet Setup", "fleet-setup"]])],
  },
  {
    id: "reports", name: "Reports & Insights", icon: ChartColumn, accent: DEPARTMENT_ACCENT.reports,
    roles: ["MGT", "FIN"], home: "dept-reports",
    screens: [group("Reports", [["Daily report", "rp-daily"], ["Occupancy", "rp-occupancy"], ["Revenue", "rp-revenue"], ["Departments", "rp-department"], ["Guests", "rp-guest"], ["Stock", "rp-inventory"], ["Staff", "rp-staff"], ["Store requests", "my-store-requests"]])],
  },
  {
    id: "it-system", name: "IT & System", icon: Shield, accent: DEPARTMENT_ACCENT["it-system"],
    roles: ["MGT", "IT"], home: "dept-it-system",
    inside: SETUP_SCREENS,
    screens: [group("Setup", [["Setup", "setup"]]), group("Administration", [["Staff accounts", "user-management"], ["Devices", "device-management"], ["Locks", "it-locks"], ["Server and backups", "backup-restore"], ["Schema & App Updates", "schema-update"], ["Activity log", "audit-log"], ["Error log", "error-log"], ["Store requests", "my-store-requests"]]), group("Branches", [["Branch overview", "branch-overview"], ["Branch comparison", "branch-comparison"], ["Head office sync", "sync-status"]])],
  },
];

// Departments every hotel runs; setup chooses the rest.
export const CORE_DEPARTMENTS: DepartmentId[] = ["communications", "hr", "reports", "it-system"];
/** The department a sign-in role works in, when it is one the hotel can leave off; undefined for managers and IT, who
 *  only help out in those, and for HR. */
export const departmentOfRole = (role: string) => ["MGT", "IT"].includes(role) ? undefined
  : DEPARTMENTS.find(d => !CORE_DEPARTMENTS.includes(d.id) && d.roles.includes(role as Role));
let chosen: Set<string> | null = null;
/** Set by first-run setup. Until then (the demo hotel) every department is on. */
export const setDepartmentsOn = (ids: string[]) => { chosen = new Set([...ids, ...CORE_DEPARTMENTS]); };
const isOn = (d: Department) => !chosen || chosen.has(d.id);

/** Screens on the account menu that anyone may open, though a department lists them too. */
const ANYONE = new Set(["my-store-requests", "department-levels", "vehicle-requests", "new-trip", "my-preferences"]);
/** Can this role reach the screen through one of its departments? A screen no department lists is open to all (PRD A6). */
/** Screens taken off a department's menu until they run on the data: still that department's, never open to all. */
const PARKED: Record<string, DepartmentId> = {
  "complaint-management": "communications", "complaint-dashboard": "communications", "internal-chat": "communications",
  "shift-scheduler": "hr", "payroll": "hr",
  "system-health": "it-system",
  "driver-roster": "fleet", "driver-access-log": "fleet", "fleet-costing": "fleet",
};
/** Departments in use at this hotel (setup can switch some off). */
export const departmentsOn = () => DEPARTMENTS.filter(d => isOn(d));
export const roleReaches = (role: Role, screen: string) => {
  if (role === "MGT") return true;
  // A screen switched off for the role is refused even if anyone may usually open it.
  if (isScreenHidden(role, screen)) return false;
  if (ANYONE.has(screen)) return true;
  const listed = (d: Department) => PARKED[screen] === d.id || holdsScreen(d, screen);
  // Take Setup from a role and every page inside it goes too.
  const setupTaken = isScreenHidden(role, "setup") && SETUP_SCREENS.includes(screen as Screen) && canChangeSetup(role);
  return !DEPARTMENTS.some(listed) || (!setupTaken && departmentsForRole(role).some(listed));
};
/** Does the role open this department? Starts from the department's roles; Setup can give or take it. Managers open every one. */
export const roleOpens = (role: Role, d: Department) => {
  if (role === "MGT") return true;
  return departmentChange(role, d.id) ?? d.roles.includes(role);
};
/** The departments a role opens, with any screens settings switched off for it left out of the menu. */
export const departmentsForRole = (role: Role): Department[] =>
  DEPARTMENTS.filter(d => isOn(d) && roleOpens(role, d)).map(d => ({
    ...d,
    // IT and managers find every setup page under Setup, so the departments' own menus don't repeat them.
    screens: d.screens.filter(g => !g.roles || g.roles.includes(role))
      .map(g => ({ ...g, items: g.items.filter(i => !(role !== "MGT" && isScreenHidden(role, i.screen)) && !(canChangeSetup(role) && SETUP_SCREENS.includes(i.screen))) }))
      .filter(g => g.items.length > 0),
  }));
/** Does the department hold this screen: its home, its menu, or a page inside its Setup? */
export const holdsScreen = (d: Department, screen: string) =>
  d.home === screen || !!d.inside?.includes(screen as Screen) || d.screens.some(g => g.items.some(i => i.screen === screen));

keep("departments", { get chosen() { return chosen; }, set chosen(v) { chosen = v; } });

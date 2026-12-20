import type { ElementType } from "react";
import { Banknote, Bed, Building2, Car, ChartColumn, Key, MessageSquare, Package, Settings, Shield, Users, UtensilsCrossed, Wrench } from "lucide-react";
import type { Role, Screen } from "../constants";
import { departmentChange, isScreenHidden } from "../mock/roleAccess";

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
  | "it-system"
  | "properties-settings";

export type DepartmentScreen = { label: string; screen: Screen };
export type DepartmentGroup = { label: string; items: DepartmentScreen[] };
export type DepartmentFlowStep = { label: string; screen: Screen };

export type Department = {
  id: DepartmentId;
  name: string;
  icon: ElementType;
  accent: string;
  roles: Role[];
  home: `dept-${DepartmentId}`;
  screens: DepartmentGroup[];
  flow: DepartmentFlowStep[];
};

const group = (label: string, items: Array<[string, Screen]>): DepartmentGroup => ({
  label,
  items: items.map(([itemLabel, screen]) => ({ label: itemLabel, screen })),
});

export const DEPARTMENTS: Department[] = [
  {
    id: "front-office", name: "Front Office", icon: Building2, accent: "#0F8F83",
    roles: ["MGT", "FD", "RSV"], home: "dept-front-office", flow: [
      { label: "Reserve", screen: "new-reservation" },
      { label: "Assign room", screen: "room-assignment" },
      { label: "Check-in", screen: "check-in" },
      { label: "Folio", screen: "folio" },
      { label: "Check-out", screen: "check-out" },
    ],
    screens: [
      group("Overview", [["Management Overview", "dashboard-mgmt"]]),
      group("Reservations", [["Reservation Grid", "reservation-grid"], ["New Reservation", "new-reservation"], ["Group Bookings", "group-bookings"], ["Waitlist", "waitlist"], ["Rate Management", "rate-management"], ["Reservation Lookup", "reservation-search"], ["Cancellation & Refund", "cancellation"], ["Room Types", "room-types"], ["Rate Calendar", "rate-calendar"], ["Availability Board", "availability-board"]]),
      group("Guest Journey", [["Check-In", "check-in"], ["Check-Out", "check-out"], ["In-House Guests", "in-house-guests"], ["Arrivals List", "arrivals"], ["Departures List", "departures"], ["Guest Profiles", "guest-profiles"], ["Room Assignment", "room-assignment"], ["Walk-In Registration", "walk-in"], ["Folio Management", "folio"], ["Fault Reports", "fault-reports"]]),
      group("Shifts", [["Roster", "fo-roster"], ["Shift Handover", "fo-handover"]]), group("Configuration", [["Front Office Setup", "fo-setup"]]),
    ],
  },
  {
    id: "access-security", name: "Access & Security", icon: Key, accent: "#4F46E5",
    roles: ["MGT", "FD", "IT", "SEC"], home: "dept-access-security", flow: [
      { label: "Check-in", screen: "check-in" },
      { label: "Encode key", screen: "key-card" },
      { label: "Generate PIN", screen: "pin-management" },
      { label: "Monitor", screen: "key-card-log" },
      { label: "Doors", screen: "room-access" },
    ],
    screens: [group("Guest Access", [["Guest Keys", "key-card"], ["Door Passcodes", "pin-management"], ["Key Log", "key-card-log"], ["Store requests", "my-store-requests"]]), group("Doors", [["Locks & Doors", "room-access"], ["Staff Keys", "staff-keys"], ["Door History", "door-history"]]), group("Shifts", [["Roster", "sec-roster"], ["Shift Handover", "sec-handover"]]), group("Configuration", [["Access & Security Setup", "sec-setup"], ["Door Lock Settings", "door-lock-settings"]])],
  },
  {
    id: "housekeeping", name: "Housekeeping", icon: Bed, accent: "#7C3AED",
    roles: ["MGT", "HK"], home: "dept-housekeeping", flow: [
      { label: "Dirty", screen: "hk-board" },
      { label: "Assigned", screen: "hk-tasks" },
      { label: "Cleaning", screen: "hk-tasks" },
      { label: "Inspect", screen: "hk-inspection" },
      { label: "Ready", screen: "hk-board" },
    ],
    screens: [group("Rooms", [["Housekeeping Board", "hk-board"], ["My Tasks", "hk-tasks"], ["Schedule", "hk-schedule"], ["Inspection Log", "hk-inspection"], ["Fault Reports", "fault-reports"], ["Store requests", "my-store-requests"]]), group("Logs & Supplies", [["Lost & Found", "lost-found"], ["Linen & Supplies", "linen-supplies"], ["Do Not Disturb Log", "dnd-log"]]), group("Shifts", [["Roster", "hk-roster"], ["Shift Handover", "hk-handover"]]), group("Configuration", [["Housekeeping Setup", "hk-setup"]])],
  },
  {
    id: "maintenance", name: "Maintenance", icon: Wrench, accent: "#EA580C",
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
    id: "restaurant-pos", name: "Restaurant & POS", icon: UtensilsCrossed, accent: "#C2410C",
    roles: ["MGT", "RT"], home: "dept-restaurant-pos", flow: [
      { label: "Seat", screen: "pos-terminal" },
      { label: "Order", screen: "pos-terminal" },
      { label: "Kitchen", screen: "kitchen-display" },
      { label: "Serve", screen: "room-service" },
      { label: "Pay or charge to room", screen: "room-charges" },
    ],
    screens: [group("Service", [["POS Terminal", "pos-terminal"], ["Kitchen Display", "kitchen-display"], ["Dining Reservations", "dining-reservations"], ["Room Service Orders", "room-service"], ["Store requests", "my-store-requests"]]), group("Management", [["Menu", "menu-management"], ["Room charges", "room-charges"], ["Takings", "cash-drawer"]]), group("Shifts", [["Roster", "rt-roster"], ["Shift Handover", "rt-handover"]]), group("Configuration", [["Restaurant Setup", "rt-setup"]])],
  },
  {
    id: "finance", name: "Finance", icon: Banknote, accent: "#047857",
    roles: ["MGT", "FIN"], home: "dept-finance", flow: [
      { label: "Post charges", screen: "folio" },
      { label: "Settle folio", screen: "finance-folio" },
      { label: "Night audit", screen: "night-audit" },
      { label: "Payments", screen: "daily-summary" },
      { label: "Accounting export", screen: "accounting-export" },
    ],
    screens: [group("Daily Control", [["Night audit", "night-audit"], ["Payments", "daily-summary"], ["City ledger", "city-ledger"], ["Folios", "finance-folio"], ["Invoice & Receipts", "invoices"], ["Credit Notes", "credit-notes"], ["Refunds and write-offs", "refund-processing"], ["Store requests", "my-store-requests"]]), group("Accounting", [["Tax Configuration", "tax-config"], ["Accounts Payable", "accounts-payable"], ["Accounting Export", "accounting-export"], ["Revenue Reports", "revenue-reports"]]), group("Shifts", [["Roster", "fin-roster"], ["Shift Handover", "fin-handover"]]), group("Configuration", [["Finance Setup", "fin-setup"]])],
  },
  {
    id: "inventory", name: "Store House", icon: Package, accent: "#B45309",
    roles: ["MGT", "STH", "FIN"], home: "dept-inventory", flow: [
      { label: "Low stock", screen: "products" },
      { label: "Purchase order", screen: "purchase-orders" },
      { label: "Receive", screen: "purchase-orders" },
      { label: "Stock in", screen: "inv-stores" },
      { label: "Issue to department", screen: "store-requests" },
    ],
    screens: [group("Stock & Procurement", [["Requests", "store-requests"], ["Products", "products"], ["Suppliers", "suppliers"], ["Purchase Orders", "purchase-orders"], ["Stores", "inv-stores"], ["Power & Diesel", "generator-diesel"]]), group("Shifts", [["Roster", "sth-roster"], ["Shift Handover", "sth-handover"]]), group("Configuration", [["Store House Setup", "sth-setup"]])],
  },
  {
    id: "hr", name: "HR & Staff", icon: Users, accent: "#BE185D",
    // Shift scheduler and Payroll stay off the menu until they run on the data (plan, decision 1). Role access lives in Properties & Settings.
    roles: ["MGT"], home: "dept-hr", flow: [],
    screens: [group("People", [["Staff", "staff-directory"], ["Attendance", "attendance"], ["Staff accounts", "user-management"], ["Leave", "leave-management"], ["Department team", "department-levels"], ["Store requests", "my-store-requests"]])],
  },
  {
    id: "communications", name: "Communications", icon: MessageSquare, accent: "#2563EB",
    // Guest messaging, Complaints stay off the menu until they run on the data (plan, decision 1).
    roles: ["MGT", "FD", "HK", "MX", "FIN", "RT", "RSV", "IT", "DRV", "FLT", "SEC", "STH"], home: "dept-communications", flow: [],
    screens: [group("Talk", [["Inbox", "inbox"], ["Announcements", "announcements"], ["Store requests", "my-store-requests"]])],
  },
  {
    id: "fleet", name: "Fleet", icon: Car, accent: "#0E7490",
    // New trip, Trip detail, Driver roster, Driver access log and Fleet costing stay off the menu until they run on the data (plan).
    roles: ["MGT", "FLT", "DRV"], home: "dept-fleet", flow: [],
    screens: [group("Fleet", [["Vehicle requests", "vehicle-requests"], ["Dispatch", "dispatch-board"], ["Trips", "fleet-trips"], ["Vehicles", "vehicle-register"], ["Fuel", "fuel-log"], ["Store requests", "my-store-requests"]]), group("Shifts", [["Roster", "fleet-roster"], ["Shift Handover", "fleet-handover"]]), group("Configuration", [["Fleet Setup", "fleet-setup"]])],
  },
  {
    id: "reports", name: "Reports & Insights", icon: ChartColumn, accent: "#6D28D9",
    roles: ["MGT", "FIN"], home: "dept-reports", flow: [],
    screens: [group("Reports", [["Daily report", "rp-daily"], ["Occupancy", "rp-occupancy"], ["Revenue", "rp-revenue"], ["Departments", "rp-department"], ["Guests", "rp-guest"], ["Stock", "rp-inventory"], ["Staff", "rp-staff"], ["Store requests", "my-store-requests"]])],
  },
  {
    id: "it-system", name: "IT & System", icon: Shield, accent: "#334155",
    roles: ["MGT", "IT"], home: "dept-it-system", flow: [],
    screens: [group("Administration", [["Staff accounts", "user-management"], ["Devices", "device-management"], ["Locks", "it-locks"], ["Server and backups", "backup-restore"], ["Schema & App Updates", "schema-update"], ["Activity log", "audit-log"], ["Error log", "error-log"], ["Store requests", "my-store-requests"]])],
  },
  {
    id: "properties-settings", name: "Properties & Settings", icon: Settings, accent: "#475569",
    roles: ["MGT", "IT"], home: "dept-properties-settings", flow: [],
    screens: [group("Rules", [["Role access", "settings-roles"], ["Who is told", "settings-told"], ["Approvers", "settings-approvers"], ["Deadlines", "settings-deadlines"]]), group("Multi-Branch", [["Branch Overview", "branch-overview"], ["Branch Comparison", "branch-comparison"], ["Central Sync Status", "sync-status"], ["Store requests", "my-store-requests"]]), group("Configuration", [["Hotel Configuration", "hotel-config"], ["Sync Settings", "settings-sync"], ["Print Settings", "print-settings"], ["Print Templates", "print-templates" as Screen], ["My Preferences", "my-preferences"]])],
  },
];

// Departments every hotel runs; setup chooses the rest.
export const CORE_DEPARTMENTS: DepartmentId[] = ["hr", "reports", "it-system", "properties-settings"];
let chosen: Set<string> | null = null;
/** Set by first-run setup. Until then (the demo hotel) every department is on. */
export const setDepartmentsOn = (ids: string[]) => { chosen = new Set([...ids, ...CORE_DEPARTMENTS]); };
const isOn = (d: Department) => !chosen || chosen.has(d.id);

/** Screens on the account menu that anyone may open, though a department lists them too. */
const ANYONE = new Set(["my-store-requests", "department-levels", "vehicle-requests", "new-trip", "my-preferences"]);
/** Can this role reach the screen through one of its departments? A screen no department lists is open to all (PRD A6). */
/** Screens taken off a department's menu until they run on the data: still that department's, never open to all. */
const PARKED: Record<string, DepartmentId> = {
  "guest-messaging": "communications", "complaint-management": "communications", "complaint-dashboard": "communications", "internal-chat": "communications",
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
  const listed = (d: Department) => d.home === screen || PARKED[screen] === d.id || d.screens.some(g => g.items.some(i => i.screen === screen));
  return !DEPARTMENTS.some(listed) || departmentsForRole(role).some(listed);
};
/** Does the role open this department? Starts from the department's roles; Properties & Settings can give or take it. Managers open every one. */
export const roleOpens = (role: Role, d: Department) => {
  if (role === "MGT") return true;
  return departmentChange(role, d.id) ?? d.roles.includes(role);
};
/** The departments a role opens, with any screens settings switched off for it left out of the menu. */
export const departmentsForRole = (role: Role): Department[] =>
  DEPARTMENTS.filter(d => isOn(d) && roleOpens(role, d)).map(d => role === "MGT" ? d : {
    ...d,
    screens: d.screens.map(g => ({ ...g, items: g.items.filter(i => !isScreenHidden(role, i.screen)) })).filter(g => g.items.length > 0),
  });

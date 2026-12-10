import type { ElementType } from "react";
import {
  Bed, Buildings, ChartBar, Chat, CurrencyDollar, ForkKnife, GearSix, Key,
  Package, Shield, Users, Wrench, Car,
} from "@phosphor-icons/react";
import type { Role, Screen } from "../constants";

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
    id: "front-office", name: "Front Office", icon: Buildings, accent: "#0F8F83",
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
    screens: [group("Guest Access", [["Guest Keys", "key-card"], ["Door Passcodes", "pin-management"], ["Key Log", "key-card-log"], ["Store requests", "my-store-requests"]]), group("Doors", [["Locks & Doors", "room-access"], ["Staff Keys", "staff-keys"], ["Door History", "door-history"]]), group("Configuration", [["Door Lock Settings", "door-lock-settings"]])],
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
    screens: [group("Rooms", [["Housekeeping Board", "hk-board"], ["My Tasks", "hk-tasks"], ["Schedule", "hk-schedule"], ["Inspection Log", "hk-inspection"], ["Fault Reports", "fault-reports"], ["Store requests", "my-store-requests"]]), group("Logs & Supplies", [["Lost & Found", "lost-found"], ["Linen & Supplies", "linen-supplies"], ["Do Not Disturb Log", "dnd-log"]])],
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
    screens: [group("Engineering", [["Fault Reports", "fault-reports"], ["Work Orders", "work-orders"], ["Asset Register", "asset-register"], ["Planned Work", "preventive-schedule"], ["Vendor Contacts", "vendor-contacts"], ["Roster", "mx-roster"], ["Shift Handover", "mx-handover"], ["Permits to Work", "mx-permits"], ["Safety", "mx-safety"], ["Maintenance Store", "mx-stores"], ["Power & Diesel", "generator-diesel"], ["Store requests", "my-store-requests"]]), group("Configuration", [["Maintenance Setup", "mx-setup"]])],
  },
  {
    id: "restaurant-pos", name: "Restaurant & POS", icon: ForkKnife, accent: "#C2410C",
    roles: ["MGT", "RT"], home: "dept-restaurant-pos", flow: [
      { label: "Seat", screen: "pos-terminal" },
      { label: "Order", screen: "pos-terminal" },
      { label: "Kitchen", screen: "kitchen-display" },
      { label: "Serve", screen: "room-service" },
      { label: "Pay or charge to room", screen: "room-charges" },
    ],
    screens: [group("Service", [["POS Terminal", "pos-terminal"], ["Kitchen Display", "kitchen-display"], ["Dining Reservations", "dining-reservations"], ["Room Service Orders", "room-service"], ["Store requests", "my-store-requests"]]), group("Management", [["Menu", "menu-management"], ["Room charges", "room-charges"], ["Takings", "cash-drawer"]])],
  },
  {
    id: "finance", name: "Finance", icon: CurrencyDollar, accent: "#047857",
    roles: ["MGT", "FIN"], home: "dept-finance", flow: [
      { label: "Post charges", screen: "folio" },
      { label: "Settle folio", screen: "finance-folio" },
      { label: "Night audit", screen: "night-audit" },
      { label: "Payments", screen: "daily-summary" },
      { label: "Accounting export", screen: "accounting-export" },
    ],
    screens: [group("Daily Control", [["Night audit", "night-audit"], ["Payments", "daily-summary"], ["City ledger", "city-ledger"], ["Folios", "finance-folio"], ["Invoice & Receipts", "invoices"], ["Credit Notes", "credit-notes"], ["Refunds and write-offs", "refund-processing"], ["Store requests", "my-store-requests"]]), group("Accounting", [["Tax Configuration", "tax-config"], ["Accounts Payable", "accounts-payable"], ["Accounting Export", "accounting-export"], ["Revenue Reports", "revenue-reports"]])],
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
    screens: [group("Stock & Procurement", [["Requests", "store-requests"], ["Products", "products"], ["Suppliers", "suppliers"], ["Purchase Orders", "purchase-orders"], ["Stores", "inv-stores"], ["Power & Diesel", "generator-diesel"]])],
  },
  {
    id: "hr", name: "HR & Staff", icon: Users, accent: "#BE185D",
    // Shift scheduler, Payroll and Roles & Permissions stay off the menu until they run on the data (plan, decision 1).
    roles: ["MGT"], home: "dept-hr", flow: [],
    screens: [group("People", [["Staff", "staff-directory"], ["Attendance", "attendance"], ["Staff accounts", "user-management"], ["Leave", "leave-management"], ["Department team", "department-levels"], ["Store requests", "my-store-requests"]])],
  },
  {
    id: "communications", name: "Communications", icon: Chat, accent: "#2563EB",
    // Guest messaging, Complaints and Front Office's handover stay off the menu until they run on the data (plan, decision 1).
    roles: ["MGT", "FD", "HK", "MX", "FIN", "RT", "RSV", "IT", "DRV", "FLT", "SEC", "STH"], home: "dept-communications", flow: [],
    screens: [group("Talk", [["Inbox", "inbox"], ["Announcements", "announcements"], ["Store requests", "my-store-requests"]])],
  },
  {
    id: "fleet", name: "Fleet", icon: Car, accent: "#0E7490",
    roles: ["MGT", "FLT", "DRV"], home: "dept-fleet", flow: [
      { label: "Request", screen: "new-trip" },
      { label: "Dispatch", screen: "dispatch-board" },
      { label: "Odometer start", screen: "trip-detail" },
      { label: "Complete", screen: "trip-detail" },
      { label: "Cost", screen: "fleet-costing" },
    ],
    screens: [group("Dispatch", [["Vehicle Requests", "vehicle-requests"], ["Dispatch Board", "dispatch-board"], ["New Trip Request", "new-trip"], ["Trip Detail", "trip-detail"], ["Driver Roster", "driver-roster"], ["Driver Access Log", "driver-access-log"], ["Store requests", "my-store-requests"]]), group("Assets & Cost", [["Fleet Costing", "fleet-costing"], ["Vehicle Register", "vehicle-register"], ["Fuel Log", "fuel-log"]])],
  },
  {
    id: "reports", name: "Reports & Insights", icon: ChartBar, accent: "#6D28D9",
    roles: ["MGT", "FIN"], home: "dept-reports", flow: [],
    screens: [group("Hotel Intelligence", [["Occupancy Reports", "rp-occupancy"], ["Revenue Reports", "rp-revenue"], ["Department Reports", "rp-department"], ["Guest Analytics", "rp-guest"], ["Inventory Reports", "rp-inventory"], ["Staff Reports", "rp-staff"], ["Store requests", "my-store-requests"]])],
  },
  {
    id: "it-system", name: "IT & System", icon: Shield, accent: "#334155",
    roles: ["MGT", "IT"], home: "dept-it-system", flow: [],
    screens: [group("Administration", [["Staff accounts", "user-management"], ["System Health", "system-health"], ["Schema & App Updates", "schema-update"], ["Device Management", "device-management"], ["Backup & Restore", "backup-restore"], ["Audit Log", "audit-log"], ["Error Log", "error-log"], ["Store requests", "my-store-requests"]])],
  },
  {
    id: "properties-settings", name: "Properties & Settings", icon: GearSix, accent: "#475569",
    roles: ["MGT", "IT"], home: "dept-properties-settings", flow: [],
    screens: [group("Multi-Branch", [["Branch Overview", "branch-overview"], ["Branch Comparison", "branch-comparison"], ["Central Sync Status", "sync-status"], ["Store requests", "my-store-requests"]]), group("Configuration", [["Hotel Configuration", "hotel-config"], ["Sync Settings", "settings-sync"], ["Print Settings", "print-settings"], ["Print Templates", "print-templates" as Screen], ["My Preferences", "my-preferences"]])],
  },
];

// Departments every hotel runs; setup chooses the rest.
export const CORE_DEPARTMENTS: DepartmentId[] = ["hr", "reports", "it-system", "properties-settings"];
let chosen: Set<string> | null = null;
/** Set by first-run setup. Until then (the demo hotel) every department is on. */
export const setDepartmentsOn = (ids: string[]) => { chosen = new Set([...ids, ...CORE_DEPARTMENTS]); };
const isOn = (d: Department) => !chosen || chosen.has(d.id);

/** Screens on the account menu that anyone may open, though a department lists them too. */
const ANYONE = new Set(["my-store-requests", "department-levels", "vehicle-requests", "my-preferences"]);
/** Can this role reach the screen through one of its departments? A screen no department lists is open to all (PRD A6). */
/** Screens taken off a department's menu until they run on the data: still that department's, never open to all. */
const PARKED: Record<string, DepartmentId> = {
  "guest-messaging": "communications", "complaint-management": "communications", "complaint-dashboard": "communications", "shift-handover": "communications", "internal-chat": "communications",
  "shift-scheduler": "hr", "payroll": "hr", "roles-permissions": "hr",
};
/** Departments in use at this hotel (setup can switch some off). */
export const departmentsOn = () => DEPARTMENTS.filter(d => isOn(d));
export const roleReaches = (role: Role, screen: string) => {
  if (role === "MGT" || ANYONE.has(screen)) return true;
  const listed = (d: Department) => d.home === screen || PARKED[screen] === d.id || d.screens.some(g => g.items.some(i => i.screen === screen));
  return !DEPARTMENTS.some(listed) || departmentsForRole(role).some(listed);
};
export const departmentsForRole = (role: Role) =>
  DEPARTMENTS.filter(department => isOn(department) && (role === "MGT" || department.roles.includes(role)));

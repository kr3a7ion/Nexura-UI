// Shared types, design tokens, color maps, helpers, and all data.
// Imported by Screens.tsx and App.tsx. No circular dependencies.
import { AMBER, BRAND_COLOR, DANGER, INK, STATUS, SURFACE, TONE } from "./tokens";
import { keep, savedNewHotel } from "./saved";

// ─── Types ──────────────────────────────────────────────────────────────────
export type Role = "MGT" | "FD" | "HK" | "MX" | "FIN" | "RT" | "RSV" | "IT" | "DRV" | "FLT" | "SEC" | "STH" | "HR";
export type ToastType = "success" | "error" | "info" | "warning";
export interface Toast { id: string; type: ToastType; title: string; body?: string; }
export type AddToast = (t: Omit<Toast, "id">) => void;
export type Screen =
  | "dashboard-mgmt"
  | "reservation-grid" | "new-reservation" | "reservation-search" | "waitlist" | "rate-management" | "group-bookings" | "cancellation"
  | "room-types" | "rate-calendar" | "availability-board"
  | "check-in" | "check-out" | "in-house-guests" | "arrivals" | "departures" | "guest-profiles" | "room-assignment" | "walk-in" | "folio" | "key-card" | "room-access" | "key-card-log" | "pin-management" | "department-levels" | "door-history" | "staff-keys" | "vehicle-requests"
  | "gate" | "vehicle-log" | "security-log" | "security-posts" | "security-company" | "sec-guards"
  | "hk-board" | "hk-tasks" | "hk-schedule" | "hk-inspection" | "lost-found" | "linen-supplies" | "dnd-log"
  | "work-orders" | "fault-reports" | "mx-roster" | "mx-handover" | "mx-permits" | "mx-safety" | "mx-stores" | "inv-stores" | "store-requests" | "my-store-requests" | "city-ledger" | "mx-setup" | "asset-register" | "preventive-schedule" | "vendor-contacts" | "work-order-detail"
  | "pos-terminal" | "kitchen-display" | "menu-management" | "dining-reservations" | "room-service" | "room-charges" | "cash-drawer"
  | "internal-chat" | "inbox" | "guest-requests" | "announcements"
  | "night-audit" | "tax-config" | "refund-processing" | "folio-void"
  | "finance-folio" | "invoices" | "credit-notes" | "daily-summary" | "accounts-payable" | "revenue-reports" | "accounting-export"
  | "products" | "suppliers" | "purchase-orders"
  | "staff-directory" | "attendance" | "shift-scheduler" | "payroll" | "staff-profile"
  | "branch-overview" | "branch-comparison" | "sync-status"
  | "rp-daily" | "rp-occupancy" | "rp-revenue" | "rp-department" | "rp-guest" | "rp-inventory" | "rp-staff"
  | "settings-roles" | "settings-told" | "settings-deadlines" | "settings-approvers"
  | "user-management" | "it-locks" | "system-health" | "device-management" | "backup-restore" | "audit-log" | "schema-update" | "error-log"
  | "setup" | "hotel-config" | "print-templates" | "settings-sync" | "my-preferences" | "door-lock-settings" | "print-settings"
  | "reservation-detail" | "staff-profile-detail" | "leave-management"
  | "complaint-management" | "complaint-dashboard"
  | "dispatch-board" | "new-trip" | "driver-roster" | "fleet-costing" | "driver-access-log"
  | "vehicle-register" | "fleet-trips" | "fuel-log" | "generator-diesel"
  // Each shift-running department's Roster, Shift Handover and Setup (mock/teams.ts): fo-roster, sec-handover, ...
  | `${"fo" | "hk" | "rt" | "sec" | "sth" | "fin" | "fleet"}-${"roster" | "handover" | "setup"}`;

// ─── Design Tokens ───────────────────────────────────────────────────────────
// Numbers and codes use the body font; a code font made every amount look heavy.
export const mono = "'Inter', system-ui, sans-serif";
export const sans = "'Inter', system-ui, sans-serif";
export const display = "'Plus Jakarta Sans', system-ui, sans-serif";
// The colours older screens use by a short name. Each is a token (tokens.ts); new code uses the tokens directly.
export const PRIMARY = SURFACE.sidebar;
export const BLUE = BRAND_COLOR.solid;
export const BLUE_INK = TONE.info.ink;
export const ORANGE = STATUS.dirty.ink;
export const SUCCESS = TONE.success.ink;
export const WARNING = AMBER;
export const WARNING_INK = TONE.warning.ink;
export const ERROR = DANGER.solid;
export const BORDER = SURFACE.line;
export const TEXT = INK.primary;
export const MUTED = INK.secondary;
export const SUBTLE = INK.caption;
export const BG = SURFACE.canvas;

// The hotel's details. First-run setup writes them; Setup, Hotel Configuration, changes them.
export const PROPERTY_PROFILE = {
  name: "Grand Palms Hotel",
  legalName: "Grand Palms Hospitality Ltd",
  tin: "12345678-0001",
  city: "Abuja",
  address: "Plot 14, Wuse 2, Abuja",
  phone: "+234 803 123 4567",
  email: "info@grandpalms.ng",
  // Where guests and companies pay by transfer; printed on bills that still have a balance.
  bankName: "Access Bank",
  bankAccountName: "Grand Palms Hospitality Ltd",
  bankAccountNo: "0123456789",
  quietHours: "22:00–07:00",
  checkInTime: "14:00",
  checkOutTime: "11:00",
};
export const propertyLabel = () => `${PROPERTY_PROFILE.name}, ${PROPERTY_PROFILE.city}`;

// ─── Color Maps ──────────────────────────────────────────────────────────────
export const hkC: Record<string, { bg: string; text: string }> = {
  Dirty: { bg: TONE.warning.bg, text: TONE.warning.ink }, "In Progress": { bg: TONE.info.bg, text: TONE.info.ink },
  Clean: { bg: TONE.success.bg, text: TONE.success.ink }, Inspected: { bg: TONE.success.bg, text: TONE.success.ink },
  DND: { bg: TONE.neutral.bg, text: INK.secondary }, Occupied: { bg: TONE.info.bg, text: TONE.info.ink }, Maintenance: { bg: TONE.danger.bg, text: TONE.danger.ink },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
export const uid = () => Math.random().toString(36).slice(2);
// Design review: add ?state=loading|error|empty|offline to the address to see a screen in that state.
export const DEMO_STATE = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("state");
// A hotel with no guests, jobs or notices yet: ?state=empty, or #fresh (a new hotel server, before first-run setup), or a new hotel saved in this browser.
export const EMPTY_HOTEL = DEMO_STATE === "empty" || (typeof window !== "undefined" && window.location.hash === "#fresh") || savedNewHotel();

/** Demo records for the sample hotel only: a new hotel starts with an empty list (or an empty lookup) instead. */
export const sample = <T extends object>(records: T): T => EMPTY_HOTEL ? (Array.isArray(records) ? [] : {}) as T : records;

// Mock "today" for every screen until the hotel server supplies the business date.
export const BUSINESS_DATE = new Date(2026, 5, 24);
// One date format everywhere: "24 Jun 2026". Accepts a Date or an ISO "2026-06-24" string.
export const fmtDate = (d: Date | string) => {
  const date = typeof d === "string" ? new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) : d;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};
// "24 Jun 14:05": the business date with the wall-clock time, for records made just now.
export const stampNow = (withYear = false) => {
  const t = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const d = withYear ? fmtDate(BUSINESS_DATE) : BUSINESS_DATE.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${d}${withYear ? "," : ""} ${t}`;
};
export const fmtN = (v: number) => v >= 1e6 ? `₦${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `₦${(v / 1e3).toFixed(0)}K` : `₦${v}`;

// ─── Data ─────────────────────────────────────────────────────────────────────
// The hotel's rooms. Where each room stands is worked out in mock/rooms.ts.
export { RATE_PLANS, ROOMS } from "./mock/property";
export const MENU_ITEMS = [
  { id: 1, name: "Jollof Rice + Chicken", price: 4500, cat: "Mains", avail: true },
  { id: 2, name: "Egusi Soup + Pounded Yam", price: 5200, cat: "Mains", avail: true },
  { id: 3, name: "Grilled Fish", price: 6800, cat: "Mains", avail: true },
  { id: 4, name: "Fried Plantain", price: 1500, cat: "Sides", avail: true },
  { id: 5, name: "Moi Moi", price: 1200, cat: "Sides", avail: false },
  { id: 6, name: "Chapman", price: 2000, cat: "Drinks", avail: true },
  { id: 7, name: "Zobo", price: 1000, cat: "Drinks", avail: true },
  { id: 8, name: "Bottled Water", price: 500, cat: "Drinks", avail: true },
  { id: 9, name: "Chocolate Cake", price: 3500, cat: "Desserts", avail: true },
  { id: 10, name: "Fruit Salad", price: 2500, cat: "Desserts", avail: true },
  { id: 11, name: "Suya", price: 3000, cat: "Starters", avail: true },
  { id: 12, name: "Spring Rolls (6pc)", price: 2800, cat: "Starters", avail: true },
];
export const TABLE_LAYOUT = [
  { id: "T01", seats: 2, status: "Available", col: 1, row: 1 },
  { id: "T02", seats: 4, status: "Occupied", col: 3, row: 1, guest: "Party of 3", time: "34m" },
  { id: "T03", seats: 4, status: "Occupied", col: 5, row: 1, guest: "Party of 4", time: "12m" },
  { id: "T04", seats: 6, status: "Reserved", col: 7, row: 1 },
  { id: "T05", seats: 2, status: "Available", col: 1, row: 3 },
  { id: "T06", seats: 4, status: "Occupied", col: 3, row: 3, guest: "Party of 2", time: "1h 5m" },
  { id: "T07", seats: 4, status: "Dirty", col: 5, row: 3 },
  { id: "T08", seats: 8, status: "Available", col: 7, row: 3 },
  { id: "T09", seats: 2, status: "Occupied", col: 1, row: 5, guest: "Party of 2", time: "22m" },
  { id: "T10", seats: 6, status: "Reserved", col: 3, row: 5 },
  { id: "T11", seats: 4, status: "Available", col: 5, row: 5 },
  { id: "T12", seats: 4, status: "Occupied", col: 7, row: 5, guest: "Party of 3", time: "8m" },
];
export const SUPPLIERS_DATA = [
  { id: "SUP-001", company: "FoodstuffPro Ltd", contact: "Mr. Dayo Ola", phone: "+234 801 100 2000", cat: "Food & Beverage", terms: "Net 30", lastOrder: "20 Jun 2026" },
  { id: "SUP-002", company: "Eko Gas Supplies", contact: "Mrs. Bisi James", phone: "+234 802 200 3000", cat: "Kitchen / Gas", terms: "Net 7", lastOrder: "18 Jun 2026" },
  { id: "SUP-003", company: "CleanPro Laundry", contact: "Mr. Emeka Ike", phone: "+234 803 300 4000", cat: "Linen / Cleaning", terms: "Net 14", lastOrder: "15 Jun 2026" },
  { id: "SUP-004", company: "TechFix Services", contact: "Engr. Seun Adeyemi", phone: "+234 804 400 5000", cat: "Maintenance", terms: "COD", lastOrder: "22 Jun 2026" },
];
export const PAYROLL_DATA = [
  { name: "Grace Mensah", role: "Hotel Manager", dept: "Management", baseSalary: 350000, overtime: 0, deductions: 35000, net: 315000 },
  { name: "John Abubakar", role: "Front Desk", dept: "Front Desk", baseSalary: 120000, overtime: 18000, deductions: 12000, net: 126000 },
  { name: "Amaka Osei", role: "Housekeeping", dept: "Housekeeping", baseSalary: 90000, overtime: 9000, deductions: 9000, net: 90000 },
  { name: "Emeka Obi", role: "Maintenance Tech", dept: "Maintenance", baseSalary: 110000, overtime: 22000, deductions: 11000, net: 121000 },
  { name: "Fatima Al-Hassan", role: "Reservations", dept: "Reservations", baseSalary: 115000, overtime: 0, deductions: 11500, net: 103500 },
  { name: "Bola Adewale", role: "Accountant", dept: "Finance", baseSalary: 180000, overtime: 0, deductions: 18000, net: 162000 },
];

// ─── Driver Shift Proposal Store ─────────────────────────────────────────────
// Shared mutable store — simulates a backend. Both FleetScreens and AdminScreens read/write here.

export interface ShiftProposal {
  id: string;
  driverId: string;
  driverName: string;
  day: string;
  weekOf: string;
  currentShift: "Morning" | "Evening" | "Night" | "Off";
  proposedShift: "Morning" | "Evening" | "Night" | "Off";
  reason: string;
  proposedBy: string;
  proposedAt: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

const _shiftProposals: ShiftProposal[] = [
  {
    id: "SP-001", driverId: "DRV-003", driverName: "Musa Danladi",
    day: "Thu 16", weekOf: "23–29 Jun 2026",
    currentShift: "Off", proposedShift: "Morning",
    reason: "Airport pickup schedule — early morning flights booked for Thursday",
    proposedBy: "Fleet Manager", proposedAt: "22 Jun 2026 09:14", status: "pending",
  },
  {
    id: "SP-002", driverId: "DRV-004", driverName: "Blessing Okafor",
    day: "Wed 15", weekOf: "23–29 Jun 2026",
    currentShift: "Off", proposedShift: "Evening",
    reason: "Covering Emeka Eze's evening shift — he has a medical appointment",
    proposedBy: "Fleet Manager", proposedAt: "22 Jun 2026 11:45", status: "pending",
  },
];

let _nextProposalId = _shiftProposals.length + 1;

export const ShiftProposalStore = {
  getAll:     (): ShiftProposal[] => [..._shiftProposals],
  getPending: (): ShiftProposal[] => _shiftProposals.filter(p => p.status === "pending"),
  getByDriver:(driverId: string): ShiftProposal[] => _shiftProposals.filter(p => p.driverId === driverId),
  create(p: Omit<ShiftProposal, "id" | "status">): string {
    const id = `SP-${String(_nextProposalId++).padStart(3, "0")}`;
    _shiftProposals.push({ ...p, id, status: "pending" });
    return id;
  },
  approve(id: string, reviewedBy: string) {
    const p = _shiftProposals.find(x => x.id === id);
    if (p) {
      p.status = "approved";
      p.reviewedBy = reviewedBy;
      p.reviewedAt = stampNow(true);
    }
  },
  reject(id: string, reviewedBy: string, reason: string) {
    const p = _shiftProposals.find(x => x.id === id);
    if (p) {
      p.status = "rejected";
      p.reviewedBy = reviewedBy;
      p.reviewedAt = stampNow(true);
      p.rejectionReason = reason;
    }
  },
};

keep("hotel", { BUSINESS_DATE, PROPERTY_PROFILE, _shiftProposals, get _nextProposalId() { return _nextProposalId; }, set _nextProposalId(v) { _nextProposalId = v; } });

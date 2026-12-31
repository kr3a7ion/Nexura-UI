// Settings that were only on the screen before: sync timing, the printers, and each person's own preferences.
// Saving now keeps them (in this browser, through keep()), so a refresh shows what was saved, not the demo's defaults.
// shortcut: the hotel server keeps these and pushes printer and sync settings to every till and terminal.
import { keep } from "../saved";
import type { NoticeEvent } from "./notify";
import { canChangeSetup, logSettings, SETUP_REFUSED, type By } from "./settingsLog";

// ─── Sync with the head office ─────────────────────────────────────────────────────────────────────────────
export const SYNC_INTERVALS = [
  "Every 5 minutes",
  "Every 10 minutes",
  "Every 15 minutes",
  "Every 30 minutes",
] as const;
export const SYNC_RETRIES = [
  "Wait longer each time, up to 5 tries",
  "Every 60 seconds, up to 3 tries",
  "Every 30 seconds until it works",
] as const;
export type SyncSetup = {
  interval: (typeof SYNC_INTERVALS)[number];
  retry: (typeof SYNC_RETRIES)[number];
  timeoutSec: number;
  url: string;
};
const SYNC: SyncSetup = {
  interval: "Every 15 minutes",
  retry: SYNC_RETRIES[0],
  timeoutSec: 30,
  url: "https://api.hadadesk.com/sync/v2",
};
export const syncSetup = (): SyncSetup => ({ ...SYNC });
export const saveSync = (by: By, v: SyncSetup): string | null => {
  if (!canChangeSetup(by.role)) return SETUP_REFUSED;
  if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(v.url.trim()))
    return "The head office address must start with https:// and be a full web address.";
  if (!SYNC_INTERVALS.includes(v.interval)) return "Choose how often to sync.";
  if (!SYNC_RETRIES.includes(v.retry))
    return "Choose what to do when a sync fails.";
  if (!Number.isInteger(v.timeoutSec) || v.timeoutSec < 5 || v.timeoutSec > 120)
    return "The time to wait must be 5 to 120 seconds.";
  logSettings(by.name, "Head office sync", [["How often to sync", SYNC.interval, v.interval], ["When a sync fails", SYNC.retry, v.retry], ["Time to wait for an answer", `${SYNC.timeoutSec} seconds`, `${v.timeoutSec} seconds`], ["Head office address", SYNC.url, v.url.trim()]]);
  Object.assign(SYNC, { ...v, url: v.url.trim() });
  return null;
};

// ─── Printers ──────────────────────────────────────────────────────────────────────────────────────────────
export const PRINT_TRIGGERS = [
  "Receipt on payment",
  "Bill on check-out",
  "Registration card on check-in",
  "Kitchen ticket when an order is sent",
] as const;
export type PrintTrigger = (typeof PRINT_TRIGGERS)[number];
export type Printer = {
  id: "folio" | "receipt" | "kitchen" | "regcard";
  label: string;
  papers: string[];
  address: string;
  paper: string;
  copies: number;
  template: string;
  triggers: PrintTrigger[];
};
export const PRINT_TEMPLATES = ["Default", "Branded", "Minimal"] as const;
/** What each printer is for and the paper it can take. Kept apart from the saved settings, so a new size reaches every hotel. */
const PRINTER_KIND: Record<Printer["id"], Pick<Printer, "label" | "papers">> = {
  folio: { label: "Bills and invoices", papers: ["A4", "A5", "Letter"] },
  // 58 mm is the roll in most card terminals.
  receipt: { label: "Receipts", papers: ["80mm roll", "58mm roll", "A4"] },
  kitchen: { label: "Kitchen tickets", papers: ["80mm roll", "58mm roll"] },
  regcard: { label: "Registration cards", papers: ["A4"] },
};
type PrinterSettings = Omit<Printer, "label" | "papers">;
const PRINTERS: PrinterSettings[] = [
  {
    id: "folio",
    address: "192.168.1.46",
    paper: "A4",
    copies: 1,
    template: "Default",
    triggers: ["Bill on check-out"],
  },
  {
    id: "receipt",
    address: "192.168.1.45",
    paper: "80mm roll",
    copies: 1,
    template: "Default",
    triggers: ["Receipt on payment"],
  },
  {
    id: "kitchen",
    address: "192.168.1.47",
    paper: "80mm roll",
    copies: 1,
    template: "Default",
    triggers: [], // the kitchen works from its board; a paper ticket is a choice
  },
  {
    id: "regcard",
    address: "192.168.1.46",
    paper: "A4",
    copies: 2,
    template: "Default",
    triggers: ["Registration card on check-in"],
  },
];
export const printers = (): Printer[] =>
  PRINTERS.map((p) => ({ ...p, ...PRINTER_KIND[p.id], triggers: [...p.triggers] }));
/** What each printer can print by itself. */
export const PRINTER_TRIGGER: Record<Printer["id"], PrintTrigger> = {
  folio: "Bill on check-out",
  receipt: "Receipt on payment",
  regcard: "Registration card on check-in",
  kitchen: "Kitchen ticket when an order is sent",
};
/** Does a paper come up ready to print when this happens? */
export const printsItself = (t: PrintTrigger) =>
  PRINTERS.some((p) => PRINTER_TRIGGER[p.id] === t && p.triggers.includes(t));
/** An IPv4 address, or a printer's name on the hotel network (letters, numbers, dots and dashes). */
const isAddress = (a: string) =>
  /^(\d{1,3})(\.\d{1,3}){3}$/.test(a)
    ? a.split(".").every((n) => Number(n) <= 255)
    : /^[a-z0-9][a-z0-9.-]{1,62}$/i.test(a);
export const savePrinters = (by: By, list: Printer[]): string | null => {
  if (!canChangeSetup(by.role)) return SETUP_REFUSED;
  for (const p of list) {
    const was = PRINTERS.find((x) => x.id === p.id);
    if (!was) return "There is no such printer.";
    const { label, papers } = PRINTER_KIND[was.id];
    if (!isAddress(p.address.trim()))
      return `${label}: give the printer's network address, such as 192.168.1.45.`;
    if (!papers.includes(p.paper))
      return `${label}: choose one of its paper sizes.`;
    if (!Number.isInteger(p.copies) || p.copies < 1 || p.copies > 5)
      return `${label}: copies must be 1 to 5.`;
    if (
      !PRINT_TEMPLATES.includes(p.template as (typeof PRINT_TEMPLATES)[number])
    )
      return `${label}: choose a template.`;
  }
  const said = (p: PrinterSettings) => `${p.paper}, ${p.template} template, ${p.copies} ${p.copies === 1 ? "copy" : "copies"}, ${p.address.trim()}, ${p.triggers.length ? "prints by itself" : "prints when asked"}`;
  logSettings(by.name, "Printers", list.map(p => [PRINTER_KIND[p.id].label, said(PRINTERS.find(x => x.id === p.id)!), said(p)]));
  for (const p of list)
    Object.assign(PRINTERS.find((x) => x.id === p.id)!, {
      address: p.address.trim(),
      paper: p.paper,
      copies: p.copies,
      template: p.template,
      triggers: [...p.triggers],
    });
  return null;
};

// ─── My preferences (one set per sign-in) ──────────────────────────────────────────────────────────────────
/** What a person can turn off, in their words, and the notices (mock/notify.ts) each one covers. */
export const NOTICE_EVENTS: Record<string, NoticeEvent[]> = {
  "New reservation": ["booking.made"],
  "Reservation cancelled or no-show": ["booking.cancelled", "arrival.noShow"],
  "Check-in": ["guest.checkedIn"],
  "Check-out": ["guest.checkedOut"],
  "Guest request": ["guest.request"],
  "Work order overdue": ["workOrder.late"],
  "Low stock": ["stock.low"],
  "Night audit done": ["audit.closed"],
  "Backup failed": ["backup.failed"],
  "Device lost": ["device.lost"],
  "Leave request": ["leave.requested"],
};
export type Prefs = {
  dateFormat: string;
  timeFormat: string;
  density: "comfortable" | "compact";
  inApp: boolean;
  push: boolean;
  muted: string[];
};
/** The first is how the whole app writes dates; the others are rewritten on the page (when.ts). */
export const DATE_FORMATS = ["24 Jun 2026", "DD/MM/YYYY", "YYYY-MM-DD", "MM/DD/YYYY"] as const;
export const TIME_FORMATS = ["24-hour", "12-hour (AM/PM)"] as const;
const DEFAULT_PREFS: Prefs = {
  dateFormat: DATE_FORMATS[0],
  timeFormat: "24-hour",
  density: "comfortable",
  inApp: true,
  push: false,
  muted: [],
};
const PREFS: Record<string, Prefs> = {};
export const prefsOf = (username: string): Prefs => ({
  ...DEFAULT_PREFS,
  ...PREFS[username.toLowerCase()],
  muted: [...(PREFS[username.toLowerCase()]?.muted ?? [])],
});
export const savePrefs = (username: string, v: Prefs): string | null => {
  if (!username) return "Sign in to save your preferences.";
  if (
    !DATE_FORMATS.includes(v.dateFormat as (typeof DATE_FORMATS)[number]) ||
    !TIME_FORMATS.includes(v.timeFormat as (typeof TIME_FORMATS)[number])
  )
    return "Choose a date and time format.";
  PREFS[username.toLowerCase()] = {
    ...v,
    muted: v.muted.filter((e) =>
      e in NOTICE_EVENTS,
    ),
  };
  return null;
};

keep("hotelPrefs", { SYNC, PRINTERS, PREFS });

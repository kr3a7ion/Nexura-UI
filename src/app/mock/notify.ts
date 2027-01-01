// The bell. Every department calls notify() when something happens that someone else must know;
// the table below decides who hears it and how loudly, so changing who is told never touches a screen.
// shortcut: notices live in this browser tab until reload; the hotel server stores them and pushes them to every device.
import { keep } from "../saved";
import { EMPTY_HOTEL, type Role } from "../constants";
import { NOTICE_EVENTS } from "./hotelPrefs";
import { postHears } from "./posts";

// Urgent: banner across the top until someone says they are on it, plus a sound.
// High: a pop-up as it arrives. Normal: counted on the bell. Low: listed only, not counted.
export type Level = "Urgent" | "High" | "Normal" | "Low";
export const LEVEL_ORDER: Level[] = ["Urgent", "High", "Normal", "Low"];

export type Notice = {
  id: number; event: string; level: Level; title: string; body: string;
  roles: Role[]; people: string[]; by: string; at: number;
  link?: { screen: string; label: string; param?: string };
  readBy: string[];
};

// Who is told about each event, and how loudly, when the hotel starts. Setup changes the copy below (route).
export const ROUTES = {
  "booking.made":          { level: "Normal", roles: ["RSV", "FD"] },
  "guest.checkedIn":       { level: "Low",    roles: ["HK"] },
  "guest.checkedOut":      { level: "Normal", roles: ["HK"] },
  "guest.request":         { level: "Normal", roles: [] },
  "guest.moved":           { level: "Normal", roles: ["HK", "FD"] },
  "arrival.request":       { level: "Normal", roles: ["HK"] },
  "arrival.rushRoom":      { level: "High",   roles: ["HK"] },
  "arrival.noShow":        { level: "Low",    roles: ["RSV"] },
  "booking.cancelled":     { level: "Low",    roles: ["RSV"] },
  "approval.requested":    { level: "High",   roles: [] },
  "approval.decided":      { level: "Normal", roles: [] },
  "inspection.passed":     { level: "Normal", roles: ["FD"] },
  "inspection.failed":     { level: "Normal", roles: [] },
  "fault.reported":        { level: "Normal", roles: ["MX"] },
  "store.requested":       { level: "Low",    roles: ["STH"] },
  "order.ready":           { level: "Low",    roles: ["RT"] },
  "audit.closed":          { level: "Normal", roles: ["MGT", "FIN"] },
  "restaurant.roomCharge": { level: "Low",    roles: ["FD", "FIN"] },
  "store.issued":          { level: "Normal", roles: [] },
  "store.declined":        { level: "Normal", roles: [] },
  "fault.madeJob":         { level: "Normal", roles: [] },
  "fault.turnedDown":      { level: "Normal", roles: [] },
  "workOrder.raised":      { level: "Normal", roles: ["MX"] },
  "room.outOfOrder":       { level: "High",   roles: ["FD", "HK"] },
  "workOrder.assigned":    { level: "Normal", roles: [] },
  "workOrder.reopened":    { level: "High",   roles: [] },
  "workOrder.completed":   { level: "Normal", roles: ["MX"] },
  "workOrder.verified":    { level: "Normal", roles: [] },
  "workOrder.closed":      { level: "Normal", roles: [] },
  "workOrder.late":        { level: "High",   roles: [] },
  "ppm.dueSoon":           { level: "Normal", roles: ["MX"] },
  "handover.submitted":    { level: "High",   roles: [] },
  "handover.acknowledged": { level: "Low",    roles: [] },
  "roster.changed":        { level: "Normal", roles: [] },
  "permit.requested":      { level: "High",   roles: [] },
  "permit.issued":         { level: "High",   roles: [] },
  "leave.requested":       { level: "Normal", roles: ["MGT"] },
  "leave.decided":         { level: "Normal", roles: [] },
  "fuel.low":              { level: "Urgent", roles: ["MX"] },
  "fuel.delivered":        { level: "Low",    roles: ["MX"] },
  "fuel.variance":         { level: "High",   roles: [] },
  "power.mainsOff":        { level: "Urgent", roles: ["MX"] },
  "power.mainsOn":         { level: "High",   roles: ["MX"] },
  "genset.started":        { level: "Normal", roles: ["MX"] },
  "genset.stopped":        { level: "Normal", roles: ["MX"] },
  "genset.fault":          { level: "Urgent", roles: ["MX"] },
  "genset.outOfRange":     { level: "Urgent", roles: [] },
  "power.load":            { level: "High",   roles: ["MX"] },
  "incident.reported":     { level: "High",   roles: [] },
  "meter.flagged":         { level: "High",   roles: ["MX"] },
  "stock.low":             { level: "Normal", roles: ["MX"] },
  "trip.toSignOff":        { level: "Normal", roles: [] },
  "trip.toFleet":          { level: "Normal", roles: ["FLT"] },
  "trip.decided":          { level: "Normal", roles: [] },
  "trip.dispatched":       { level: "Normal", roles: [] },
  "trip.back":             { level: "Low",    roles: [] },
  "trip.cancelled":        { level: "Normal", roles: [] },
  "door.alarm":            { level: "Urgent", roles: ["SEC", "MGT"] },
  "lock.offline":          { level: "Urgent", roles: ["IT", "SEC"] },
  "backup.failed":         { level: "High",   roles: ["IT"] },
  "device.lost":           { level: "High",   roles: ["IT", "SEC"] },
  "staffkey.overdue":      { level: "High",   roles: ["SEC", "MGT"] },
  "staffkey.stopped":      { level: "High",   roles: ["SEC", "MGT"] },
  "hr.left":               { level: "Normal", roles: ["MGT"] },
  "announcement.posted":   { level: "Normal", roles: [] },
  "key.lost":              { level: "Low",    roles: ["FD"] },
  "key.revoked":           { level: "High",   roles: ["MGT", "FD"] },
  "room.backFromMaintenance": { level: "Normal", roles: ["HK"] },
  "dnd.overridden":        { level: "High",   roles: ["FD", "MGT"] },
  "dnd.welfare":           { level: "High",   roles: ["SEC", "FD"] },
  "dnd.entry":             { level: "Normal", roles: ["MGT"] },
  "gate.asked":            { level: "High",   roles: ["SEC"] },
  "gate.answered":         { level: "High",   roles: [] },
  "gate.noCar":            { level: "High",   roles: ["SEC"] },
  "gate.held":             { level: "High",   roles: ["SEC"] },
  "gate.unanswered":       { level: "High",   roles: ["SEC"] },
  "gate.cardsWrong":       { level: "High",   roles: ["SEC"] },
  "post.empty":            { level: "High",   roles: ["SEC"] },
  "roster.cannotCome":     { level: "High",   roles: [] },
  "guard.papers":          { level: "High",   roles: ["HR"] },
  "guard.stopped":         { level: "Normal", roles: ["HR"] },
  "guard.count":           { level: "Normal", roles: ["FIN"] },
  "gate.stillInside":      { level: "Normal", roles: ["SEC"] },
  "setup.asked":           { level: "Normal", roles: ["IT"] },
  "setup.answered":        { level: "Normal", roles: [] },
  "folio.lateCharge":      { level: "Normal", roles: ["FIN"] },
  "foundItem.logged":      { level: "Low",    roles: ["FD"] },
} satisfies Record<string, { level: Level; roles: Role[] }>;
export type NoticeEvent = keyof typeof ROUTES;

// Plain names for each event and the department it comes from, for the who-is-told screen.
// "people" says the event also goes to the people involved by name (the guest's housekeeper, the person who asked), whatever the roles.
// "bySeverity" says the event's level normally follows what happened (the job's priority, how dangerous a fault is)
// until Setup sets one; from then on the set level is used.
export const EVENT_NAMES: Record<NoticeEvent, { name: string; dept: string; people?: true; bySeverity?: true }> = {
  "booking.made": { name: "A booking is made", dept: "Front Office" },
  "guest.checkedIn": { name: "A guest checks in", dept: "Front Office" },
  "guest.checkedOut": { name: "A guest checks out", dept: "Front Office" },
  "guest.request": { name: "A guest asks for something", dept: "Front Office" },
  "guest.moved": { name: "A guest moves room", dept: "Front Office" },
  "arrival.request": { name: "An arrival asked for something in the room", dept: "Front Office" },
  "arrival.rushRoom": { name: "An arrival needs a room fast", dept: "Front Office" },
  "arrival.noShow": { name: "An arrival doesn't come", dept: "Front Office" },
  "booking.cancelled": { name: "A booking is cancelled", dept: "Front Office" },
  "dnd.overridden": { name: "Staff enter a Do not disturb room in danger", dept: "Front Office" },
  "dnd.entry": { name: "A request to enter a Do not disturb room moves on", dept: "Front Office", people: true },
  "dnd.welfare": { name: "Do not disturb runs 24 hours", dept: "Front Office" },
  "folio.lateCharge": { name: "A charge comes in after check-out", dept: "Finance" },
  "foundItem.logged": { name: "A found item is logged", dept: "Front Office" },
  "approval.requested": { name: "A request needs approval", dept: "Approvals", people: true },
  "approval.decided": { name: "A request is approved or declined", dept: "Approvals", people: true },
  "inspection.passed": { name: "A room passes inspection", dept: "Housekeeping" },
  "inspection.failed": { name: "A room fails inspection", dept: "Housekeeping", people: true },
  "room.backFromMaintenance": { name: "A room comes back from maintenance", dept: "Housekeeping" },
  "fault.reported": { name: "A fault is reported", dept: "Maintenance", bySeverity: true },
  "fault.madeJob": { name: "A fault becomes a job", dept: "Maintenance", people: true },
  "fault.turnedDown": { name: "A fault is turned down", dept: "Maintenance", people: true },
  "workOrder.raised": { name: "A job is raised", dept: "Maintenance", bySeverity: true },
  "room.outOfOrder": { name: "A room goes out of order", dept: "Maintenance" },
  "workOrder.assigned": { name: "A job is given to someone", dept: "Maintenance", people: true, bySeverity: true },
  "workOrder.reopened": { name: "A job is reopened", dept: "Maintenance", people: true },
  "workOrder.completed": { name: "A job is finished", dept: "Maintenance" },
  "workOrder.verified": { name: "A job is checked and passed", dept: "Maintenance", people: true },
  "workOrder.closed": { name: "A job is closed", dept: "Maintenance", people: true },
  "workOrder.late": { name: "A job runs late", dept: "Maintenance", people: true, bySeverity: true },
  "ppm.dueSoon": { name: "Planned maintenance is due soon", dept: "Maintenance" },
  "permit.requested": { name: "A work permit is asked for", dept: "Maintenance", people: true },
  "permit.issued": { name: "A work permit is issued", dept: "Maintenance", people: true },
  "fuel.low": { name: "Diesel runs low", dept: "Maintenance" },
  "fuel.delivered": { name: "Diesel is delivered", dept: "Maintenance" },
  "fuel.variance": { name: "Diesel doesn't add up", dept: "Maintenance", people: true },
  "power.mainsOff": { name: "The mains go off", dept: "Maintenance" },
  "power.mainsOn": { name: "The mains come back", dept: "Maintenance" },
  "genset.started": { name: "A generator starts", dept: "Maintenance" },
  "genset.stopped": { name: "A generator stops", dept: "Maintenance" },
  "genset.fault": { name: "A generator faults", dept: "Maintenance" },
  "genset.outOfRange": { name: "A generator reading is out of range", dept: "Maintenance", people: true },
  "power.load": { name: "Power load is too high", dept: "Maintenance" },
  "meter.flagged": { name: "A meter reading looks wrong", dept: "Maintenance" },
  "stock.low": { name: "Maintenance stock runs low", dept: "Maintenance" },
  "incident.reported": { name: "An incident is reported", dept: "Maintenance", people: true },
  "store.requested": { name: "A department asks the store", dept: "Store House" },
  "store.issued": { name: "The store issues items", dept: "Store House", people: true },
  "store.declined": { name: "The store turns a request down", dept: "Store House", people: true },
  "order.ready": { name: "A restaurant order is ready", dept: "Restaurant & POS" },
  "restaurant.roomCharge": { name: "A meal is charged to a room", dept: "Restaurant & POS" },
  "audit.closed": { name: "The night audit closes the day", dept: "Finance" },
  "handover.submitted": { name: "A shift handover is sent", dept: "Communications", people: true },
  "handover.acknowledged": { name: "A shift handover is read", dept: "Communications", people: true },
  "roster.changed": { name: "Someone's shift is changed", dept: "HR & Staff", people: true },
  "announcement.posted": { name: "An announcement is posted", dept: "Communications", people: true },
  "leave.requested": { name: "Someone asks for leave", dept: "HR & Staff" },
  "leave.decided": { name: "Leave is approved or declined", dept: "HR & Staff", people: true },
  "hr.left": { name: "Someone leaves the hotel", dept: "HR & Staff" },
  "trip.toSignOff": { name: "A trip needs a department to sign", dept: "Fleet", people: true },
  "trip.toFleet": { name: "A trip goes to Fleet", dept: "Fleet" },
  "trip.decided": { name: "A trip is approved or declined", dept: "Fleet", people: true },
  "trip.dispatched": { name: "A driver sets off", dept: "Fleet", people: true },
  "trip.back": { name: "A driver is back", dept: "Fleet", people: true },
  "trip.cancelled": { name: "A trip is cancelled", dept: "Fleet", people: true },
  "door.alarm": { name: "A door alarm goes off", dept: "Security" },
  "staffkey.overdue": { name: "A staff key isn't returned", dept: "Security" },
  "staffkey.stopped": { name: "A staff key is stopped", dept: "Security" },
  "key.lost": { name: "A guest key is lost", dept: "Security" },
  "key.revoked": { name: "A guest key is cancelled", dept: "Security" },
  "gate.asked": { name: "The front desk asks about a car", dept: "Security" },
  "gate.answered": { name: "The gate answers about a car", dept: "Security", people: true },
  "gate.noCar": { name: "The gate says a guest's car never came in", dept: "Security" },
  "gate.held": { name: "A car is stopped at the gate", dept: "Security" },
  "gate.unanswered": { name: "The gate doesn't answer the front desk", dept: "Security" },
  "gate.cardsWrong": { name: "The gate's cards do not add up", dept: "Security" },
  "post.empty": { name: "A security post has nobody", dept: "Security" },
  "roster.cannotCome": { name: "A guard cannot come to work", dept: "Security", people: true },
  "guard.papers": { name: "The guard company's licence or contract is ending", dept: "Security" },
  "guard.stopped": { name: "An outside guard stops working here", dept: "Security" },
  "guard.count": { name: "A month of guard shifts is ready to pay", dept: "Security" },
  "gate.stillInside": { name: "A visitor's car stays too late", dept: "Security" },
  "setup.asked": { name: "A manager asks for a setup change", dept: "IT & System" },
  "setup.answered": { name: "IT answers a setup change", dept: "IT & System", people: true },
  "lock.offline": { name: "A lock goes offline", dept: "IT & System" },
  "backup.failed": { name: "A backup fails", dept: "IT & System" },
  "device.lost": { name: "A device is lost", dept: "IT & System" },
};

// The table in use. It starts as ROUTES; Setup changes it through mock/settings.ts.
type Route = { level: Level; roles: Role[] };
const copy = (): Record<NoticeEvent, Route> => Object.fromEntries(Object.entries(ROUTES).map(([k, v]) => [k, { level: v.level as Level, roles: [...v.roles] as Role[] }])) as Record<NoticeEvent, Route>;
let TABLE = copy();
/** Who is told about an event and how loudly, as set now. */
export const route = (event: NoticeEvent): Route => TABLE[event];
/** Low level: change one row. Use mock/settings.ts, which checks and logs it. */
export const recordRoute = (event: NoticeEvent, r: Route) => { TABLE[event] = { level: r.level, roles: [...new Set(r.roles)] }; };
/** Back to the starting table (tests). */
export const resetRoutes = () => { TABLE = copy(); };
/** Has Settings changed this event's level from where it started? Then that level beats the one the sender suggests. */
const levelSet = (event: NoticeEvent) => TABLE[event].level !== ROUTES[event].level;

// Who is signed in on this device, so nobody is told about what they did themselves.
// shortcut: one user per tab; the server takes this from the session.
let me = { name: "", role: "MGT" as Role };
export const setCurrentUser = (name: string, role: Role) => { me = { name, role }; };
// What the person signed in has turned off in My preferences. It is still listed, as Low: no pop-up and no count.
// Urgent always comes through.
let off = { all: false, events: [] as string[] };
export const setMyNotices = (p: { inApp: boolean; muted: string[] }) => { off = { all: !p.inApp, events: p.muted.flatMap(m => NOTICE_EVENTS[m] ?? []) }; changed(); };
const asHeard = (x: Notice): Notice => x.level !== "Urgent" && (off.all || off.events.includes(x.event)) ? { ...x, level: "Low" } : x;

let LIST: Notice[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
let version = 0;
const changed = () => { version++; listeners.forEach(l => l()); };
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getVersion = () => version;

export const notify = (event: NoticeEvent, n: { title: string; body?: string; people?: string[]; roles?: Role[]; level?: Level; link?: Notice["link"]; by?: string }) => {
  const r = route(event);
  const notice: Notice = { id: nextId++, event, level: levelSet(event) ? r.level : n.level ?? r.level, title: n.title, body: n.body ?? "",
    roles: [...new Set([...r.roles, ...(n.roles ?? [])])], people: n.people ?? [], by: n.by ?? me.name, at: Date.now(), link: n.link, readBy: [] };
  LIST = [notice, ...LIST];
  changed();
  return notice;
};

/** Every notice, newest first: the activity log reads it. */
export const notices = () => LIST;

/** Removes notices for good, when what they say may no longer be kept (old plate numbers). */
export const forgetNotices = (which: (x: Notice) => boolean) => { const left = LIST.filter(x => !which(x)); if (left.length < LIST.length) { LIST = left; changed(); } };

// A manager sees everything; everyone else what is sent to their role or to them by name. Never your own action.
export const isFor = (x: Notice, name: string, role: Role) =>
  x.by !== name && (role === "MGT" || (x.roles.includes(role) && postHears(name, role, x.event)) || x.people.includes(name));
export const noticesFor = (name: string, role: Role) =>
  LIST.filter(x => isFor(x, name, role)).map(x => name === me.name ? asHeard(x) : x).sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level) || b.at - a.at);
export const isRead = (x: Notice, name: string) => x.readBy.includes(name);
// Low notices are listed but never counted, so the number on the bell always means "look now".
export const unreadCount = (name: string, role: Role) => noticesFor(name, role).filter(x => x.level !== "Low" && !isRead(x, name)).length;
export const markRead = (id: number, name: string) => { const x = LIST.find(n => n.id === id); if (x && !x.readBy.includes(name)) { x.readBy.push(name); changed(); } };
export const markAllRead = (name: string, role: Role) => { noticesFor(name, role).forEach(x => { if (!x.readBy.includes(name)) x.readBy.push(name); }); changed(); };

// Today's notices before anyone signs in, so the bell is not empty on a demo.
const ago = (min: number) => Date.now() - min * 60000;
LIST = [
  { id: nextId++, event: "announcement", level: "High", title: "Fire drill in Zone B at 10:30", body: "Scheduled drill 10:30 to 10:45. Tell guests on floors 2 and 3.", roles: ["FD", "HK", "MX", "RT"], people: [], by: "Security", at: ago(2), readBy: [] },
  { id: nextId++, event: "booking.made", level: "Normal", title: "VIP arriving: Chief Emeka Okafor", body: "Suite 502, arriving 14:00. Champagne and fruit basket requested.", roles: ["FD", "RSV", "HK"], people: [], by: "Amina Yusuf", at: ago(8), link: { screen: "arrivals", label: "Arrivals List" }, readBy: [] },
  { id: nextId++, event: "report.ready", level: "Low", title: "End-of-day summary ready", body: "Yesterday's revenue report is in Reports.", roles: ["FIN"], people: [], by: "System", at: ago(60), readBy: [] },
];
if (EMPTY_HOTEL) LIST = [];

// A save from before an event existed has no row for it, so the starting row fills in.
keep("notify", { get TABLE() { return TABLE; }, set TABLE(v) { TABLE = { ...copy(), ...v }; }, get LIST() { return LIST; }, set LIST(v) { LIST = v; }, get nextId() { return nextId; }, set nextId(v) { nextId = v; } });

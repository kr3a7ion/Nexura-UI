// Housekeeping made-up data. The board, My Tasks, the schedule and the dashboards read
// rooms from here. Changes are kept in memory so every screen sees them until the page reloads.
// shortcut: in-memory only; the hotel server replaces these functions when Housekeeping is wired.
// Who is leaving, staying or arriving comes from mock/frontOffice.ts,
// so a room never says "stayover" on one screen and "departure" on another.
import { keep } from "../saved";
import { staffAll } from "./staff";
import { isInToday } from "./attendance";
import { STAYS, ARRIVALS, leavesToday } from "./frontOffice";
import { EMPTY_HOTEL } from "../constants";
import { ROOMS as PROPERTY_ROOMS } from "./property";
import { isOutOfOrder } from "./maintenance";
import { notify } from "./notify";

export type HKStatus = "Dirty" | "In Progress" | "Clean" | "Inspected";
export type HKRoom = {
  id: string; type: string; floor: number; hkSt: HKStatus; attendant: string | null;
  priority: boolean; since: string; dnd: boolean; awaitingInspection: boolean; note: string;
  /** The stay whose check-out made the room dirty (H2). Any later status change clears it. */
  dirtiedBy?: string;
  /** Who cleaned it last. They can't inspect their own work. */
  cleanedBy?: string;
  guestState: "Departure" | "Arrival" | "Stayover" | "Vacant";
};

/** Housekeeping's attendants on HR's staff list (supervisors inspect; they don't take rooms). */
export const hkAttendants = () => staffAll().filter(s => s.dept === "Housekeeping" && (s.level ?? "Staff") === "Staff" && s.status !== "Left").map(s => s.name);
/** Attendants HR's attendance shows as in today: the only ones who can be given rooms. */
export const attendantsToday = () => hkAttendants().filter(isInToday);

// Housekeeping's own facts per room; guestState is filled in from Front Office below.
type HKFacts = Pick<HKRoom, "hkSt" | "attendant" | "priority" | "since" | "awaitingInspection" | "note" | "cleanedBy">;
const FACTS: Record<string, HKFacts> = {
  "101": { hkSt: "Dirty",       attendant: "Fatima Musa", priority: true,  since: "08:00", awaitingInspection: false, note: "" },
  "102": { hkSt: "In Progress", attendant: "Fatima Musa", priority: false, since: "09:15", awaitingInspection: false, note: "Re-clean after failed inspection" },
  "103": { hkSt: "Inspected",   attendant: "Amaka Osei",  priority: false, since: "09:40", awaitingInspection: false, note: "" },
  "104": { hkSt: "Clean",       attendant: "Fatima Musa", priority: false, since: "09:45", awaitingInspection: true,  note: "" },
  "118": { hkSt: "Dirty",       attendant: "Fatima Musa", priority: false, since: "08:10", awaitingInspection: false, note: "" },
  "201": { hkSt: "Dirty",       attendant: "Ngozi Ike",   priority: false, since: "08:30", awaitingInspection: false, note: "" },
  "202": { hkSt: "Dirty",       attendant: null,          priority: true,  since: "08:00", awaitingInspection: false, note: "" },
  "203": { hkSt: "Dirty",       attendant: "Ngozi Ike",   priority: false, since: "08:20", awaitingInspection: false, note: "Late check-out 14:00" },
  "302": { hkSt: "Dirty",       attendant: "Amaka Osei",  priority: false, since: "09:30", awaitingInspection: false, note: "" },
  "303": { hkSt: "Clean",       attendant: "Amaka Osei",  priority: true,  since: "10:00", awaitingInspection: true,  note: "High floor guest arriving 15:30" },
  "304": { hkSt: "In Progress", attendant: "Amaka Osei",  priority: false, since: "08:15", awaitingInspection: false, note: "" },
  "501": { hkSt: "Inspected",   attendant: "Fatima Musa", priority: false, since: "09:55", awaitingInspection: false, note: "" },
  "502": { hkSt: "Inspected",   attendant: "Fatima Musa", priority: true,  since: "10:20", awaitingInspection: false, note: "VIP arrival 14:00: champagne and fruit basket" },
};
// Housekeeping's facts for every room of the property, made on first look so rooms added in setup appear too.
// Rooms without their own facts start the day inspected and unassigned.
const START: HKFacts = { hkSt: "Inspected", attendant: null, priority: false, since: "07:00", awaitingInspection: false, note: "" };
const SEEN: Record<string, HKFacts> = EMPTY_HOTEL ? {} : { ...FACTS };
const factsOf = (id: string) => (SEEN[id] ??= { ...START });
const ROOMS = () => PROPERTY_ROOMS.map(r => ({ id: r.id, type: r.type, floor: r.floor, ...factsOf(r.id) }));

const guestState = (room: string): HKRoom["guestState"] => {
  const stay = STAYS.find(s => s.room === room);
  if (stay) return leavesToday(stay) ? "Departure" : "Stayover";
  return ARRIVALS.some(a => a.room === room) ? "Arrival" : "Vacant";
};

// Do not disturb is the guest's request, so it comes from the stay too.
export const hkRooms = (): HKRoom[] => ROOMS().map(r => ({ ...r, note: isOutOfOrder(r.id) ? "Out of order, with Maintenance" : r.note, guestState: guestState(r.id), dnd: !!STAYS.find(s => s.room === r.id)?.dnd }));
export const hkStatus = (id: string) => PROPERTY_ROOMS.some(r => r.id === id) ? factsOf(id).hkSt : undefined;
export const roomsFor = (attendant: string) => hkRooms().filter(r => r.attendant === attendant);

// Status changes made on the board, My Tasks or an inspection.
export const updateRoom = (id: string, patch: Partial<Pick<HKRoom, "hkSt" | "attendant" | "awaitingInspection" | "note" | "priority" | "dirtiedBy" | "cleanedBy">>) => {
  if (!PROPERTY_ROOMS.some(r => r.id === id)) return;
  // A status change for any other reason (a re-clean, back from Maintenance) is no longer the check-out's doing.
  Object.assign(factsOf(id), patch.hkSt && !("dirtiedBy" in patch) ? { ...patch, dirtiedBy: undefined } : patch);
};

/** Gives a room to an attendant who is in today, or takes it off them (null). */
export const whyNotAssign = (attendant: string | null): string | null =>
  !attendant || attendantsToday().includes(attendant) ? null
    : hkAttendants().includes(attendant) ? `${attendant} is not in today. HR's attendance shows who is.` : `${attendant} is not a Housekeeping attendant.`;
export const assignRoom = (id: string, attendant: string | null): string | null => {
  const why = whyNotAssign(attendant); if (why) return why;
  updateRoom(id, { attendant });
  return null;
};

// Inspections: the twelve checks a supervisor makes; a room passes with at least 10.
export const CHECKLIST = ["Bed made correctly", "Linen clean and pressed", "Bathroom scrubbed", "Toilet disinfected", "Minibar restocked", "Amenities replenished", "Floors vacuumed or mopped", "Surfaces dusted", "Mirrors polished", "TV and AC working", "Curtains aligned", "Nothing left behind"];
export const PASS_MARK = 10;
export type Inspection = { id: string; room: string; attendant: string; inspector: string; ts: string; failed: number[]; notes: string };
export const INSPECTIONS: Inspection[] = [
  { id: "INS-041", room: "103", attendant: "Amaka Osei",  inspector: "Grace Mensah", ts: "Today 09:40",     failed: [7],          notes: "Minor dust on top shelf. Otherwise excellent." },
  { id: "INS-040", room: "102", attendant: "Fatima Musa", inspector: "Grace Mensah", ts: "Today 09:30",     failed: [2, 3, 4, 5, 6], notes: "Bathroom not cleaned. Bed linen stained." },
  { id: "INS-039", room: "301", attendant: "Amaka Osei",  inspector: "David Okafor", ts: "Yesterday 16:00", failed: [],           notes: "Spotless." },
  { id: "INS-038", room: "203", attendant: "Ngozi Ike",   inspector: "Grace Mensah", ts: "Yesterday 14:30", failed: [4, 10],      notes: "Minibar not restocked; curtains not aligned." },
  { id: "INS-037", room: "501", attendant: "Fatima Musa", inspector: "David Okafor", ts: "Yesterday 11:00", failed: [],           notes: "Suite passed fully." },
];
export const passed = (i: Inspection) => CHECKLIST.length - i.failed.length >= PASS_MARK;
/** Nobody passes their own cleaning. Returns why this person can't inspect the room, or null. */
export const whyNotInspect = (room: string, by: string) => [SEEN[room]?.attendant, SEEN[room]?.cleanedBy].includes(by) ? `You cleaned room ${room}, so a supervisor, a manager or another attendant inspects it.` : null;
export const addInspection = (i: Omit<Inspection, "id">) => {
  const next = { ...i, id: `INS-${String(Number(INSPECTIONS[0]?.id.slice(4) ?? 0) + 1).padStart(3, "0")}` };
  INSPECTIONS.unshift(next);
  updateRoom(i.room, passed(next) ? { hkSt: "Inspected", awaitingInspection: false } : { hkSt: "Dirty", awaitingInspection: false, note: "Re-clean after failed inspection" });
  if (passed(next)) notify("inspection.passed", { title: `Room ${i.room} is ready to sell`, body: `Passed inspection by ${i.inspector}.`, link: { screen: "reservation-grid", label: "Reservation Grid" } });
  else notify("inspection.failed", { title: `Room ${i.room} failed inspection`, body: `Clean it again: ${i.failed.map(n => CHECKLIST[n]).join(", ")}.`, people: [i.attendant], link: { screen: "hk-board", label: "Housekeeping Board" } });
  return next;
};

// Lost and found: attendants log items from My Tasks; the front desk works the list.
export type FoundItem = { id: string; desc: string; cat: string; storage: string; room: string; guestRes: string; guest: string; date: string; loggedBy: string; claimedBy: string; status: string };
export const FOUND_ITEMS: FoundItem[] = [
  { id: "LF-0042", desc: "Black leather wallet", cat: "Personal", storage: "Front desk safe B-3", room: "202", guestRes: "BK-2848", guest: "Emmanuel Adeyemi", date: "24 Jun 2026", loggedBy: "Fatima Musa", claimedBy: "", status: "Held" },
  { id: "LF-0041", desc: "iPhone 14 Pro (black)", cat: "Electronics", storage: "Front desk safe B-2", room: "202", guestRes: "BK-2790", guest: "Mrs. Adeola Bello", date: "22 Jun 2026", loggedBy: "Fatima Musa", claimedBy: "", status: "Held" },
  { id: "LF-0040", desc: "Gold bracelet", cat: "Jewellery", storage: "Safe box 1", room: "302", guestRes: "BK-2784", guest: "Dr. Emeka Chukwu", date: "20 Jun 2026", loggedBy: "Ngozi Ike", claimedBy: "Dr. Emeka Chukwu", status: "Claimed" },
  { id: "LF-0039", desc: "Blue Patagonia jacket", cat: "Clothing", storage: "Housekeeping store A", room: "104", guestRes: "BK-2779", guest: "Ms. Sarah Okafor", date: "18 Jun 2026", loggedBy: "Amaka Osei", claimedBy: "", status: "Held" },
  { id: "LF-0038", desc: "Laptop charger (Dell)", cat: "Electronics", storage: "Front desk shelf", room: "203", guestRes: "BK-2770", guest: "Mr. Tunde Adeyemi", date: "15 Jun 2026", loggedBy: "Fatima Musa", claimedBy: "Mr. Tunde Adeyemi", status: "Shipped" },
  { id: "LF-0037", desc: "Prescription glasses", cat: "Personal", storage: "Front desk safe B-1", room: "501", guestRes: "BK-2761", guest: "Mrs. Ngozi Eze", date: "10 Jun 2026", loggedBy: "Ngozi Ike", claimedBy: "", status: "Held" },
  { id: "LF-0036", desc: "Child's stuffed bear", cat: "Clothing", storage: "Disposed after 30 days", room: "103", guestRes: "BK-2752", guest: "Mr. Femi Adesanya", date: "1 Jun 2026", loggedBy: "Amaka Osei", claimedBy: "", status: "Disposed" },
];
if (EMPTY_HOTEL) { INSPECTIONS.length = 0; FOUND_ITEMS.length = 0; }
export const logFoundItem = (i: Omit<FoundItem, "id" | "status" | "claimedBy">) => {
  const item = { ...i, claimedBy: "", id: `LF-${String(Number(FOUND_ITEMS[0]?.id.slice(3) ?? 0) + 1).padStart(4, "0")}`, status: "Held" };
  FOUND_ITEMS.unshift(item);
  notify("foundItem.logged", { title: `Found item: ${item.desc}`, body: `Held in ${item.storage} as ${item.id}.`, link: { screen: "lost-found", label: "Lost & Found" } });
  return item;
};

// ── The board (design guide Screen 3) ─────────────────────────────────────────────────────────────
/** A room's turnover, in order. The board shows how far along it is: Dirty is step 1 of 4, Ready step 4. */
export const TURNOVER: HKStatus[] = ["Dirty", "In Progress", "Clean", "Inspected"];
const STEP_NAME: Record<HKStatus, string> = { Dirty: "dirty", "In Progress": "cleaning", Clean: "inspection", Inspected: "ready" };
/** Rooms with a VIP in them tonight or arriving today, so the board can flag them. */
export const vipRooms = () => new Set([...STAYS.filter(s => s.vip).map(s => s.room), ...ARRIVALS.filter(a => a.vip && a.room).map(a => a.room)]);
/** A card dropped on a column. Rooms move on one step at a time, or back to Dirty to be cleaned again.
 *  Clean to Ready goes through the inspection checklist, so it answers "inspect" instead of moving the room.
 *  Returns null when moved, "inspect", or why not. */
export const boardMove = (id: string, to: HKStatus, by?: string): null | "inspect" | string => {
  const r = hkRooms().find(x => x.id === id); if (!r) return "There is no such room.";
  const from = TURNOVER.indexOf(r.hkSt), next = TURNOVER.indexOf(to);
  if (from === next) return null;
  if (to === "Dirty") { updateRoom(id, { hkSt: "Dirty", awaitingInspection: false }); return null; }
  if (next !== from + 1) return from === 3 ? `Room ${id} is ready. Drop it on Dirty to have it cleaned again.` : `Room ${id} moves one step at a time. Next for it: ${STEP_NAME[TURNOVER[from + 1]]}.`;
  if (to === "In Progress" && r.dnd) return `Room ${id} has Do not disturb on. Clean it when the guest lifts it.`;
  if (to === "Inspected") return "inspect";
  updateRoom(id, { hkSt: to, ...(to === "Clean" ? { awaitingInspection: true, cleanedBy: by } : {}) });
  return null;
};

keep("housekeeping", { SEEN, CHECKLIST, INSPECTIONS, FOUND_ITEMS });

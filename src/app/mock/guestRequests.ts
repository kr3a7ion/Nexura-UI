// What a guest asks for during the stay: towels, a room clean, laundry, a wake-up call. The desk logs it (later the Guest
// Portal will too), the department that delivers it is told, and it stays on the list until someone marks it done.
// Laundry goes on the guest's bill when it is done, at the prices in Housekeeping Setup.
// Faults go to Maintenance as fault reports and meals to room service, so neither is logged here.
// shortcut: held in browser memory; the hotel server stores them once it exists.
import { keep } from "../saved";
import { parsePriceLine, priceFields } from "./priceLines";
import { EMPTY_HOTEL, type Role } from "../constants";
import { STAYS, endedStays, postCharge, postLateCharge } from "./frontOffice";
import { now } from "./maintenance";
import { notify } from "./notify";

export type RequestDept = "Housekeeping" | "Front Desk";
/** Each kind and the department that delivers it. */
export const REQUEST_KINDS = {
  "Towels or toiletries": "Housekeeping", "Clean the room": "Housekeeping", "Change the bedding": "Housekeeping", "Extra bed or cot": "Housekeeping",
  "Laundry": "Housekeeping", "Wake-up call": "Front Desk", "Lost key": "Front Desk",
  "Extend my stay": "Front Desk", "Allergy or diet note": "Front Desk", "Pay my bill": "Front Desk", "Something else": "Front Desk",
} as const satisfies Record<string, RequestDept>;
export type RequestKind = keyof typeof REQUEST_KINDS;
/** Kinds that mean nothing without a note, and what to ask for. */
const NEEDS_NOTE: Partial<Record<RequestKind, string>> = {
  "Something else": "Write what the guest asked for",
  "Extend my stay": "Write until which day the guest wants to stay",
  "Allergy or diet note": "Write the allergy or diet",
};
export type LaundryLine = { item: string; qty: number; price: number };
export type GuestRequest = {
  id: string; stayId: string; guest: string; room: string; kind: RequestKind; dept: RequestDept; note: string;
  at: Date; due?: Date; by: string; laundry: LaundryLine[];
  status: "Open" | "Started" | "Done" | "Not done"; handledBy?: string; closedAt?: Date; reason?: string;
};
/** With no time asked for, a request counts as late after this long. */
export const SOON_MINUTES = 30;

const REQUESTS: GuestRequest[] = [];
let seq = 0;

// ── Laundry prices, one line each: "Shirt 1500". Changed in Housekeeping Setup; a new hotel writes its own.
let LAUNDRY: { item: string; price: number }[] = EMPTY_HOTEL ? [] : [{ item: "Shirt", price: 1500 }, { item: "Trousers", price: 2000 }, { item: "Dress", price: 3500 }, { item: "Native wear, two piece", price: 4500 }];
export const laundryPrices = () => LAUNDRY;
export const laundryLines = () => LAUNDRY.map(l => `${l.item} ${l.price}`);
/** Why a price line can't be read, or null. */
export const laundryLineProblem = (line: string) => parsePriceLine(line) ? null : `Laundry prices: give "${priceFields(line).name.trim() || "each piece"}" a price.`;
export const setLaundryLines = (lines: string[]) => { LAUNDRY = lines.flatMap(l => parsePriceLine(l) ?? []); };

export const guestRequests = () => REQUESTS;
export const isOpenRequest = (r: GuestRequest) => r.status === "Open" || r.status === "Started";
export const requestDue = (r: GuestRequest) => r.due ?? new Date(r.at.getTime() + SOON_MINUTES * 60_000);
export const isLateRequest = (r: GuestRequest) => isOpenRequest(r) && requestDue(r) < now();
export const openRequestsFor = (stayId: string) => REQUESTS.filter(r => r.stayId === stayId && isOpenRequest(r));
export const requestTotal = (r: Pick<GuestRequest, "laundry">) => r.laundry.reduce((n, l) => n + l.qty * l.price, 0);

/** The next time the clock shows this: 05:30 asked for at 22:00 is tomorrow morning. */
export const nextTime = (hhmm: string, from = now()) => {
  const [h, m] = hhmm.split(":").map(Number), d = new Date(from); d.setHours(h, m, 0, 0);
  if (d <= from) d.setDate(d.getDate() + 1);
  return d;
};

/** Keeps the count on the guest's card in step with the list. */
const recount = (stayId: string) => { const s = STAYS.find(x => x.id === stayId); if (s) s.requests = openRequestsFor(stayId).length; };
const ROLE: Record<RequestDept, Role> = { Housekeeping: "HK", "Front Desk": "FD" };

export function addGuestRequest(by: string, x: { stayId: string; kind: RequestKind; note: string; time?: string; laundry?: LaundryLine[] }): GuestRequest | string {
  const s = STAYS.find(y => y.id === x.stayId); if (!s) return "Choose a guest who is in the hotel";
  const laundry = (x.laundry ?? []).filter(l => l.qty > 0), note = x.note.trim();
  if (x.kind === "Laundry" && !laundry.length) return "Say what is in the laundry";
  if (x.kind === "Wake-up call" && !x.time) return "Say what time to call";
  if (NEEDS_NOTE[x.kind] && !note) return NEEDS_NOTE[x.kind]!;
  const dept: RequestDept = REQUEST_KINDS[x.kind];
  const r: GuestRequest = { id: `GR-${String(++seq).padStart(3, "0")}`, stayId: s.id, guest: s.guest, room: s.room, kind: x.kind, dept, note, at: now(),
    due: x.time ? nextTime(x.time) : undefined, by, laundry: x.kind === "Laundry" ? laundry : [], status: "Open" };
  REQUESTS.unshift(r); recount(s.id);
  notify("guest.request", { title: `Room ${s.room}: ${x.kind.toLowerCase()}`, body: `${s.guest}. ${note || "No note"}`, roles: [ROLE[dept]], by, link: { screen: "guest-requests", label: "Guest Requests" } });
  return r;
}

const mayHandle = (r: GuestRequest, role: string) => role === "MGT" || role === "FD" || role === ROLE[r.dept];
const open = (id: string, role: string): GuestRequest | string => {
  const r = REQUESTS.find(x => x.id === id); if (!r) return "That request is no longer there";
  if (!isOpenRequest(r)) return "That request is already closed";
  return mayHandle(r, role) ? r : `${r.dept} handles this one`;
};
export function startRequest(by: string, role: string, id: string): string | null {
  const r = open(id, role); if (typeof r === "string") return r;
  Object.assign(r, { status: "Started", handledBy: by }); return null;
}
/** Done: a laundry bill goes on the folio, or on the closed bill as a late charge if the guest has already left. */
export function finishRequest(by: string, role: string, id: string): string | null {
  const r = open(id, role); if (typeof r === "string") return r;
  const total = requestTotal(r), desc = `Laundry: ${r.laundry.map(l => `${l.qty} × ${l.item}`).join(", ")}`;
  if (total > 0 && !postCharge(r.stayId, "Laundry", desc, total, 1, by) && !postLateCharge(r.stayId, "Laundry", desc, total, by)) return "The guest's bill can't be found. Nothing was charged";
  Object.assign(r, { status: "Done", handledBy: by, closedAt: now() }); recount(r.stayId); return null;
}
export function dropRequest(by: string, role: string, id: string, reason: string): string | null {
  const r = open(id, role); if (typeof r === "string") return r;
  if (!reason.trim()) return "Say why it was not done";
  Object.assign(r, { status: "Not done", handledBy: by, closedAt: now(), reason: reason.trim() }); recount(r.stayId); return null;
}
/** At check-out: what was still open is closed. Laundry stays open, because it is charged when it comes back. */
export const closeRequestsOf = (stayId: string, by: string) => {
  for (const r of openRequestsFor(stayId)) if (r.kind !== "Laundry") Object.assign(r, { status: "Not done", handledBy: by, closedAt: now(), reason: "The guest checked out" });
};
/** The guest's room now: a guest who moved is found in the new room. */
export const requestRoom = (r: GuestRequest) => (STAYS.find(s => s.id === r.stayId) ?? endedStays().find(s => s.id === r.stayId))?.room ?? r.room;

/** The sample hotel's open requests. Each sample guest's count is then taken from this list. */
const seed = (room: string, kind: RequestKind, note: string, minutesAgo: number) => {
  const s = STAYS.find(x => x.room === room); if (!s) return;
  REQUESTS.push({ id: `GR-${String(++seq).padStart(3, "0")}`, stayId: s.id, guest: s.guest, room, kind, dept: REQUEST_KINDS[kind], note, at: new Date(now().getTime() - minutesAgo * 60_000), by: "Chioma Nwosu", laundry: [], status: "Open" });
};
if (!EMPTY_HOTEL) { seed("202", "Towels or toiletries", "Two bath towels", 12); seed("304", "Extra bed or cot", "Cot for a baby", 48); seed("304", "Something else", "Needs an iron and a board", 20); seed("501", "Clean the room", "Guest is at a meeting now", 25); seed("204", "Change the bedding", "", 8); STAYS.forEach(s => recount(s.id)); }

keep("guestRequests", { REQUESTS, get seq() { return seq; }, set seq(v) { seq = v; }, get LAUNDRY() { return LAUNDRY; }, set LAUNDRY(v) { LAUNDRY = v; } });

// Door locks and what happens at each door: openings, alarms, a low battery, a lock going offline, and remote unlocks.
// Alarms ring Security and managers (Urgent) and stay open until someone clears them with a note. A low battery becomes a
// Maintenance fault report once; an offline lock tells IT and Security. Security and managers open a door remotely with a
// reason; the front desk asks, and the door opens only when Security or a manager approves (approvals "Remote unlock").
// shortcut: events come from the demo button on Locks & Doors; the hotel server takes them from the lock system (TTLock).
import { keep } from "../saved";
import { EMPTY_HOTEL, type Role } from "../constants";
import { ROOMS } from "./property";
import { notify } from "./notify";
import { now, reportFault } from "./maintenance";
import { approvable, requestApproval, setApproverRoles, setApproverPeople } from "./approvals";
import { leadsOf } from "./staff";
import { lockSettings } from "./access";

export type DoorEventKind = "Opened" | "Remote unlock" | "Forced" | "Held open" | "Tampered" | "Low battery" | "Offline" | "Back online";
export const ALARMS: DoorEventKind[] = ["Forced", "Held open", "Tampered"];
export type DoorEvent = { id: string; at: Date; room: string; kind: DoorEventKind; by?: string; note?: string; clearedBy?: string; clearedAt?: Date; clearNote?: string };
export type Lock = { room: string; battery: number; online: boolean; faultRaised?: boolean };
/** Below this (per cent) a lock battery is low: Door Lock Settings. */
export const lowBattery = () => lockSettings().lowBattery;

// Who approves the desk's remote unlocks: managers, and Security's supervisors and managers at work (not every officer).
// Properties & Settings can name others as well; the Security leads keep approving.
setApproverRoles("Access & Security", ["MGT"]);
setApproverPeople("Access & Security", () => leadsOf("Security"), "Security supervisors and managers");
export const canUnlockDirectly = (role: Role | string) => role === "MGT" || role === "SEC";
export const canSeeDoorHistory = canUnlockDirectly;

// Every room's lock, made on first look so rooms added in setup get one. Two need attention on the demo day.
const SEEN = new Map<string, Lock>(EMPTY_HOTEL ? [] : ROOMS.map((r, i) => [r.id, { room: r.id, battery: i === 7 ? 15 : 60 + ((i * 37) % 40), online: i !== 12 }]));
const lockFor = (room: string) => { let l = SEEN.get(room); if (!l) SEEN.set(room, l = { room, battery: 100, online: true }); return l; };
const EVENTS: DoorEvent[] = [];
let seq = 0;
// The demo's offline lock went offline early this morning, so IT's list can say since when.
for (const l of SEEN.values()) if (!l.online) EVENTS.push({ id: `DE-${String(++seq).padStart(4, "0")}`, at: new Date(now().getTime() - 4 * 3_600_000), room: l.room, kind: "Offline" });
const log = (room: string, kind: DoorEventKind, by?: string, note?: string) => {
  const e: DoorEvent = { id: `DE-${String(++seq).padStart(4, "0")}`, at: now(), room, kind, by, note };
  EVENTS.unshift(e); return e;
};

export const locks = () => ROOMS.map(r => lockFor(r.id));
/** A new hotel's locks report nothing until their system is connected, so the app must not call them online. */
export const locksConnected = () => !EMPTY_HOTEL || EVENTS.length > 0;
export const lockOf = (room: string) => ROOMS.some(r => r.id === room) ? lockFor(room) : undefined;
export const doorEvents = (room?: string) => room ? EVENTS.filter(e => e.room === room) : EVENTS;
export const openAlarms = () => EVENTS.filter(e => ALARMS.includes(e.kind) && !e.clearedBy);

/** What the lock reports. `detail` is who or what opened it, or the battery level. */
export const recordDoorEvent = (room: string, kind: DoorEventKind, detail?: string) => {
  const l = lockOf(room); if (!l) return null;
  const e = log(room, kind, kind === "Opened" ? detail : undefined, kind === "Low battery" ? `${detail ?? l.battery}%` : undefined);
  if (ALARMS.includes(kind))
    notify("door.alarm", { title: `Room ${room}: door ${kind === "Forced" ? "forced" : kind === "Held open" ? "held open" : "tampered with"}`, body: "Go to the room and clear the alarm with what you found.", link: { screen: "room-access", label: "Locks & Doors" } });
  if (kind === "Low battery") {
    l.battery = Number(detail ?? l.battery);
    if (!l.faultRaised) {
      l.faultRaised = true; // one report until the battery is changed
      reportFault({ title: "Door lock battery low", location: `Room ${room}`, room, desc: `The lock reports ${l.battery}% battery. Change it before it stops opening.`, reportedBy: "Door lock", dept: "Access & Security", guestCannotUse: false, danger: false });
    }
  }
  if (kind === "Offline") { l.online = false; notify("lock.offline", { title: `Room ${room}'s lock is offline`, body: "Keys still work on the lock, but changes and remote unlock wait until it is back.", link: { screen: "room-access", label: "Locks & Doors" } }); }
  if (kind === "Back online") l.online = true;
  return e;
};
/** Someone went to the door and says what they found. */
export const clearAlarm = (id: string, by: string, role: Role | string, note: string): string | null => {
  const e = EVENTS.find(x => x.id === id);
  if (!e || !ALARMS.includes(e.kind) || e.clearedBy) return "That alarm is already cleared.";
  if (!canUnlockDirectly(role)) return "Only Security or a manager clears an alarm.";
  if (note.trim().length < 3) return "Say what you found at the door.";
  Object.assign(e, { clearedBy: by, clearedAt: now(), clearNote: note.trim() }); return null;
};
export const batteryChanged = (room: string) => { const l = lockOf(room); if (l) Object.assign(l, { battery: 100, faultRaised: false }); };

/** Security and managers open a door now, with a reason. */
export const remoteUnlock = (room: string, by: string, role: Role | string, reason: string): string | null => {
  const l = lockOf(room); if (!l) return "There is no such room.";
  if (!canUnlockDirectly(role)) return "Ask Security or a manager to open it.";
  if (reason.trim().length < 3) return "Say why the door is opened.";
  if (!l.online) return `Room ${room}'s lock is offline, so it cannot be opened remotely.`;
  log(room, "Remote unlock", by, reason.trim()); return null;
};
const openDoor = approvable("door.unlock", (approver, room: string, reason: string, by: string) => { if (!lockOf(room)?.online) return false; log(room, "Remote unlock", approver, `${reason}. Asked by ${by}`); return true; });
/** The front desk asks; the door opens only when Security or a manager approves. Nobody approves their own. */
export const askRemoteUnlock = (room: string, by: string, reason: string): string | null => {
  if (!lockOf(room)) return "There is no such room.";
  if (reason.trim().length < 3) return "Say why the door should be opened.";
  requestApproval({ kind: "Remote unlock", dept: "Access & Security", ref: room, title: `Room ${room}`, detail: "Open the door remotely", reason: reason.trim(), requestedBy: by,
    change: openDoor(room, reason.trim(), by) });
  return null;
};

keep("doors", { SEEN, EVENTS, get seq() { return seq; }, set seq(v) { seq = v; } });

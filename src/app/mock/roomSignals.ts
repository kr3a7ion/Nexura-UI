// What one department tells another about a room or a guest (guide v2.1, section 4, handshakes H1, H5, H6 and H8).
// Each signal is worked out from the record that owns the fact, so it clears by itself when that record changes:
//   H1 Rush            Front Office asks Housekeeping to turn a room first because its guest is on the way.
//   H5 Lost & Found    an item Housekeeping holds for a guest shows at check-out and on the guest's profile.
//   H6 Long DND        Do not disturb on for 24 hours or more asks Security for a welfare check.
//   H8 Out of order    a room Maintenance has closed is blocked on the tape chart, and a booking in it is a conflict.
// shortcut: kept in memory like the rest of the demo; the hotel server stores rushes, DND times and checks.
import { APP_NAME } from "../brand/name";
import { keep } from "../saved";
import { BUSINESS_DATE, EMPTY_HOTEL } from "../constants";
import {
  ARRIVALS,
  STAYS,
  gridBookings,
  type GridBooking,
  type Stay,
} from "./frontOffice";
import {
  FOUND_ITEMS,
  hkStatus,
  updateRoom,
  hkRooms,
  type FoundItem,
} from "./housekeeping";
import { now, resolveDue, workOrders, type WorkOrder } from "./maintenance";
import { notify } from "./notify";
import { ROOMS } from "./property";
import { assignRoom, moveStay, roomsForBooking, roomsToMoveTo } from "./hotel";

const DAY = 86_400_000;
const dayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const at = (dayOffset: number, h: number, m = 0) =>
  new Date(
    BUSINESS_DATE.getFullYear(),
    BUSINESS_DATE.getMonth(),
    BUSINESS_DATE.getDate() + dayOffset,
    h,
    m,
  );
const hhmm = (d: Date) =>
  d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

// ── H1 Rush ────────────────────────────────────────────────────────────────────────────────────────
/** A request to turn a room before anything else, because its guest arrives at `eta` today. */
export type Rush = {
  room: string;
  booking: string;
  guest: string;
  eta: string;
  by: string;
  at: Date;
};
const RUSHES: Rush[] = EMPTY_HOTEL
  ? []
  : [
      {
        room: "303",
        booking: "BK-2856",
        guest: "Aisha Mohammed",
        eta: "15:30",
        by: "Chioma Nwosu",
        at: at(0, 9, 50),
      },
    ];

/** The open rush on a room. A rush ends when the room passes inspection, and when its guest no longer arrives
 *  in this room (moved, checked in or a no-show). The guest's name and time are read from the booking as it is now. */
export const rushOf = (room: string): Rush | undefined => {
  if (hkStatus(room) === "Inspected") return undefined;
  const r = RUSHES.find((x) => x.room === room && ARRIVALS.some((a) => a.id === x.booking && a.room === room));
  const a = r && ARRIVALS.find((x) => x.id === r.booking);
  return r && a ? { ...r, guest: a.guest, eta: a.eta } : undefined;
};
/** When the guest is due, on today's business date; a booking with no time given counts from check-in time. */
export const rushDue = (r: Pick<Rush, "eta">, checkInTime = "14:00") => {
  const [h, m] = (/^\d{1,2}:\d{2}$/.test(r.eta) ? r.eta : checkInTime)
    .split(":")
    .map(Number);
  return at(0, h, m);
};

export const whyNotRush = (room: string, booking: string): string | null => {
  const a = ARRIVALS.find((x) => x.id === booking);
  if (!a) return "Only a guest arriving today can have their room rushed.";
  if (a.room !== room) return `${a.guest} is not booked in room ${room}.`;
  if (closureOf(room))
    return `Room ${room} is out of order. Give ${a.guest} another room first.`;
  if (hkStatus(room) === "Inspected") return `Room ${room} is already ready.`;
  if (rushOf(room)) return `Housekeeping already has room ${room} as a rush.`;
  return null;
};

/** Front Office asks Housekeeping to turn the room first. The room goes to the top of its column with a countdown to the arrival. */
export const requestRush = (
  room: string,
  booking: string,
  by: string,
): string | null => {
  const why = whyNotRush(room, booking);
  if (why) return why;
  const a = ARRIVALS.find((x) => x.id === booking)!;
  RUSHES.push({ room, booking, guest: a.guest, eta: a.eta, by, at: now() });
  updateRoom(room, { priority: true });
  const attendant = hkRooms().find((r) => r.id === room)?.attendant;
  notify("arrival.rushRoom", {
    title: `Rush: room ${room}`,
    body: `${a.guest} arrives ${a.eta ? `at ${a.eta}` : "today"}. Turn this room first.`,
    people: attendant ? [attendant] : [],
    by,
    link: { screen: "hk-board", label: "Housekeeping Board" },
  });
  return null;
};

// ── H5 Lost & Found ────────────────────────────────────────────────────────────────────────────────
/** Items Housekeeping still holds for a guest, matched on the booking first and then the guest's name. */
export const heldFor = (guest: { id?: string; guest: string }): FoundItem[] =>
  FOUND_ITEMS.filter(
    (i) =>
      i.status === "Held" &&
      ((guest.id && i.guestRes === guest.id) ||
        i.guest.trim().toLowerCase() === guest.guest.trim().toLowerCase()),
  );

// ── H6 Long Do not disturb ─────────────────────────────────────────────────────────────────────────
export const WELFARE_HOURS = 24;
export const WELFARE_OUTCOMES = [
  "Guest answered, all well",
  "Guest asked to be left alone",
  "No answer",
] as const;
export type WelfareOutcome = (typeof WELFARE_OUTCOMES)[number];
export type WelfareCheck = {
  stay: string;
  room: string;
  by: string;
  at: Date;
  outcome: WelfareOutcome;
  note: string;
};

// When each guest put Do not disturb on. A stay with DND and no time here put it on at 07:00 today.
const DND_SINCE: Record<string, Date> = EMPTY_HOTEL
  ? {}
  : { "BK-2845": at(-1, 9, 0), "BK-2843": at(-1, 22, 0) };
const CHECKS: WelfareCheck[] = EMPTY_HOTEL
  ? []
  : [
      {
        stay: "BK-2845",
        room: "302",
        by: "Amaka Osei",
        at: at(0, 9, 30),
        outcome: "No answer",
        note: "Knocked twice, no reply.",
      },
      {
        stay: "BK-2843",
        room: "203",
        by: "Night manager",
        at: at(0, 8, 0),
        outcome: "Guest answered, all well",
        note: "Late check-out agreed.",
      },
    ];

export const dndSince = (s: Pick<Stay, "id" | "dnd">) =>
  s.dnd ? (DND_SINCE[s.id] ?? at(0, 7, 0)) : undefined;
export const dndHours = (s: Pick<Stay, "id" | "dnd">) => {
  const since = dndSince(s);
  return since ? (now().getTime() - since.getTime()) / 3_600_000 : 0;
};
export const welfareChecks = (stay: string) =>
  CHECKS.filter((c) => c.stay === stay).sort(
    (a, b) => b.at.getTime() - a.at.getTime(),
  );

/** A check is due once DND has been on for 24 hours, unless someone saw the guest well in the last 24 hours.
 *  "No answer" never counts as seeing them, so the check stays due until someone does. */
export const welfareDue = (s: Pick<Stay, "id" | "dnd">) => {
  if (dndHours(s) < WELFARE_HOURS) return false;
  const seen = welfareChecks(s.id).find((c) => c.outcome !== "No answer");
  return (
    !seen || now().getTime() - seen.at.getTime() >= WELFARE_HOURS * 3_600_000
  );
};
/** Guests whose Do not disturb has run 24 hours or more, longest first. */
export const longDnd = () =>
  STAYS.filter((s) => s.dnd && dndHours(s) >= WELFARE_HOURS).sort(
    (a, b) => dndHours(b) - dndHours(a),
  );
export const welfareDueList = () => longDnd().filter(welfareDue);

// Security and the desk hear once per stay when a check falls due. Screens call this when they open, never while drawing.
const TOLD = new Set<string>();
export const announceWelfareChecks = () => {
  for (const s of welfareDueList()) {
    if (TOLD.has(s.id)) continue;
    TOLD.add(s.id);
    notify("dnd.welfare", {
      title: `Welfare check: room ${s.room}`,
      body: `${s.guest} has had Do not disturb on for ${Math.floor(dndHours(s))} hours. Knock first. If nobody answers, tell the duty manager and enter with a second person.`,
      by: APP_NAME,
      link: { screen: "dnd-log", label: "DND Log" },
    });
  }
};

export const recordWelfareCheck = (
  stay: string,
  by: string,
  outcome: WelfareOutcome,
  note: string,
): string | null => {
  const s = STAYS.find((x) => x.id === stay);
  if (!s) return "That guest has checked out.";
  if (!s.dnd) return `Room ${s.room} no longer has Do not disturb on.`;
  if (!WELFARE_OUTCOMES.includes(outcome)) return "Choose what happened.";
  if (outcome !== "Guest answered, all well" && note.trim().length < 5)
    return "Say what you did, so the next person knows.";
  CHECKS.push({
    stay,
    room: s.room,
    by,
    at: now(),
    outcome,
    note: note.trim(),
  });
  if (outcome === "Guest answered, all well") TOLD.delete(stay); // a later 24 hours tells them again
  return null;
};

/** The guest turns Do not disturb on or off, until a time if they gave one. Turning it on starts the 24-hour clock again. */
export const setDnd = (room: string, on: boolean, until?: Date) => {
  const s = STAYS.find((x) => x.room === room);
  if (!s) return;
  s.dnd = on;
  s.dndUntil = on ? until : undefined;
  if (on) DND_SINCE[s.id] = now();
  else {
    delete DND_SINCE[s.id];
    TOLD.delete(s.id);
  }
};

/** This time ("14:00") so many days from today. Null once it has passed. */
export const clockAt = (time: string, daysOn: number) => {
  const [h, m] = time.split(":").map(Number), d = new Date(now());
  d.setHours(h, m, 0, 0);
  d.setDate(d.getDate() + daysOn);
  return d > now() ? d : null;
};
/** Lifts Do not disturb where its time is up. Runs with the suite's minute timer. */
export const liftDueDnd = () => {
  for (const s of STAYS) if (s.dnd && s.dndUntil && s.dndUntil <= now()) setDnd(s.room, false);
};

// ── H8 Out of order ────────────────────────────────────────────────────────────────────────────────
/** A room Maintenance has closed: from the day the job was raised to the day it is due fixed, and never ending before today. */
/** `overdue`: the job is past its due time and still open, so the room stays closed until Maintenance clears it. */
export type Closure = { room: string; job: WorkOrder; from: Date; until: Date; overdue: boolean };
const OPEN_ENDED = 366; // days an overdue closure is drawn ahead: "until it is fixed"
export const closures = (): Closure[] =>
  workOrders()
    .filter(
      (w) =>
        w.room &&
        w.outOfOrder &&
        w.status !== "Closed" &&
        w.status !== "Cancelled",
    )
    .map((w) => ({
      room: w.room!,
      job: w,
      from: dayOf(w.reportedAt),
      ...(resolveDue(w).getTime() < now().getTime()
        ? { overdue: true, until: new Date(dayOf(BUSINESS_DATE).getTime() + OPEN_ENDED * DAY) }
        : { overdue: false, until: new Date(Math.max(dayOf(resolveDue(w)).getTime(), dayOf(BUSINESS_DATE).getTime())) }),
    }));
export const closureOf = (room: string) =>
  closures().find((c) => c.room === room);
/** The closure covering a night, if the room is closed that night. */
export const closedOn = (room: string, night: Date) => {
  const n = dayOf(night).getTime();
  return closures().find(
    (c) => c.room === room && n >= c.from.getTime() && n <= c.until.getTime(),
  );
};

export type Conflict = { booking: GridBooking; closure: Closure };
/** Bookings in a closed room on a night it is closed, soonest first. A guest already in the room is a conflict too. */
export const outOfOrderConflicts = (): Conflict[] => {
  const list: Conflict[] = [];
  for (const b of gridBookings()) {
    if (!b.room) continue;
    const c = closures().find(
      (x) =>
        x.room === b.room &&
        dayOf(b.checkin).getTime() <= x.until.getTime() &&
        dayOf(b.checkout).getTime() >
          Math.max(x.from.getTime(), dayOf(BUSINESS_DATE).getTime()),
    );
    if (c) list.push({ booking: b, closure: c });
  }
  return list.sort(
    (a, b) => a.booking.checkin.getTime() - b.booking.checkin.getTime(),
  );
};

/** Rooms closed on any night of a window, for screens that list rooms with bookings only. */
export const roomsClosedIn = (from: Date, days: number) =>
  ROOMS.filter((r) =>
    closures().some(
      (c) =>
        c.room === r.id &&
        c.from.getTime() < from.getTime() + days * DAY &&
        c.until.getTime() >= dayOf(from).getTime(),
    ),
  ).map((r) => r.id);


/** The room the desk is offered for a booking caught in a closed room: the same type, ready rooms first. */
export const roomToMoveTo = (c: Conflict): string | undefined => {
  if (c.booking.status !== "Checked in") return roomsForBooking(c.booking.id).find(r => !closureOf(r));
  const type = ROOMS.find(r => r.id === c.booking.room)?.type;
  const free = roomsToMoveTo(c.booking.id).filter(r => !closureOf(r.id));
// Same type only: moveStay keeps the nightly rate, so a different type would be a rate change that needs approval.
  return free.find((r) => r.type === type)?.id;
};
/** Moves the booking, or the guest already in the room, out of the closed room. */
export const moveOutOfClosedRoom = (c: Conflict, room: string, by: string): string | null => {
  if (closureOf(room)) return `Room ${room} is out of order too.`;
  const reason = `Room ${c.booking.room} is out of order (${c.closure.job.id}).`;
  if (c.booking.status === "Checked in") return moveStay(c.booking.id, room, by, reason);
  return assignRoom(c.booking.id, room) ? null : `Room ${room} is not free for that booking.`;
};

keep("roomSignals", { RUSHES, DND_SINCE, CHECKS, TOLD });

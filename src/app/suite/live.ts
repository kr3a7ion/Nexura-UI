// What the top bar shows on every screen (PRD B2): today's hotel numbers, read from the records, and the
// signed-in role's main action.
import type { Role } from "../constants";
import { ARRIVALS, departures } from "../mock/frontOffice";
import { roomsTonight } from "../mock/rooms";
import { STATUS, type NetState } from "../tokens";
import { activity } from "../mock/activity";
import { locks, openAlarms } from "../mock/doors";
import { route } from "../mock/notify";

/** Occupancy tonight, arrivals still due today, and departures today, as the top bar's glass pills. */
export const liveCounts = () => {
  // Same figure as the Front Office occupancy card: rooms sold tonight of the rooms that can be sold.
  const { sold, toSell } = roomsTonight();
  const occupancy = toSell ? Math.round((sold / toSell) * 100) : 0;
  return [
    { label: "occupancy", value: `${occupancy}%`, bg: STATUS.checkedIn.pill, ink: STATUS.checkedIn.ink },
    { label: ARRIVALS.length === 1 ? "arrival" : "arrivals", value: ARRIVALS.length, bg: STATUS.ready.pill, ink: STATUS.ready.ink },
    { label: departures().length === 1 ? "departure" : "departures", value: departures().length, bg: STATUS.group.pill, ink: STATUS.group.ink },
  ];
};

type MainAction = { label: string; title: string; screen: string };
const MAIN: Partial<Record<Role, MainAction>> = {
  MGT: { label: "New booking", title: "New Reservation", screen: "new-reservation" },
  FD: { label: "New booking", title: "New Reservation", screen: "new-reservation" },
  RSV: { label: "New booking", title: "New Reservation", screen: "new-reservation" },
  MX: { label: "New job", title: "Work Orders", screen: "work-orders" },
  RT: { label: "New order", title: "POS Terminal", screen: "pos-terminal" },
  STH: { label: "New request", title: "Store Requests", screen: "store-requests" },
  FLT: { label: "Vehicle request", title: "Vehicle Requests", screen: "vehicle-requests" },
};

/** The role's main action for the top bar's gradient button, or none if the role can't open that screen. */
export const mainActionFor = (role: Role, opens: (screen: string) => boolean) => {
  const action = MAIN[role];
  return action && opens(action.screen) ? action : undefined;
};

// ── Where the hotel's data stands (guide v2.1, 1.4 and 6) ────────────────────────────────────────────────────────
// The hotel server is always the source of truth; the cloud only keeps a copy. So "offline" means the internet is down
// and the hotel keeps working; only an unreachable hotel server stops work.

/** The top bar's sync pill state. */
export const netState = (s: { serverDown: boolean; offline: boolean; syncing: number }): NetState =>
  s.serverDown ? "lanError" : s.offline ? "offline" : s.syncing > 0 ? "syncing" : "online";

/** A mark in the activity log, taken when the internet drops; `changesSince` counts what was recorded after it. */
export const changeMark = () => activity().length;
export const changesSince = (mark: number) => Math.max(0, activity().length - mark);

/** What the red Urgent banner shows this role: open door alarms and offline locks, to the roles those alerts go to.
 *  It stays until Security clears the alarm or the lock comes back, so nobody misses it on another screen.
 *  It follows Who Is Told: if an admin lowers either alert below Urgent, it leaves the banner too. */
const isUrgentFor = (event: "door.alarm" | "lock.offline", role: Role) => { const r = route(event); return r.level === "Urgent" && r.roles.includes(role); };
export const urgentFor = (role: Role): { id: string; text: string }[] => [
  ...(isUrgentFor("door.alarm", role)
    ? openAlarms().map(e => ({ id: e.id, text: `Room ${e.room}: door ${e.kind === "Forced" ? "forced" : e.kind === "Held open" ? "held open" : "tampered with"}` }))
    : []),
  ...(isUrgentFor("lock.offline", role)
    ? locks().filter(l => !l.online).map(l => ({ id: `lock-${l.room}`, text: `Room ${l.room}'s lock is offline` }))
    : []),
];

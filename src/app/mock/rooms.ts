// Where each room stands right now, worked out from the department that owns each fact:
// Front Office owns guests, Maintenance owns out of order, Housekeeping owns clean.
// No screen stores a room state, so two screens can never disagree about a room.
import { STAYS, ARRIVALS, roomNightsToday, stayDates } from "./frontOffice";
import { businessDay } from "./day";
import { hkStatus } from "./housekeeping";
import { isOutOfOrder } from "./maintenance";
import { ROOMS } from "./property";

export const ROOM_STATES = ["Occupied", "Arriving today", "Out of order", "Being cleaned", "Ready"] as const;
export type RoomState = typeof ROOM_STATES[number];
export const ROOM_STATE_COLOR: Record<RoomState, string> = {
  Occupied: "#1D4ED8", "Arriving today": "#0369A1", "Out of order": "#DC2626", "Being cleaned": "#B45309", Ready: "#16A34A",
};

export const roomState = (id: string): RoomState => {
  if (STAYS.some(s => s.room === id)) return "Occupied";
  if (isOutOfOrder(id)) return "Out of order";
  if (ARRIVALS.some(a => a.room === id)) return "Arriving today";
  const hk = hkStatus(id);
  return hk === "Clean" || hk === "Inspected" ? "Ready" : "Being cleaned";
};

export const roomCounts = () => ROOM_STATES.map(state => ({ state, color: ROOM_STATE_COLOR[state], count: ROOMS.filter(r => roomState(r.id) === state).length }));

/** A stay that sleeps here tonight: in a room on the register, checking out after today's business day. */
export const staysTonight = () => STAYS.filter(s => ROOMS.some(r => r.id === s.room) && stayDates(s, businessDay()).checkout > businessDay());
/** Rooms sold tonight against rooms that can be sold (every room minus out of order), and today's room revenue as Finance books it.
 *  A guest due out today is not counted; one checked in today is. */
export const roomsTonight = () => {
  const toSell = ROOMS.filter(r => !isOutOfOrder(r.id)).length, stays = staysTonight(), tonight = roomNightsToday();
  return { sold: Math.min(toSell, new Set(stays.map(s => s.room)).size), toSell, revenue: tonight.reduce((n, r) => n + r.amount, 0) };
};

// What the top bar shows on every screen (PRD B2): today's hotel numbers, read from the records, and the
// signed-in role's main action.
import type { Role } from "../constants";
import { ARRIVALS, departures } from "../mock/frontOffice";
import { roomsTonight } from "../mock/rooms";
import { STATUS } from "../tokens";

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

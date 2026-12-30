// The departments that run shifts (guide v2.1, section 5): each gets the same three screens, Roster, Shift Handover
// and Setup, built once and driven by this table. Maintenance had all three first (mx-roster, mx-handover, mx-setup)
// and keeps its own, richer versions; the seven below share one build.
import { keep } from "../saved";
import type { Screen } from "../constants";

export type TeamDept =
  | "front-office"
  | "housekeeping"
  | "restaurant-pos"
  | "access-security"
  | "inventory"
  | "finance"
  | "fleet";
export type ShiftName = "Morning" | "Afternoon" | "Night";
export const SHIFTS: { name: ShiftName; start: string; end: string }[] = [
  { name: "Morning", start: "07:00", end: "15:00" },
  { name: "Afternoon", start: "15:00", end: "23:00" },
  { name: "Night", start: "23:00", end: "07:00" },
];
/** The hotel's own hours, from first-run setup, in the order of the day: morning, afternoon, night. */
export const setHotelShifts = (own: { start: string; end: string }[]) =>
  SHIFTS.forEach((s, i) => { if (own[i]) Object.assign(s, { start: own[i].start, end: own[i].end }); });
export const shiftHours = (s: { start: string; end: string }) => `${s.start}–${s.end}`;
const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
/** The shift running at a time of day. One that ends before it starts runs past midnight. */
export const shiftRunningAt = (d: Date): ShiftName => {
  const m = d.getHours() * 60 + d.getMinutes();
  return SHIFTS.find((s) => { const a = mins(s.start), b = mins(s.end); return a < b ? m >= a && m < b : m >= a || m < b; })?.name ?? "Night";
};

export type Team = {
  id: TeamDept;
  /** The name on the menu and in headings. */
  name: string;
  /** The department as HR writes it on a staff record (mock/staff.ts). */
  hrDept: string;
  roster: Screen;
  handover: Screen;
  setup: Screen;
  /** The fewest people each shift needs before the roster flags it amber. 0 means the shift does not run. */
  cover: Record<ShiftName, number>;
};

const team = (
  id: TeamDept,
  name: string,
  hrDept: string,
  prefix: string,
  cover: Team["cover"],
): Team => ({
  id,
  name,
  hrDept,
  roster: `${prefix}-roster` as Screen,
  handover: `${prefix}-handover` as Screen,
  setup: `${prefix}-setup` as Screen,
  cover,
});

export const TEAMS: Team[] = [
  team("front-office", "Front Office", "Front Desk", "fo", {
    Morning: 2,
    Afternoon: 1,
    Night: 1,
  }),
  team("housekeeping", "Housekeeping", "Housekeeping", "hk", {
    Morning: 2,
    Afternoon: 0,
    Night: 0,
  }),
  team("restaurant-pos", "Restaurant & POS", "Restaurant", "rt", {
    Morning: 1,
    Afternoon: 1,
    Night: 0,
  }),
  team("access-security", "Access & Security", "Security", "sec", {
    Morning: 1,
    Afternoon: 0,
    Night: 1,
  }),
  team("inventory", "Store House", "Store house", "sth", {
    Morning: 1,
    Afternoon: 0,
    Night: 0,
  }),
  team("finance", "Finance", "Finance", "fin", {
    Morning: 1,
    Afternoon: 0,
    Night: 0,
  }),
  team("fleet", "Fleet", "Fleet", "fleet", {
    Morning: 2,
    Afternoon: 0,
    Night: 0,
  }),
];

export const teamOf = (id: TeamDept) => TEAMS.find((t) => t.id === id)!;
/** Which team a triad screen belongs to, and which of the three it is. */
export const teamScreen = (
  screen: string,
): { team: Team; kind: "roster" | "handover" | "setup" } | null => {
  for (const t of TEAMS)
    for (const kind of ["roster", "handover", "setup"] as const)
      if (t[kind] === screen) return { team: t, kind };
  return null;
};

keep("teams", { SHIFTS });

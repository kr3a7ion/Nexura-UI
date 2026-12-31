// One roster for every department that runs shifts (guide v2.1, 5.1). People come from HR's staff list, scoped to
// the department; leave and today's absences come from HR too, so the roster never offers someone who is away.
// Each person works Morning, Afternoon or Night on a day, or is off. A shift with fewer people than the department
// needs is "short" and shows amber.
// shortcut: the week's pattern is worked out from each person's usual shift on their HR record, with two rest days;
// only the changes a supervisor makes are stored. The hotel server keeps every day once it exists.
import { keep } from "../saved";
import { businessDay } from "./day";
import { leaves, reasonFor } from "./leave";
import { addDays, dayKey, parseDay, weekStart } from "./roster";
import { stateOf } from "./attendance";
import { notify } from "./notify";
import { leadsOf, staffAll, staffRecord, type StaffRecord } from "./staff";
import { plansGuard } from "./guardCompany";
import { securityNeed } from "./posts";
import { SHIFTS, teamOf, type ShiftName, type TeamDept } from "./teams";

export type CellState = "On" | "Off" | "On leave" | "Absent";
export type RosterCell = {
  person: string;
  date: string;
  shift: ShiftName | null;
  state: CellState;
  why?: string;
  changedBy?: string;
};
export type ShortShift = {
  date: string;
  shift: ShiftName;
  have: number;
  need: number;
};
type By = { name: string; role: string };

export const today = () => dayKey(businessDay());

/** Everyone HR has in the department who is on staff (active or on leave), in staff-list order. */
export const teamPeople = (dept: TeamDept): StaffRecord[] =>
  staffAll().filter(
    (s) =>
      s.dept === teamOf(dept).hrDept &&
      (s.status === "Active" || s.status === "On Leave"),
  );

/** The shift a person usually works, read from their HR record ("Night 23:00–07:00", "Evening 15:00–23:00", "Rotating"). */
const usualShift = (r: StaffRecord, week: number, n: number): ShiftName => {
  if (/night/i.test(r.shift)) return "Night";
  if (/afternoon|evening/i.test(r.shift)) return "Afternoon";
  if (/rotating/i.test(r.shift)) return SHIFTS[(week + n) % SHIFTS.length].name;
  return "Morning";
};
const EPOCH = "2024-01-01"; // a Monday: weeks are counted from it so a rotating person changes shift each week
const weekNo = (date: string) =>
  Math.floor(
    (parseDay(weekStart(date)).getTime() - parseDay(EPOCH).getTime()) /
      (7 * 86400000),
  );
/** Two rest days in a row, staggered through the team so the whole team is never off together. */
const isRestDay = (n: number, date: string) => {
  const dow = (parseDay(date).getDay() + 6) % 7,
    first = (5 + n * 3) % 7;
  return dow === first || dow === (first + 1) % 7;
};
const planned = (r: StaffRecord, n: number, date: string): ShiftName | null =>
  isRestDay(n, date) ? null : usualShift(r, weekNo(date), n);

// Changes a supervisor made, by "person|date". null means rostered off.
const CHANGES = new Map<string, { shift: ShiftName | null; by: string }>();
const key = (p: string, d: string) => `${p}|${d}`;

const onLeave = (r: StaffRecord, date: string) => {
  const l = leaves().find(
    (x) =>
      x.staff === r.name &&
      x.status === "Approved" &&
      x.from <= date &&
      date <= x.to,
  );
  if (l) return reasonFor(l.type);
  // HR marked them on leave without dates: from today on, until HR marks them back.
  return r.status === "On Leave" && date >= today() ? "On leave (HR)" : null;
};

/** One person's day: their shift, and whether HR has them away. */
export const cell = (
  dept: TeamDept,
  person: string,
  date: string,
): RosterCell => {
  const people = teamPeople(dept),
    n = people.findIndex((p) => p.name === person),
    r = people[n];
  if (!r) return { person, date, shift: null, state: "Off" };
  const change = CHANGES.get(key(person, date));
  const shift = change ? change.shift : planned(r, n, date);
  const leave = onLeave(r, date);
  if (leave) return { person, date, shift, state: "On leave", why: leave };
  if (!shift)
    return { person, date, shift, state: "Off", changedBy: change?.by };
  // Today, HR's attendance decides: someone marked absent does not count towards the shift.
  if (date === today() && stateOf(person) === "Absent")
    return {
      person,
      date,
      shift,
      state: "Absent",
      why: "Marked absent today",
      changedBy: change?.by,
    };
  return { person, date, shift, state: "On", changedBy: change?.by };
};

/** The people working a shift on a day: rostered on it and not away. */
export const onShift = (dept: TeamDept, date: string, shift: ShiftName) =>
  teamPeople(dept)
    .map((p) => cell(dept, p.name, date))
    .filter((c) => c.state === "On" && c.shift === shift)
    .map((c) => c.person);

export const need = (dept: TeamDept, shift: ShiftName) =>
  dept === "access-security" ? securityNeed(shift) : teamOf(dept).cover[shift]; // Security counts by post

/** Shifts with fewer people than the department needs, day by day from `from` to `to`. */
export const shortShifts = (
  dept: TeamDept,
  from: string,
  to: string,
): ShortShift[] => {
  const out: ShortShift[] = [];
  for (let d = from; d <= to; d = addDays(d, 1))
    for (const s of SHIFTS) {
      const want = need(dept, s.name),
        have = onShift(dept, d, s.name).length;
      if (want > 0 && have < want)
        out.push({ date: d, shift: s.name, have, need: want });
    }
  return out;
};

/** Who plans a department's roster: hotel managers, and the department's own supervisors and managers who are at work. */
export const canPlan = (by: By, dept: TeamDept) => {
  if (by.role === "MGT") return true;
  const me = staffRecord(by.name);
  return (
    !!me &&
    me.dept === teamOf(dept).hrDept &&
    me.status === "Active" &&
    (me.level ?? "Staff") !== "Staff"
  );
};

/** Security's rule: nobody works a morning straight after a night. Returns why this shift breaks it, or null. */
export const tooTired = (
  dept: TeamDept,
  person: string,
  date: string,
  shift: ShiftName | null,
): string | null => {
  if (dept !== "access-security") return null;
  const works = (d: string, s: ShiftName) => {
    const c = cell(dept, person, d);
    return c.shift === s && c.state !== "On leave";
  };
  if (shift === "Morning" && works(addDays(date, -1), "Night"))
    return `${person} works the night before and would not have slept.`;
  if (shift === "Night" && works(addDays(date, 1), "Morning"))
    return `${person} is on the next morning and would not have slept.`;
  return null;
};

/** Low level: write one day on the roster without checks (the demo's week). */
export const recordShift = (
  person: string,
  date: string,
  shift: ShiftName | null,
  by: string,
) => {
  CHANGES.set(key(person, date), { shift, by });
};

/** Put someone on a shift, or off (null). `where` names the post for the person told. Returns why not, or null when done. */
export const setShift = (
  by: By,
  dept: TeamDept,
  person: string,
  date: string,
  shift: ShiftName | null,
  where?: string,
): string | null => {
  // An outside company's supervisor plans its own guards and nobody else.
  const outside = !canPlan(by, dept) && plansGuard(by.name, person);
  if (!canPlan(by, dept) && !outside)
    return `Only ${teamOf(dept).name}'s supervisors and managers change the roster.`;
  if (!teamPeople(dept).some((p) => p.name === person))
    return `${person} is not in ${teamOf(dept).name}.`;
  if (person === by.name)
    return "Nobody changes their own shifts. Ask another supervisor or a manager.";
  if (date < today()) return "Past days stay as they were worked.";
  const now = cell(dept, person, date);
  if (now.state === "On leave")
    return `${person} is on ${now.why?.toLowerCase()} that day. HR changes leave, not the roster.`;
  if (now.shift === shift) return null;
  const tired = tooTired(dept, person, date, shift);
  if (tired) return tired;
  CHANGES.set(key(person, date), { shift, by: by.name });
  const day = parseDay(date).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
  notify("roster.changed", {
    title: shift
      ? `You are on the ${shift.toLowerCase()} shift ${day}${where ? `, ${where}` : ""}`
      : `You are now off ${day}`,
    body: `Changed by ${by.name}.`,
    people: [person],
    by: by.name,
    link: { screen: teamOf(dept).roster, label: "Roster" },
  });
  if (outside)
    notify("roster.changed", {
      title: `${by.name} moved ${person}`,
      body: shift
        ? `${day}: ${shift.toLowerCase()} shift${where ? `, ${where}` : ""}.`
        : `Off on ${day}.`,
      people: leadsOf(teamOf(dept).hrDept),
      by: by.name,
      link: { screen: teamOf(dept).roster, label: "Roster" },
    });
  return null;
};

/** For tests: forget every change. */
export const resetRoster = () => CHANGES.clear();

keep("teamRoster", { CHANGES });

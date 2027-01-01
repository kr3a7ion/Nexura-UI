// Security's roster by place: who covers the main gate, the patrol and the control room on each shift. The shift itself
// lives on the shared roster (teamRoster.ts); this file adds where the person stands, finds places with nobody, and lets a
// guard say early that they can't come. People needed at each place come from Setup (posts.ts).
import { APP_NAME } from "../brand/name";
import { keep } from "../saved";
import { EMPTY_HOTEL } from "../constants";
import { now } from "./maintenance";
import { notify } from "./notify";
import { PLACES, canStandAt, placeNeed, placeWords, postOf, securityPeople, usualPlace, type Place } from "./posts";
import { addDays, dayKey, parseDay, weekStart } from "./roster";
import { leadsOf } from "./staff";
import { plansGuard, plansGuards } from "./guardCompany";
import { SHIFTS, shiftRunningAt, type ShiftName } from "./teams";
import { canPlan, cell, recordShift, setShift, teamPeople, today, tooTired } from "./teamRoster";

const DEPT = "access-security" as const;
type By = { name: string; role: string };
export type Slot = { date: string; shift: ShiftName; place: Place };

// Where someone stands on a day when it is not their usual place, by "person|date".
const STANDS = new Map<string, Place>();
const key = (person: string, date: string) => `${person}|${date}`;
export const placeOn = (person: string, date: string): Place => STANDS.get(key(person, date)) ?? usualPlace(person);

/** Low level: write where someone stands on a day, without checks (the demo). */
export const standAt = (person: string, date: string, place: Place) => { if (place === usualPlace(person)) STANDS.delete(key(person, date)); else STANDS.set(key(person, date), place); };

/** The people at a place on a shift: rostered there and not away. */
export const at = (s: Slot) => teamPeople(DEPT).filter(p => { const c = cell(DEPT, p.name, s.date); return c.state === "On" && c.shift === s.shift && placeOn(p.name, s.date) === s.place; }).map(p => p.name);
/** Rostered there but on leave or absent, so the planner sees why the place is empty. */
export const awayFrom = (s: Slot) => teamPeople(DEPT).filter(p => { const c = cell(DEPT, p.name, s.date); return (c.state === "On leave" || c.state === "Absent") && c.shift === s.shift && placeOn(p.name, s.date) === s.place; }).map(p => p.name);

/** The shift running now. After midnight the night still belongs to the day it started. */
export const slotNow = (t = now()): Omit<Slot, "place"> => { const shift = shiftRunningAt(t), day = dayKey(t); return { shift, date: shift === "Night" && t.getHours() < 12 ? addDays(day, -1) : day }; };
export const slotAfter = ({ date, shift }: Omit<Slot, "place">): Omit<Slot, "place"> => { const i = SHIFTS.findIndex(s => s.name === shift); return i === SHIFTS.length - 1 ? { date: addDays(date, 1), shift: SHIFTS[0].name } : { date, shift: SHIFTS[i + 1].name }; };
/** The next shift this place is needed or covered, within two days. */
export const nextAt = (place: Place, from = slotNow()): (Slot & { people: string[] }) | undefined => {
  let s = from;
  for (let i = 0; i < SHIFTS.length * 2; i++) { s = slotAfter(s); const people = at({ ...s, place }); if (people.length || placeNeed(place, s.shift)) return { ...s, place, people }; }
};

export type Gap = Slot & { have: number; need: number };
export const gapAt = (s: Slot): Gap | null => { const need = placeNeed(s.place, s.shift), have = at(s).length; return have < need ? { ...s, have, need } : null; };
/** Places with too few people from a day to a day. Shifts already over are left out: nobody can fill them. */
export const gaps = (from: string, to: string, t = now()): Gap[] => {
  const live = slotNow(t), first = from > live.date ? from : live.date, out: Gap[] = [], order = SHIFTS.map(s => s.name);
  for (let date = first; date <= to; date = addDays(date, 1)) for (const shift of order) {
    if (date === live.date && order.indexOf(shift) < order.indexOf(live.shift)) continue;
    for (const place of PLACES) { const g = gapAt({ date, shift, place }); if (g) out.push(g); }
  }
  return out;
};

/** Hotel supervisors and managers move anyone; the outside company's supervisor moves only its own guards. */
export const mayMove = (by: By, person: string) => canPlan(by, DEPT) || plansGuard(by.name, person);
/** Does this person plan any of Security's roster? */
export const plansSecurity = (by: By) => canPlan(by, DEPT) || plansGuards(by.name);

export type Offer = { person: string; note: string; why?: string };
/** Everyone in Security for a place on a shift: those who can take it first, then those who can't and why. */
export const offers = (by: By, s: Slot): Offer[] => securityPeople().map((p): Offer => {
  const c = cell(DEPT, p.name, s.date), here = c.shift === s.shift && placeOn(p.name, s.date) === s.place;
  const note = c.state === "Off" || !c.shift ? "Off that day" : here ? "On it now" : `Now on the ${c.shift.toLowerCase()} shift, ${placeOn(p.name, s.date).toLowerCase()}`;
  const why = !mayMove(by, p.name) ? "The hotel's own staff. Ask the hotel's supervisor" : c.state === "On leave" ? "On leave" : c.state === "Absent" ? "Absent today" : p.name === by.name ? "Nobody plans their own shifts"
    : !canStandAt(p.name, s.place) ? p.agency ? "Not open to an outside company's guards" : `${postOf(p.name)}: that post can't work ${placeWords[s.place]}` : tooTired(DEPT, p.name, s.date, s.shift) ? "Would not have slept" : undefined;
  return { person: p.name, note, why };
}).sort((a, b) => Number(!!a.why) - Number(!!b.why) || Number(a.note !== "Off that day") - Number(b.note !== "Off that day"));

/** Put someone at a place on a shift. If they were elsewhere that day they move, and what they left shows as a gap. */
export const assign = (by: By, s: Slot, person: string): string | null => {
  if (!canStandAt(person, s.place)) return `${person} can't work ${placeWords[s.place]}. IT sets what each post opens.`;
  const before = cell(DEPT, person, s.date), was = placeOn(person, s.date), no = setShift(by, DEPT, person, s.date, s.shift, placeWords[s.place]);
  if (no) return no;
  standAt(person, s.date, s.place);
  // Same shift, another place: the shared roster has nothing to tell, so tell them here.
  if (before.shift === s.shift && was !== s.place) notify("roster.changed", { title: `You are ${placeWords[s.place]} on ${dayName(s.date)}`, body: `Same shift, changed by ${by.name}.`, people: [person], by: by.name, link: ROSTER });
  if (before.shift === s.shift && was !== s.place && !canPlan(by, DEPT)) notify("roster.changed", { title: `${by.name} moved ${person}`, body: `${dayName(s.date)}: ${placeWords[s.place]}, same shift.`, people: leadsOf("Security"), by: by.name, link: ROSTER });
  return null;
};
/** Put someone in place of the one person there. With two or more there, or the planner's own shift, they join instead. */
export const swapIn = (by: By, s: Slot, person: string): string | null => {
  const there = at(s), leaves = whoLeaves(by, s);
  if (leaves && !there.includes(person) && !mayMove(by, leaves)) return `${leaves} works for the hotel. Ask the hotel's supervisor to move them.`;
  const no = assign(by, s, person); if (no) return no;
  return leaves && !there.includes(person) ? takeOff(by, s, leaves) : null;
};
export const whoLeaves = (by: By, s: Slot) => { const there = at(s); return there.length === 1 && there.length >= placeNeed(s.place, s.shift) && there[0] !== by.name ? there[0] : undefined; };
/** Take someone off a shift. */
export const takeOff = (by: By, s: Slot, person: string) => setShift(by, DEPT, person, s.date, null);

export const dayName = (d: string) => parseDay(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
const ROSTER = { screen: "sec-roster", label: "Roster" };

// ── "I can't work a day": the guard says so early, and a supervisor finds someone else.
export type CannotCome = { id: number; person: string; date: string; reason: string; at: Date; kept?: string };
const ASKS: CannotCome[] = [];
/** Still to be dealt with: the person is still on that day. */
export const cannotCome = () => ASKS.filter(a => !a.kept && a.date >= today() && cell(DEPT, a.person, a.date).state === "On");
export const sayCannotCome = (by: By, date: string, reason: string): string | null => {
  if (!securityPeople().some(p => p.name === by.name)) return "Only people in Security use this.";
  if (date < today() || cell(DEPT, by.name, date).state !== "On") return "You have no shift that day.";
  if (reason.trim().length < 4) return "Say why, in a few words.";
  if (cannotCome().some(a => a.person === by.name && a.date === date)) return "Your supervisor already knows about that day.";
  ASKS.unshift({ id: (ASKS[0]?.id ?? 0) + 1, person: by.name, date, reason: reason.trim(), at: now() });
  notify("roster.cannotCome", { title: `${by.name} can't work on ${dayName(date)}`, body: `${reason.trim()}. They were to be ${placeWords[placeOn(by.name, date)]}.`, people: leadsOf("Security"), by: by.name, link: ROSTER });
  return null;
};
/** The supervisor spoke to them and they are coming after all. */
export const keepOn = (by: By, id: number): string | null => {
  const a = ASKS.find(x => x.id === id); if (!a || a.kept) return "That is already settled.";
  if (!canPlan(by, DEPT)) return "Only Security's supervisors and managers settle this.";
  a.kept = by.name;
  notify("roster.changed", { title: `You are still on for ${dayName(a.date)}`, body: `${by.name} kept your shift.`, people: [a.person], by: by.name, link: ROSTER });
  return null;
};

// ── A place with nobody on this shift or the next is told once, to those who can act on it.
const TOLD: string[] = [];
export const checkPlaces = (t = now()) => {
  const live = slotNow(t);
  for (const s of [live, slotAfter(live)]) for (const place of PLACES) {
    const id = `${s.date}|${s.shift}|${place}`; if (TOLD.includes(id)) continue;
    const g = gapAt({ ...s, place }); if (!g || g.have > 0) continue;
    TOLD.push(id);
    notify("post.empty", { title: s === live ? `Nobody is ${placeWords[place]} now` : `Nobody is ${placeWords[place]} next shift`, body: `${dayName(s.date)}, ${s.shift.toLowerCase()} shift. Choose someone on the roster.`, by: APP_NAME, link: ROSTER });
  }
};

// The demo's week, planned by the supervisor. Saturday night at the gate is still empty.
const WEEK: Record<string, (["M" | "A" | "N", Place?] | 0)[]> = {
  "Kemi Adebayo": [["M"], ["M"], ["M"], 0, 0, ["M"], ["M"]],
  "Hassan Lawan": [["N", "Patrol"], ["N", "Patrol"], 0, ["M"], ["M"], 0, 0],
  "Sani Bello": [["A"], ["A"], ["A"], ["A"], ["A"], 0, 0],
  "Joy Okoro": [["A", "Patrol"], ["A", "Patrol"], 0, 0, 0, ["A"], ["A"]],
  "Peter Udo": [["N"], ["N"], ["N"], ["N"], ["N"], 0, ["N"]],
  "Yusuf Ali": [0, 0, ["A"], ["A"], ["A"], ["A"], ["A"]],
  "Musa Kolo": [0, 0, ["N"], ["N"], ["N"], ["N"], ["N"]],
  "Grace Effiong": [0, 0, ["M"], ["M"], ["M"], ["M"], ["M"]],
  "Tobi Ade": [["M"], ["M"], ["N"], ["N"], 0, 0, 0],
  "Samuel Okafor": [["N"], ["N"], 0, 0, ["N"], ["N"], ["N"]],
  "Ibrahim Danladi": [["M"], ["M"], ["M"], ["M"], ["M"], 0, 0],
};
const FULL = { M: "Morning", A: "Afternoon", N: "Night" } as const;
export const planDemoWeek = () => {
  const monday = weekStart(today());
  for (const [person, days] of Object.entries(WEEK)) days.forEach((d, i) => {
    const date = addDays(monday, i); recordShift(person, date, d ? FULL[d[0]] : null, "Ibrahim Danladi");
    if (d && d[1]) STANDS.set(key(person, date), d[1]); else STANDS.delete(key(person, date));
  });
};
if (!EMPTY_HOTEL) planDemoWeek();

keep("securityRoster", { STANDS, ASKS, TOLD });

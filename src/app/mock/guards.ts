// An outside company's guards: adding and stopping them, the shifts they really worked, and the count Finance pays from.
// The company, its licence and what its guards may do are set in Setup (guardCompany.ts). HR's hiring, leave and pay rules
// never apply to these people. Asking the company for someone is a phone call; the app only keeps a note of it.
import { APP_NAME } from "../brand/name";
import { keep } from "../saved";
import { EMPTY_HOTEL } from "../constants";
import { accountOf, closeAccount, openGuardAccount } from "./accounts";
import { cameInOn } from "./attendance";
import { businessDay } from "./day";
import { PROVIDERS, guardCompany, guardRules, guards, provider, recordCompany, setMonthsOpen, shortCompany, usesCompany, type GuardCompany, type GuardRules, type Provider } from "./guardCompany";
import { now } from "./maintenance";
import { notify } from "./notify";
import { outsidePosts, placeWords, postOf, usualPlace, type Place, type Post } from "./posts";
import { addDays, dayKey, parseDay } from "./roster";
import { recordInLog } from "./securityLog";
import { dayName, placeOn, slotAfter, slotNow, standAt, type Slot } from "./securityRoster";
import { SETUP_REFUSED, canChangeSetup, logSettings } from "./settingsLog";
import { staffAll, staffRecord, type StaffRecord } from "./staff";
import { checkStaffKeys } from "./staffKeys";
import { SHIFTS, type ShiftName } from "./teams";
import { canPlan, cell, recordShift } from "./teamRoster";

type By = { name: string; role: string };
const DEPT = "access-security" as const;
const GUARDS = { screen: "sec-guards", label: "Guards" };
/** The hotel's own Security leads and hotel managers run the guards. The company's supervisor does not judge its own people. */
export const runsGuards = (by: By) => canPlan(by, DEPT) && !staffRecord(by.name)?.agency;
const RUNS = "Only the hotel's Security supervisors and managers do this.";
const PHONE = /^0[789][01]\d[\s-]?\d{3}[\s-]?\d{4}$/, DAY = /^\d{4}-\d{2}-\d{2}$/;
const T = () => dayKey(businessDay());

// ── Setup
/** Saves who provides security. `newCompany` means the old company has gone: its guards are all stopped together. */
export const saveGuardSetup = (by: By, next: { provider: Provider; company: GuardCompany; rules: GuardRules; newCompany?: boolean }): string | null => {
  if (!canChangeSetup(by.role)) return SETUP_REFUSED;
  const c = Object.fromEntries(Object.entries(next.company).map(([k, v]) => [k, v.trim()])) as GuardCompany, was = guardCompany(), rules = guardRules();
  if (next.provider !== "own") {
    if (c.name.length < 2) return "Enter the company's name.";
    if (c.contact.length < 2) return "Enter who to call at the company.";
    if (!PHONE.test(c.phone)) return "Enter the company's phone number like 0803 123 4567.";
    if (c.licence.length < 4) return "Enter the company's NSCDC licence number.";
    if (!DAY.test(c.licenceEnds)) return "Enter the day the licence ends.";
    if (!DAY.test(c.contractEnds)) return "Enter the day the contract ends.";
  }
  const leaves = next.provider === "own" || !!next.newCompany;
  const inside = guards().filter(g => postOf(g.name) === "Control room");
  if (!leaves && !next.rules.control && inside.length) return `${inside.map(g => g.name).join(", ")} still ${inside.length === 1 ? "works" : "work"} in the control room. Change that in Security posts first.`;
  const name = (p: Provider) => PROVIDERS.find(x => x.id === p)!.name, yes = (on: boolean) => on ? "Yes" : "No";
  logSettings(by.name, "Who provides security", [
    ["Who provides security", name(provider()), name(next.provider)], ["Company", was.name || "None", c.name || "None"], ["Contact", was.contact || "None", c.contact || "None"], ["Phone", was.phone || "None", c.phone || "None"],
    ["NSCDC licence", was.licence || "None", c.licence || "None"], ["Licence ends", was.licenceEnds || "None", c.licenceEnds || "None"], ["Contract ends", was.contractEnds || "None", c.contractEnds || "None"],
    ["Outside guards work in the control room", yes(rules.control), yes(next.rules.control)], ["The company's supervisor plans its guards", yes(rules.plans), yes(next.rules.plans)],
  ]);
  if (leaves) guards().forEach(g => stop(g, by, next.provider === "own" ? "The hotel now uses its own staff" : `The hotel now uses ${c.name}`));
  else if (c.name !== was.name) { // the same company, with its name put right
    guards().forEach(g => { g.agency = c.name; }); LINES.filter(l => l.company === was.name).forEach(l => { l.company = c.name; });
    SENT.filter(s => s.company === was.name).forEach(s => { s.sentAs ??= was.name; s.company = c.name; });
  }
  recordCompany(next.provider, c, next.rules);
  return null;
};

// ── The guards
export type NewGuard = { name: string; badge: string; phone: string; post: Post; shift: ShiftName; lead?: boolean };
/** Adds a guard the company sent, with their own sign-in. Returns the temporary password, shown once. */
export const addGuard = (by: By, g: NewGuard): string | { username: string; temporaryPassword: string } => {
  if (!runsGuards(by)) return RUNS;
  if (!usesCompany()) return "The hotel uses its own staff for security. IT changes that in Setup.";
  const name = g.name.trim(), badge = g.badge.trim();
  if (name.length < 2) return "Enter the guard's name.";
  if (staffAll().some(s => s.name.toLowerCase() === name.toLowerCase())) return "Someone with that name is already on the list. Add a middle name.";
  if (!badge) return "Enter the badge number.";
  if (guards().some(x => x.badge?.toLowerCase() === badge.toLowerCase())) return "Another guard has that badge number.";
  if (!PHONE.test(g.phone.trim())) return "Enter a phone number like 0803 123 4567.";
  if (!outsidePosts().includes(g.post)) return "An outside company's guard can't hold that post.";
  const n = staffAll().reduce((m, s) => Math.max(m, Number(s.id.slice(4)) || 0), 0) + 1, hours = SHIFTS.find(s => s.name === g.shift)!;
  const rec: StaffRecord = { id: `EMP-${String(n).padStart(3, "0")}`, name, role: g.post === "Patrol officer" ? "Patrol Officer" : g.post === "Control room" ? "Control Room Officer" : "Security Officer", dept: "Security", phone: g.phone.trim(), email: "",
    empType: "Outside company", hireDate: T(), status: "Active", shift: `${hours.name} ${hours.start}–${hours.end}`, level: "Staff", post: g.post, agency: guardCompany().name, badge, ...(g.lead ? { agencyLead: true as const } : {}) };
  staffAll().push(rec);
  const made = openGuardAccount(name); if ("reason" in made) { staffAll().pop(); return made.reason; }
  return made;
};
const stop = (g: StaffRecord, by: By, reason: string) => {
  // The shift they are on now would be lost once they are off the list, and the company is owed for it.
  recordGuardShifts();
  const live = slotNow(); if (cell(DEPT, g.name, live.date).shift === live.shift && cameInOn(g.name, live.date)) line({ company: g.agency!, person: g.name, ...live, place: placeOn(g.name, live.date), worked: true });
  Object.assign(g, { status: "Left", leftOn: T(), leftReason: reason });
  const a = accountOf(g.name); if (a) closeAccount(a.username);
  checkStaffKeys(); // a key they still hold stops opening doors, and Security is told to get it back
  recordInLog(usualPlace(g.name), by.name, `${g.name} (${shortCompany(g.agency)}) no longer works here. ${reason}.`);
  notify("guard.stopped", { title: `${g.name} no longer works here`, body: `A guard from ${g.agency}. ${reason}. Their sign-in is closed.`, by: by.name });
};
export const stopGuard = (by: By, name: string, reason: string): string | null => {
  if (!runsGuards(by)) return RUNS;
  const g = guards().find(x => x.name === name); if (!g) return "That guard is not on the list.";
  if (reason.trim().length < 4) return "Say why, in a few words.";
  stop(g, by, reason.trim().replace(/\.$/, "")); return null;
};

// ── Asking the company for someone. The hotel phones; this keeps who asked and when.
export type Asked = Slot & { by: string; at: Date };
const ASKED: Asked[] = [];
export const askedFor = (s: Slot) => ASKED.find(a => a.date === s.date && a.shift === s.shift && a.place === s.place);
export const noteAsked = (by: By, s: Slot): string | null => {
  if (!runsGuards(by) && !staffRecord(by.name)?.agencyLead) return RUNS;
  if (!usesCompany()) return "The hotel does not use an outside company.";
  ASKED.unshift({ ...s, by: by.name, at: now() });
  recordInLog(s.place, by.name, `Asked ${shortCompany()} for a guard ${placeWords[s.place]}: ${dayName(s.date)}, ${s.shift.toLowerCase()} shift.`);
  return null;
};

// ── Shifts worked. When a shift ends, one line is kept for each outside guard on it. Attendance says if they came; when
// nobody marked them the line waits for a supervisor, so the hotel neither pays for a guard who stayed away nor cheats one.
export type ShiftLine = { id: number; company: string; person: string; date: string; shift: ShiftName; place: Place; worked: boolean | null; by?: string };
const LINES: ShiftLine[] = [];
export type MonthCount = { month: string; company: string; agreed: number; worked: number; missed: number; by: string; at: Date;
  /** The company's name when the month was sent, if it was put right later. Its bill is found by this name. */
  sentAs?: string };
const SENT: MonthCount[] = [];
let upTo: Omit<Slot, "place"> | null = null;
const line = (l: Omit<ShiftLine, "id">) => { LINES.push({ ...l, id: (LINES.at(-1)?.id ?? 0) + 1 }); };
const before = (a: Omit<Slot, "place">, b: Omit<Slot, "place">) => a.date < b.date || (a.date === b.date && SHIFTS.findIndex(s => s.name === a.shift) < SHIFTS.findIndex(s => s.name === b.shift));
/** Runs every minute: writes down each shift that has ended since the last one written. */
export const recordGuardShifts = (t = now()) => {
  const live = slotNow(t);
  if (!upTo) { upTo = live; return; }
  for (let i = 0; before(upTo, live) && i < 400; i++) {
    const s = upTo;
    for (const g of guards()) { const c = cell(DEPT, g.name, s.date); if (c.shift === s.shift && g.hireDate <= s.date) line({ company: g.agency!, person: g.name, date: s.date, shift: s.shift, place: placeOn(g.name, s.date), worked: cameInOn(g.name, s.date) ?? null }); }
    upTo = slotAfter(s);
  }
};
export const monthOf = (date: string) => date.slice(0, 7);
export const monthName = (month: string) => parseDay(`${month}-01`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
export const guardShifts = (month: string, company = guardCompany().name): readonly ShiftLine[] => LINES.filter(l => l.company === company && monthOf(l.date) === month);
export const countOf = (rows: readonly ShiftLine[]) => ({ agreed: rows.length, worked: rows.filter(l => l.worked).length, missed: rows.filter(l => l.worked === false).length, toCheck: rows.filter(l => l.worked === null) });
/** A supervisor says whether a guard came, for a shift nobody marked or one marked wrongly. A month already sent stays as sent. */
export const settleShift = (by: By, id: number, worked: boolean): string | null => {
  if (!runsGuards(by)) return RUNS;
  const l = LINES.find(x => x.id === id); if (!l) return "There is no such shift.";
  if (sentCount(monthOf(l.date), l.company)) return "That month has gone to Finance.";
  Object.assign(l, { worked, by: by.name }); return null;
};
export const sentCount = (month: string, company: string) => SENT.find(s => s.month === month && s.company === company);
export const sentCounts = (): readonly MonthCount[] => SENT;
/** Months that are over and not yet sent to Finance, oldest first. A company that has gone is still owed its last months. */
export const monthsToSend = () => {
  const open = new Map<string, { month: string; company: string }>();
  for (const l of LINES) if (monthOf(l.date) < monthOf(T()) && !sentCount(monthOf(l.date), l.company)) open.set(`${monthOf(l.date)}|${l.company}`, { month: monthOf(l.date), company: l.company });
  return [...open.values()].sort((a, b) => a.month.localeCompare(b.month));
};
setMonthsOpen(() => LINES.some(l => !sentCount(monthOf(l.date), l.company)));
export const sendMonth = (by: By, month: string, company: string): string | null => {
  if (!runsGuards(by)) return RUNS;
  if (month >= monthOf(T())) return `${monthName(month)} is not over yet.`;
  if (sentCount(month, company)) return "Finance already has that month.";
  const rows = guardShifts(month, company), { agreed, worked, missed, toCheck } = countOf(rows);
  if (!rows.length) return "There are no shifts in that month.";
  if (toCheck.length) return `Say first whether the guard came for ${toCheck.length === 1 ? "one shift" : `${toCheck.length} shifts`}.`;
  SENT.unshift({ month, company, agreed, worked, missed, by: by.name, at: now() });
  notify("guard.count", { title: `${company}: ${worked} shifts to pay for ${monthName(month)}`, body: `${agreed} agreed, ${missed} missed. Confirmed by ${by.name}.`, by: by.name, link: { screen: "accounts-payable", label: "Accounts Payable" } });
  return null;
};
/** The company's shifts on the roster in the week that starts on this day. */
export const agreedInWeek = (monday: string) => guards().reduce((n, g) => n + Array.from({ length: 7 }, (_, i) => cell(DEPT, g.name, addDays(monday, i))).filter(c => c.shift).length, 0);

// ── The licence and the contract
export const REMIND_DAYS = 30;
export const daysTo = (date: string) => Math.round((parseDay(date).getTime() - businessDay().getTime()) / 86400000);
export type Paper = { id: "licence" | "contract"; name: string; ends: string; days: number };
/** The company's papers that end within 30 days, or have ended. */
export const papersEnding = (): Paper[] => !usesCompany() ? [] : ([["licence", "NSCDC licence", guardCompany().licenceEnds], ["contract", "contract", guardCompany().contractEnds]] as const)
  .filter(([, , ends]) => ends).map(([id, name, ends]) => ({ id, name, ends, days: daysTo(ends) })).filter(p => p.days <= REMIND_DAYS);
export const endWords = (days: number) => days < 0 ? "has ended" : days === 0 ? "ends today" : days === 1 ? "ends tomorrow" : `ends in ${days} days`;
const TOLD: string[] = [];
/** Tells HR and hotel managers once when a paper is about to end, and once more when it has ended. */
export const checkGuardPapers = () => {
  for (const p of papersEnding()) {
    const id = `${guardCompany().name}|${p.id}|${p.ends}|${p.days < 0 ? "ended" : "ending"}`; if (TOLD.includes(id)) continue;
    TOLD.push(id);
    notify("guard.papers", { title: `${shortCompany()}'s ${p.name} ${endWords(p.days)}`, body: `${parseDay(p.ends).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. Ask ${guardCompany().contact}, ${guardCompany().phone}, for the new one.`, by: APP_NAME });
  }
};

// The demo's May and June so far: two rest days a week, a few shifts missed, and one in May nobody marked.
const DAYS_OFF: Record<string, { shift: ShiftName; off: number[]; missed: string[]; patrol?: number[] }> = {
  "Sani Bello": { shift: "Afternoon", off: [6, 7, 13, 14, 20, 21, 27, 28], missed: [] },
  "Peter Udo": { shift: "Night", off: [6, 7, 13, 14, 20, 21, 27, 28], missed: ["2026-05-19", "2026-06-09", "2026-06-22"] },
  "Yusuf Ali": { shift: "Afternoon", off: [1, 2, 8, 9, 15, 22, 23, 29, 30], missed: [] },
  "Musa Kolo": { shift: "Night", off: [1, 2, 8, 9, 15, 22, 23, 29, 30], missed: ["2026-05-07"] },
  "Joy Okoro": { shift: "Afternoon", off: [3, 4, 5, 6, 10, 11, 12, 17, 18, 19, 24, 25, 26, 31], missed: ["2026-06-16"], patrol: [1, 2, 8, 9, 15, 22, 23, 29, 30] },
};
if (!EMPTY_HOTEL) {
  const first = "2026-05-01", live = slotNow();
  for (let d = first; d < live.date; d = addDays(d, 1)) for (const [person, p] of Object.entries(DAYS_OFF)) {
    const n = Number(d.slice(8)), on = !p.off.includes(n), place: Place = p.patrol?.includes(n) ? "Patrol" : usualPlace(person);
    if (d < "2026-06-22") { recordShift(person, d, on ? p.shift : null, "Ibrahim Danladi"); standAt(person, d, place); }
    if (on) line({ company: guardCompany().name, person, date: d, shift: p.shift, place, worked: person === "Joy Okoro" && d === "2026-05-29" ? null : !p.missed.includes(d) });
  }
  upTo = live;
}

keep("guards", { ASKED, LINES, SENT, TOLD, get upTo() { return upTo; }, set upTo(v) { upTo = v; } });

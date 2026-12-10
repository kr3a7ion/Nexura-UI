// Who came in on each business day (PRD E3). HR, managers and a department's supervisors mark it; nobody marks
// their own. Housekeeping gives rooms only to attendants who are in (mock/housekeeping.ts). A new business day
// (the night audit) starts empty; earlier days stay readable by their day number.
// shortcut: marked by hand on the web suite; a clock-in terminal or the Field app can feed it later.
import { businessDay, dayNo } from "./day";
import { leaves } from "./leave";
import { dayKey } from "./roster";
import { staffAll, staffRecord, type StaffRecord } from "./staff";

export type AttendanceState = "Not in yet" | "In" | "Late" | "Absent" | "On leave" | "Off";
type Mark = { inAt?: Date; outAt?: Date; absent?: string; by: string };
type By = { name: string; role: string };

const LATE_AFTER_MIN = 15;
const MARKS = new Map<string, Mark>();
const key = (name: string, day = dayNo()) => `${day}|${name}`;
const markOf = (name: string) => MARKS.get(key(name));

/** The shift's start and end in minutes from midnight, from the HR record ("Morning 07:00–15:00"); null for none or rotating. */
export const shiftTimes = (r?: StaffRecord) => {
  const m = r?.shift.match(/(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/);
  return m ? { start: +m[1] * 60 + +m[2], end: +m[3] * 60 + +m[4] } : null;
};
const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes();
const onLeave = (name: string) => {
  const today = dayKey(businessDay());
  return staffRecord(name)?.status === "On Leave" || leaves().some(l => l.staff === name && l.status === "Approved" && l.from <= today && today <= l.to);
};
const onStaff = (r: StaffRecord) => r.status === "Active" || r.status === "On Leave";

export const stateOf = (name: string): AttendanceState => {
  if (onLeave(name)) return "On leave";
  if (staffRecord(name)?.status === "Inactive") return "Off";
  const m = markOf(name), shift = shiftTimes(staffRecord(name));
  if (m?.inAt) return shift && minutes(m.inAt) > shift.start + LATE_AFTER_MIN ? "Late" : "In";
  if (m?.absent) return "Absent";
  return shift ? "Not in yet" : "Off";
};
/** In the building now: clocked in today and not yet out. */
export const isInToday = (name: string) => { const m = markOf(name); return !!m?.inAt && !m.outAt && !onLeave(name); };

export const attendanceToday = () => staffAll().filter(onStaff).map(r => {
  const m = markOf(r.name);
  return { name: r.name, dept: r.dept, shift: r.shift, state: stateOf(r.name), inAt: m?.inAt, outAt: m?.outAt, reason: m?.absent, by: m?.by };
});

const whyNotMark = (target: string, by: By): string | null => {
  const t = staffRecord(target), me = staffRecord(by.name);
  if (!t || !onStaff(t)) return "That person is not on the staff list.";
  if (target === by.name) return "Nobody marks their own attendance.";
  const lead = me?.dept === t.dept && me.status === "Active" && me.level !== "Staff";
  if (by.role !== "MGT" && me?.dept !== "HR" && !lead) return "Only HR, a manager or their own supervisor marks attendance.";
  if (onLeave(target)) return `${target} is on leave today.`;
  return null;
};

export const clockIn = (name: string, at: Date, by: By): string | null => {
  const why = whyNotMark(name, by); if (why) return why;
  if (markOf(name)?.inAt) return `${name} is already in.`;
  MARKS.set(key(name), { inAt: at, by: by.name }); // replaces an absence: they came in after all
  return null;
};
export const clockOut = (name: string, at: Date, by: By): string | null => {
  const why = whyNotMark(name, by); if (why) return why;
  const m = markOf(name);
  if (!m?.inAt || m.outAt) return `${name} is not in.`;
  m.outAt = at; return null;
};
export const markAbsent = (name: string, by: By, reason: string): string | null => {
  const why = whyNotMark(name, by); if (why) return why;
  if (!reason.trim()) return "Say why they are absent.";
  if (markOf(name)?.inAt) return `${name} is already in.`;
  MARKS.set(key(name), { absent: reason.trim(), by: by.name });
  return null;
};

// The demo's morning (day 0, 10:15): those due by now came in five minutes early; one was late and one stayed away.
const SEED_BY = "HR";
const at = (min: number) => { const d = businessDay(); d.setHours(0, min, 0, 0); return d; };
for (const r of staffAll().filter(r => r.status === "Active")) {
  const s = shiftTimes(r);
  if (!s || s.start > 10 * 60) continue;
  if (r.name === "Sani Abdullahi") MARKS.set(key(r.name), { absent: "No call, no show", by: SEED_BY });
  else MARKS.set(key(r.name), { inAt: at(r.name === "Fatima Musa" ? s.start + 18 : s.start - 5), by: SEED_BY });
}

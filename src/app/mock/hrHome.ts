// HR home (PRD E3, B5): today's roll call by department and what needs doing, read from the staff list,
// attendance, leave, sign-ins and staff keys. Nothing here is a fixed number.
import { accountsAll } from "./accounts";
import { attendanceToday, type AttendanceState } from "./attendance";
import { businessDay } from "./day";
import { leaves } from "./leave";
import { dayKey } from "./roster";
import { hotelStaff, staffRecord } from "./staff";
import { staffKeys } from "./staffKeys";

const IN: AttendanceState[] = ["In", "Late"];

export function hrToday() {
  const rows = attendanceToday().filter(r => !staffRecord(r.name)?.agency); // an outside company's guards are not the hotel's staff
  const count = (s: AttendanceState) => rows.filter(r => r.state === s).length;
  const expected = rows.filter(r => r.state !== "Off" && r.state !== "On leave");
  const depts = [...new Set(rows.map(r => r.dept))].sort();
  const month = dayKey(businessDay()).slice(0, 7);
  return {
    in: rows.filter(r => IN.includes(r.state)).length,
    expected: expected.length,
    late: count("Late"), absent: count("Absent"), onLeave: count("On leave"), notInYet: count("Not in yet"),
    groups: depts.map(dept => {
      const people = rows.filter(r => r.dept === dept && r.state !== "Off");
      return { dept, in: people.filter(p => IN.includes(p.state)).length, total: people.length, people: people.map(p => ({ name: p.name, state: p.state })) };
    }).filter(g => g.total > 0),
    leaveWaiting: leaves().filter(l => l.status === "Requested").length,
    firstSignIn: accountsAll().filter(a => a.kind === "staff" && a.mustChange && !a.closed).length,
    keysToRecover: staffKeys().filter(k => k.status === "Stopped").length,
    leftThisMonth: hotelStaff().filter(s => s.status === "Left" && s.leftOn?.startsWith(month)).length,
  };
}

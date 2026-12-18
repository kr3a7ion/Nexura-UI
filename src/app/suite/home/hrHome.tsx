// HR home, concept A ("roll call by department"): who is in today, department by department, and what HR has to do.
import { BRAND_COLOR } from "../../tokens";
import type { Screen } from "../../constants";
import { TEXT, display } from "../../constants";
import { NEXURA_DEEP, NEXURA_INK } from "../../AuthFrame";
import type { AttendanceState } from "../../mock/attendance";
import { hrToday } from "../../mock/hrHome";
import { useOpens } from "../opens";

type Nav = (screen: Screen, label: string, param?: string) => void;
const LINE = "#E6EAF5";

export const STATE_PILL: Record<AttendanceState, React.CSSProperties> = {
  In: { backgroundColor: "#EFF4FF", color: NEXURA_DEEP },
  Late: { backgroundColor: "#FFF4E0", color: "#8A4B00" },
  Absent: { backgroundColor: "#FDECEC", color: "#9B1C1C" },
  "On leave": { backgroundColor: "#EEF0F6", color: "#3D4566" },
  "Not in yet": { backgroundColor: "#FFFFFF", color: NEXURA_INK, boxShadow: "inset 0 0 0 1px #D5DBEC" },
  Off: { backgroundColor: "#F1F4F4", color: NEXURA_INK },
};
export const StatePill = ({ state }: { state: AttendanceState }) =>
  <span className="whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold" style={STATE_PILL[state]}>{state}</span>;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function HrHome({ nav }: { nav: Nav }) {
  const opens = useOpens();
  const t = hrToday();
  const summary = [t.late && `${t.late} late`, t.absent && `${t.absent} absent`, t.onLeave && `${t.onLeave} on leave`, t.notInYet && `${t.notInYet} not in yet`].filter(Boolean).join(", ");
  const todo: { text: string; n: number; screen: Screen; label: string }[] = [
    { text: "Leave requests waiting", n: t.leaveWaiting, screen: "leave-management", label: "Leave" },
    { text: "Accounts waiting for first sign-in", n: t.firstSignIn, screen: "user-management", label: "Staff accounts" },
    { text: "Absent today", n: t.absent, screen: "attendance", label: "Attendance" },
    { text: "Keys to recover from leavers", n: t.keysToRecover, screen: "staff-keys", label: "Staff Keys" },
  ];
  return (
    <div className="flex flex-col gap-6 xl:flex-row">
      <section className="min-w-0 flex-1">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="m-0 text-[34px] font-extrabold leading-tight" style={{ fontFamily: display, letterSpacing: "-0.035em", color: TEXT }}>{t.in} of {t.expected} in today</h1>
            <p className="mt-1 text-sm" style={{ color: NEXURA_INK }}>{summary || "Everyone due is in."}{t.leftThisMonth ? ` ${plural(t.leftThisMonth, "person", "people")} left this month.` : ""}</p>
          </div>
          {opens("attendance") && <button onClick={() => nav("attendance", "Attendance")} className="h-11 rounded-[10px] px-5 text-sm font-semibold text-white" style={{ backgroundImage: BRAND_COLOR.gradient }}>Open attendance</button>}
        </div>
        <div className="grid gap-3.5 md:grid-cols-2 2xl:grid-cols-3">
          {t.groups.map(g => (
            <section key={g.dept} aria-label={g.dept} className="rounded-[14px] border bg-white px-4 py-3.5" style={{ borderColor: LINE }}>
              <div className="mb-1.5 flex items-baseline justify-between">
                <h2 className="m-0 text-[15px] font-bold" style={{ fontFamily: display, color: TEXT }}>{g.dept}</h2>
                <span className="text-xs" style={{ color: NEXURA_INK }}>{g.in} of {g.total} in</span>
              </div>
              {g.people.map(p => (
                <div key={p.name} className="flex items-center justify-between gap-3 py-1.5 text-[13px]" style={{ borderTop: "1px solid #F1F4FA", color: TEXT }}>
                  <span className="truncate">{p.name}</span><StatePill state={p.state} />
                </div>
              ))}
            </section>
          ))}
        </div>
      </section>
      <aside aria-label="Needs doing" className="self-start rounded-2xl border bg-white px-5 py-4 xl:w-[300px] xl:shrink-0" style={{ borderColor: LINE }}>
        <h2 className="m-0 mb-1 text-[17px] font-bold" style={{ fontFamily: display, color: TEXT }}>Needs doing</h2>
        {todo.filter(x => opens(x.screen)).map(x => (
          <button key={x.text} onClick={() => nav(x.screen, x.label)} className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm hover:opacity-80" style={{ borderTop: "1px solid #F1F4FA", color: TEXT }}>
            <span>{x.text}</span><b className="text-lg" style={{ fontFamily: display, color: x.n ? NEXURA_DEEP : "#9DB3B0" }}>{x.n}</b>
          </button>
        ))}
      </aside>
    </div>
  );
}

// HR screens on the data (PRD E3, B): Attendance as today's shift timeline (concept B) and Staff as a list with the
// record beside it, where HR edits a person, changes their sign-in role or marks them as left.
import { BRAND_COLOR, TONE } from "./tokens";
import { keysHeldBy } from "./mock/staffKeys";
import { originOfStaffKey } from "./mock/handshake";
import { HandshakeChip } from "./suite/handshake";
import { fmtWhen } from "./mock/maintenance";
import { useMemo, useRef, useState } from "react";
import type { Role, Toast } from "./constants";
import { TEXT, display } from "./constants";
import { NEXURA_DEEP, NEXURA_INK } from "./AuthFrame";
import { Dialog, Field, SplitView, controlClass, controlStyle, useShortcuts } from "./ui";
import { accountOf, roleOptions, setAccountRole } from "./mock/accounts";
import { attendanceToday, clockIn, clockOut, markAbsent, shiftTimes, stateOf } from "./mock/attendance";
import { businessDay } from "./mock/day";
import { markLeft } from "./mock/hr";
import { now } from "./mock/maintenance";
import { dayKey } from "./mock/roster";
import { addStaff, staffAll, staffRecord, updateStaff, type StaffRecord } from "./mock/staff";
import { StatePill } from "./suite/home/hrHome";

type Add = (t: Omit<Toast, "id">) => void;
type Props = { add: Add; staffName: string; role: Role };
const LINE = "#E6EAF5";
const time = (d?: Date) => d ? d.toTimeString().slice(0, 5) : "";
const Head = ({ title, sub, actions }: { title: string; sub: string; actions?: React.ReactNode }) => <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div>
  <h1 className="m-0 text-[30px] font-extrabold leading-tight" style={{ fontFamily: display, letterSpacing: "-0.03em", color: TEXT }}>{title}</h1><p className="mt-1 text-sm" style={{ color: NEXURA_INK }}>{sub}</p></div>{actions}</div>;
const Main = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...p} className={`h-10 rounded-[10px] px-4 text-sm font-semibold text-white disabled:opacity-50 ${p.className ?? ""}`} style={{ backgroundImage: BRAND_COLOR.gradient }} />;
const Plain = (p: React.ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) => { const { danger, ...rest } = p;
  return <button {...rest} className={`h-10 rounded-[10px] border bg-white px-4 text-sm font-semibold ${p.className ?? ""}`} style={{ borderColor: "#D5DBEC", color: danger ? "#9B1C1C" : NEXURA_DEEP }} />; };
const Pair = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="flex justify-between gap-3 py-2 text-sm" style={{ borderTop: "1px solid #F1F4FA" }}><span style={{ color: NEXURA_INK }}>{k}</span><span className="text-right" style={{ color: TEXT }}>{v || "—"}</span></div>;
/** Today's date with the current time of day: when someone is clocked in or out. */
const nowToday = () => { const n = now(), d = businessDay(); d.setHours(n.getHours(), n.getMinutes(), 0, 0); return d; };

// ─── Attendance: one bar per person across the day ────────────────────────────────────────────────────────────
const FROM = 6 * 60, TO = 24 * 60;
const pct = (min: number) => `${((Math.min(Math.max(min, FROM), TO) - FROM) / (TO - FROM)) * 100}%`;
const minsOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

export function AttendanceTimeline({ add, staffName, role }: Props) {
  const [, redraw] = useState(0);
  const [picked, setPicked] = useState<string>();
  const [reason, setReason] = useState("");
  const by = { name: staffName, role };
  const rows = attendanceToday().sort((a, b) => a.dept.localeCompare(b.dept) || a.name.localeCompare(b.name));
  const inCount = rows.filter(r => r.state === "In" || r.state === "Late").length;
  const expected = rows.filter(r => r.state !== "Off" && r.state !== "On leave").length;
  const nowMin = minsOf(now());
  useShortcuts({ Escape: () => setPicked(undefined) });
  const run = (why: string | null, done: string) => { if (why) add({ type: "error", title: why }); else { add({ type: "success", title: done }); setReason(""); redraw(n => n + 1); } };
  const sel = rows.find(r => r.name === picked);

  return (
    <div>
      <Head title="Today's shifts" sub={`${inCount} of ${expected} in. Each bar is a shift; the filled part is time worked so far. Select a person to clock them in or out.`} actions={
        <div className="flex flex-wrap gap-4 text-xs" style={{ color: NEXURA_INK }}>
          {[["Worked", NEXURA_DEEP], ["Late start", "#E8A23B"], ["Still to come", "#CFE3E0"]].map(([l, c]) => <span key={l} className="flex items-center gap-1.5"><span className="h-2.5 w-[18px] rounded-[3px]" style={{ backgroundColor: c }} />{l}</span>)}
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-[18px] rounded-[3px] bg-white" style={{ boxShadow: "inset 0 0 0 1.5px #C0392B" }} />Absent</span>
        </div>} />
      <div className="flex overflow-hidden rounded-2xl border bg-white" style={{ borderColor: LINE }}>
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="relative min-w-[760px] px-5 pb-4 pt-3">
            <div className="mb-1.5 flex pl-[210px] text-[11px]" style={{ color: "#64748B" }}>
              {Array.from({ length: 9 }, (_, i) => <span key={i} className="flex-1">{String(6 + i * 2).padStart(2, "0")}:00</span>)}
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute bottom-4 top-9 w-0.5" style={{ backgroundColor: "#2D5BFF", left: `calc(20px + 210px + (100% - 250px) * ${(Math.min(Math.max(nowMin, FROM), TO) - FROM) / (TO - FROM)})` }} />
            {rows.map((r, i) => {
              const s = shiftTimes(staffRecord(r.name)), end = s ? (s.end <= s.start ? TO : s.end) : 0;
              const start = r.inAt ? minsOf(r.inAt) : s?.start ?? 0, stop = r.outAt ? minsOf(r.outAt) : Math.min(nowMin, end || TO);
              const on = picked === r.name;
              return (
                <button key={r.name} onClick={() => setPicked(on ? undefined : r.name)} aria-pressed={on} aria-label={`${r.name}, ${r.dept}, ${r.state}`}
                  className="flex h-10 w-full items-center text-left" style={{ borderTop: i ? "1px solid #F1F4FA" : undefined, backgroundColor: on ? "#F2F8F7" : undefined, boxShadow: on ? `inset 3px 0 0 ${NEXURA_DEEP}` : undefined }}>
                  <span className="flex w-[210px] shrink-0 flex-col pl-2 leading-tight"><span className="truncate text-[13px] font-semibold" style={{ color: TEXT }}>{r.name}</span><span className="text-[11px]" style={{ color: "#64748B" }}>{r.dept}</span></span>
                  <span className="relative h-3.5 flex-1">
                    {s && r.state !== "On leave" && <span className="absolute top-0 h-3.5 rounded" style={{ left: pct(s.start), width: `calc(${pct(end)} - ${pct(s.start)})`, ...(r.state === "Absent" ? { backgroundColor: "white", boxShadow: "inset 0 0 0 1.5px #C0392B" } : { backgroundColor: "#CFE3E0" }) }} />}
                    {r.inAt && <span className="absolute top-0 h-3.5 rounded" style={{ left: pct(start), width: `calc(${pct(Math.max(stop, start))} - ${pct(start)})`, backgroundColor: r.state === "Late" ? "#E8A23B" : NEXURA_DEEP }} />}
                    {(r.state === "On leave" || (!s && !r.inAt)) && <span className="absolute -top-0.5 text-xs" style={{ left: 0, color: NEXURA_INK }}>{r.state === "On leave" ? "On leave" : "No shift today"}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        {sel && <aside aria-label="Details" className="w-[340px] shrink-0 overflow-auto p-5" style={{ borderLeft: `1px solid ${LINE}` }}>
          <div className="flex items-start justify-between gap-3"><div><h2 className="m-0 text-lg font-bold" style={{ fontFamily: display, color: TEXT }}>{sel.name}</h2><p className="text-sm" style={{ color: NEXURA_INK }}>{sel.dept}</p></div><StatePill state={sel.state} /></div>
          <div className="mt-3"><Pair k="Shift" v={sel.shift} /><Pair k="In" v={time(sel.inAt)} /><Pair k="Out" v={time(sel.outAt)} />{sel.reason && <Pair k="Absent because" v={sel.reason} />}{sel.by && <Pair k="Marked by" v={sel.by} />}</div>
          {sel.state !== "On leave" && <div className="mt-4 space-y-3">
            {!sel.inAt && <Main className="w-full" onClick={() => run(clockIn(sel.name, nowToday(), by), `${sel.name} clocked in at ${time(nowToday())}`)}>Clock in now</Main>}
            {sel.inAt && !sel.outAt && <Main className="w-full" onClick={() => run(clockOut(sel.name, nowToday(), by), `${sel.name} clocked out at ${time(nowToday())}`)}>Clock out now</Main>}
            {!sel.inAt && sel.state !== "Absent" && <Field label="Why are they absent?" htmlFor="absent-reason">
              <div className="flex gap-2"><input id="absent-reason" value={reason} onChange={e => setReason(e.target.value)} placeholder="Called in sick" className={`${controlClass} h-10 min-w-0`} style={controlStyle()} />
                <Plain danger className="shrink-0 whitespace-nowrap" onClick={() => run(markAbsent(sel.name, by, reason), `${sel.name} marked absent`)}>Mark absent</Plain></div>
            </Field>}
          </div>}
        </aside>}
      </div>
    </div>
  );
}

// ─── Staff: the list, the record beside it ────────────────────────────────────────────────────────────────────
const EMPTY = { name: "", jobTitle: "", dept: "", phone: "", email: "", empType: "Full-time", hireDate: "", shift: "" };

export function StaffScreen({ add, staffName, role }: Props) {
  const [, redraw] = useState(0);
  const [picked, setPicked] = useState<string>();
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("All");
  const [showLeft, setShowLeft] = useState(false);
  const [dialog, setDialog] = useState<"add" | "edit" | "left">();
  const search = useRef<HTMLInputElement>(null);
  const by = { name: staffName, role };
  const all = staffAll();
  const depts = useMemo(() => [...new Set(all.map(s => s.dept))].sort(), [all.length]);
  const rows = all.filter(s => (showLeft ? s.status === "Left" : s.status !== "Left") && (dept === "All" || s.dept === dept)
    && (!q || `${s.name} ${s.role} ${s.id}`.toLowerCase().includes(q.toLowerCase())));
  const sel = all.find(s => s.id === picked);
  useShortcuts({ "/": () => search.current?.focus(), n: () => setDialog("add"), Escape: () => dialog ? setDialog(undefined) : setPicked(undefined) });
  const done = (why: string | null | StaffRecord, ok: string) => { if (typeof why === "string") { add({ type: "error", title: why }); return false; } add({ type: "success", title: ok }); redraw(n => n + 1); return true; };

  return (
    <div>
      <Head title="Staff" sub={`${all.filter(s => s.status !== "Left").length} people on staff. Select a person to see their record, change their sign-in role or mark them as left.`}
        actions={<Main onClick={() => setDialog("add")} title="Add a person (N)">Add a person</Main>} />
      <SplitView rows={rows} rowKey={s => s.id} selected={picked} onSelect={setPicked} rowLabel={s => `${s.name}, ${s.role}`}
        empty={showLeft ? "Nobody has left yet." : "No one matches. Clear the search or choose all departments."}
        toolbar={<>
          <input ref={search} aria-label="Search staff" value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name, job or ID  ( / )" className={`${controlClass} h-9 max-w-xs`} style={controlStyle()} />
          <select aria-label="Department" value={dept} onChange={e => setDept(e.target.value)} className={`${controlClass} h-9 w-auto`} style={controlStyle()}>{["All", ...depts].map(d => <option key={d} value={d}>{d === "All" ? "All departments" : d}</option>)}</select>
          <label className="ml-auto flex items-center gap-2 text-sm" style={{ color: NEXURA_INK }}><input type="checkbox" checked={showLeft} onChange={e => { setShowLeft(e.target.checked); setPicked(undefined); }} />Show people who left</label>
        </>}
        columns={[
          { label: "Name", cell: s => <span className="font-semibold">{s.name}{keysHeldBy(s.name).some(k => k.flagged || k.status === "Stopped") && <span className="ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>Key not back</span>}</span> },
          { label: "Job", cell: s => s.role },
          { label: "Department", cell: s => s.dept },
          { label: "Today", cell: s => s.status === "Left" ? <span style={{ color: NEXURA_INK }}>Left {s.leftOn}</span> : <StatePill state={stateOf(s.name)} /> },
          { label: "Sign-in", cell: s => { const a = accountOf(s.name); return a ? (a.closed ? "Closed" : a.roleName) : <span style={{ color: NEXURA_INK }}>None</span>; } },
        ]}
        detail={sel && <StaffRecordPanel key={sel.id} s={sel} by={by} onEdit={() => setDialog("edit")} onLeft={() => setDialog("left")} done={done} />} />
      {dialog === "add" && <PersonDialog title="Add a person" depts={depts} initial={EMPTY} onClose={() => setDialog(undefined)}
        onSave={v => { const r = addStaff(by, v); if (done(r, `${v.name.trim()} added to the staff list`)) { setDialog(undefined); if (typeof r !== "string") setPicked(r.id); } }} />}
      {dialog === "edit" && sel && <PersonDialog title={`Edit ${sel.name}`} depts={depts} editing
        initial={{ name: sel.name, jobTitle: sel.role, dept: sel.dept, phone: sel.phone, email: sel.email, empType: sel.empType, hireDate: sel.hireDate, shift: sel.shift }} onClose={() => setDialog(undefined)}
        onSave={v => { if (done(updateStaff(by, sel.id, { role: v.jobTitle, dept: v.dept, phone: v.phone, email: v.email, empType: v.empType, shift: v.shift }), `${sel.name}'s record saved`)) setDialog(undefined); }} />}
      {dialog === "left" && sel && <LeftDialog name={sel.name} hasSignIn={!!accountOf(sel.name)} onClose={() => setDialog(undefined)}
        onSave={(date, reason) => { if (done(markLeft(by, sel.name, { date, reason }), `${sel.name} marked as left.${accountOf(sel.name) ? " Their sign-in is closed." : ""}`)) { setDialog(undefined); setPicked(undefined); } }} />}
    </div>
  );
}

function StaffRecordPanel({ s, by, onEdit, onLeft, done }: { s: StaffRecord; by: { name: string; role: string }; onEdit: () => void; onLeft: () => void; done: (why: string | null, ok: string) => boolean }) {
  const account = accountOf(s.name);
  const [nextRole, setNextRole] = useState(account?.role ?? "");
  const left = s.status === "Left";
  return (
    <div className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="m-0 text-lg font-bold" style={{ fontFamily: display, color: TEXT }}>{s.name}</h2><p className="text-sm" style={{ color: NEXURA_INK }}>{s.role}, {s.dept}</p></div>
        {left ? <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: "#F1F4F4", color: NEXURA_INK }}>Left</span> : <StatePill state={stateOf(s.name)} />}
      </div>
      {keysHeldBy(s.name).map(k => (
        <div key={k.id} role="status" className="mt-3 rounded-xl px-3 py-2.5 text-[13px]" style={{ backgroundColor: k.flagged || k.status === "Stopped" ? TONE.danger.bg : TONE.warning.bg, border: `1px solid ${k.flagged || k.status === "Stopped" ? TONE.danger.line : TONE.warning.line}`, color: k.flagged || k.status === "Stopped" ? TONE.danger.ink : TONE.warning.ink }}>
          <p className="m-0 font-semibold">{k.flagged || k.status === "Stopped" ? "Holds a staff key that is not back" : "Holds a staff key this shift"}: {k.kind.toLowerCase()} key {k.id}, {k.opens.toLowerCase()}</p>
          <p className="m-0 mt-0.5">{k.dueBack ? `Due back ${fmtWhen(k.dueBack)}. ` : ""}{left ? "They have left; Security must recover the card." : "Settle it before their next shift or before marking them as left."}</p>
          <span className="mt-1.5 block"><HandshakeChip origin={originOfStaffKey(k)} /></span>
        </div>
      ))}
      <div className="mt-3">
        <Pair k="Staff ID" v={s.id} /><Pair k="Phone" v={s.phone} /><Pair k="Email" v={s.email} /><Pair k="Employment" v={s.empType} />
        <Pair k="Started" v={s.hireDate} /><Pair k="Shift" v={s.shift} /><Pair k="Level" v={s.level} />
        {left && <><Pair k="Last day" v={s.leftOn} /><Pair k="Reason" v={s.leftReason} /></>}
      </div>
      {!left && <>
        <h3 className="mb-2 mt-5 text-sm font-semibold" style={{ color: TEXT }}>Sign-in</h3>
        {account ? (account.closed ? <p className="text-sm" style={{ color: NEXURA_INK }}>Closed.</p> :
          <div className="flex gap-2">
            <select aria-label="Sign-in role" value={nextRole} onChange={e => setNextRole(e.target.value)} className={`${controlClass} h-10`} style={controlStyle()}>{roleOptions().map(r => <option key={r.code} value={r.code}>{r.name}</option>)}</select>
            <Plain disabled={nextRole === account.role} onClick={() => done(setAccountRole(by, account.username, nextRole), `${s.name} is now ${roleOptions().find(r => r.code === nextRole)?.name}. It applies at their next sign-in.`)}>Change role</Plain>
          </div>) : <p className="text-sm" style={{ color: NEXURA_INK }}>No sign-in yet. Make one on Staff accounts.</p>}
        <div className="mt-6 flex gap-2"><Plain className="flex-1" onClick={onEdit}>Edit record</Plain><Plain className="flex-1" danger onClick={onLeft}>Mark as left</Plain></div>
      </>}
    </div>
  );
}

function PersonDialog({ title, depts, initial, editing, onClose, onSave }: { title: string; depts: string[]; initial: typeof EMPTY; editing?: boolean; onClose: () => void; onSave: (v: typeof EMPTY) => void }) {
  const [v, setV] = useState(initial);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV(p => ({ ...p, [k]: e.target.value }));
  const input = (k: keyof typeof EMPTY, label: string, placeholder = "", type = "text") =>
    <Field label={label} htmlFor={`p-${k}`}><input id={`p-${k}`} type={type} value={v[k]} onChange={set(k)} placeholder={placeholder} className={`${controlClass} h-10`} style={controlStyle()} /></Field>;
  return (
    <Dialog title={title} wide onClose={onClose} footer={<><Plain onClick={onClose}>Cancel</Plain><Main onClick={() => onSave(v)}>{editing ? "Save record" : "Add to staff"}</Main></>}>
      {!editing && input("name", "Full name", "Kemi Adebayo")}
      <div className="grid gap-4 sm:grid-cols-2">
        {input("jobTitle", "Job title", "Housekeeping Attendant")}
        <Field label="Department" htmlFor="p-dept"><input id="p-dept" list="p-depts" value={v.dept} onChange={set("dept")} className={`${controlClass} h-10`} style={controlStyle()} /><datalist id="p-depts">{depts.map(d => <option key={d} value={d} />)}</datalist></Field>
        {input("phone", "Phone", "0803 123 4567", "tel")}
        {input("email", "Email (optional)", "name@hotel.ng", "email")}
        <Field label="Employment" htmlFor="p-emp"><select id="p-emp" value={v.empType} onChange={set("empType")} className={`${controlClass} h-10`} style={controlStyle()}>{["Full-time", "Part-time", "Contract"].map(x => <option key={x}>{x}</option>)}</select></Field>
        {!editing && input("hireDate", "Start date", "YYYY-MM-DD")}
        {input("shift", "Shift", "Morning 07:00–15:00")}
      </div>
    </Dialog>
  );
}

function LeftDialog({ name, hasSignIn, onClose, onSave }: { name: string; hasSignIn: boolean; onClose: () => void; onSave: (date: string, reason: string) => void }) {
  const [date, setDate] = useState(dayKey(businessDay()));
  const [reason, setReason] = useState("");
  return (
    <Dialog title={`Mark ${name} as left`} danger onClose={onClose}
      sub={`${hasSignIn ? "Their sign-in closes at once. " : ""}Any staff key they hold stops opening doors, and Security is told to recover it.`}
      footer={<><Plain onClick={onClose}>Cancel</Plain><button onClick={() => onSave(date, reason)} className="h-10 rounded-[10px] px-4 text-sm font-semibold text-white" style={{ backgroundColor: "#9B1C1C" }}>Mark as left</button></>}>
      <Field label="Last day" htmlFor="left-date"><input id="left-date" value={date} onChange={e => setDate(e.target.value)} placeholder="YYYY-MM-DD" className={`${controlClass} h-10`} style={controlStyle()} /></Field>
      <Field label="Reason" htmlFor="left-reason"><input id="left-reason" value={reason} onChange={e => setReason(e.target.value)} placeholder="Resigned" className={`${controlClass} h-10`} style={controlStyle()} /></Field>
    </Dialog>
  );
}

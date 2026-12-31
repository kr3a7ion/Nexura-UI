// Maintenance roster (FacilityFlow's model): plan the week, publish it, then mark present or absent on the day.
// The assignment screen only offers people marked present today.
import { useState } from "react";
import { ChevronLeft, ChevronRight, Clock4, Paintbrush, Users, Check } from "lucide-react";
import type { Toast } from "./constants";
import { BRAND_COLOR, CARD_SHADOW, INK, STATUS, SURFACE } from "./tokens";
import { PageHeader } from "./UIKit";
import { UI, Field, Dialog, controlClass, controlStyle } from "./ui";
import { DetailCard, MainButton, PlainButton } from "./suite/layouts";
import { Figure } from "./suite/kit";

import { Select } from "./WorkOrderScreens";
import { LeaveDialog } from "./LeaveScreens";
import { requestLeave } from "./mock/leave";
import {
  staffList, teams, teamMembers, patterns, patternName, rosterDay, daysBetween, paintDay, fillPattern, publish, markDay,
  weekStart, weekOf, addDays, parseDay, today as todayKey, ABSENCE_REASONS, type AbsenceReason, type RosterDay,
} from "./mock/roster";

type Add = (t: Omit<Toast, "id">) => void;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dayLabel = (k: string) => parseDay(k).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
/** One roster cell's colours: green present, red absent, blue planned, grey off. */
const CELL: Record<string, { bg: string; text: string }> = {
  Present: { bg: STATUS.ready.pill, text: STATUS.ready.ink }, Absent: { bg: STATUS.vip.pill, text: STATUS.vip.ink },
  Scheduled: { bg: STATUS.checkedIn.pill, text: STATUS.checkedIn.ink }, Off: { bg: SURFACE.subtle, text: INK.caption },
};
const Note = ({ children }: { children: React.ReactNode }) => <p className="-mt-1 mb-3 text-[12px]" style={{ color: INK.caption }}>{children}</p>;
const Toggle = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className="px-3 text-[13px] font-medium"
    style={{ height: 36, borderRadius: 10, border: `1px solid ${on ? BRAND_COLOR.solid : SURFACE.line}`, backgroundColor: on ? UI.selectedBg : SURFACE.card, color: on ? BRAND_COLOR.solid : INK.primary }}>{label}</button>
);

export function MaintenanceRoster({ add, staffName }: { add: Add; staffName: string }) {
  const [from, setFrom] = useState(weekStart(todayKey()));
  const [editing, setEditing] = useState(false);
  const [brush, setBrush] = useState<string | null>(patterns()[0].id);
  const [marking, setMarking] = useState<RosterDay | null>(null);
  const [filling, setFilling] = useState(false);
  const [asking, setAsking] = useState(false);
  const [, redraw] = useState(0);
  const days = weekOf(from);
  const to = days[6];
  const people = staffList();
  const today = people.map(p => rosterDay(p.name, todayKey())).filter((d): d is RosterDay => !!d && d.status !== "Off");
  const present = today.filter(d => d.status === "Present"), absent = today.filter(d => d.status === "Absent");
  const unmarked = today.filter(d => d.status === "Scheduled");
  const drafts = daysBetween(from, to).filter(d => !d.published).length;
  const thisWeek = weekStart(todayKey());
  const label = from === thisWeek ? "This week" : from === addDays(thisWeek, 7) ? "Next week" : from === addDays(thisWeek, -7) ? "Last week" : `Week of ${dayLabel(from)}`;

  const paint = (name: string, date: string) => {
    const refused = paintDay(name, date, brush);
    if (refused) add({ type: "error", title: refused }); else redraw(n => n + 1);
  };
  const release = () => {
    const n = publish(from, to);
    add({ type: "success", title: n ? `${n} day${n === 1 ? "" : "s"} published` : "Everything in this week was already published", body: n ? "The team can see this week now." : undefined });
    setEditing(false); redraw(n2 => n2 + 1);
  };

  return (
    <div>
      <PageHeader title="Roster" sub="Who is on the floor. Plan the week, publish it, then mark present or absent each morning."
        actions={<div className="flex items-center gap-2 flex-wrap justify-end">
          <PlainButton onClick={() => setAsking(true)}>Request time off</PlainButton>
          <PlainButton onClick={() => setFilling(true)}>Fill a pattern</PlainButton>
          <PlainButton onClick={() => setEditing(!editing)}><Paintbrush size={14} />{editing ? "Done editing" : "Edit week"}</PlainButton>
          {drafts > 0 && <MainButton onClick={release}>Publish {drafts} day{drafts === 1 ? "" : "s"}</MainButton>}
        </div>} />

      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Figure label="Present today" value={String(present.length)} tone={present.length ? "ready" : "vip"} note={present.length ? "Can be given work" : "Nobody can be assigned yet"} />
        <Figure label="Absent today" value={String(absent.length)} tone={absent.length ? "vip" : "ready"} note={absent.map(d => `${d.staff.split(" ")[0]}: ${d.reason?.toLowerCase()}`).join(", ") || "Nobody"} />
        <Figure label="Not yet marked" value={String(unmarked.length)} tone={unmarked.length ? "dirty" : "ready"} note={unmarked.length ? unmarked.map(d => d.staff.split(" ")[0]).join(", ") : "Everyone is marked"} />
        <Figure label="Unpublished" value={String(drafts)} tone={drafts ? "dirty" : "ready"} note={drafts ? "The team cannot see these yet" : daysBetween(from, to).length ? "This week is published" : "Nothing rostered this week"} />
      </div>

      {editing && (
        <div className="mb-6"><DetailCard title="Painting shifts" icon={<Paintbrush size={16} />}>
          <Note>Choose a shift, then click days. Changes stay unpublished until you press Publish, so a half-built week is never visible to the team.</Note>
          <div role="group" aria-label="Shift to paint" className="flex flex-wrap gap-2">
            {patterns().map(p => <Toggle key={p.id} on={brush === p.id} label={`${p.name} ${p.start}–${p.end}`} onClick={() => setBrush(p.id)} />)}
            <Toggle on={brush === null} label="Off" onClick={() => setBrush(null)} />
          </div>
        </DetailCard></div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <PlainButton aria-label="Previous week" onClick={() => setFrom(addDays(from, -7))}><ChevronLeft size={16} /></PlainButton>
        <span className="min-w-[120px] px-1 text-center text-[14px] font-semibold" style={{ color: INK.primary }}>{label}</span>
        <PlainButton aria-label="Next week" onClick={() => setFrom(addDays(from, 7))}><ChevronRight size={16} /></PlainButton>
        {from !== thisWeek && <PlainButton onClick={() => setFrom(thisWeek)}>This week</PlainButton>}
      </div>
      {/* The week is a calendar: on a narrow screen it scrolls inside its own card, never the page. */}
      <div className="mb-6 overflow-x-auto rounded-2xl border bg-white" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ backgroundColor: SURFACE.subtle }}>
              <th scope="col" className="sticky left-0 z-[1] h-10 px-4 text-left text-[12px] font-semibold" style={{ color: INK.secondary, backgroundColor: SURFACE.subtle }}>Person</th>
              {days.map(d => <th key={d} scope="col" className="h-10 whitespace-nowrap px-2 text-left text-[12px] font-semibold" style={{ color: d === todayKey() ? BRAND_COLOR.solid : INK.secondary }}>{dayLabel(d)}{d === todayKey() ? " (today)" : ""}</th>)}
            </tr>
          </thead>
          <tbody>
            {people.map(p => (
              <tr key={p.name} style={{ borderTop: `1px solid ${SURFACE.line}` }}>
                <th scope="row" className="sticky left-0 z-[1] whitespace-nowrap bg-white px-4 py-3 text-left font-normal">
                  <div className="text-[13px] font-semibold" style={{ color: INK.primary }}>{p.name}</div>
                  <div className="text-[12px]" style={{ color: INK.caption }}>{p.role}{p.team ? `, ${p.team}` : ""}</div>
                </th>
                {days.map(date => {
                  const e = rosterDay(p.name, date);
                  const state = e?.status ?? "Off";
                  const canMark = !editing && date === todayKey() && !!e && e.status !== "Off";
                  const text = !e ? "Not rostered" : e.status === "Off" ? "Off" : e.status === "Absent" ? `Absent: ${e.reason?.toLowerCase()}${e.source === "HR" ? " (HR)" : ""}` : patternName(e.shift);
                  return (
                    <td key={date} className="px-2 py-2">
                      <button type="button" disabled={!editing && !canMark} onClick={() => editing ? paint(p.name, date) : e && setMarking(e)}
                        aria-label={`${p.name}, ${dayLabel(date)}: ${text}${e?.status === "Present" ? ", present" : ""}${e && !e.published ? ", draft" : ""}`}
                        className="w-full whitespace-nowrap px-2.5 py-1.5 text-left text-[13px]"
                        style={{ minWidth: 104, minHeight: 40, borderRadius: 8, backgroundColor: CELL[state].bg, color: CELL[state].text,
                          border: `1px ${e && !e.published ? "dashed" : "solid"} ${canMark || editing ? CELL[state].text : "transparent"}`, cursor: editing || canMark ? "pointer" : "default" }}>
                        {text}{e?.status === "Present" && <Check size={12} className="ml-1 inline" aria-label="at work" />}{e && !e.published && e.status !== "Off" ? " · draft" : ""}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mb-6 grid gap-5 xl:grid-cols-2">
        <DetailCard title="Teams" icon={<Users size={16} />}>
          <Note>A job can go to a team; whoever on it accepts first takes it. Late jobs go to the team's lead, then its supervisor.</Note>
          {teams().map(t => (
            <div key={t.name} className="border-t py-2.5" style={{ borderColor: SURFACE.line }}>
              <div className="text-[13px] font-semibold" style={{ color: INK.primary }}>{t.name}</div>
              <div className="text-[13px]" style={{ color: INK.secondary }}>Lead {t.lead}, supervisor {t.supervisor}. Members: {teamMembers(t.name).join(", ") || "none"}.</div>
            </div>
          ))}
        </DetailCard>
        <DetailCard title="Shift patterns" icon={<Clock4 size={16} />}>
          <Note>Set in Setup. Nothing about shift names or times is fixed in the system.</Note>
          {patterns().map(p => (
            <div key={p.id} className="flex justify-between gap-3 border-t py-2.5 text-[13px]" style={{ borderColor: SURFACE.line, color: INK.primary }}>
              <span className="font-semibold">{p.name}</span><span style={{ color: INK.secondary }}>{p.start} to {p.end}</span>
            </div>
          ))}
        </DetailCard>
      </div>
      <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>A published roster is a plan. On the day, mark each person present or absent: only people marked present can be given work. This is availability only, not clock-in, overtime or leave.</p>

      {marking && <MarkDialog day={marking} by={staffName} onClose={() => setMarking(null)}
        onDone={(title, ok) => { add({ type: ok ? "success" : "error", title }); if (ok) { setMarking(null); redraw(n => n + 1); } }} />}
      {asking && <LeaveDialog title="Request time off" sub="HR decides. Approved, it marks the roster absent and they cannot be given work those days." people={staffList().map(s => s.name)}
        onClose={() => setAsking(false)} onSave={r => { const l = requestLeave(r, staffName, "Maintenance"); if (typeof l === "string") add({ type: "error", title: l }); else { add({ type: "success", title: `Time off asked for ${l.staff}`, body: "HR has been told." }); setAsking(false); } }} />}
      {filling && <FillDialog from={from} onClose={() => setFilling(false)}
        onDone={title => { add({ type: "success", title, body: "Publish when the week is right." }); setFilling(false); setEditing(true); redraw(n => n + 1); }}
        onError={title => add({ type: "error", title })} />}
    </div>
  );
}

function MarkDialog({ day, by, onClose, onDone }: { day: RosterDay; by: string; onClose: () => void; onDone: (title: string, ok: boolean) => void }) {
  const [reason, setReason] = useState<AbsenceReason>((ABSENCE_REASONS as readonly string[]).includes(day.reason ?? "") ? day.reason as AbsenceReason : "Sick");
  const [note, setNote] = useState(day.note ?? "");
  const mark = (status: "Present" | "Absent") => {
    const refused = markDay(day.staff, day.date, status, by, status === "Absent" ? reason : undefined, note);
    onDone(refused ?? `${day.staff} marked ${status.toLowerCase()}`, !refused);
  };
  return (
    <Dialog title={`${day.staff}, today`} sub={`${patternName(day.shift)} shift. Marking absent asks why; that is the availability record.`} onClose={onClose}
      footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><PlainButton onClick={() => mark("Absent")}>Mark absent</PlainButton><MainButton onClick={() => mark("Present")}>Mark present</MainButton></>}>
      <Select id="ro-reason" label="If absent, why" value={reason} onChange={v => setReason(v as AbsenceReason)} options={[...ABSENCE_REASONS]} />
      <Field label="Note" htmlFor="ro-note" hint="Optional, for example when they expect to be back.">
        <input id="ro-note" value={note} onChange={e => setNote(e.target.value)} className={controlClass} style={controlStyle()} />
      </Field>
    </Dialog>
  );
}

function FillDialog({ from, onClose, onDone, onError }: { from: string; onClose: () => void; onDone: (t: string) => void; onError: (t: string) => void }) {
  const [weeks, setWeeks] = useState("1");
  const [who, setWho] = useState<string[]>(staffList().filter(s => s.role === "Technician" || s.role === "Team lead").map(s => s.name));
  const [rest, setRest] = useState<number[]>([5, 6]);
  const [mode, setMode] = useState("fixed");
  const [shift, setShift] = useState(patterns()[0].id);
  const [rotation, setRotation] = useState<string[]>(patterns().map(p => p.id));
  const flip = <T,>(list: T[], v: T) => list.includes(v) ? list.filter(x => x !== v) : [...list, v];
  const save = () => {
    const r = fillPattern({ from, to: addDays(from, Number(weeks) * 7 - 1), people: who, restDays: rest, shifts: mode === "fixed" ? [shift] : rotation });
    if (r.refused) onError(r.refused); else onDone(`${r.written} day${r.written === 1 ? "" : "s"} drafted`);
  };
  return (
    <Dialog title="Fill a pattern" sub={`From ${dayLabel(from)}. Days already marked present or absent are left as they are.`} wide onClose={onClose}
      footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={save}>Draft the days</MainButton></>}>
      <Select id="fp-weeks" label="How long" value={weeks} onChange={setWeeks} options={[["1", "One week"], ["2", "Two weeks"]]} />
      <Field label="Who"><div role="group" aria-label="Who" className="flex flex-wrap gap-2">
        {staffList().map(s => <Toggle key={s.name} on={who.includes(s.name)} label={s.name} onClick={() => setWho(flip(who, s.name))} />)}
      </div></Field>
      <Field label="Rest days" hint="Left off: nobody is scheduled on these."><div role="group" aria-label="Rest days" className="flex flex-wrap gap-2">
        {WEEKDAYS.map((d, i) => <Toggle key={d} on={rest.includes(i)} label={d} onClick={() => setRest(flip(rest, i))} />)}
      </div></Field>
      <Select id="fp-mode" label="Pattern" value={mode} onChange={setMode} options={[["fixed", "Everyone on one shift"], ["rotate", "Rotate weekly through shifts"]]} />
      {mode === "fixed"
        ? <Select id="fp-shift" label="Which shift" value={shift} onChange={setShift} options={patterns().map(p => [p.id, `${p.name} ${p.start}–${p.end}`] as [string, string])} />
        : <Field label="Shifts in the rotation" hint="Each person starts on a different one."><div role="group" aria-label="Shifts in the rotation" className="flex flex-wrap gap-2">
            {patterns().map(p => <Toggle key={p.id} on={rotation.includes(p.id)} label={p.name} onClick={() => setRotation(flip(rotation, p.id))} />)}
          </div></Field>}
    </Dialog>
  );
}

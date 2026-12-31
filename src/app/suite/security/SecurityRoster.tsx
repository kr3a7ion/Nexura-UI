// Security's roster. By post: who covers each place on each shift, with an empty place in red. By person: the same roster
// every department uses. A place opens a drawer that offers only people who may take it, and says why the others can't.
import { useState } from "react";
import { AlertTriangle, Printer } from "lucide-react";
import type { AddToast } from "../../constants";
import { PLACES, placeNeed, placeWords } from "../../mock/posts";
import { addDays, parseDay, weekOf, weekStart } from "../../mock/roster";
import { at, awayFrom, cannotCome, dayName, gapAt, gaps, keepOn, offers, placeOn, plansSecurity, mayMove, slotNow, swapIn, takeOff, whoLeaves, type Slot } from "../../mock/securityRoster";
import { SHIFTS } from "../../mock/teams";
import { agencyOf, guards, shortCompany, usesCompany } from "../../mock/guardCompany";
import { askedFor } from "../../mock/guards";
import { canPlan, today } from "../../mock/teamRoster";
import { BRAND_COLOR, CARD_SHADOW, INK, SURFACE, TONE, WASH } from "../../tokens";
import { useIsPhone } from "../../ui";
import { NUM } from "../glass";
import { MainButton, PageHead, PlainButton } from "../kit";
import { AgendaHead, CalendarToolbar, DayHead, Drawer, Legend, Segment, dayTint, shortDate } from "../layouts";
import { TeamRoster } from "../team/RosterScreen";
import { AskCompany, EmployerTag, Face, Problem, first, times, type By } from "./parts";

const order = SHIFTS.map(s => s.name);
/** Over already, so it stays as it was worked. */
const isPast = (s: Slot) => { const live = slotNow(); return s.date < live.date || (s.date === live.date && order.indexOf(s.shift) < order.indexOf(live.shift)); };

export function SecurityRoster({ add, staffName, role }: { add: AddToast; staffName: string; role: string }) {
  const by: By = { name: staffName, role }, T = today(), phone = useIsPhone(), planner = plansSecurity(by), hotel = canPlan(by, "access-security"), [ask, setAsk] = useState<Slot>();
  const [view, setView] = useState<"post" | "person">("post"), [from, setFrom] = useState(weekStart(T)), [day, setDay] = useState(T), [open, setOpen] = useState<Slot>(), [, redraw] = useState(0);
  const days = weekOf(from), empty = gaps(days[0], days[6]).filter(g => placeNeed(g.place, g.shift) > 0), asks = cannotCome();
  const rows = PLACES.flatMap(place => SHIFTS.filter(s => placeNeed(place, s.name) > 0 || days.some(date => at({ date, shift: s.name, place }).length)).map((s, i) => ({ place, shift: s.name, head: i === 0 })));
  const g = empty[0];

  const Cell = ({ s }: { s: Slot }) => {
    const people = at(s), gap = !isPast(s) && gapAt(s), asked = people.some(p => asks.some(a => a.person === p && a.date === s.date));
    const label = `${s.place}, ${s.shift.toLowerCase()}, ${dayName(s.date)}: ${people.join(", ") || "nobody"}`;
    return <button type="button" aria-label={label} title={people.join(", ") || undefined} onClick={() => setOpen(s)} className="flex min-h-9 w-full items-center justify-center gap-1 rounded-[10px] border px-1.5 py-1.5 text-[13px] font-semibold"
      style={gap ? { borderStyle: "dashed", borderColor: TONE.danger.ink, backgroundColor: TONE.danger.bg, color: TONE.danger.ink } : asked ? { borderColor: TONE.warning.line, backgroundColor: TONE.warning.bg, color: TONE.warning.ink } : people.length && people.every(agencyOf) ? { borderColor: TONE.violet.line, backgroundColor: TONE.violet.bg, color: TONE.violet.ink } : people.length ? { borderColor: SURFACE.lineStrong, backgroundColor: SURFACE.card, color: INK.primary } : { borderColor: "transparent", color: INK.caption }}>
      {(gap || asked) && <AlertTriangle size={13} aria-hidden="true" className="flex-none" />}{gap ? people.length ? `${people.map(first).join(", ")}, ${gap.have} of ${gap.need}` : "Nobody" : people.map(first).join(", ") || "None"}</button>;
  };

  return <div>
    <PageHead title="Security roster" sub="Who is on each post. People and leave come from HR." actions={<><PlainButton onClick={() => window.print()}><Printer size={15} />Print</PlainButton>{planner && g && <MainButton onClick={() => { setView("post"); setDay(g.date); setOpen(g); }}>Fill the gap</MainButton>}</>} />
    {empty.length > 0 && <p role="status" className="m-0 mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl border px-5 py-3.5 text-[14px] font-semibold" style={{ backgroundColor: TONE.danger.bg, borderColor: TONE.danger.line, color: TONE.danger.ink }}><AlertTriangle size={18} className="flex-none" aria-hidden="true" />
      <span className="min-w-[200px] flex-1">{g.have ? `Only ${g.have} of ${g.need} people are` : "Nobody is"} {placeWords[g.place]} on {dayName(g.date)}, {g.shift.toLowerCase()} shift.{empty.length > 1 ? ` ${empty.length - 1} more ${empty.length === 2 ? "post is" : "posts are"} short this week.` : ""}</span>{hotel && usesCompany() && <PlainButton className="-my-1 ml-auto" onClick={() => setAsk(g)}>{askedFor(g) ? "Company asked" : "Ask the company"}</PlainButton>}</p>}
    {asks.map(a => <div key={a.id} className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border px-5 py-3" style={{ backgroundColor: TONE.warning.bg, borderColor: TONE.warning.line, color: TONE.warning.ink }}>
      <p className="m-0 min-w-[220px] flex-1 text-[14px]"><b className="font-semibold">{a.person} can't work on {dayName(a.date)}</b><span className="block text-[13px]">{a.reason}</span></p>
      {planner && mayMove(by, a.person) && a.person !== staffName && <>{hotel && <PlainButton onClick={() => { const no = keepOn(by, a.id); add(no ? { type: "error", title: no } : { type: "success", title: `${first(a.person)} stays on`, body: "They have been told." }); redraw(n => n + 1); }}>They can come after all</PlainButton>}
        <PlainButton onClick={() => { const place = placeOn(a.person, a.date), shift = SHIFTS.find(s => at({ date: a.date, shift: s.name, place }).includes(a.person))?.name; if (shift) setOpen({ date: a.date, shift, place }); }}>Choose someone else</PlainButton></>}</div>)}
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Segment label="Show the roster" value={view} onChange={setView} options={[{ id: "post", label: "By post" }, { id: "person", label: "By person" }]} />{view === "post" && guards().length > 0 && <Legend items={[{ label: "Hotel staff", swatch: { backgroundColor: SURFACE.card, border: `1px solid ${SURFACE.lineStrong}` } }, { label: shortCompany(), swatch: { backgroundColor: TONE.violet.bg, border: `1px solid ${TONE.violet.ink}` } }]} />}</div>
    {view === "person" ? <TeamRoster dept="access-security" add={add} staffName={staffName} role={role} bare /> :
    <section aria-label="Roster by post" className="overflow-hidden bg-white" style={{ border: `1px solid ${SURFACE.line}`, borderRadius: 16, boxShadow: CARD_SHADOW }}>
      {phone ? <><AgendaHead day={parseDay(day)} today={parseDay(T)} todayWord="Today" onPrev={() => setDay(addDays(day, -1))} onNext={() => setDay(addDays(day, 1))} onToday={() => setDay(T)} />
        <ul className="m-0 list-none p-0">{PLACES.flatMap(place => SHIFTS.map(s => ({ date: day, shift: s.name, place }))).filter(s => placeNeed(s.place, s.shift) > 0 || at(s).length).map(s => <li key={s.place + s.shift} className="flex items-center gap-3 border-t px-4 py-3" style={{ borderColor: SURFACE.line }}>
          <span className="min-w-0 flex-1"><b className="block text-[14px] font-semibold" style={{ color: INK.primary }}>{s.place}</b><span className="text-[12px]" style={{ color: INK.caption, ...NUM }}>{s.shift}, {times(s.shift)}</span></span><span className="w-[128px]"><Cell s={s} /></span></li>)}</ul></>
      : <><CalendarToolbar range={`${shortDate(parseDay(days[0]))} – ${shortDate(parseDay(days[6]))} ${parseDay(days[6]).getFullYear()}`} onPrev={() => setFrom(addDays(from, -7))} onNext={() => setFrom(addDays(from, 7))} onToday={() => setFrom(weekStart(T))} atToday={from === weekStart(T)} />
        <div className="overflow-x-auto"><table className="w-full min-w-[920px] table-fixed border-collapse text-left"><thead><tr><th className="w-[124px] px-4 pb-2 align-bottom text-[12px] font-semibold" style={{ color: INK.caption }}>Post</th><th className="w-[120px] pb-2 align-bottom text-[12px] font-semibold" style={{ color: INK.caption }}>Shift</th>
          {days.map((d, i) => <th key={d} className="font-normal" style={{ backgroundColor: dayTint(parseDay(d), parseDay(T)) }}><DayHead day={parseDay(d)} today={parseDay(T)} first={i === 0} /></th>)}</tr></thead>
          <tbody>{rows.map(r => <tr key={r.place + r.shift} style={{ borderTop: `${r.head ? 2 : 1}px solid ${SURFACE.line}` }}><th scope="row" className="px-4 py-2.5 align-top text-[14px] font-semibold" style={{ color: INK.primary }}>{r.head ? r.place : <span className="sr-only">{r.place}</span>}</th>
            <td className="py-2.5 text-[13px] font-semibold" style={{ color: INK.primary }}>{r.shift}<span className="block text-[12px] font-normal" style={{ color: INK.caption, ...NUM }}>{times(r.shift)}</span></td>
            {days.map(d => <td key={d} className="px-1 py-2.5" style={{ backgroundColor: dayTint(parseDay(d), parseDay(T)) }}><Cell s={{ date: d, shift: r.shift, place: r.place }} /></td>)}</tr>)}</tbody></table></div></>}
      <p className="m-0 border-t px-5 py-3 text-[12px]" style={{ borderColor: SURFACE.line, color: INK.caption }}>{planner ? "Select a day to change who works it." : "Supervisors change who works."} Nobody works a morning straight after a night. How many people each post needs is set in Setup.</p>
    </section>}
    {ask && <AskCompany s={ask} by={by} add={add} onClose={() => { setAsk(undefined); redraw(n => n + 1); }} />}
    {open && <PlaceDrawer key={open.place + open.shift + open.date} s={open} by={by} planner={planner} onClose={() => setOpen(undefined)} onDone={title => { add({ type: "success", title, body: `${dayName(open.date)}, ${open.shift.toLowerCase()} shift. They have been told.` }); setOpen(undefined); redraw(n => n + 1); }} />}
  </div>;
}

function PlaceDrawer({ s, by, planner, onClose, onDone }: { s: Slot; by: By; planner: boolean; onClose: () => void; onDone: (title: string) => void }) {
  const [pick, setPick] = useState(""), [err, setErr] = useState(""), people = at(s), away = awayFrom(s), past = isPast(s), may = planner && !past, leaves = whoLeaves(by, s), all = offers(by, s).filter(o => !people.includes(o.person));
  const run = (no: string | null, title: string) => no ? setErr(no) : onDone(title);
  return <Drawer eyebrow={`${dayName(s.date)}, ${times(s.shift)}`} title={`${s.place}, ${s.shift.toLowerCase()}`} onClose={onClose}
    footer={may ? <MainButton full disabled={!pick} onClick={() => run(swapIn(by, s, pick), `${pick} is ${placeWords[s.place]}`)}>{pick ? `Put ${first(pick)} here${leaves ? ` instead of ${first(leaves)}` : ""}` : "Choose someone"}</MainButton> : <PlainButton full onClick={onClose}>Close</PlainButton>}>
    <div className="flex flex-col gap-4">
      {people.length ? <ul className="m-0 list-none p-0">{people.map(p => <li key={p} className="flex items-center gap-3 py-2"><Face name={p} /><span className="flex-1 text-[14px] font-semibold" style={{ color: INK.primary }}>{p}<span className="block text-[12px] font-normal" style={{ color: INK.caption }}>On this post</span></span>{usesCompany() && <EmployerTag name={p} />}
        {may && mayMove(by, p) && p !== by.name && <PlainButton onClick={() => run(takeOff(by, s, p), `${p} is off`)}>Take off</PlainButton>}</li>)}</ul>
        : <p className="m-0 rounded-xl px-4 py-3 text-[13px] font-semibold" style={placeNeed(s.place, s.shift) && !past ? { backgroundColor: TONE.danger.bg, color: TONE.danger.ink } : { backgroundColor: TONE.neutral.bg, color: TONE.neutral.ink }}>{past ? "Nobody worked this post." : placeNeed(s.place, s.shift) ? "Nobody is on this post." : "Nobody is needed on this shift."}</p>}
      {away.length > 0 && <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{away.join(", ")} {away.length === 1 ? "was" : "were"} planned here but {away.length === 1 ? "is" : "are"} away.</p>}
      {err && <Problem>{err}</Problem>}
      {may ? <div role="radiogroup" aria-label="Who can take it"><h3 className="m-0 mb-1.5 text-[13px] font-bold" style={{ color: INK.primary }}>Who can take it</h3>
        {all.map(o => <button key={o.person} type="button" role="radio" aria-checked={pick === o.person} disabled={!!o.why} onClick={() => { setPick(o.person); setErr(""); }} className="mb-1.5 flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left disabled:cursor-not-allowed" style={{ borderColor: pick === o.person ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: o.why ? SURFACE.subtle : pick === o.person ? WASH.picked : SURFACE.card }}>
          <Face name={o.person} size={32} /><span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold" style={{ color: o.why ? INK.secondary : INK.primary }}>{o.person}</span><span className="block text-[12px]" style={{ color: INK.secondary }}>{o.why ?? o.note}</span></span>{usesCompany() && !o.why && <EmployerTag name={o.person} />}</button>)}</div>
        : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{past ? "Past shifts stay as they were worked." : "Only Security's supervisors and managers change the roster."}</p>}
    </div>
  </Drawer>;
}

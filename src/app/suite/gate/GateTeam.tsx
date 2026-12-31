// The gate officer's own pages beside the cars: their shifts, handing the gate over with its cards, and asking the store.
// Like the cars, none of these shows a guest's name, room or bill.
import { useState } from "react";
import { AlertTriangle, ArrowRight, CalendarX2, CircleCheck, Minus, Pencil, Phone, Plus, Search } from "lucide-react";
import { display, type AddToast } from "../../constants";
import { carWord, carsInside } from "../../mock/gate";
import { fmtWhen } from "../../mock/maintenance";
import { placeWords, postAllows, securityPeople, type Place } from "../../mock/posts";
import { askForStock, requisitions } from "../../mock/requisitions";
import { addDays, parseDay, weekOf, weekStart } from "../../mock/roster";
import { at, cannotCome, dayName, nextAt, placeOn, sayCannotCome, slotNow } from "../../mock/securityRoster";
import { available, items, item } from "../../mock/stores";
import { acknowledgeTeamHandover, countRule, submitTeamHandover, takersFor, teamHandovers, waitingFor } from "../../mock/teamHandover";
import { SHIFTS } from "../../mock/teams";
import { cell, today } from "../../mock/teamRoster";
import { BRAND_COLOR, GRADIENT, INK, STATUS, SURFACE, TONE, WASH } from "../../tokens";
import { Dialog, Field, controlClass, controlStyle } from "../../ui";
import { NUM } from "../glass";
import { MainButton, Panel, PlainButton } from "../kit";
import { Segment } from "../layouts";
import { Problem, WriteInLog, first, times } from "../security/parts";
import { CarRow, KindTag, Tag, hhmm } from "./parts";

const DEPT = "access-security" as const, GATE = "Main gate" as const;
type Props = { add: AddToast; staffName: string; go: (tab: "hand") => void };

export function MyShifts({ add, staffName, go }: Props) {
  const by = { name: staffName, role: "SEC" }, live = slotNow(), T = today();
  const [week, setWeek] = useState(0), [asking, setAsking] = useState(false), [writing, setWriting] = useState(false);
  const on = cell(DEPT, staffName, live.date), here = on.state === "On" && on.shift === live.shift, place = placeOn(staffName, live.date);
  const ahead = Array.from({ length: 14 }, (_, i) => cell(DEPT, staffName, addDays(live.date, i))).filter(c => c.state === "On" && c.shift && c.date >= T && !(c.date === live.date && SHIFTS.findIndex(s => s.name === c.shift) <= SHIFTS.findIndex(s => s.name === live.shift)));
  const nextOne = ahead[0], relief = nextAt(place, live), lead = securityPeople().find(p => p.status === "Active" && postAllows(p.name, "SEC", "release")), asked = cannotCome().filter(a => a.person === staffName);
  const withMe = (["Main gate", "Patrol", "Control room", "Supervisor"] as Place[]).map(p => ({ p, people: at({ ...live, place: p }).filter(n => n !== staffName) })).filter(x => x.people.length);
  return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
    <section aria-label="Your shift" className="rounded-2xl px-6 py-5" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}>
      <p className="m-0 text-[14px]" style={{ color: INK.onDarkSoft }}>{here ? `You are ${placeWords[place]} now` : nextOne ? `Your next shift, ${dayName(nextOne.date)}` : "You have no shift in the next two weeks"}</p>
      {(here || nextOne) && <p className="m-0 mt-1 text-[32px] font-extrabold leading-10" style={{ fontFamily: display, ...NUM }}>{times(here ? live.shift : nextOne.shift!)}</p>}
      <p className="m-0 mt-1 text-[14px]" style={{ color: INK.onDarkSoft }}>{here ? relief?.people.length ? `${relief.people.join(", ")} takes over at ${SHIFTS.find(s => s.name === relief.shift)!.start}. Hand over before you leave.` : "Nobody is planned after you yet. Ask your supervisor before you leave." : nextOne ? placeOn(staffName, nextOne.date) : "Ask your supervisor."}</p>
      {here && place === GATE && <MainButton className="mt-4 !h-12 !px-5 !text-[15px]" onClick={() => go("hand")}><ArrowRight size={18} />Hand over</MainButton>}</section>
    <Panel title="On with you" className="!p-5">{withMe.length ? withMe.map(x => <div key={x.p} className="flex justify-between gap-3 py-1.5 text-[14px]"><span style={{ color: INK.secondary }}>{x.p}</span><b className="text-right font-semibold" style={{ color: INK.primary }}>{x.people.join(", ")}</b></div>) : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Nobody else in Security is on now.</p>}
      {lead && <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-[14px] font-semibold" style={{ borderColor: SURFACE.lineStrong, color: INK.primary }}><Phone size={16} />Call {first(lead.name)}, supervisor</a>}</Panel>
    <Panel label="Your week" className="!p-5 lg:col-span-2"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 text-[17px] font-bold" style={{ fontFamily: display, color: INK.primary }}>Your week</h2><Segment label="Which week" value={week} onChange={setWeek} options={[{ id: 0, label: "This week" }, { id: 1, label: "Next week" }]} /></div>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4 xl:grid-cols-7">{weekOf(addDays(weekStart(T), week * 7)).map(d => { const c = cell(DEPT, staffName, d), work = c.state === "On" && c.shift, ask = asked.some(a => a.date === d), now = d === T; return <li key={d} aria-current={now ? "date" : undefined} className="rounded-xl border px-3.5 py-3" style={{ borderColor: now ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: now ? WASH.today : work ? SURFACE.card : SURFACE.subtle }}>
        <span className="block text-[13px]" style={{ color: now ? TONE.info.ink : INK.secondary }}>{parseDay(d).toLocaleDateString("en-GB", { weekday: "short" })} {parseDay(d).getDate()}</span><b className="mt-1 block text-[16px] font-bold" style={{ color: work ? INK.primary : INK.secondary, fontFamily: display }}>{work ? c.shift : c.state === "On leave" ? "Leave" : c.state === "Absent" ? "Absent" : "Off"}</b>
        <span className="block text-[12px]" style={{ color: INK.secondary, ...NUM }}>{work ? <>{times(c.shift!)}<span className="block">{placeOn(staffName, d)}</span></> : "Rest day"}</span>{ask && <span className="mt-1.5 block text-[12px] font-semibold" style={{ color: TONE.warning.ink }}>You said you can't come</span>}</li>; })}</ul></Panel>
    <div className="grid gap-5 sm:grid-cols-2 lg:col-span-2">
      <Panel title="Can you not come in?" className="!p-5"><p className="m-0 mb-3 text-[13px]" style={{ color: INK.secondary }}>Tell your supervisor early, so your post is never empty.</p><PlainButton className="!h-11" disabled={!ahead.length} onClick={() => setAsking(true)}><CalendarX2 size={16} />I can't work a day</PlainButton></Panel>
      <Panel title="Did something happen?" className="!p-5"><p className="m-0 mb-3 text-[13px]" style={{ color: INK.secondary }}>Write it down, so the next shift can look it up.</p><PlainButton className="!h-11" onClick={() => setWriting(true)}><Pencil size={16} />Write in the log</PlainButton></Panel></div>
    {asking && <CannotCome days={ahead.map(c => c.date).filter(d => !asked.some(a => a.date === d))} onClose={() => setAsking(false)} onSend={(d, why) => { const no = sayCannotCome(by, d, why); if (!no) { add({ type: "success", title: "Your supervisor has been told", body: "You are still on this shift until they choose someone else." }); setAsking(false); } return no; }} />}
    {writing && <WriteInLog by={by} add={add} onClose={() => setWriting(false)} />}
  </div>;
}

function CannotCome({ days, onClose, onSend }: { days: string[]; onClose: () => void; onSend: (day: string, why: string) => string | null }) {
  const [day, setDay] = useState(days[0] ?? ""), [why, setWhy] = useState(""), [err, setErr] = useState("");
  return <Dialog title="I can't work a day" sub="You stay on the shift until your supervisor chooses someone else." onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton disabled={!day || why.trim().length < 4} onClick={() => setErr(onSend(day, why) ?? "")}>Tell my supervisor</MainButton></>}>
    <Field label="Which day" htmlFor="cant-day"><select id="cant-day" value={day} onChange={e => setDay(e.target.value)} className={controlClass} style={controlStyle()}>{days.map(d => <option key={d} value={d}>{dayName(d)}</option>)}</select></Field>
    <Field label="Why" htmlFor="cant-why"><input id="cant-why" value={why} onChange={e => setWhy(e.target.value)} className={controlClass} style={controlStyle()} /></Field>{err && <Problem>{err}</Problem>}</Dialog>;
}

const Count = ({ label, n, sub }: { label: string; n: number; sub: string }) => <div className="rounded-xl px-4 py-3" style={{ backgroundColor: SURFACE.subtle }}><p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{label}</p><p className="m-0 text-[28px] font-extrabold leading-9" style={{ fontFamily: display, color: INK.primary, ...NUM }}>{n}</p><p className="m-0 text-[12px]" style={{ color: INK.secondary }}>{sub}</p></div>;

export function GateHandOver({ add, staffName }: Props) {
  const by = { name: staffName, role: "SEC" }, box = countRule(DEPT, GATE)!.expected(), cars = carsInside(), takers = takersFor(DEPT, staffName, GATE), relief = nextAt(GATE);
  const [all, setAll] = useState(false), [counted, setCounted] = useState(""), [why, setWhy] = useState(""), [note, setNote] = useState(""), [to, setTo] = useState(takers[0] ?? ""), [err, setErr] = useState(""), [, redraw] = useState(0);
  const mine = waitingFor(DEPT, staffName, GATE), sent = teamHandovers(DEPT).find(h => h.from === staffName && h.status === "Waiting" && h.place), typed = /^\d+$/.test(counted.trim()), off = typed ? Number(counted) - box : 0;
  if (mine) return <Panel title={`${mine.from} is handing over to you`} className="mx-auto max-w-[640px] !p-5"><p className="m-0 mb-3 text-[13px]" style={{ color: INK.secondary }}>Sent {fmtWhen(mine.at)}. Count the cards yourself before you accept.</p>
    <div className="grid grid-cols-2 gap-3"><Count label="Cards in the box" n={mine.count?.counted ?? 0} sub={mine.count && mine.count.counted !== mine.count.expected ? `It should be ${mine.count.expected}` : "It matches"} /><Count label="Cards with drivers" n={mine.cardsOut ?? 0} sub="Cars inside then" /></div>
    {mine.count?.note && <p className="m-0 mt-3 rounded-xl px-4 py-3 text-[14px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>{mine.count.note}</p>}{mine.items.map(i => <p key={i.id} className="m-0 mt-3 flex gap-2 text-[14px]" style={{ color: TONE.danger.ink }}><AlertTriangle size={16} className="mt-0.5 flex-none" />{i.text}</p>)}{mine.notes && <p className="m-0 mt-3 rounded-xl px-4 py-3 text-[14px]" style={{ backgroundColor: SURFACE.subtle, color: INK.primary }}>{mine.notes}</p>}{err && <div className="mt-3"><Problem>{err}</Problem></div>}
    <MainButton className="mt-4 !h-14 w-full !text-[16px]" onClick={() => { const no = acknowledgeTeamHandover(mine.id, by); if (no) { setErr(no); return; } add({ type: "success", title: "The gate is yours", body: `${mine.from} has been told.` }); redraw(n => n + 1); }}>Accept the gate</MainButton></Panel>;
  if (sent) return <Panel title={`Waiting for ${sent.to}`} className="mx-auto max-w-[640px] !p-5"><p className="m-0 text-[14px]" style={{ color: INK.secondary }}>Handed over {fmtWhen(sent.at)}, with {sent.count?.counted} cards in the box. {first(sent.to)} signs in and accepts. Until then the gate is still yours.</p></Panel>;
  const problem = !typed ? "Count the cards in the box first." : off !== 0 && why.trim().length < 5 ? "Say what happened to the cards." : !to ? "Nobody else who works the gate is at work today. Call your supervisor." : "";
  const send = () => { const r = submitTeamHandover(by, DEPT, { to, notes: note, counted: Number(counted), countNote: why, place: GATE }); if (typeof r === "string") { setErr(r); return; } add({ type: "success", title: `Handed over to ${r.to}`, body: `${first(r.to)} signs in and accepts.` }); redraw(n => n + 1); };
  const shown = all ? cars : cars.slice(0, 3);
  return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
    <Panel title="What you leave at the gate" className="!p-5"><div className="grid grid-cols-3 gap-3"><Count label="Cars inside" n={cars.length} sub="Counted for you" /><Count label="Cards out" n={cars.length} sub="With drivers" /><Count label="In the box" n={box} sub="It should hold" /></div>
      <ul className="m-0 mt-3 list-none divide-y p-0" style={{ borderColor: SURFACE.line }}>{shown.map(v => <li key={v.id} style={{ borderColor: SURFACE.line }}><CarRow v={v} right={<span className="ml-auto flex items-center gap-2">{v.held && <Tag bg={TONE.danger.bg} ink={TONE.danger.ink}>Held</Tag>}<KindTag kind={v.kind} /></span>} /><span className="sr-only">{carWord(v)}, in since {hhmm(v.inAt)}</span></li>)}</ul>
      {cars.length > 3 && <button type="button" onClick={() => setAll(!all)} className="mt-1 h-11 px-3 text-[14px] font-semibold" style={{ color: BRAND_COLOR.solid }}>{all ? "Show fewer" : `and ${cars.length - 3} more`}</button>}</Panel>
    <Panel title="Count and hand over" className="!p-5"><form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!problem) send(); }}>
      <div><label htmlFor="hand-count" className="mb-1.5 block text-sm font-medium" style={{ color: INK.primary }}>Cards you counted in the box</label><input id="hand-count" inputMode="numeric" autoComplete="off" value={counted} onChange={e => { setCounted(e.target.value.replace(/\D/g, "").slice(0, 4)); setErr(""); }} className="h-16 w-full rounded-2xl border-2 bg-white px-5 text-[26px] font-bold outline-none focus:shadow-[var(--focus-ring)]" style={{ borderColor: BRAND_COLOR.solid, color: INK.primary, ...NUM }} /></div>
      {typed && (off ? <p role="status" className="m-0 flex gap-2 rounded-xl px-4 py-3 text-[14px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}><AlertTriangle size={17} className="mt-0.5 flex-none" />{Math.abs(off)} {Math.abs(off) === 1 ? "card" : "cards"} {off < 0 ? "missing" : "too many"}. The box should hold {box}. Your supervisor will be told.</p> : <p role="status" className="m-0 flex gap-2 rounded-xl px-4 py-3 text-[14px]" style={{ backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }}><CircleCheck size={17} className="mt-0.5 flex-none" />Every card is there.</p>)}
      {off !== 0 && <Field label="What happened?" htmlFor="hand-why" required><input id="hand-why" value={why} onChange={e => setWhy(e.target.value)} className={controlClass} style={controlStyle()} /></Field>}
      <Field label="Tell the next officer (optional)" htmlFor="hand-note"><input id="hand-note" value={note} onChange={e => setNote(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
      <Field label="Who takes over?" htmlFor="hand-to"><select id="hand-to" value={to} onChange={e => setTo(e.target.value)} className={controlClass} style={controlStyle()}>{takers.map(t => <option key={t} value={t}>{t}{relief?.people.includes(t) ? `, on from ${SHIFTS.find(s => s.name === relief.shift)!.start}` : ""}</option>)}</select></Field>
      {err && <Problem>{err}</Problem>}
      <MainButton type="submit" disabled={!!problem} className="!h-14 w-full !text-[16px]">{to ? `Hand over to ${first(to)}` : "Hand over"}</MainButton><p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{problem || `${first(to)} signs in and accepts. Until then the gate is still yours.`}</p></form></Panel>
  </div>;
}

const ASK_TONE = { Waiting: TONE.warning, Issued: TONE.success, "Turned down": TONE.danger };
export function AskStore({ add, staffName }: Props) {
  const [q, setQ] = useState(""), [want, setWant] = useState<Record<string, number>>({}), [why, setWhy] = useState(""), [err, setErr] = useState(""), words = q.trim().toLowerCase();
  // Security's own items first; a search looks through everything the store house keeps.
  const list = items().filter(i => want[i.sku] || (words ? i.name.toLowerCase().includes(words) && available("Store house", i.sku) > 0 : i.min.Security !== undefined)).slice(0, 12), lines = Object.entries(want).filter(([, n]) => n > 0).map(([sku, qty]) => ({ sku, qty })), past = requisitions({ stores: ["Security"] });
  const step = (sku: string, by: number) => { setWant(w => ({ ...w, [sku]: Math.min(99, Math.max(0, (w[sku] ?? 0) + by)) })); setErr(""); };
  const send = () => { const r = askForStock(staffName, "SEC", "Security", lines, why); if (typeof r === "string") { setErr(`${r}.`); return; } add({ type: "success", title: "Sent to the store house", body: `You will see their answer here. Request ${r.id}.` }); setWant({}); setWhy(""); setQ(""); };
  const round = "flex h-11 w-11 items-center justify-center rounded-xl border disabled:opacity-40";
  return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
    <Panel title="What does the gate need?" className="!p-5"><label className="relative block"><Search size={17} className="absolute left-3.5 top-3.5" style={{ color: INK.caption }} /><input aria-label="Search the store" placeholder="Search the store" value={q} onChange={e => setQ(e.target.value)} className={`${controlClass} !h-11 !pl-10`} style={controlStyle()} /></label>
      {list.length ? <ul className="m-0 mt-2 list-none p-0">{list.map(i => { const n = want[i.sku] ?? 0, left = available("Store house", i.sku); return <li key={i.sku} className="flex items-center gap-3 border-t py-3 first:border-t-0" style={{ borderColor: SURFACE.line }}><p className="m-0 min-w-0 flex-1 text-[15px] font-semibold" style={{ color: INK.primary }}>{i.name}<span className="block text-[13px] font-normal" style={{ color: n > left ? TONE.warning.ink : INK.secondary }}>{left > 0 ? `${left} in the store` : "None in the store now"}</span></p>
        <button type="button" aria-label={`Fewer: ${i.name}`} disabled={!n} onClick={() => step(i.sku, -1)} className={round} style={{ borderColor: SURFACE.lineStrong, color: INK.primary }}><Minus size={17} /></button><output aria-label={`How many: ${i.name}`} className="w-8 text-center text-[18px] font-bold" style={{ color: INK.primary, ...NUM }}>{n}</output><button type="button" aria-label={`More: ${i.name}`} onClick={() => step(i.sku, 1)} className={round} style={{ borderColor: SURFACE.lineStrong, color: INK.primary }}><Plus size={17} /></button></li>; })}</ul>
        : <p className="m-0 py-6 text-center text-[13px]" style={{ color: INK.secondary }}>{words ? "The store has nothing by that name." : "Search for what you need."}</p>}
      <div className="mt-3 space-y-4"><Field label="Why do you need it?" htmlFor="store-why"><input id="store-why" value={why} onChange={e => setWhy(e.target.value)} className={controlClass} style={controlStyle()} /></Field>{err && <Problem>{err}</Problem>}
        <MainButton disabled={!lines.length || why.trim().length < 3} onClick={send} className="!h-14 w-full !text-[16px]">Send to the store house</MainButton></div></Panel>
    <Panel title="What Security asked for" className="!p-5">{past.length ? <ul className="m-0 list-none p-0">{past.slice(0, 10).map(r => <li key={r.id} className="flex items-start gap-3 border-t py-3 first:border-t-0" style={{ borderColor: SURFACE.line }}><p className="m-0 min-w-0 flex-1 text-[14px] font-semibold" style={{ color: INK.primary }}>{r.lines.map(l => `${l.qty} × ${item(l.sku)?.name ?? l.sku}`).join(", ")}<span className="block text-[13px] font-normal" style={{ color: INK.secondary }}>{r.askedBy === staffName ? "You" : r.askedBy}, {fmtWhen(r.at)}{r.reason ? `. "${r.reason}"` : ""}</span></p><Tag bg={ASK_TONE[r.status].bg} ink={ASK_TONE[r.status].ink}>{r.status}</Tag></li>)}</ul> : <p className="m-0 py-4 text-[13px]" style={{ color: INK.secondary }}>Nothing asked for yet.</p>}</Panel>
  </div>;
}

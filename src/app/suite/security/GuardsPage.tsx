// The outside company's guards (Security, Team): who they are, whether they came, and the count Finance pays from.
import { useState } from "react";
import { Phone, Plus } from "lucide-react";
import type { AddToast, Screen } from "../../constants";
import { attendanceToday, clockIn, clockOut, markAbsent } from "../../mock/attendance";
import { businessDay } from "../../mock/day";
import { addGuard, agreedInWeek, countOf, daysTo, endWords, guardShifts, monthName, monthOf, monthsToSend, sendMonth, sentCounts, settleShift, stopGuard, type NewGuard } from "../../mock/guards";
import { guardCompany, guardRules, guards, needsGuardsPage, shortCompany, usesCompany } from "../../mock/guardCompany";
import { now } from "../../mock/maintenance";
import { outsidePosts, usualPlace } from "../../mock/posts";
import { addDays, parseDay, weekStart } from "../../mock/roster";
import { dayName, placeOn, slotNow, type Slot } from "../../mock/securityRoster";
import type { StaffRecord } from "../../mock/staff";
import { SHIFTS, type ShiftName } from "../../mock/teams";
import { cell, today } from "../../mock/teamRoster";
import { INK, SURFACE, TONE } from "../../tokens";
import { Dialog, Field, controlClass, controlStyle } from "../../ui";
import { Tag, hhmm, useGateLive } from "../gate/parts";
import { NUM } from "../glass";
import { Figure, MainButton, PageHead, Panel, PlainButton } from "../kit";
import { DataTable, Drawer, Facts, shortDate } from "../layouts";
import { AskCompany, Face, Problem, first, type By } from "./parts";

const DEPT = "access-security" as const;
const clock = () => { const n = now(), d = businessDay(); d.setHours(n.getHours(), n.getMinutes(), 0, 0); return d; };
const START = (s: ShiftName) => SHIFTS.find(x => x.name === s)!.start;

/** Where a guard stands today, in a word or two. */
const todayOf = (name: string) => {
  const a = attendanceToday().find(x => x.name === name), c = cell(DEPT, name, today());
  if (a?.state === "Absent") return { text: "Did not come", tone: TONE.danger };
  if (a?.inAt) return a.outAt ? { text: `Left at ${hhmm(a.outAt)}`, tone: TONE.neutral } : { text: `On since ${hhmm(a.inAt)}`, tone: TONE.success };
  return c.shift ? { text: `On at ${START(c.shift)}`, tone: TONE.info } : { text: "Off today", tone: TONE.neutral };
};

export function GuardsPage({ add, staffName, role, nav }: { add: AddToast; staffName: string; role: string; nav: (s: Screen, label: string) => void }) {
  useGateLive();
  const by: By = { name: staffName, role }, [, redraw] = useState(0), [picked, setPicked] = useState<string>(), [open, setOpen] = useState<"add" | "check" | "stop">(), [ask, setAsk] = useState<Slot>(), [issued, setIssued] = useState<{ name: string; username: string; temporaryPassword: string }>();
  const done = (no: string | null, title: string, body?: string) => { add(no ? { type: "error", title: no } : { type: "success", title, body }); redraw(n => n + 1); return !no; };
  const co = guardCompany(), list = guards(), month = monthOf(today()), rows = guardShifts(month), c = countOf(rows), left = daysTo(co.licenceEnds), due = monthsToSend()[0], sel = list.find(g => g.name === picked), last = sentCounts()[0];
  const recent = addDays(today(), -3), live = slotNow();
  const absent = list.filter(g => todayOf(g.name).text === "Did not come").map((g): Slot & { person: string } => ({ person: g.name, date: today(), shift: cell(DEPT, g.name, today()).shift ?? live.shift, place: placeOn(g.name, today()) }));
  const missed = [...absent, ...rows.filter(l => l.worked === false && l.date >= recent && !absent.some(a => a.person === l.person && a.date === l.date)).reverse()];
  const bill = <Panel title="The company's bill"><p className="m-0 mb-3 text-[14px]" style={{ color: INK.secondary }}>{due ? `${monthName(due.month)} is over and Finance is waiting for the shifts worked, so the hotel pays only for guards who came.` : last ? `Finance has ${monthName(last.month)}: ${last.worked} of ${last.agreed} shifts worked. ${monthName(month)} can go when the month is over.` : `${monthName(month)} can go to Finance when the month is over.`}</p>
        {due && <PlainButton onClick={() => setOpen("check")}>Check {monthName(due.month).split(" ")[0]} and send to Finance</PlainButton>}</Panel>;
  const check = open === "check" && due && <CheckMonth month={due.month} company={due.company} by={by} onClose={() => { setOpen(undefined); redraw(n => n + 1); }} onSent={() => { setOpen(undefined); done(null, `${monthName(due.month)} is with Finance`); }} />;
  // The company has gone: all that is left here is its last months, until Finance has them.
  if (!usesCompany()) return <div><PageHead title="Guards" sub="The hotel uses its own staff for security now. IT changes that in Setup, Who provides security." />{needsGuardsPage() && <div className="max-w-xl">{bill}</div>}{check}</div>;
  return <div>
    <PageHead title={`Guards from ${co.name}`} sub="They work under Security. HR sees them, but the hotel does not pay them or plan their leave." actions={<><a href={`tel:${co.phone.replace(/[^\d+]/g, "")}`} className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border bg-white px-3.5 text-[13px] font-semibold no-underline" style={{ borderColor: SURFACE.lineStrong, color: INK.primary }}><Phone size={15} aria-hidden="true" />Call {co.contact}, {co.phone}</a><MainButton onClick={() => setOpen("add")}><Plus size={15} />Add a guard</MainButton></>} />
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure label={`Shifts agreed, ${monthName(month)}`} value={String(c.agreed)} note={`${agreedInWeek(weekStart(today()))} this week`} tone="checkedIn" />
      <Figure label="Shifts worked" value={String(c.worked)} note={c.toCheck.length ? `${c.toCheck.length} to check` : "From attendance"} tone={c.toCheck.length ? "dirty" : "ready"} />
      <Figure label="Shifts missed" value={String(c.missed)} note={c.missed ? "Off the company's bill" : "None"} tone={c.missed ? "vip" : "ready"} />
      <Figure label="Licence ends" value={shortDate(parseDay(co.licenceEnds))} note={left < 0 ? "It has ended" : `${endWords(left)[0].toUpperCase()}${endWords(left).slice(1)}`} tone={left < 0 ? "vip" : left <= 30 ? "dirty" : "ready"} />
    </div>
    <DataTable rows={list} rowKey={g => g.name} rowLabel={g => `${g.name}, ${g.badge}`} onRow={g => setPicked(g.name)} empty={{ title: "No guards yet", body: "Add each guard the company sends." }} columns={[
      { label: "Guard", cell: g => <span className="flex items-center gap-3"><Face name={g.name} size={32} /><span><b className="block font-semibold" style={{ color: INK.primary }}>{g.name}</b><span className="text-[12px]" style={{ color: INK.caption }}>Badge {g.badge}{g.agencyLead ? ", company supervisor" : ""}</span></span></span> },
      { label: "Usual post", cell: g => usualPlace(g.name), phoneHide: true },
      { label: "Usual shift", cell: g => g.shift || "None", phoneHide: true },
      { label: "Worked this month", cell: g => { const n = countOf(rows.filter(l => l.person === g.name)); return <span style={NUM}>{n.worked} of {n.agreed}</span>; }, phoneHide: true },
      { label: "Today", cell: g => { const t = todayOf(g.name); return <Tag bg={t.tone.bg} ink={t.tone.ink}>{t.text}</Tag>; }, align: "right" },
    ]} />
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <Panel title="A guard did not come">{missed.length ? <><ul className="m-0 mb-3 list-none p-0">{missed.map(m => <li key={m.person + m.date} className="border-t py-2.5 text-[14px] first:border-t-0" style={{ borderColor: SURFACE.line, color: INK.primary }}><b className="font-semibold">{m.person}</b>, {m.place.toLowerCase()}<span className="block text-[13px]" style={{ color: INK.secondary }}>{dayName(m.date)}, {m.shift.toLowerCase()} shift</span></li>)}</ul>
        <div className="flex flex-wrap gap-2">{absent[0] && <PlainButton onClick={() => setAsk(absent[0])}>Ask for a replacement</PlainButton>}<PlainButton onClick={() => nav("sec-roster", "Roster")}>{absent[0] ? "Put our own staff on" : "Open the roster"}</PlainButton></div></> : <p className="m-0 py-2 text-[13px]" style={{ color: INK.secondary }}>Everyone came in the last three days.</p>}</Panel>
      {bill}
    </div>
    {sel && open !== "stop" && <GuardDrawer g={sel} by={by} onClose={() => setPicked(undefined)} done={done} onStop={() => setOpen("stop")} />}
    {sel && open === "stop" && <StopGuard g={sel} onClose={() => setOpen(undefined)} onSave={why => { const no = stopGuard(by, sel.name, why); if (!no) { setOpen(undefined); setPicked(undefined); done(null, `${sel.name} is stopped`, "Their sign-in is closed. Take their later shifts to someone else on the roster."); } return no; }} />}
    {open === "add" && <AddGuard onClose={() => setOpen(undefined)} onSave={g => { const r = addGuard(by, g); if (typeof r === "string") return r; setOpen(undefined); setIssued({ name: g.name.trim(), ...r }); return null; }} />}
    {issued && <Dialog title={`${issued.name} is added`} sub="Give them this now. The password is shown once and they choose their own at the first sign-in." onClose={() => setIssued(undefined)} footer={<MainButton onClick={() => setIssued(undefined)}>Done</MainButton>}><Facts rows={[["Username", <b key="u">{issued.username}</b>], ["Temporary password", <b key="p" style={NUM}>{issued.temporaryPassword}</b>]]} /></Dialog>}
    {check}
    {ask && <AskCompany s={ask} by={by} add={add} onClose={() => setAsk(undefined)} />}
  </div>;
}

function GuardDrawer({ g, by, onClose, done, onStop }: { g: StaffRecord; by: By; onClose: () => void; done: (no: string | null, title: string) => boolean; onStop: () => void }) {
  const a = attendanceToday().find(x => x.name === g.name), on = !!cell(DEPT, g.name, today()).shift, t = todayOf(g.name), [why, setWhy] = useState("");
  return <Drawer eyebrow={`Badge ${g.badge}`} title={g.name} onClose={onClose} footer={<PlainButton full danger onClick={onStop}>Stop this guard</PlainButton>}>
    <div className="mb-3"><Tag bg={t.tone.bg} ink={t.tone.ink}>{t.text}</Tag></div>
    <Facts rows={[["Company", g.agency], ["Phone", g.phone], ["Post", g.post ?? "Gate officer"], ["Usual shift", g.shift], ...(g.agencyLead ? [["Company supervisor", guardRules().plans ? "Plans the company's guards" : "Yes"] as [string, string]] : [])]} />
    {(on || a?.inAt) && a?.state !== "Absent" && !a?.outAt && <div className="mt-5 flex flex-col gap-3"><MainButton onClick={() => done(a?.inAt ? clockOut(g.name, clock(), by) : clockIn(g.name, clock(), by), a?.inAt ? `${first(g.name)} left at ${hhmm(clock())}` : `${first(g.name)} is in at ${hhmm(clock())}`)}>{a?.inAt ? "They are leaving now" : "They are here now"}</MainButton>
      {!a?.inAt && <Field label="They did not come. Why?" htmlFor="guard-absent"><div className="flex gap-2"><input id="guard-absent" value={why} onChange={e => setWhy(e.target.value)} placeholder="The company did not send anyone" className={`${controlClass} min-w-0`} style={controlStyle()} /><PlainButton danger disabled={!why.trim()} onClick={() => done(markAbsent(g.name, by, why), `${first(g.name)} is marked as not coming`)}>Did not come</PlainButton></div></Field>}</div>}
  </Drawer>;
}

function StopGuard({ g, onClose, onSave }: { g: StaffRecord; onClose: () => void; onSave: (why: string) => string | null }) {
  const [why, setWhy] = useState(""), [err, setErr] = useState("");
  return <Dialog danger title={`Stop ${g.name}`} sub="Their sign-in closes at once, any key they hold stops opening doors, and HR is told. Shifts they worked stay on record." onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><PlainButton danger disabled={why.trim().length < 4} onClick={() => setErr(onSave(why) ?? "")}>Stop this guard</PlainButton></>}>
    <Field label="Why" htmlFor="stop-why"><input id="stop-why" autoFocus value={why} onChange={e => setWhy(e.target.value)} placeholder="The company moved them to another place" className={controlClass} style={controlStyle()} /></Field>{err && <Problem>{err}</Problem>}</Dialog>;
}

function AddGuard({ onClose, onSave }: { onClose: () => void; onSave: (g: NewGuard) => string | null }) {
  const [g, setG] = useState<NewGuard>({ name: "", badge: "", phone: "", post: "Gate officer", shift: "Morning" }), [err, setErr] = useState("");
  const set = <K extends keyof NewGuard>(k: K, v: NewGuard[K]) => { setG(x => ({ ...x, [k]: v })); setErr(""); };
  const text = (k: "name" | "badge" | "phone", label: string, placeholder: string, type = "text") => <Field label={label} htmlFor={`g-${k}`} required><input id={`g-${k}`} type={type} value={g[k]} placeholder={placeholder} onChange={e => set(k, e.target.value)} className={controlClass} style={controlStyle()} /></Field>;
  return <Dialog title="Add a guard" sub={`Sent by ${guardCompany().name}. They get their own sign-in.`} wide onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => setErr(onSave(g) ?? "")}>Add the guard</MainButton></>}>
    <div className="grid gap-4 sm:grid-cols-2">{text("name", "Full name", "Chika Eme")}{text("badge", "Badge number", "P-120")}{text("phone", "Phone", "0803 123 4567", "tel")}
      <Field label="Post" htmlFor="g-post"><select id="g-post" value={g.post} onChange={e => set("post", e.target.value as NewGuard["post"])} className={controlClass} style={controlStyle()}>{outsidePosts().map(p => <option key={p}>{p}</option>)}</select></Field>
      <Field label="Usual shift" htmlFor="g-shift"><select id="g-shift" value={g.shift} onChange={e => set("shift", e.target.value as ShiftName)} className={controlClass} style={controlStyle()}>{SHIFTS.map(s => <option key={s.name}>{s.name}</option>)}</select></Field></div>
    <label className="flex items-center gap-2.5 text-[14px]" style={{ color: INK.primary }}><input type="checkbox" checked={!!g.lead} onChange={e => set("lead", e.target.checked)} />This is the company's supervisor</label>
    {err && <Problem>{err}</Problem>}</Dialog>;
}

function CheckMonth({ month, company, by, onClose, onSent }: { month: string; company: string; by: By; onClose: () => void; onSent: () => void }) {
  const [, redraw] = useState(0), [err, setErr] = useState(""), rows = guardShifts(month, company), c = countOf(rows), people = [...new Set(rows.map(l => l.person))], unsure = [...c.toCheck, ...rows.filter(l => l.worked === false || (l.worked && l.by))].sort((a, b) => Number(b.worked === null) - Number(a.worked === null) || a.date.localeCompare(b.date));
  const settle = (id: number, worked: boolean) => { setErr(settleShift(by, id, worked) ?? ""); redraw(n => n + 1); };
  return <Dialog wide title={`${monthName(month)}, ${shortCompany(company)}`} sub={`${c.worked} of ${c.agreed} shifts worked, ${c.missed} missed.${c.toCheck.length ? ` ${c.toCheck.length} still to check.` : ""}`} onClose={onClose} footer={<><PlainButton onClick={onClose}>Not now</PlainButton><MainButton disabled={c.toCheck.length > 0} onClick={() => { const no = sendMonth(by, month, company); if (no) setErr(no); else onSent(); }}>Send {c.worked} shifts to Finance</MainButton></>}>
    <Facts rows={people.map(p => { const n = countOf(rows.filter(l => l.person === p)); return [p, <span key={p} style={NUM}>{n.worked} of {n.agreed}</span>]; })} />
    {unsure.length > 0 && <div className="mt-5"><h3 className="m-0 mb-1 text-[13px] font-bold" style={{ color: INK.primary }}>Did they come?</h3><ul className="m-0 list-none p-0">{unsure.map(l => <li key={l.id} className="flex flex-wrap items-center gap-3 border-t py-2.5" style={{ borderColor: SURFACE.line }}><span className="min-w-[180px] flex-1 text-[14px] font-semibold" style={{ color: INK.primary }}>{l.person}<span className="block text-[12px] font-normal" style={{ color: l.worked === null ? TONE.warning.ink : INK.caption }}>{dayName(l.date)}, {l.shift.toLowerCase()}{l.worked === null ? ". Nobody marked them" : ""}</span></span>
      <span role="group" aria-label={`Did ${l.person} come on ${dayName(l.date)}?`} className="flex gap-1.5">{([[true, "Came"], [false, "Did not come"]] as const).map(([v, t]) => <button key={t} type="button" aria-pressed={l.worked === v} onClick={() => settle(l.id, v)} className="h-9 rounded-[10px] border px-3 text-[13px] font-semibold" style={l.worked === v ? { borderColor: (v ? TONE.success : TONE.danger).ink, backgroundColor: (v ? TONE.success : TONE.danger).bg, color: (v ? TONE.success : TONE.danger).ink } : { borderColor: SURFACE.lineStrong, color: INK.secondary }}>{t}</button>)}</span></li>)}</ul></div>}
    {err && <Problem>{err}</Problem>}</Dialog>;
}

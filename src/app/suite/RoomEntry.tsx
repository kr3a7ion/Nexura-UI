// Going into a room whose guest asked not to be disturbed (PRD G23; Figma page 12 "Enter a room").
//   EntryDialog    the desk: ask a manager, wait, go in, record what was found.
//   EntryRequest   a manager's own screen, on Suite Home: the facts, a note and the answer.
//   EntryList      the Do Not Disturb Log: every entry, and the reviews managers still owe.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { AlertTriangle, Bell, Check, CheckCircle2, Clock } from "lucide-react";
import { display, type AddToast, type Role } from "../constants";
import { onApprovalsChange, type Approval } from "../mock/approvals";
import { STAYS } from "../mock/frontOffice";
import { fmtWhen } from "../mock/maintenance";
import { ANSWER_MINUTES, ENTRY_REASONS, FOUND, askToEnter, cancelEntry, enterForDanger, entryAnswer, entryById, entryEnds, entryManagers, entryState, goIn, isLate, latestEntry, needsReview, onEntriesChange, recordEntry, reviewEntry, roomEntries, settleEntries, type EntryReason, type EntryState, type Found, type RoomEntry } from "../mock/roomEntry";
import { dndHours, dndSince, welfareChecks } from "../mock/roomSignals";
import { staffAll } from "../mock/staff";
import { GRADIENT, INK, STATUS, SURFACE, TONE, type Status } from "../tokens";
import { Choice, Dialog, Field, Row, controlClass, controlStyle } from "../ui";
import { NUM, StatusPill } from "./glass";
import { MainButton, Panel, PlainButton } from "./kit";

let version = 0;
const listen = (fn: () => void) => { const heard = () => { version++; fn(); }, off = [onEntriesChange(heard), onApprovalsChange(heard)], t = window.setInterval(() => { settleEntries(); heard(); }, 20_000); return () => { off.forEach(f => f()); window.clearInterval(t); }; };
/** Redraws when an entry or its approval changes, and often enough for the time limits. */
export const useRoomEntries = () => { useSyncExternalStore(listen, () => version); useEffect(settleEntries, []); };

const clock = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const hoursWord = (stay: string) => { const s = STAYS.find(x => x.id === stay); const h = s ? Math.floor(dndHours(s)) : 0; return h === 1 ? "1 hour" : `${h} hours`; };
const names = (list: string[]) => list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
const PILL: Record<EntryState, [Status, string]> = { Waiting: ["dirty", "Waiting for a manager"], Approved: ["ready", "Approved"], Declined: ["outOfOrder", "Manager said no"], Closed: ["outOfOrder", "Ended"], Inside: ["checkedIn", "Staff are inside"], Recorded: ["ready", "Recorded"] };
export const EntryPill = ({ entry }: { entry: RoomEntry }) => { const [status, label] = PILL[entryState(entry)]; return <StatusPill status={status} label={label} />; };

const Band = ({ word = "Room", room, guest, sub, hours }: { word?: string; room: string; guest: string; sub?: string; hours: string }) =>
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-[18px]" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}>
    <div><div className="text-[13px] leading-[18px]" style={{ color: INK.onDarkSoft }}>{word}</div><div className="text-[44px] font-extrabold leading-[48px]" style={{ fontFamily: display, ...NUM }}>{room}</div></div>
    <div className="flex min-w-0 flex-col gap-1 sm:items-end"><span className="text-[15px] font-semibold">{guest}</span>{sub && <span className="text-[13px]" style={{ color: INK.onDarkSoft }}>{sub}</span>}<StatusPill status="dirty" label={`Do not disturb for ${hours}`} /></div>
  </div>;

const Notice = ({ tone, icon, title, children, action }: { tone: keyof typeof TONE; icon: ReactNode; title?: string; children: ReactNode; action?: ReactNode }) =>
  <div className="flex flex-wrap items-center gap-3 rounded-xl px-3.5 py-3" style={{ backgroundColor: TONE[tone].bg, color: TONE[tone].ink }}>
    <span aria-hidden="true" className="flex-none">{icon}</span><div className="min-w-[180px] flex-1 text-[13px] leading-[18px]">{title && <p className="m-0 text-sm font-semibold">{title}</p>}<p className="m-0">{children}</p></div>{action}
  </div>;

const Step = ({ done, now, title, note }: { done?: boolean; now?: boolean; title: string; note: string }) =>
  <li className="flex gap-3 py-2" aria-current={now ? "step" : undefined}>
    <span aria-hidden="true" className="flex h-7 w-7 flex-none items-center justify-center rounded-full" style={{ backgroundColor: done ? STATUS.ready.pill : now ? TONE.info.bg : TONE.neutral.bg, color: done ? STATUS.ready.ink : now ? TONE.info.ink : INK.secondary }}>{done ? <Check size={16} /> : <Clock size={15} />}</span>
    <div><p className={`m-0 text-sm ${now ? "font-semibold" : ""}`}>{title}</p><p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{note}</p></div>
  </li>;

const Person = ({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) =>
  <Field label={label} htmlFor={id}><select id={id} value={value} onChange={e => onChange(e.target.value)} className={controlClass} style={controlStyle()}>
    <option value="">Choose a person</option>{staffAll().filter(s => s.status === "Active").map(s => <option key={s.name} value={s.name}>{s.name}, {s.dept}</option>)}
  </select></Field>;

export function EntryDialog({ stay, staffName, add, onClose }: { stay: string; staffName: string; add: AddToast; onClose: () => void }) {
  useRoomEntries();
  const s = STAYS.find(x => x.id === stay), last = latestEntry(stay), state = last && entryState(last);
  // A request that was refused or has ended shows first; asking again starts a new one.
  const [fresh, setFresh] = useState(!last || state === "Recorded" || state === "Closed");
  const [why, setWhy] = useState<EntryReason>(ENTRY_REASONS[0].id);
  const [saw, setSaw] = useState("");
  const [people, setPeople] = useState([last?.people[0] ?? staffName, last?.people[1] ?? ""]);
  const [found, setFound] = useState<Found>();
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const ok = (refused: string | null, then?: () => void) => { setProblem(refused ?? ""); if (!refused) then?.(); };
  const live = last && (state === "Waiting" || state === "Approved" || state === "Inside");
  const room = live ? last.room : s?.room ?? last?.room ?? "", guest = s?.guest ?? last?.guest ?? "";
  const danger = () => { const r = enterForDanger(stay, staffName, why, saw); ok(typeof r === "string" ? r : null, () => { setFresh(false); add({ type: "warning", title: `Go into room ${room} now, with a second person`, body: "Managers and Security have been told." }); }); };
  const InDanger = <Notice tone="danger" icon={<AlertTriangle size={20} />} title="Is someone in danger?" action={<PlainButton danger onClick={danger}>Go in now</PlainButton>}>Go in now with a second person. Managers are told at once and review it after.</Notice>;
  const error = problem && <p role="alert" className="text-sm font-medium" style={{ color: TONE.danger.ink }}>{problem}</p>;
  const pair = <div className="grid gap-3.5 sm:grid-cols-2"><Person id="entry-first" label="First person" value={people[0]} onChange={v => setPeople([v, people[1]])} /><Person id="entry-second" label="Second person" value={people[1]} onChange={v => setPeople([people[0], v])} /></div>;

  let title = `Enter room ${room}`, sub = "The guest asked not to be disturbed.", body: ReactNode, footer: ReactNode;
  if (fresh || !last) {
    const checks = welfareChecks(stay).slice().reverse();
    body = <>
      <div><p className="m-0 mb-1 text-sm font-semibold">Checks so far</p>{checks.length ? checks.map((c, i) => <Row key={i} label={`${fmtWhen(c.at)}, ${c.by}`} value={c.outcome} />) : <p className="m-0 text-sm" style={{ color: INK.secondary }}>None yet. Knock and call first.</p>}</div>
      <fieldset className="space-y-2 border-0 p-0"><legend className="mb-2 p-0 text-sm font-semibold">Why must staff go in?</legend>{ENTRY_REASONS.map(r => <Choice key={r.id} name="entry-why" selected={why === r.id} onSelect={() => setWhy(r.id)} title={r.id} sub={r.note} />)}</fieldset>
      <Field label="What you did and saw" htmlFor="entry-saw"><input id="entry-saw" value={saw} onChange={e => { setSaw(e.target.value); setProblem(""); }} placeholder="For example: knocked and called twice, the phone rings out" className={controlClass} style={controlStyle()} /></Field>
      <Notice tone="neutral" icon={<Bell size={18} />}>This goes to every manager at work. They decide on their own screen, so nobody types a password here.</Notice>
      {error}{InDanger}</>;
    footer = <><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => { const r = askToEnter(stay, why, saw, staffName); ok(typeof r === "string" ? r : null, () => setFresh(false)); }}>Ask a manager</MainButton></>;
  } else if (state === "Waiting") {
    const to = entryManagers(last.askedBy);
    title = "Waiting for a manager"; sub = `Asked at ${clock(last.askedAt)} by ${last.askedBy}`;
    body = <>
      <ol className="list-none p-0"><Step done title={to.length ? `Sent to ${to.length} manager${to.length === 1 ? "" : "s"}` : "No other manager is at work"} note={to.length ? names(to) : "Phone a manager. If someone is in danger, go in now."} /><Step now title="Waiting for an answer" note="It shows here by itself. You can keep working." /><Step title="Enter with a second person" note="Only after a manager approves" /></ol>
      <Notice tone="warning" icon={<Clock size={20} />} title={isLate(last) ? "No answer yet. Phone a manager now." : `No answer after ${ANSWER_MINUTES} minutes`}>{isLate(last) ? "Managers have been told again." : "Managers are told again, and you are asked to phone one."}</Notice>
      {error}</>;
    footer = <><PlainButton onClick={() => ok(cancelEntry(last.id, staffName), onClose)}>Cancel the request</PlainButton><PlainButton danger onClick={danger}>Someone is in danger</PlainButton></>;
  } else if (state === "Approved") {
    const a = entryAnswer(last)!;
    title = `You may enter room ${room}`; sub = `Approved by ${a.by} at ${clock(last.decidedAt!)}`;
    body = <><Notice tone="success" icon={<CheckCircle2 size={20} />} title="Approved for this one entry">{a.note && `"${a.note}" `}It ends at {clock(entryEnds(last)!)} if nobody goes in.</Notice>{pair}{error}</>;
    footer = <><PlainButton onClick={() => ok(cancelEntry(last.id, staffName), onClose)}>No longer needed</PlainButton><MainButton onClick={() => ok(goIn(last.id, people))}>We are going in now</MainButton></>;
  } else if (state === "Inside") {
    title = `What did you find in room ${room}?`; sub = `Staff went in at ${clock(last.enteredAt!)}${last.danger ? ", because someone may be in danger" : ""}`;
    body = <>{last.danger && pair}
      <fieldset className="space-y-2 border-0 p-0"><legend className="sr-only">What did you find?</legend>{FOUND.map(f => <Choice key={f.id} name="entry-found" selected={found === f.id} onSelect={() => setFound(f.id)} title={f.id} sub={f.note} />)}</fieldset>
      <Field label="Note" htmlFor="entry-note" hint="This can't be changed after you save it."><input id="entry-note" value={note} onChange={e => setNote(e.target.value)} className={controlClass} style={controlStyle()} /></Field>{error}</>;
    footer = <><PlainButton onClick={onClose}>Record it later</PlainButton><MainButton onClick={() => ok(recordEntry(last.id, staffName, last.danger ? people : last.people, found, note), () => { add({ type: "success", title: `Room ${room}: entry saved` }); onClose(); })}>Save the entry</MainButton></>;
  } else {
    const a = entryAnswer(last);
    title = state === "Declined" ? `Do not enter room ${room}` : "This request has ended"; sub = `Asked at ${clock(last.askedAt)} by ${last.askedBy}`;
    body = <><Notice tone={state === "Declined" ? "danger" : "neutral"} icon={<AlertTriangle size={20} />} title={state === "Declined" ? `${a?.by} said no` : undefined}>{state === "Declined" ? a?.note : last.closed ?? "The request no longer stands."}</Notice>
      {state === "Declined" && <p className="m-0 text-sm" style={{ color: INK.secondary }}>You can ask again when something has changed.</p>}{state === "Declined" && InDanger}{error}</>;
    footer = <><PlainButton onClick={onClose}>Close</PlainButton>{s?.dnd && <MainButton onClick={() => { setProblem(""); setFresh(true); }}>Ask again</MainButton>}</>;
  }
  return <Dialog wide title={title} sub={sub} onClose={onClose} footer={<div className="flex flex-wrap justify-end gap-2.5">{footer}</div>}>
    <div className="-mx-6 -mt-5"><Band room={room} guest={guest} sub={s && `${s.id}, leaves ${s.checkout}`} hours={hoursWord(stay)} /></div>{body}
  </Dialog>;
}

/** A manager decides here, on their own phone or computer. */
export function EntryRequest({ request, mine, onDecide }: { request: Approval; mine: boolean; onDecide: (approve: boolean, note: string) => void }) {
  const [note, setNote] = useState("");
  const [needNote, setNeedNote] = useState(false);
  const e = entryById(request.ref); if (!e) return null;
  const s = STAYS.find(x => x.id === e.stay), checks = welfareChecks(e.stay), well = checks.find(c => c.outcome !== "No answer"), id = `entry-answer-${e.id}`;
  return <article aria-label={`Enter room ${e.room}`} className="w-full max-w-[440px] overflow-hidden rounded-[18px] border bg-white" style={{ borderColor: SURFACE.line, color: INK.primary }}>
    <Band word="Enter room" room={e.room} guest={e.guest} hours={hoursWord(e.stay)} />
    <div className="space-y-3.5 p-[18px]">
      <div><p className="m-0 text-base font-semibold">{e.why}</p><p className="m-0 mt-0.5 text-sm" style={{ color: INK.secondary }}>{e.saw}</p></div>
      <div className="border-y py-2" style={{ borderColor: SURFACE.line }}>
        <Row label="Asked by" value={`${e.askedBy}, ${clock(e.askedAt)}`} /><Row label="Last check" value={checks[0] ? `${fmtWhen(checks[0].at)}, ${checks[0].outcome.toLowerCase()}` : "None yet"} />
        <Row label="Guest last seen well" value={well ? fmtWhen(well.at) : s?.dnd ? `Not since ${fmtWhen(dndSince(s)!)}` : "Not known"} />
      </div>
      {mine ? <p className="m-0 text-sm" style={{ color: INK.secondary }}>Your own request: another manager answers it.</p> : <>
        <Field label="Note to the desk" htmlFor={id} hint="Needed if you say no." error={needNote && !note.trim() ? "Tell the desk why they must not go in." : undefined}><input id={id} value={note} onChange={x => setNote(x.target.value)} className={controlClass} style={controlStyle(needNote && !note.trim())} /></Field>
        <div className="grid gap-2.5"><MainButton full onClick={() => onDecide(true, note.trim())}>Approve entry</MainButton>
        <PlainButton full danger onClick={() => note.trim() ? onDecide(false, note.trim()) : setNeedNote(true)}>Do not enter</PlainButton></div>
        <p className="m-0 text-center text-xs" style={{ color: INK.caption }}>Your name and the time are kept with this decision.</p></>}
    </div>
  </article>;
}

export function EntryList({ staffName, role, add }: { staffName: string; role: Role; add: AddToast }) {
  useRoomEntries();
  const list = roomEntries(); if (!list.length) return null;
  const review = (e: RoomEntry) => { const why = reviewEntry(e.id, staffName, role); add(why ? { type: "error", title: why } : { type: "success", title: `Room ${e.room}: entry reviewed` }); };
  return <div className="mt-5"><Panel title="Room entries"><ul className="m-0 list-none p-0">{list.map((e, i) => {
    const a = entryAnswer(e);
    return <li key={e.id} className="flex flex-wrap items-start gap-x-5 gap-y-2 py-3.5" style={{ borderTop: i ? `1px solid ${SURFACE.line}` : undefined }}>
      <div className="w-[150px]"><p className="m-0 text-lg font-bold" style={{ fontFamily: display, ...NUM }}>{e.room}</p><p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{e.guest}</p></div>
      <div className="min-w-[240px] flex-1 text-sm leading-6">
        <p className="m-0">{e.danger ? `Staff went in at ${fmtWhen(e.enteredAt!)} without waiting, because someone may have been in danger. Reported by ${e.askedBy}.` : `${e.askedBy} asked at ${fmtWhen(e.askedAt)}: ${e.why.toLowerCase()}.`}</p>
        {a && !e.danger && <p className="m-0">{a.by} {entryState(e) === "Declined" ? "said no" : "approved it"}{e.decidedAt && ` at ${clock(e.decidedAt)}`}.{a.note && ` "${a.note}"`}</p>}
        {e.closed && <p className="m-0" style={{ color: INK.secondary }}>{e.closed}</p>}
        {e.found && <p className="m-0"><b className="font-semibold">{e.found}.</b> {names(e.people)} went in at {clock(e.enteredAt!)}. {e.note}</p>}
        {e.reviewedBy && <p className="m-0" style={{ color: INK.secondary }}>Reviewed by {e.reviewedBy}, {fmtWhen(e.reviewedAt!)}.</p>}
      </div>
      <div className="flex items-center gap-2"><EntryPill entry={e} />{needsReview(e) && (role === "MGT" ? <PlainButton onClick={() => review(e)}>Mark as reviewed</PlainButton> : <StatusPill status="dirty" label="Manager to review" />)}</div>
    </li>; })}</ul></Panel></div>;
}

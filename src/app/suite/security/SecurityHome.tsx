// Security's home: who is on each post now, what needs someone, and what was written in the log today.
import { useState } from "react";
import { AlertTriangle, ArrowRight, BatteryWarning, CarFront, CircleCheck, Clock, FileClock, KeyRound, Lock, Pencil, UserX, type LucideIcon } from "lucide-react";
import { display, type AddToast, type Screen } from "../../constants";
import { securityNeeds, type SecurityNeed } from "../../mock/access-securityHome";
import { attendanceToday } from "../../mock/attendance";
import { businessDay } from "../../mock/day";
import { openAlarms } from "../../mock/doors";
import { carsInside } from "../../mock/gate";
import { now } from "../../mock/maintenance";
import { PLACES, placeNeed, type Place } from "../../mock/posts";
import { logDay, securityLog } from "../../mock/securityLog";
import { at, nextAt, slotNow } from "../../mock/securityRoster";
import { SHIFTS } from "../../mock/teams";
import { today } from "../../mock/teamRoster";
import { CARD_SHADOW, GRADIENT, INK, SURFACE, TONE } from "../../tokens";
import { Tag, hhmm, useGateLive } from "../gate/parts";
import { NUM } from "../glass";
import { MainButton, PageHead, Panel, PlainButton } from "../kit";
import { useOpens } from "../opens";
import { WelfareChecks } from "../roomSignals";
import { dayShort } from "../stayPass";
import { usesCompany } from "../../mock/guardCompany";
import { EmployerTag, Face, WriteInLog, times } from "./parts";

const ICON: Record<SecurityNeed["kind"], LucideIcon> = { post: AlertTriangle, away: UserX, car: CarFront, alarm: AlertTriangle, key: KeyRound, lock: Lock, paper: FileClock, battery: BatteryWarning, handover: Clock };
type Nav = (screen: Screen, label: string, param?: string) => void;

export default function SecurityHome({ nav, add, staffName, role }: { nav: Nav; add: AddToast; staffName: string; role: string }) {
  useGateLive();
  const opens = useOpens(), by = { name: staffName, role }, [writing, setWriting] = useState(false), live = slotNow(), T = today();
  const needs = securityNeeds(staffName).filter(n => opens(n.screen)), log = securityLog(by).filter(l => logDay(l) === T).slice(0, 5), mayWrite = role === "MGT" || role === "SEC";
  return <div>
    <PageHead title="Security" sub={`${dayShort(businessDay())}, ${hhmm(now())}. ${live.shift} shift, ${times(live.shift)}.`} actions={mayWrite && <><PlainButton onClick={() => setWriting(true)}><Pencil size={15} />Write in the log</PlainButton>{opens("sec-handover") && <MainButton onClick={() => nav("sec-handover", "Shift Handover")}>Hand over the shift<ArrowRight size={15} /></MainButton>}</>} />
    <div className="mb-5"><WelfareChecks add={add} staffName={staffName} /></div>
    <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{PLACES.map(p => <PostCard key={p} place={p} />)}</div>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <Panel title="Needs attention">{needs.length ? <ul className="m-0 list-none p-0">{needs.map(n => { const Icon = ICON[n.kind]; return <li key={n.id} className="flex flex-wrap items-center gap-3 border-t py-3 first:border-t-0" style={{ borderColor: SURFACE.line }}>
        <Icon size={20} className="flex-none" aria-hidden="true" style={{ color: n.urgent ? TONE.danger.ink : TONE.warning.ink }} /><p className="m-0 min-w-[180px] flex-1 text-[14px] font-semibold" style={{ color: INK.primary }}>{n.title}<span className="block text-[13px] font-normal" style={{ color: INK.secondary }}>{n.detail}</span></p>
        <PlainButton onClick={() => nav(n.screen as Screen, n.label)}>{n.action}</PlainButton></li>; })}</ul> : <p className="m-0 flex items-center gap-2 py-3 text-[13px]" style={{ color: TONE.success.ink }}><CircleCheck size={16} />Nothing needs you now.</p>}</Panel>
      {mayWrite && <Panel title="Security log today">{log.length ? <ul className="m-0 list-none p-0">{log.map(l => <li key={l.id} className="flex gap-4 py-2 text-[13px]"><span className="w-10 flex-none font-semibold" style={{ color: INK.primary, ...NUM }}>{hhmm(l.at)}</span><p className="m-0" style={{ color: INK.primary }}><span className="block text-[12px]" style={{ color: INK.secondary }}>{l.place}</span>{l.text}</p></li>)}</ul>
        : <p className="m-0 py-3 text-[13px]" style={{ color: INK.secondary }}>Nothing written today.</p>}<PlainButton className="mt-2" onClick={() => nav("security-log", "Security Log")}>Open the log</PlainButton></Panel>}
    </div>
    {writing && <WriteInLog by={by} add={add} onClose={() => setWriting(false)} />}
  </div>;
}

/** One post: who is there now, since when, and who comes next. */
function PostCard({ place }: { place: Place }) {
  const live = slotNow(), people = at({ ...live, place }), needed = placeNeed(place, live.shift), next = nextAt(place, live), cars = carsInside().length, alarms = openAlarms().length;
  const inAt = (n: string) => attendanceToday().find(a => a.name === n && a.inAt && !a.outAt)?.inAt, start = next && SHIFTS.find(s => s.name === next.shift)!.start, when = next && `${next.date === live.date ? "" : `${dayShort(new Date(`${next.date}T00:00`))}, `}${start}`;
  return <section aria-label={place} className="flex flex-col overflow-hidden rounded-2xl border bg-white" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
    <div className="flex min-h-12 items-center justify-between gap-2 px-5 py-2.5" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}><h2 className="m-0 text-[16px] font-bold" style={{ fontFamily: display }}>{place}</h2>
      {place === "Main gate" ? <Tag bg={TONE.info.bg} ink={TONE.info.ink}>{cars} {cars === 1 ? "car" : "cars"} inside</Tag> : place === "Control room" && alarms > 0 && <Tag bg={TONE.danger.bg} ink={TONE.danger.ink}>{alarms} door {alarms === 1 ? "alarm" : "alarms"}</Tag>}</div>
    <div className="flex flex-1 flex-col gap-3 px-5 py-4">{people.length ? people.map(p => <div key={p} className="flex items-center gap-3"><Face name={p} /><p className="m-0 min-w-0 text-[15px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{p}<span className="block text-[13px] font-normal" style={{ color: inAt(p) ? INK.secondary : TONE.warning.ink }}>{inAt(p) ? `On since ${hhmm(inAt(p)!)}` : "Not clocked in yet"}</span></p>{usesCompany() && <span className="ml-auto self-start"><EmployerTag name={p} /></span>}</div>)
      : <div className="flex items-center gap-3">{needed ? <AlertTriangle size={26} aria-hidden="true" style={{ color: TONE.danger.ink }} /> : <Clock size={26} aria-hidden="true" style={{ color: INK.caption }} />}<p className="m-0 text-[15px] font-bold" style={{ color: needed ? TONE.danger.ink : INK.primary, fontFamily: display }}>{needed ? "Nobody is here" : "Nobody on now"}<span className="block text-[13px] font-normal" style={{ color: INK.secondary }}>{needed ? "Choose someone on the roster" : "Not needed this shift"}</span></p></div>}
      <p className="m-0 mt-auto border-t pt-3 text-[13px]" style={{ borderColor: SURFACE.line, color: next && !next.people.length ? TONE.danger.ink : INK.secondary }}>{next ? `Next: ${next.people.join(", ") || "nobody"}${when?.includes(" ") ? "," : " at"} ${when}` : "Nobody else is planned in the next two days"}</p></div>
  </section>;
}

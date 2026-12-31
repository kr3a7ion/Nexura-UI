// Handing over a shift, in steps: what is still open, the count, notes, and both signatures. Cash is counted note by note
// and the sums are done here. The outgoing person signs by submitting; the incoming person signs when they acknowledge it.
import { useState, type ReactNode } from "react";
import { ArrowRight, CalendarClock, ChevronLeft, CircleCheck, KeyRound, LogOut, MessageSquare, TriangleAlert, type LucideIcon } from "lucide-react";
import { BUSINESS_DATE, display } from "../../constants";
import { INK, STATUS, SURFACE, TONE, type Status } from "../../tokens";
import { Field, Stepper, controlClass, controlStyle } from "../../ui";
import { now } from "../../mock/maintenance";
import { clock } from "../../mock/papers";
import { countRule, naira, openItems, shiftAt, submitTeamHandover, takersFor, type OpenItem, type TeamHandover } from "../../mock/teamHandover";
import type { TeamDept } from "../../mock/teams";
import { originOfStaffKey } from "../../mock/handshake";
import { HandshakeChip } from "../handshake";
import { Initials, NUM, StatusPill } from "../glass";
import { MainButton, PageHead, Panel, PlainButton } from "../kit";
import { FormFooter } from "../layouts";
import { dayShort } from "../stayPass";

const NOTES = [1000, 500, 200, 100] as const;
const whole = (s: string) => parseInt(s.replace(/\D/g, ""), 10) || 0;
const initials = (n: string) => n.split(" ").map(w => w[0]).join("").slice(0, 2);
const LOOK: [prefix: string, icon: LucideIcon, tone: Status][] = [["key-", KeyRound, "vip"], ["dep-", LogOut, "dirty"], ["arr-", CalendarClock, "checkedIn"]];

/** What the next shift takes over, one row each, with a way to the screen where it is dealt with. */
export function OpenRows({ items, onOpen }: { items: OpenItem[]; onOpen?: (i: OpenItem) => void }) {
  if (!items.length) return <p className="m-0 flex items-center gap-2 py-3 text-[13px]" style={{ color: STATUS.ready.ink }}><CircleCheck size={16} />Nothing is open. The next shift starts clean.</p>;
  return <ul className="m-0 list-none p-0">{items.map(i => { const [, Icon, tone] = LOOK.find(([p]) => i.id.startsWith(p)) ?? ["", i.alert ? TriangleAlert : MessageSquare, i.alert ? "vip" : "checkedIn"] as const; return (
    <li key={i.id} className="flex items-center gap-3 border-t py-3 first:border-t-0" style={{ borderColor: SURFACE.line }}><span className="flex h-9 w-9 flex-none items-center justify-center rounded-[10px]" style={{ backgroundColor: STATUS[tone].pill, color: STATUS[tone].ink }}><Icon size={18} aria-label={i.alert ? "Must not be missed" : undefined} aria-hidden={i.alert ? undefined : true} /></span>
      <div className="min-w-0 flex-1"><p className="m-0 text-[13px] font-semibold" style={{ color: INK.primary }}>{i.text}</p>{i.note && <p className="m-0 mt-0.5 text-[12px]" style={{ color: INK.caption }}>{i.note}</p>}{i.key && <span className="mt-1 block"><HandshakeChip origin={originOfStaffKey(i.key)} /></span>}</div>
      {onOpen && i.screen && <button type="button" aria-label={`Open ${i.label ?? "it"}: ${i.text}`} onClick={() => onOpen(i)} className="h-9 flex-none text-[13px] font-semibold" style={{ color: STATUS.checkedIn.ink }}>Open</button>}</li>); })}</ul>;
}
const Line = ({ k, children }: { k: string; children: ReactNode }) => <div className="flex justify-between gap-3 py-1.5 text-[13px]"><span style={{ color: INK.secondary }}>{k}</span><span className="font-semibold" style={{ color: INK.primary, ...NUM }}>{children}</span></div>;

export function HandOverPage({ dept, by, onBack, onDone, onOpen }: { dept: TeamDept; by: { name: string; role: string }; onBack: () => void; onDone: (h: TeamHandover) => void; onOpen: (i: OpenItem) => void }) {
  const rule = countRule(dept), items = openItems(dept), takers = takersFor(dept, by.name), steps = ["What is still open", ...(rule ? [rule.money ? "Count the cash" : "Count"] : []), "Notes", "Both sign"];
  const [at, setAt] = useState(1), [to, setTo] = useState(takers[0] ?? ""), [cash, setCash] = useState<Record<number, string>>({}), [small, setSmall] = useState(""), [number, setNumber] = useState(""), [why, setWhy] = useState(""), [notes, setNotes] = useState(""), [err, setErr] = useState("");
  const step = steps[at - 1], expected = rule?.expected() ?? 0, touched = rule?.money ? [...Object.values(cash), small].some(v => v.trim() !== "") : number.trim() !== "";
  const counted = rule?.money ? NOTES.reduce((n, v) => n + v * whole(cash[v] ?? ""), whole(small)) : whole(number), off = counted - expected, say = (n: number) => rule?.money ? naira(n) : String(n);
  const countProblem = !rule ? "" : !touched ? rule.money ? "Count the notes. Type 0 if the drawer is empty." : `Type how many you counted.` : off !== 0 && why.trim().length < 5 ? `Say why it is ${say(Math.abs(off))} ${off < 0 ? "short" : "over"}.` : "";
  const problem = step === "Notes" ? notes.trim().length < 5 ? "Write what the next shift must know." : "" : step === "Both sign" ? !to ? "Nobody else in the department is at work today." : countProblem : step === "What is still open" ? "" : countProblem;
  const submit = () => { const r = submitTeamHandover(by, dept, { to, notes, counted: rule ? counted : undefined, countNote: why, cash: rule?.money ? NOTES.map(v => [v, whole(cash[v] ?? "")]) : undefined }); if (typeof r === "string") setErr(r); else onDone(r); };

  const count = rule && <Panel title={rule.money ? "Cash in the drawer" : rule.label}><p className="m-0 -mt-1 mb-2 text-[12px]" style={{ color: INK.caption }}>{rule.money ? "Type how many of each note. The sums are done for you." : rule.how}</p>
    {rule.money ? <>{NOTES.map(v => <div key={v} className="flex items-center gap-3 py-1 text-[13px]"><label htmlFor={`ho-${v}`} className="w-[60px]" style={{ color: INK.secondary, ...NUM }}>{naira(v)}</label><span aria-hidden="true" style={{ color: INK.caption }}>×</span><span className="w-[88px]"><input id={`ho-${v}`} inputMode="numeric" value={cash[v] ?? ""} onChange={e => setCash({ ...cash, [v]: e.target.value })} placeholder="0" className={controlClass} style={{ ...controlStyle(), height: 36, ...NUM }} /></span><span className="flex-1 text-right font-semibold" style={{ color: INK.primary, ...NUM }}>{naira(v * whole(cash[v] ?? ""))}</span></div>)}
      <div className="flex items-center gap-3 py-1 text-[13px]"><label htmlFor="ho-small" className="flex-1" style={{ color: INK.secondary }}>Smaller notes and coins (₦)</label><span className="w-[110px]"><input id="ho-small" inputMode="numeric" value={small} onChange={e => setSmall(e.target.value)} placeholder="0" className={`${controlClass} text-right`} style={{ ...controlStyle(), height: 36, ...NUM }} /></span></div></>
      : <Field label="Counted" htmlFor="ho-count"><input id="ho-count" inputMode="numeric" value={number} onChange={e => setNumber(e.target.value)} className={controlClass} style={{ ...controlStyle(), ...NUM }} /></Field>}
    <div className="mt-2.5 border-t pt-2" style={{ borderColor: SURFACE.line }}><Line k="Counted">{touched ? say(counted) : "Not yet"}</Line><Line k="Should be there">{say(expected)}</Line></div>
    {touched && <div role="status" className="mt-1.5 flex items-center justify-between gap-3 rounded-[10px] px-3.5 py-2.5 text-[13px] font-semibold" style={off ? { backgroundColor: TONE.warning.bg, color: TONE.warning.ink } : { backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }}><span className="flex items-center gap-2">{off ? <TriangleAlert size={16} /> : <CircleCheck size={16} />}{off ? off < 0 ? "Short by" : "Over by" : "It matches"}</span>{off !== 0 && <span className="text-[18px] font-extrabold" style={{ fontFamily: display, ...NUM }}>{say(Math.abs(off))}</span>}</div>}
    {touched && off !== 0 && <div className="mt-3.5"><Field label="Why it differs" htmlFor="ho-why" required><input id="ho-why" value={why} onChange={e => setWhy(e.target.value)} className={controlClass} style={controlStyle()} /></Field></div>}</Panel>;
  const open = <Panel title="What the next shift takes over" actions={<StatusPill status="outOfOrder" label={`${items.length} open`} />}><p className="m-0 -mt-1 mb-1 text-[12px]" style={{ color: INK.caption }}>Filled in from live records. Nothing to type.</p><OpenRows items={items} onOpen={onOpen} /></Panel>;
  const person = (name: string, role: string, pill: string, pick?: ReactNode) => <div className="flex min-w-[220px] flex-1 items-center gap-3">{name && <Initials text={initials(name)} size={36} />}<div className="min-w-0"><p className="m-0 text-[12px]" style={{ color: INK.caption }}>{role}</p>{pick ?? <p className="m-0 text-[13px] font-semibold" style={{ color: INK.primary }}>{name}</p>}</div><StatusPill status="outOfOrder" label={pill} /></div>;

  return <div>
    <PageHead title="Hand over my shift" sub={`${shiftAt(now())} shift, ${dayShort(BUSINESS_DATE)}, ${clock(now())}`} actions={<PlainButton onClick={onBack}><ChevronLeft size={15} />Past handovers</PlainButton>} />
    <div className="mb-5 overflow-x-auto rounded-2xl border bg-white px-5 py-4" style={{ borderColor: SURFACE.line }}><div className="min-w-[560px]"><Stepper steps={steps} current={at} onStep={setAt} /></div></div>
    {step === "What is still open" ? open : step === "Notes" ? <Panel title="Notes for the next shift"><p className="m-0 -mt-1 mb-3 text-[12px]" style={{ color: INK.caption }}>Only what the system cannot know: promises to guests, things to watch.</p><textarea aria-label="Notes for the next shift" rows={5} value={notes} onChange={e => setNotes(e.target.value)} className={`${controlClass} py-2.5`} style={{ ...controlStyle(), height: "auto" }} /></Panel>
      : step === "Both sign" ? <Panel title="Check it, then sign"><Line k="Still open">{items.length}</Line>{rule && <Line k={rule.label}>{say(counted)}{off ? `, ${say(Math.abs(off))} ${off < 0 ? "short" : "over"}` : ", it matches"}</Line>}{rule && off !== 0 && <Line k="Why">{why}</Line>}
        <p className="m-0 mt-2 whitespace-pre-wrap rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.primary }}>{notes}</p><p className="m-0 mt-3 text-[13px]" style={{ color: INK.secondary }}>Submitting is your signature. {to ? `${to} is told, reads it and signs by acknowledging it.` : ""}</p>{err && <p role="alert" className="m-0 mt-3 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>{err}</p>}</Panel>
      : <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_440px]"><div className="order-2 xl:order-1">{open}</div><div className="order-1 xl:order-2">{count}</div></div>}
    <Panel label="Who signs" className="mt-5"><div className="flex flex-wrap items-center gap-x-5 gap-y-3">{person(by.name, "Hands over", "Signs at the end")}<ArrowRight size={18} aria-hidden="true" className="hidden flex-none sm:block" style={{ color: INK.caption }} />
      {person(to, "Takes over", to ? `Signs after ${by.name.split(" ")[0]}` : "Nobody at work", takers.length ? <select aria-label="Who takes over" value={to} onChange={e => { setTo(e.target.value); setErr(""); }} className="h-9 rounded-[10px] border bg-white px-2 text-[13px] font-semibold" style={{ borderColor: SURFACE.lineStrong, color: INK.primary }}>{takers.map(t => <option key={t}>{t}</option>)}</select> : <p className="m-0 text-[13px]" style={{ color: TONE.danger.ink }}>Nobody else in the department is at work today.</p>)}</div></Panel>
    <FormFooter summary={problem || undefined}>{at > 1 && <PlainButton onClick={() => setAt(at - 1)}><ChevronLeft size={15} />Back</PlainButton>}{at < steps.length ? <MainButton disabled={!!problem} onClick={() => setAt(at + 1)}>Continue to {steps[at].toLowerCase()}</MainButton> : <MainButton disabled={!!problem} onClick={submit}>Sign and hand over</MainButton>}</FormFooter>
  </div>;
}

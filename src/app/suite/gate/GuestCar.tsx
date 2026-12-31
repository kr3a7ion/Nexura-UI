// The guest's car at check-in: a few characters of the plate find the car the gate logged. If it is not there, the desk
// first sees a close match, then tells the gate. Check-in never waits for the answer: it joins the booking by itself.
import { useState } from "react";
import { AlertTriangle, Bell, CarFront, CircleCheck, Clock } from "lucide-react";
import { askGate, CAR_COLOURS, CAR_MAKES, carWord, closeCars, differs, dropQuestion, findCars, longEnough, question, visit, type Visit } from "../../mock/gate";
import { INK, STATUS, SURFACE, TONE } from "../../tokens";
import { Field, controlClass, controlStyle } from "../../ui";
import { MainButton, Panel, PlainButton } from "../kit";
import { CarRow, PlatePass, hhmm, useGateLive } from "./parts";

export type CarDraft = { plate: string; visitId?: number; questionId?: number; none?: boolean };
export const newCarDraft = (plate = ""): CarDraft => ({ plate });
/** The plate that goes on the registration card. */
export const plateOf = (c: CarDraft) => visit(c.visitId ?? question(c.questionId)?.visitId)?.plate ?? c.plate.trim();

export function GuestCar({ value, onChange, by, bookingId, title = "The guest's car" }: { value: CarDraft; onChange: (c: CarDraft) => void; by: string; bookingId?: string; title?: string }) {
  useGateLive();
  const [look, setLook] = useState({ make: "", colour: "" }), [why, setWhy] = useState("");
  const q = question(value.questionId), chosen = visit(value.visitId ?? q?.visitId), found = findCars(value.plate), close = found.length ? [] : closeCars(value.plate), missing = !found.length && longEnough(value.plate);
  const reset = (plate = "") => { if (q && !q.answer) dropQuestion(q.id); setWhy(""); onChange(newCarDraft(plate)); };
  const tell = () => { const r = askGate({ plate: value.plate, ...look }, by, bookingId); if (typeof r === "string") setWhy(r); else { setWhy(""); onChange({ plate: value.plate, questionId: r.id }); } };
  const pick = (v: Visit) => onChange({ plate: v.plate, visitId: v.id });
  const noCar = <PlainButton onClick={() => { reset(); onChange({ plate: "", none: true }); }}>The guest has no car</PlainButton>;
  const change = (label = "Change") => <div className="mt-3"><PlainButton onClick={() => reset(chosen ? "" : value.plate)}>{label}</PlainButton></div>;

  if (value.none) return <Panel title={title}><p className="m-0 text-[13px]" style={{ color: INK.secondary }}>The guest did not come by car.</p>{change("Add a car")}</Panel>;
  if (q && q.answer !== "found" && q.answer !== "late") return <Panel title={title}>
    {q.answer ? <Said tone={TONE.danger} icon={AlertTriangle} title="The gate says no such car came in">Ask the guest where the car is. The security supervisor has been told.</Said>
      : <Said tone={TONE.info} icon={Clock} title="Waiting for the gate">{q.plate}, {carWord(q)}. Sent at {hhmm(q.at)}. You can finish check-in, and the answer joins the booking.</Said>}
    {change()}</Panel>;
  if (chosen) return <Panel title={title}><PlatePass plate={chosen.plate} sub={`${carWord(chosen)}, came in at ${hhmm(chosen.inAt)}`} card={chosen.card} />
    <p className="m-0 mt-3 flex items-start gap-2 text-[13px]" style={{ color: STATUS.ready.ink }}><CircleCheck size={16} className="mt-px flex-none" />{q?.answer === "found" ? "The gate found it. The plate was typed wrong there and is now corrected." : q?.answer === "late" ? "The gate has logged it now. The log shows it was added late." : "Logged at the gate."} It goes on the registration card.</p>{change()}</Panel>;

  return <Panel title={title}>
    <Field label="Plate number" htmlFor="car-plate" hint={found.length || missing ? undefined : "Type the first few characters. Cars at the gate now, not yet given to a guest, show here."}>
      <span className="relative block"><CarFront size={17} className="absolute left-3.5 top-3" style={{ color: INK.caption }} aria-hidden="true" /><input id="car-plate" autoComplete="off" spellCheck={false} value={value.plate} onChange={e => { setWhy(""); onChange(newCarDraft(e.target.value.toUpperCase())); }} placeholder="KJA 482 FG" className={`${controlClass} !pl-10`} style={controlStyle()} /></span></Field>
    {found.length > 0 && <div role="group" aria-label="Cars at the gate" className="mt-2 divide-y overflow-hidden rounded-2xl border" style={{ borderColor: SURFACE.line }}>{found.map(v => <CarRow key={v.id} v={v} onClick={() => pick(v)} label={`Choose ${v.plate}, card ${v.card}`} right={<span className="flex-none text-[13px]" style={{ color: INK.secondary }}>In at {hhmm(v.inAt)}</span>} />)}</div>}
    {missing && <><div role="status" className="mt-3 rounded-2xl border px-4 py-3.5" style={{ backgroundColor: TONE.warning.bg, borderColor: TONE.warning.line, color: TONE.warning.ink }}><p className="m-0 flex items-center gap-2 text-[14px] font-semibold"><AlertTriangle size={17} />The gate has no car with this plate</p>
        {close.map(v => <div key={v.id} className="mt-2"><p className="m-0 mb-1.5 text-[13px]">Is it this one? {differs(value.plate, v.plate)}</p><div className="rounded-xl border bg-white" style={{ borderColor: TONE.warning.line }}><CarRow v={v} right={<PlainButton onClick={() => pick(v)}>Yes, this one</PlainButton>} /></div></div>)}</div>
      <p className="m-0 mb-2 mt-4 text-[13px] font-semibold" style={{ color: INK.primary }}>{close.length ? "If not, say" : "Say"} what the car looks like and tell the gate</p>
      <div className="grid gap-4 sm:grid-cols-2">{([["make", "Make", CAR_MAKES], ["colour", "Colour", CAR_COLOURS]] as const).map(([k, label, list]) => <Field key={k} label={label} htmlFor={`car-${k}`}><select id={`car-${k}`} value={look[k]} onChange={e => setLook(l => ({ ...l, [k]: e.target.value }))} className={controlClass} style={controlStyle()}><option value="">Choose</option>{list.map(o => <option key={o}>{o}</option>)}</select></Field>)}</div>
      {why && <p role="alert" className="m-0 mt-2 text-[13px]" style={{ color: TONE.danger.ink }}>{why}</p>}</>}
    <div className="mt-4 flex flex-wrap gap-2">{missing && <MainButton onClick={tell}><Bell size={15} />Tell the gate</MainButton>}{noCar}</div>
    {missing && <p className="m-0 mt-3 text-[12px]" style={{ color: INK.caption }}>Check-in does not stop. You can go on while the gate looks.</p>}
  </Panel>;
}

const Said = ({ tone, icon: Icon, title, children }: { tone: { bg: string; ink: string }; icon: React.ElementType; title: string; children: React.ReactNode }) =>
  <div role="status" className="flex gap-3 rounded-xl px-4 py-3" style={{ backgroundColor: tone.bg, color: tone.ink }}><Icon size={18} className="mt-0.5 flex-none" /><p className="m-0 text-[14px] font-semibold">{title}<span className="block text-[13px] font-normal">{children}</span></p></div>;

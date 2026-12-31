// What Security's pages share: a person's first name on the roster, and writing in the log.
import { useState } from "react";
import type { AddToast } from "../../constants";
import { placeWords, type Place } from "../../mock/posts";
import { agencyOf, guardCompany, shortCompany } from "../../mock/guardCompany";
import { askedFor, noteAsked } from "../../mock/guards";
import { placesToWrite, writeInLog } from "../../mock/securityLog";
import { dayName, placeOn, type Slot } from "../../mock/securityRoster";
import { SHIFTS, type ShiftName } from "../../mock/teams";
import { today } from "../../mock/teamRoster";
import { INK, TONE } from "../../tokens";
import { Tag, hhmm } from "../gate/parts";
import { Dialog, Field, controlClass, controlStyle } from "../../ui";
import { Initials, NUM } from "../glass";
import { MainButton, PlainButton } from "../kit";

export type By = { name: string; role: string };
export const first = (name: string) => name.split(" ")[0];
export const Face = ({ name, size = 40 }: { name: string; size?: number }) => <Initials text={name.split(" ").map(w => w[0]).join("").slice(0, 2)} size={size} />;
export const times = (shift: ShiftName) => { const s = SHIFTS.find(x => x.name === shift)!; return `${s.start} to ${s.end}`; };
export const Problem = ({ children }: { children: React.ReactNode }) => <p role="alert" className="m-0 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>{children}</p>;

export function WriteInLog({ by, add, onClose }: { by: By; add: AddToast; onClose: () => void }) {
  const places = placesToWrite(by), mine = placeOn(by.name, today());
  const [place, setPlace] = useState<Place>(places.includes(mine) ? mine : places[0]), [text, setText] = useState(""), [err, setErr] = useState("");
  const save = () => { const no = writeInLog(by, place, text); if (no) { setErr(no); return; } add({ type: "success", title: "Written in the log" }); onClose(); };
  return <Dialog title="Write in the security log" sub="A line stays as written. To correct one, write another." onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton disabled={text.trim().length < 5} onClick={save}>Write it</MainButton></>}>
    {places.length > 1 && <Field label="Where" htmlFor="log-place"><select id="log-place" value={place} onChange={e => setPlace(e.target.value as Place)} className={controlClass} style={controlStyle()}>{places.map(p => <option key={p}>{p}</option>)}</select></Field>}
    <Field label="What happened" htmlFor="log-text"><textarea id="log-text" autoFocus rows={4} maxLength={400} value={text} onChange={e => { setText(e.target.value); setErr(""); }} className={`${controlClass} py-2.5`} style={{ ...controlStyle(), height: "auto", ...NUM }} /></Field>
    {err && <Problem>{err}</Problem>}
  </Dialog>;
}

/** Who a person works for: shown only when the hotel uses an outside company. */
export const EmployerTag = ({ name }: { name: string }) => { const co = agencyOf(name); return co ? <Tag bg={TONE.violet.bg} ink={TONE.violet.ink}>{shortCompany(co)}</Tag> : <Tag bg={TONE.info.bg} ink={TONE.info.ink}>Hotel staff</Tag>; };

/** Ask the company for a guard. The app cannot call them, so it gives the number and the words, and notes who asked. */
export function AskCompany({ s, by, add, onClose }: { s: Slot; by: By; add: AddToast; onClose: () => void }) {
  const co = guardCompany(), asked = askedFor(s), [err, setErr] = useState("");
  const save = () => { const no = noteAsked(by, s); if (no) { setErr(no); return; } add({ type: "success", title: "Written in the security log", body: `When they send someone, add the guard and put them on the roster.` }); onClose(); };
  return <Dialog title={`Ask ${shortCompany()} for a guard`} sub="Call them, then note it here so the next supervisor knows." onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={save}>I have called them</MainButton></>}>
    <a href={`tel:${co.phone.replace(/[^\d+]/g, "")}`} className="block text-[18px] font-bold no-underline" style={{ color: TONE.info.ink, ...NUM }}>{co.contact}, {co.phone}</a>
    <p className="m-0 rounded-xl px-4 py-3 text-[14px]" style={{ backgroundColor: TONE.neutral.bg, color: INK.primary }}>We need one guard {placeWords[s.place]} on {dayName(s.date)}, {times(s.shift)}.</p>
    {asked && <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{asked.by} already asked at {hhmm(asked.at)}.</p>}{err && <Problem>{err}</Problem>}
  </Dialog>;
}

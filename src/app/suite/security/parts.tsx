// What Security's pages share: a person's first name on the roster, and writing in the log.
import { useState } from "react";
import type { AddToast } from "../../constants";
import type { Place } from "../../mock/posts";
import { placesToWrite, writeInLog } from "../../mock/securityLog";
import { placeOn } from "../../mock/securityRoster";
import { SHIFTS, type ShiftName } from "../../mock/teams";
import { today } from "../../mock/teamRoster";
import { TONE } from "../../tokens";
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

// Devices, a front desk: "Guests sign on" (Figma page 3, board 16). IT and hotel managers choose a tablet, a signature pad or the
// desk's own screen, and pair or test the device here first.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, FileText, Monitor, PenLine, Tablet, type LucideIcon } from "lucide-react";
import type { AddToast } from "../../constants";
import { deviceState, minutesSince, type Device } from "../../mock/devices";
import type { By } from "../../mock/settingsLog";
import type { SignDevice } from "../../mock/signLink";
import { PAIR_MINUTES, batteryOf, cancelSigning, findPad, newPairCode, onSigning, openPad, padAnswers, padTested, saveSignsOn, signRequest, signingVersion, signsOn, tabletOf } from "../../mock/signing";
import { BRAND_COLOR, INK, STATUS, SURFACE, TONE } from "../../tokens";
import { NUM } from "../glass";
import { MainButton, PlainButton } from "../kit";
import { DetailCard } from "../layouts";
import { QrCode } from "../codes";

const OPTIONS: { id: SignDevice; icon: LucideIcon; name: string; note: string }[] = [
  { id: "tablet", icon: Tablet, name: "Android tablet", note: "The guest reads the whole card and signs on the tablet." },
  { id: "pad", icon: PenLine, name: "Signature pad", note: "The guest reads the card on the desk screen and signs on the pad. Made for Wacom STU pads on a Windows computer." },
  { id: "screen", icon: Monitor, name: "This screen", note: "The guest reads and signs on the desk screen, by touch or with the mouse. Nothing to buy." },
];
const pageUrl = (hash: string) => `${window.location.origin}${window.location.pathname}${hash}`;
const Note = ({ children, warn = false }: { children: ReactNode; warn?: boolean }) => <p className="m-0 mt-2 rounded-[10px] px-3 py-2 text-[12px] leading-[18px]" style={warn ? { backgroundColor: TONE.warning.bg, color: TONE.warning.ink } : { backgroundColor: SURFACE.canvas, color: INK.secondary }}>{children}</p>;
const PageLink = ({ hash, children }: { hash: string; children: ReactNode }) => <a href={pageUrl(hash)} target="_blank" rel="noreferrer" className="text-[13px] font-semibold underline" style={{ color: STATUS.checkedIn.ink }}>{children}</a>;

export function GuestsSignOn({ desk, by, add, can }: { desk: Device; by: By; add: AddToast; can: boolean }) {
  useSyncExternalStore(onSigning, signingVersion);
  const now = signsOn(desk.id), [on, setOn] = useState(now), [code, setCode] = useState<{ code: string; until: number; had?: Date }>(), [looking, setLooking] = useState(false), [err, setErr] = useState("");
  const tablet = tabletOf(desk.id), battery = tablet && batteryOf(tablet.id), test = signRequest(), testing = test?.device === "pad" && !test.card;
  // The code goes away once a tablet has used it, or when its time is up.
  const [pairedAt, setPairedAt] = useState(0), token = tablet?.id;
  useEffect(() => { if (!code) return; const t = window.setTimeout(() => setCode(undefined), code.until - Date.now()); return () => window.clearTimeout(t); }, [code]);
  useEffect(() => { if (code && pairedAt) { setCode(undefined); setPairedAt(0); setOn("tablet"); } }, [pairedAt]);
  useEffect(() => { if (code && tablet && (!code.had || tablet.lastSeen > code.had)) setPairedAt(Date.now()); }, [token, tablet?.lastSeen.getTime()]);
  useEffect(() => { if (testing && padTested()) { cancelSigning(); setLooking(false); setOn("pad"); add({ type: "success", title: "The pad works" }); } });
  useEffect(() => () => { const r = signRequest(); if (r && !r.card) cancelSigning(); }, []);
  const getCode = () => { const r = newPairCode(by, desk.id); if (typeof r === "string") return setErr(r); setErr(""); setCode({ ...r, had: tablet?.lastSeen }); };
  const save = () => { const why = saveSignsOn(by, desk.id, on); if (why) return setErr(why); setErr(""); add({ type: "success", title: `Guests sign on: ${{ tablet: "tablet", pad: "signature pad", screen: "the desk's screen" }[on]}`, body: `${desk.name} uses it from the next check-in.` }); };
  const inside: Record<SignDevice, ReactNode> = {
    tablet: <>
      {tablet && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] px-3 py-2.5" style={{ backgroundColor: SURFACE.canvas }}><div><div className="text-[13px] font-semibold">{tablet.name}</div><div className="text-[12px]" style={{ color: INK.secondary, ...NUM }}>{deviceState(tablet) === "Not seen" ? "Not seen" : "Seen"} {minutesSince(tablet) ? `${minutesSince(tablet)} min ago` : "just now"}{battery !== undefined && `, battery ${battery}%`}</div></div>
        {can && !code && <PlainButton onClick={getCode}>Pair another</PlainButton>}</div>}
      {can && !tablet && !code && <PlainButton className="mt-3" onClick={getCode}>Pair a tablet</PlainButton>}
      {code && <div className="mt-3 rounded-[10px] border p-3" style={{ borderColor: SURFACE.lineStrong }}><div className="flex flex-wrap items-center gap-4"><QrCode text={pageUrl(`#sign/${code.code}`)} size={108} label="Opens the tablet page with this code" />
        <div className="min-w-[150px] flex-1"><p className="m-0 text-[12px]" style={{ color: INK.secondary }}>Type this code on the tablet</p><p className="m-0 text-[22px] font-bold tracking-[0.12em]" style={NUM}>{code.code}</p><p className="m-0 text-[12px]" style={{ color: INK.secondary }}>It works once, for {PAIR_MINUTES} minutes.</p><PageLink hash={`#sign/${code.code}`}>Open the tablet page</PageLink></div></div>
        <Note warn>Until the hotel server is connected, the tablet page works only in another window of this browser.</Note></div>}
    </>,
    pad: can && <div className="mt-3">
      {!looking ? <PlainButton onClick={() => { setLooking(true); findPad(); }}>Connect and test a pad</PlainButton>
        : padAnswers() ? testing ? <Note>Sign on the pad now, to test it.</Note> : <PlainButton onClick={() => openPad()}>Pad found. Test it</PlainButton>
        : <Note warn>No pad has answered. A real pad connects once the hotel server is ready. To try the steps now, <PageLink hash="#sign-pad">open a practice pad</PageLink>.</Note>}
    </div>,
    screen: null,
  };
  return <DetailCard title="Guests sign on">
    <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Each desk has its own choice. You can switch at any time.</p>
    <div role="radiogroup" aria-label="Guests sign on">{OPTIONS.map(({ id, icon: Icon, name, note }) => { const picked = on === id; return <div key={id} className="mt-2.5 rounded-[14px] bg-white p-4" style={{ boxShadow: `inset 0 0 0 ${picked ? 2 : 1}px ${picked ? BRAND_COLOR.solid : SURFACE.lineStrong}` }}>
      <label className={`flex items-start gap-3 ${can ? "cursor-pointer" : ""}`}><span className="flex h-9 w-9 flex-none items-center justify-center rounded-[10px]" style={{ backgroundColor: STATUS.checkedIn.pill, color: STATUS.checkedIn.ink }}><Icon size={18} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1"><span className="block text-[14px] font-semibold" style={{ color: INK.primary }}>{name}</span><span className="block text-[13px] leading-[18px]" style={{ color: INK.secondary }}>{note}</span></span>
        <input type="radio" name={`sign-on-${desk.id}`} checked={picked} disabled={!can} onChange={() => { setOn(id); setErr(""); }} className="mt-0.5 h-5 w-5 flex-none" style={{ accentColor: BRAND_COLOR.solid }} /></label>{inside[id]}</div>; })}</div>
    <p className="m-0 mt-4 flex gap-2.5 rounded-xl px-3.5 py-3 text-[13px] leading-[18px]" style={{ backgroundColor: SURFACE.canvas, color: INK.secondary }}><FileText size={18} aria-hidden="true" className="flex-none" />Paper is always offered at check-in, whatever you choose here. Old signatures stay as they are when you switch.</p>
    {err && <p role="alert" className="m-0 mt-3 rounded-xl px-3.5 py-2.5 text-[13px]" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>{err}</p>}
    {on !== now && <div className="mt-4 flex justify-end gap-2"><PlainButton onClick={() => { setOn(now); setErr(""); }}>Cancel</PlainButton><MainButton onClick={save}><Check size={15} aria-hidden="true" />Save</MainButton></div>}
  </DetailCard>;
}

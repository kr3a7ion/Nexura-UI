// Check-in step 4 and Walk-in part 4: the guest agrees and signs. The desk sends the card to its tablet, turns its screen to the guest beside a
// signature pad, or lets the guest sign on this screen. Paper is always there, so no device can hold up a check-in.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronLeft, Eraser, PenLine, Send, WifiOff } from "lucide-react";
import { PROPERTY_PROFILE } from "../../constants";
import { now } from "../../mock/maintenance";
import { clock, signedWhere } from "../../mock/papers";
import { PAD_TOKEN, isSignature, type SignCard, type SignDevice } from "../../mock/signLink";
import { DEVICE_WORD, askAgain, cancelSigning, clearPad, findPad, isSilent, onSigning, openPad, padAnswers, sameCard, sendToTablet, signRequest, signingVersion, signsOn, tabletOf, takeSigned, thisDesk, acceptPadDrawing } from "../../mock/signing";
import { INK, STATUS, SURFACE, TONE } from "../../tokens";
import { Segmented } from "../../ui";
import { StatusPill } from "../glass";
import { MainButton, Panel, PlainButton } from "../kit";
import { SignatureMark, SignaturePad } from "../Signature";
import { Agree, CardFace, GuestBar, GuestHeading, signedLine } from "./CardFace";

export type SignWay = SignDevice | "paper";
export type Signed = { /** The request the device answered. The server uses it to accept a repeat safely. */ request?: string; method: SignDevice; drawing: string; at: Date; card: SignCard };
export type SignDraft = { way: SignWay; signed?: Signed };
const PAPER = "Paper";
const word = (w: SignWay) => (w === "paper" ? PAPER : DEVICE_WORD[w]);
/** A new guest starts on what this desk is set to. */
export const newSignDraft = (): SignDraft => ({ way: signsOn(thisDesk()?.id) });
/** What still stops the check-in, or nothing. */
export const signProblem = (v: SignDraft, card?: SignCard) => v.way === "paper" ? "" : !v.signed ? "Ask the guest to sign, or choose Paper."
  : !sameCard(v.signed.card, card) ? "The card changed after the guest signed it. Ask them to sign again, or choose Paper." : "";

const useSigning = () => useSyncExternalStore(onSigning, signingVersion);
type StepState = "done" | "now" | "next";
const Dot = ({ state, n }: { state: StepState; n?: number }) => <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full text-[13px] font-bold" style={state === "done" ? { backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink } : state === "now" ? { backgroundColor: STATUS.checkedIn.pill, color: STATUS.checkedIn.ink } : { backgroundColor: TONE.neutral.bg, color: INK.secondary }}>
  {state === "done" ? <Check size={16} aria-hidden="true" /> : n ?? <i aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: "currentcolor" }} />}</span>;
const Step = ({ state, n, title, note }: { state: StepState; n?: number; title: string; note?: string }) =>
  <li className="flex gap-3 py-2" aria-current={state === "now" ? "step" : undefined}><Dot state={state} n={n} /><div className="min-w-0 pt-0.5"><p className={`m-0 text-[14px] leading-5 ${state === "now" ? "font-semibold" : ""}`} style={{ color: INK.primary }}>{title}</p>{note && <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{note}</p>}</div></li>;
const Warn = ({ title, children }: { title: string; children: ReactNode }) => <div role="alert" className="mb-3.5 flex gap-3 rounded-[14px] px-4 py-3.5" style={{ backgroundColor: TONE.warning.bg }}><WifiOff size={20} aria-hidden="true" className="flex-none" style={{ color: TONE.warning.ink }} /><div><p className="m-0 text-[14px] font-semibold" style={{ color: INK.primary }}>{title}</p><p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{children}</p></div></div>;

/** The desk's screen, turned to the guest: they read here and sign on the pad. */
function PadView({ card, onWay, onClose }: { card: SignCard; onWay: (w: SignWay) => void; onClose: () => void }) {
  useSigning();
  useEffect(() => { findPad(); const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", esc); return () => window.removeEventListener("keydown", esc); }, []);
  const r = signRequest(), read = r?.device === "pad", there = padAnswers();
  return createPortal(<div role="dialog" aria-modal="true" aria-label="Registration card for the guest" className="fixed inset-0 z-[55] flex flex-col overflow-y-auto" style={{ backgroundColor: SURFACE.canvas, color: INK.primary }}>
    <GuestBar hotel={PROPERTY_PROFILE.name}><StatusPill status={there ? "ready" : "dirty"} label={there ? "Signature pad connected" : "No signature pad found"} /></GuestBar>
    <div className="grid flex-1 content-start gap-9 px-5 py-7 sm:px-9 xl:grid-cols-[700px_minmax(0,1fr)]">
      <div className="min-w-0"><GuestHeading large>Please read your registration card</GuestHeading><div className="mb-5 mt-3.5"><CardFace card={card} /></div><GuestHeading>I agree to</GuestHeading><Agree terms={card.terms} wide /></div>
      <div className="min-w-0"><div className="rounded-[20px] border bg-white px-[26px] py-5" style={{ borderColor: SURFACE.lineStrong }}>
        <ol className="m-0 list-none p-0"><Step n={1} state={read ? "done" : "now"} title="Read the card on this screen" /><Step n={2} state={read ? "done" : "next"} title="Tell the desk you have read it" /><Step n={3} state={read ? "now" : "next"} title="Sign on the pad in front of you" /></ol>
        {read ? <><div className="mb-2 mt-3 flex items-center justify-between gap-3"><span className="text-[14px]" style={{ color: INK.secondary }}>What the pad is sending</span><PlainButton onClick={clearPad}><Eraser size={15} aria-hidden="true" />Clear the pad</PlainButton></div>
            <div className="flex h-[210px] items-center justify-center rounded-2xl border p-4" style={{ borderColor: SURFACE.lineStrong, backgroundColor: SURFACE.subtle }}>{r.drawing ? <SignatureMark drawing={r.drawing} /> : <span className="text-[14px]" style={{ color: INK.secondary }}>Waiting for the guest to sign</span>}</div></>
          : <div className="mt-3 flex h-[150px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 text-center text-[14px]" style={{ borderColor: SURFACE.lineStrong, color: INK.secondary }}><PenLine size={26} aria-hidden="true" />The pad opens after the guest has read the card.</div>}
        {read ? <MainButton className="w-full mt-[18px] !h-[52px] !text-[16px]" disabled={!isSignature(r.drawing)} onClick={acceptPadDrawing}><Check size={19} aria-hidden="true" />Use this signature</MainButton>
          : <MainButton className="w-full mt-[18px] !h-[52px] !text-[16px]" disabled={!there} onClick={() => openPad(card)}><Check size={19} aria-hidden="true" />Guest has read this</MainButton>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2.5"><span className="text-[14px]" style={{ color: INK.secondary }}>Pad not working?</span><PlainButton onClick={() => onWay("screen")}>Sign on this screen</PlainButton><PlainButton onClick={() => onWay("paper")}>Sign on paper</PlainButton></div></div>
    </div>
    <div className="px-5 pb-5 sm:px-9"><PlainButton onClick={onClose}><ChevronLeft size={15} aria-hidden="true" />Back to check-in</PlainButton></div>
  </div>, document.body);
}

/** `waitNote` says what the desk can do while the guest reads. */
export function GuestSigns({ card, value, onChange, title = "The guest agrees and signs", waitNote = "The signature shows here by itself." }: { card: SignCard; value: SignDraft; onChange: (v: SignDraft) => void; title?: string; waitNote?: string }) {
  useSigning();
  const [turned, setTurned] = useState(false), [changed, setChanged] = useState(false);
  const desk = thisDesk(), set = signsOn(desk?.id), r = signRequest(), good = value.signed && sameCard(value.signed.card, card) ? value.signed : undefined;
  const ways: SignWay[] = [...new Set<SignWay>([set, "screen", "paper"])];
  const pick = (way: SignWay) => { cancelSigning(); setTurned(false); setChanged(false); onChange({ way }); };
  // A signature that has arrived goes onto the check-in. A card that no longer matches comes off the device.
  useEffect(() => {
    if (!r) return;
    if (!sameCard(r.card, card)) { cancelSigning(); setTurned(false); setChanged(true); return; }
    if (r.state !== "signed") return;
    const signed = takeSigned(); if (signed) { setTurned(false); onChange({ way: signed.method, signed }); }
  });
  const send = () => { setChanged(false); onChange({ way: "tablet" }); if (desk) sendToTablet(desk.id, card); };
  const again = () => { onChange({ way: value.way }); if (value.way === "tablet") send(); else setTurned(true); };

  const body = () => {
    if (value.way === "paper") return <p className="m-0 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.secondary }}>The registration card is ready to print on the last page, with a line for the guest to sign.</p>;
    if (value.way === "screen") return <><div className="mb-3 mt-1"><Agree terms={card.terms} wide /></div><SignaturePad value={good?.drawing ?? ""} onChange={drawing => onChange({ way: "screen", signed: drawing ? { method: "screen", drawing, at: now(), card } : undefined })} caption={good ? signedLine(card.guest, good.at) : ""} /></>;
    if (good) return <div className="flex flex-wrap items-center gap-4"><div className="h-[90px] w-[260px] rounded-xl border p-2" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.subtle }}><SignatureMark drawing={good.drawing} /></div>
      <div className="min-w-[180px] flex-1"><p className="m-0 flex items-center gap-1.5 text-[14px] font-semibold" style={{ color: STATUS.ready.ink }}><Check size={16} aria-hidden="true" />Signed {signedWhere(good.method)}</p><p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{signedLine(card.guest, good.at)}</p></div><PlainButton onClick={again}>Sign again</PlainButton></div>;
    const note = changed && <p role="status" className="m-0 mb-3 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>The card changed, so it was taken back from the guest. Ask them to read it again.</p>;
    if (value.way === "pad") return <>{note}<p className="m-0 mb-3 text-[13px]" style={{ color: INK.secondary }}>The guest reads the card on this screen, then signs on the pad.</p><MainButton onClick={() => { setChanged(false); setTurned(true); }}><PenLine size={15} aria-hidden="true" />Show the card to the guest</MainButton></>;
    const tablet = desk && tabletOf(desk.id);
    if (!tablet) return <Warn title="This desk has no tablet now">IT pairs one under Devices. Choose This screen or Paper for this guest.</Warn>;
    if (!r) return <>{note}<p className="m-0 mb-3 text-[13px]" style={{ color: INK.secondary }}>The guest reads the whole card on the tablet and signs there.</p><MainButton onClick={send}><Send size={15} aria-hidden="true" />Send to the tablet</MainButton></>;
    if (isSilent(r.token)) return <><Warn title="The tablet is not answering">Check that it is on and on the hotel Wi-Fi. Check-in does not have to wait.</Warn>
      <div className="flex flex-wrap gap-2"><MainButton onClick={() => pick("screen")}>Sign on this screen</MainButton><PlainButton onClick={() => pick("paper")}>Sign on paper</PlainButton><PlainButton onClick={askAgain}>Try the tablet again</PlainButton></div></>;
    const reading = r.state !== "sent";
    return <><ol role="status" className="m-0 list-none p-0"><Step state={reading ? "done" : "now"} title="Sent to the tablet" note={`${desk.name}, ${clock(r.askedAt)}`} /><Step state={reading ? "now" : "next"} title={`${card.guest} is reading the card`} note={reading ? waitNote : undefined} /><Step state="next" title="Signed" /></ol>
      <PlainButton className="mt-2.5" onClick={cancelSigning}>Cancel the request</PlainButton></>;
  };
  return <Panel title={title} actions={<Segmented label="How the guest signs" options={ways.map(word)} value={word(value.way)} onChange={w => pick(ways.find(x => word(x) === w)!)} />}>
    <div className="mt-2">{body()}</div>
    {turned && <PadView card={card} onWay={pick} onClose={() => { if (signRequest()?.token === PAD_TOKEN) cancelSigning(); setTurned(false); }} />}
  </Panel>;
}

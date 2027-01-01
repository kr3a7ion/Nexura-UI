// Makes the guest's key at check-in: cards on the encoder, a door code, or both. Check-In and Walk-In share it.
import { APP_NAME } from "../brand/name";
import type { ReactNode } from "react";
import { Check, CreditCard, KeyRound, Minus, Plus } from "lucide-react";
import { display } from "../constants";
import { BRAND_COLOR, INK, STATUS, SURFACE, TONE } from "../tokens";
import { lockSettings, newPasscode, type KeyChoice } from "../mock/access";
import { locksConnected } from "../mock/doors";
import { NUM, StatusPill } from "./glass";
import { PlainButton } from "./kit";

export type KeyDraft = { card: boolean; cards: number; encoded: boolean; pin: boolean; code: string };
export const newKeyDraft = (): KeyDraft => ({ card: true, cards: 1, encoded: false, pin: true, code: "" });
export const keyProblem = (k: KeyDraft) => !k.card && !k.pin ? "Give the guest a key card or a door code." : k.card && !k.encoded ? `Put the ${k.cards > 1 ? "cards" : "card"} on the encoder.` : k.pin && !k.code ? "Make the door code." : "";
export const keyChoice = (k: KeyDraft): KeyChoice => ({ cards: k.card ? k.cards : 0, passcode: k.pin, code: k.code });

/** A number with minus and plus, for nights, guests and cards. */
export function CountField({ value, min, max, onChange, label, word }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string; word?: (n: number) => string }) {
  const step = "flex h-full w-10 flex-none items-center justify-center rounded-[10px] disabled:opacity-35 hover:bg-[var(--bg-surface-subtle)]";
  return <div role="group" aria-label={label} className="flex h-11 items-center justify-between rounded-[10px] border bg-white" style={{ borderColor: SURFACE.lineStrong, color: INK.primary }}>
    <button type="button" aria-label={`${label}, one less`} disabled={value <= min} onClick={() => onChange(value - 1)} className={step}><Minus size={15} /></button>
    <span aria-live="polite" className="whitespace-nowrap px-1 text-[13px] font-semibold" style={NUM}>{word ? word(value) : value}</span>
    <button type="button" aria-label={`${label}, one more`} disabled={value >= max} onClick={() => onChange(value + 1)} className={step}><Plus size={15} /></button>
  </div>;
}

export function KeyMaker({ room, stops, value: k, onChange }: { room: string; stops: string; value: KeyDraft; onChange: (k: KeyDraft) => void }) {
  const box = (on: boolean, toggle: () => void, icon: ReactNode, title: string, done: string, body: ReactNode) => <div className="min-w-0 rounded-[14px] border p-4" style={{ borderColor: SURFACE.line }}>
    <div className="flex min-h-[22px] items-center justify-between gap-2"><label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold" style={{ color: INK.primary }}>
      <input type="checkbox" checked={on} onChange={toggle} className="h-4 w-4" style={{ accentColor: BRAND_COLOR.solid }} /><span style={{ color: STATUS.checkedIn.ink }}>{icon}</span>{title}</label>{on && done && <StatusPill status="ready" label={done} />}</div>
    {on && <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">{body}</div>}
  </div>;
  return <>
    {!locksConnected() && <p className="m-0 mb-3 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>The door locks are not connected to {APP_NAME}. Set the key on the lock's own encoder. It is recorded here.</p>}
    <div className="grid gap-4 md:grid-cols-2">
      {box(k.card, () => onChange({ ...k, card: !k.card, encoded: false }), <CreditCard size={18} />, "Key card", k.encoded ? "Encoded" : "", <>
        <div className="w-[150px]"><CountField label="Key cards" value={k.cards} min={1} max={lockSettings().cardsPerStay} onChange={cards => onChange({ ...k, cards, encoded: false })} word={n => `${n} card${n === 1 ? "" : "s"}`} /></div>
        <PlainButton onClick={() => onChange({ ...k, encoded: true })}>{k.encoded ? <><Check size={15} />Encode again</> : `Encode ${k.cards > 1 ? "the cards" : "the card"}`}</PlainButton></>)}
      {box(k.pin, () => onChange({ ...k, pin: !k.pin }), <KeyRound size={18} />, "Door code", k.code ? "Ready" : "", <>
        <span className="text-[28px] font-bold leading-9" style={{ fontFamily: display, letterSpacing: "0.1em", color: k.code ? INK.primary : INK.muted, ...NUM }}>{k.code ? k.code.replace(/(\d{3})(?=\d)/g, "$1 ") : <span aria-hidden="true">••• •••</span>}</span>
        <PlainButton onClick={() => onChange({ ...k, code: newPasscode(room) })}>{k.code ? "New code" : "Make a code"}</PlainButton></>)}
    </div>
    <p className="m-0 mt-3 text-[12px]" style={{ color: INK.caption }}>The key starts when you finish check-in and stops on {stops}.</p>
  </>;
}

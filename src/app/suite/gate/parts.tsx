// The small pieces every gate screen shares: the numbered card, the dark plate pass, the kind of car, and big choices.
import { useSyncExternalStore, type ReactNode } from "react";
import { CarFront, Check } from "lucide-react";
import { display } from "../../constants";
import { getVersion, subscribe } from "../../mock/notify";
import { CAR_COLOURS, CAR_MAKES, carWord, type CarKind, type Visit } from "../../mock/gate";
import { BRAND_COLOR, CAR_DOT, CHIP, GRADIENT, INK, STATUS, SURFACE, TONE, WASH } from "../../tokens";
import { NUM } from "../glass";

/** Draws the page again when the gate or the desk says something. */
export const useGateLive = () => { useSyncExternalStore(subscribe, getVersion); };
export const hhmm = (d: Date) => d.toTimeString().slice(0, 5);

export const CardNumber = ({ n }: { n: number }) =>
  <span className="flex h-11 w-12 flex-none items-center justify-center rounded-[10px] text-[18px] font-bold" style={{ backgroundColor: SURFACE.sidebar, color: INK.onDark, fontFamily: display, ...NUM }}><span className="sr-only">Card </span>{n}</span>;

const KIND: Record<CarKind, { bg: string; ink: string }> = { Guest: TONE.info, Visitor: { bg: STATUS.inspect.pill, ink: STATUS.inspect.ink }, Staff: TONE.neutral, Delivery: TONE.warning, Taxi: TONE.neutral };
export const Tag = ({ bg, ink, children }: { bg: string; ink: string; children: ReactNode }) =>
  <span className="inline-flex h-6 flex-none items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold" style={{ backgroundColor: bg, color: ink }}>{children}</span>;
export const KindTag = ({ kind }: { kind: CarKind }) => <Tag bg={KIND[kind].bg} ink={KIND[kind].ink}>{kind}</Tag>;

/** The car as a dark pass: plate, what it looks like, and its card. */
export const PlatePass = ({ plate, sub, card }: { plate: string; sub: string; card?: number }) =>
  <div className="flex items-center gap-4 rounded-2xl px-5 py-3.5" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}>
    <CarFront size={24} className="flex-none" aria-hidden="true" />
    <div className="min-w-0 flex-1"><p className="m-0 break-words text-[24px] font-extrabold leading-8" style={{ fontFamily: display, ...NUM }}>{plate}</p><p className="m-0 text-[13px]" style={{ color: INK.onDarkSoft }}>{sub}</p></div>
    {card !== undefined && <div className="flex-none text-right"><p className="m-0 text-[12px]" style={{ color: INK.onDarkSoft }}>Gate card</p><p className="m-0 text-[24px] font-extrabold leading-8" style={{ fontFamily: display, ...NUM }}>{card}</p></div>}
  </div>;

/** One choice out of a few, big enough for a thumb. */
export function Pick<T extends string>({ label, options, value, onChange, dots = false }: { label: string; options: readonly T[]; value: string; onChange: (v: T) => void; dots?: boolean }) {
  return <div role="group" aria-label={label}><p className="m-0 mb-1.5 text-sm font-medium" style={{ color: INK.primary }}>{label}</p>
    <div className="flex flex-wrap gap-2">{options.map(o => <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)} className="inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-[14px] font-medium"
      style={o === value ? { ...CHIP.on, borderColor: BRAND_COLOR.solid, boxShadow: `0 0 0 1px ${BRAND_COLOR.solid}` } : { ...CHIP.off, color: INK.primary }}>
      {dots && <i aria-hidden="true" className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: CAR_DOT[o], border: `1px solid ${SURFACE.lineStrong}` }} />}{o}</button>)}</div></div>;
}
export const LooksLike = ({ make, colour, onChange }: { make: string; colour: string; onChange: (p: { make?: string; colour?: string }) => void }) => <>
  <Pick label="Make" options={CAR_MAKES} value={make} onChange={m => onChange({ make: m })} />
  <Pick label="Colour" options={CAR_COLOURS} value={colour} onChange={c => onChange({ colour: c })} dots />
</>;

/** One car in a list. As a button when it can be chosen. */
export function CarRow({ v, right, onClick, label }: { v: Visit; right?: ReactNode; onClick?: () => void; label?: string }) {
  const body = <><CardNumber n={v.card} /><span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary, ...NUM }}>{v.plate}</span><span className="block truncate text-[13px]" style={{ color: INK.secondary }}>{carWord(v)}</span></span>{right}</>;
  const cls = "flex w-full items-center gap-3 px-3 py-2.5 text-left";
  return onClick ? <button type="button" aria-label={label} onClick={onClick} className={`${cls} hover:bg-[var(--bg-surface-subtle)]`}>{body}</button> : <div className={cls}>{body}</div>;
}

/** A radio with a line under it, for answers that need explaining. */
export const BigChoice = ({ on, title, sub, onClick, children }: { on: boolean; title: string; sub: string; onClick: () => void; children?: ReactNode }) =>
  <div className="rounded-xl border" style={{ borderColor: on ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: on ? WASH.picked : SURFACE.card, boxShadow: on ? `0 0 0 1px ${BRAND_COLOR.solid}` : undefined }}>
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="flex w-full items-start gap-3 px-4 py-3 text-left">
      <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full border-2" style={{ borderColor: on ? BRAND_COLOR.solid : SURFACE.lineStrong, backgroundColor: on ? BRAND_COLOR.solid : "transparent" }}>{on && <Check size={12} strokeWidth={3} color={SURFACE.card} />}</span>
      <span><span className="block text-[14px] font-semibold" style={{ color: INK.primary }}>{title}</span><span className="block text-[13px]" style={{ color: INK.secondary }}>{sub}</span></span></button>
    {on && children && <div className="px-4 pb-3">{children}</div>}
  </div>;

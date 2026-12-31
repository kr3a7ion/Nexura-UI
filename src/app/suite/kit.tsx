// The new-look page pieces shared by the redone departments (Fleet, Reports): page heading, the main and plain
// buttons, and a white panel. Colours and type come from the Nexura frame (AuthFrame, constants).
import type React from "react";
import { TEXT, display } from "../constants";
import { NEXURA_DEEP, NEXURA_INK } from "../AuthFrame";
import { BRAND_COLOR, CARD_SHADOW, INK, STATUS, SURFACE, type Status, TONE } from "../tokens";
import { NUM, StatusPill } from "./glass";

export const LINE = SURFACE.line;

/** The one gradient action of a screen or drawer. `full` stretches it in a drawer footer. */
export const MainButton = ({ full, className = "", type = "button", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { full?: boolean }) =>
  <button type={type} {...p} className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold text-white disabled:opacity-50 ${full ? "flex-1" : ""} ${className}`} style={{ backgroundImage: BRAND_COLOR.gradient, boxShadow: BRAND_COLOR.shadow }} />;

/** Any other action: white with a hairline border. `danger` is for voids, removals and refunds. */
export const PlainButton = ({ danger, full, className = "", type = "button", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean; full?: boolean }) =>
  <button type={type} {...p} className={`inline-flex h-10 items-center whitespace-nowrap justify-center gap-1.5 rounded-[10px] border bg-white px-3.5 text-[13px] font-semibold hover:bg-[var(--bg-surface-subtle)] disabled:opacity-40 ${full ? "flex-1" : ""} ${className}`}
    style={{ borderColor: danger ? TONE.danger.line : SURFACE.lineStrong, color: danger ? STATUS.vip.ink : NEXURA_DEEP }} />;

export const PageHead = ({ title, sub, actions }: { title: React.ReactNode; sub: React.ReactNode; actions?: React.ReactNode }) =>
  <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div>
    <h1 className="m-0 text-[20px] font-bold leading-7" style={{ fontFamily: display, letterSpacing: "-0.01em", color: TEXT }}>{title}</h1>
    <p className="mt-1 text-sm" style={{ color: NEXURA_INK }}>{sub}</p></div>{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}</div>;

export const Panel = ({ title, label, children, className = "", actions }: { title?: string; label?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) =>
  <section aria-label={label ?? title} className={`min-w-0 rounded-2xl border bg-white px-5 py-4 ${className}`} style={{ borderColor: LINE, boxShadow: CARD_SHADOW }}>
    {title && <div className="mb-2 flex items-baseline justify-between gap-3"><h2 className="m-0 text-[15px] font-semibold leading-[22px]" style={{ fontFamily: display, color: TEXT }}>{title}</h2>{actions}</div>}
    {children}
  </section>;

/** A KPI card (design guide Screen 5): a label, one big figure, and a status pill that says what it means.
 *  With `onClick` the whole card is a button that opens the screen where that work is done. `children` sit under the pill. */
export function Figure({ label, value, note, tone, onClick, children }: { label: string; value: string; note: string; tone: Status; onClick?: () => void; children?: React.ReactNode }) {
  const body = <>
    <p className="m-0 text-[13px] font-semibold" style={{ color: INK.secondary }}>{label}</p>
    <p className="m-0 mt-1 text-[26px] font-bold leading-8" style={{ color: INK.primary, fontFamily: display, ...NUM }}>{value}</p>
    <div className="mt-2 flex"><StatusPill status={tone} label={note} /></div>
    {children}
  </>;
  const cls = "flex min-w-0 flex-col items-stretch justify-start rounded-2xl border bg-white px-5 py-4 text-left", style = { borderColor: SURFACE.line, boxShadow: CARD_SHADOW };
  return onClick
    ? <button type="button" onClick={onClick} className={`${cls} transition-transform duration-150 hover:-translate-y-px motion-reduce:transition-none`} style={style}>{body}</button>
    : <section aria-label={label} className={cls} style={style}>{body}</section>;
}

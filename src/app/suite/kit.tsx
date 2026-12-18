// The new-look page pieces shared by the redone departments (Fleet, Reports): page heading, the main and plain
// buttons, and a white panel. Colours and type come from the Nexura frame (AuthFrame, constants).
import type React from "react";
import { TEXT, display } from "../constants";
import { NEXURA_DEEP, NEXURA_INK } from "../AuthFrame";
import { BRAND_COLOR, CARD_SHADOW, SURFACE } from "../tokens";

export const LINE = "#E6EAF5";

export const MainButton = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <button {...p} className={`h-10 shrink-0 rounded-[10px] px-4 text-sm font-semibold text-white disabled:opacity-50 ${p.className ?? ""}`} style={{ backgroundImage: BRAND_COLOR.gradient, boxShadow: BRAND_COLOR.shadow }} />;

export const PlainButton = (p: React.ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) => {
  const { danger, ...rest } = p;
  return <button {...rest} className={`h-9 rounded-[10px] border bg-white px-3 text-[13px] font-semibold ${p.className ?? ""}`} style={{ borderColor: "#D5DBEC", color: danger ? "#9B1C1C" : NEXURA_DEEP }} />;
};

export const PageHead = ({ title, sub, actions }: { title: string; sub: React.ReactNode; actions?: React.ReactNode }) =>
  <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div>
    <h1 className="m-0 text-[20px] font-bold leading-7" style={{ fontFamily: display, letterSpacing: "-0.01em", color: TEXT }}>{title}</h1>
    <p className="mt-1 text-sm" style={{ color: NEXURA_INK }}>{sub}</p></div>{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}</div>;

export const Panel = ({ title, label, children, className = "", actions }: { title?: string; label?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) =>
  <section aria-label={label ?? title} className={`min-w-0 rounded-2xl border bg-white px-5 py-4 ${className}`} style={{ borderColor: LINE, boxShadow: CARD_SHADOW }}>
    {title && <div className="mb-2 flex items-baseline justify-between gap-3"><h2 className="m-0 text-[15px] font-semibold leading-[22px]" style={{ fontFamily: display, color: TEXT }}>{title}</h2>{actions}</div>}
    {children}
  </section>;

// Every screen before the suite (sign-in, password change, lock, choose a hotel, first-run setup) sits in one frame
// where the name is the design: a quiet top bar, the work at the top left, and "Nexura" set huge across the bottom,
// running off the edges. No hotel or user data is shown before sign-in.
import { SURFACE, BRAND_COLOR, INK, GRADIENT, LOGO_STOPS } from "./tokens";
import { type ReactNode, useEffect, useState } from "react";
import { TEXT, MUTED, BLUE, WARNING, sans, display } from "./constants";
import { BRAND } from "./brand/Brand";
import type { LoginKind } from "./mock/staffLogin";

const VERSION = "0.0.1";
export const NEXURA_DEEP = SURFACE.sidebar;
export const NEXURA_INK = INK.secondary;

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false);
    window.addEventListener("online", up); window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);
  return online;
}

/** "Good morning", "Good afternoon" or "Good evening", by the terminal's clock. */
export const greeting = (d = new Date()) => d.getHours() < 12 ? "Good morning" : d.getHours() < 17 ? "Good afternoon" : "Good evening";

/** The Nexura mark: an infinity loop in the logo gradient (design guide, PRD B2). */
export function Mark({ size = 28 }: { size?: number }) {
  const id = `nx-mark-${size}`;
  return <svg role="img" aria-label="Nexura" viewBox="0 0 64 40" width={size * 1.4} height={size * 0.875}>
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={LOGO_STOPS.from} /><stop offset="1" stopColor={BRAND_COLOR.violet} /></linearGradient></defs>
    <path d="M32 20c-5-7-9.5-11-15-11a11 11 0 0 0 0 22c5.5 0 10-4 15-11s9.5-11 15-11a11 11 0 0 1 0 22c-5.5 0-10-4-15-11Z" fill="none" stroke={`url(#${id})`} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

/** The frame: top bar, the work, and the name across the bottom. */
export function AuthChrome({ kind, label, children, status }: { kind: LoginKind; label?: string; children: ReactNode; status?: ReactNode }) {
  const online = useOnline();
  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-white" style={{ fontFamily: sans, color: TEXT }}>
      {/* The name, with two faint echoes rising behind it. Decorative: screen readers get "Nexura" from the mark. */}
      {/* Each echo steps up and to the right of the one in front of it. */}
      {[{ step: 2, opacity: 0.05 }, { step: 1, opacity: 0.1 }, { step: 0, opacity: 1 }].map(({ step, opacity }) => (
        <p key={step} aria-hidden="true" className="pointer-events-none absolute -left-3 m-0 select-none whitespace-nowrap font-extrabold leading-none"
          style={{ fontFamily: display, fontSize: "clamp(96px, 26vw, 360px)", letterSpacing: "-0.06em", ...(step === 0 ? { backgroundImage: GRADIENT.wordmark, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" } : { color: BRAND_COLOR.solid }), opacity, bottom: `${step * 0.3 - 0.24}em`, transform: `translateX(${step * 0.14}em)` }}>{BRAND.name}</p>
      ))}
      <header className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 px-6 py-6 sm:px-14 sm:py-8">
        <span className="flex items-center gap-2.5 text-sm" style={{ color: NEXURA_INK }}><Mark />{label ?? (kind === "staff" ? BRAND.product : "Owner sign-in")}</span>
        <span className="flex items-center gap-4 text-[13px]" style={{ color: NEXURA_INK }}>
          {status}
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: online ? BLUE : WARNING }} />
            {online ? "Hotel server online" : "No internet. The hotel keeps working."}</span>
          <span className="hidden sm:inline" style={{ color: MUTED }}>{BRAND.name} {VERSION}</span>
        </span>
      </header>
      <main className="relative z-10 min-h-0 flex-1 overflow-auto">{children}</main>
    </div>
  );
}

/** How much the form grows on a wide screen. The forms are drawn for a 1440 px wide window; wider than that, they grow
 *  with the window (fields, text, buttons and margins together), up to 1.6 times on a very wide display. Narrower
 *  windows keep the normal size. */
const DESIGN_WIDTH = 1440, MAX_SCALE = 1.6;
const scaleFor = (w: number) => Math.min(MAX_SCALE, Math.max(1, w / DESIGN_WIDTH));
function useFormScale() {
  const [scale, setScale] = useState(() => (typeof window === "undefined" ? 1 : scaleFor(window.innerWidth)));
  useEffect(() => {
    const on = () => setScale(scaleFor(window.innerWidth));
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return scale;
}

/** A form at the top of the frame, on the left (or the right for sign-in): a short heading, one line under it, then the fields. */
export function AuthFrame({ kind, title, sub, children, status, label, align = "left" }: { kind: LoginKind; title: string; sub: string; children: ReactNode; status?: ReactNode; label?: string; align?: "left" | "right" }) {
  const scale = useFormScale();
  return (
    <AuthChrome kind={kind} status={status} label={label}>
      {/* Sign-in sits on the right, in the middle of the space above the name, 112 px in from the edge (twice the frame margin). */}
      <div className={align === "right" ? "flex min-h-full items-center sm:pb-[14vw]" : undefined}>
      <div className={`w-full max-w-[440px] px-6 pb-10 pt-6 sm:px-0 sm:pt-9 ${align === "right" ? "sm:ml-auto sm:mr-28" : "sm:ml-14"}`} style={scale > 1 ? { zoom: scale } : undefined}>
        <h1 className="m-0 text-[30px] font-bold leading-tight" style={{ fontFamily: display, letterSpacing: "-0.02em", color: TEXT }}>{title}</h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: NEXURA_INK }}>{sub}</p>
        <div className="mt-6">{children}</div>
      </div>
      </div>
    </AuthChrome>
  );
}

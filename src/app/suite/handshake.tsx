// The handshake chip (guide v2.1, 3): a record made by another department says so — "From: Housekeeping • Rm 204 ↗" —
// and the chip opens that department's record in a 440 px preview drawer, so staff see one shared set of records.
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import type { Origin } from "../mock/handshake";
import { INK, MAIN_FILL, STATUS, SURFACE } from "../tokens";
import { useNav, useOpens } from "./opens";

/** The chip. It stops the click so a card or row behind it doesn't open as well. */
export function HandshakeChip({ origin }: { origin: Origin }) {
  const onNav = useNav() ?? undefined;
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" onClick={e => { e.stopPropagation(); setOpen(true); }} onPointerDown={e => e.stopPropagation()}
      aria-label={`From ${origin.dept}, ${origin.detail}. Open the ${origin.dept} record`}
      className="inline-flex h-6 max-w-full items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-semibold"
      style={{ backgroundColor: STATUS.checkedIn.pill, color: STATUS.checkedIn.ink, borderColor: "#C7D6FF", fontVariantNumeric: "tabular-nums" }}>
      <span className="truncate">From: {origin.dept} • {origin.detail}</span><ArrowUpRight size={12} aria-hidden="true" className="flex-none" />
    </button>
    {open && <OriginDrawer origin={origin} onClose={() => setOpen(false)} onNav={onNav} />}
  </>;
}

/** The read-only preview of the other department's record, with a way to the full record for people who can open it. */
function OriginDrawer({ origin, onClose, onNav }: { origin: Origin; onClose: () => void; onNav?: (screen: string, label: string) => void }) {
  const opens = useOpens();
  const panel = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => { const f = requestAnimationFrame(() => setShown(true)); panel.current?.focus(); return () => cancelAnimationFrame(f); }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const full = origin.open && onNav && opens(origin.open.screen) ? origin.open : undefined;
  return <>
    <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-40 transition-opacity duration-200 motion-reduce:transition-none" style={{ backgroundColor: "rgba(17, 19, 40, 0.3)", opacity: shown ? 1 : 0 }} />
    <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={origin.title} onClick={e => e.stopPropagation()}
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] flex-col bg-white outline-none transition-transform duration-200 ease-out motion-reduce:transition-none"
      style={{ borderTopLeftRadius: 20, borderBottomLeftRadius: 20, boxShadow: "-12px 0 40px -8px rgba(17, 19, 40, 0.25)", transform: shown ? "translateX(0)" : "translateX(24px)" }}>
      <div className="flex items-start justify-between gap-3 px-6 pb-4 pt-5" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
        <div className="min-w-0">
          <p className="m-0 text-[12px] font-semibold" style={{ color: STATUS.checkedIn.ink }}>From {origin.dept}</p>
          <h2 className="m-0 mt-0.5 text-[18px] font-bold" style={{ color: INK.primary }}>{origin.title}</h2>
        </div>
        <button type="button" aria-label="Close" onClick={onClose} className="flex h-9 w-9 flex-none items-center justify-center rounded-lg hover:bg-slate-100" style={{ color: INK.secondary }}><X size={18} /></button>
      </div>
      <dl className="m-0 flex-1 overflow-y-auto px-6 py-5">
        {origin.rows.map(([k, v]) => <div key={k} className="border-b py-3 last:border-b-0" style={{ borderColor: SURFACE.line }}>
          <dt className="text-[12px] font-semibold" style={{ color: INK.caption }}>{k}</dt>
          <dd className="m-0 mt-0.5 text-[13px]" style={{ color: INK.primary }}>{v}</dd>
        </div>)}
      </dl>
      {full && <div className="px-6 py-4" style={{ borderTop: `1px solid ${SURFACE.line}` }}>
        <button type="button" onClick={() => { onClose(); onNav!(full.screen, full.label); }} className="h-10 w-full rounded-[10px] text-[13px] font-semibold" style={MAIN_FILL}>Open {full.label}</button>
      </div>}
    </div>
  </>;
}

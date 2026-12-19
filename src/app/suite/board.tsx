// The work board pieces (design guide Screen 3), shared by the Housekeeping board and Maintenance's work orders:
// a tinted column that cards can be dropped on, a crisp white card that can be picked up, and a 4 px progress bar.
// A drop is only a shortcut for a button: the screen's onDrop calls the same data function and shows its refusal.
import type React from "react";
import { createContext, useContext, useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { display } from "../constants";
import { BOARD, CHIP, INK, SURFACE, type BoardTone } from "../tokens";
import { DragCard, DropZone, useIsPhone } from "../ui";
import { NUM } from "./glass";

export function BoardColumn({ id, title, tone, count, hint, children }: { id: string; title: string; tone: BoardTone; count: number; hint?: string; children: React.ReactNode }) {
  const t = BOARD[tone];
  const tabs = useContext(TabsContext);
  if (tabs && tabs.active !== id) return null;
  return (
    <DropZone id={id} className="flex min-h-[320px] min-w-0 flex-col rounded-2xl p-3 transition-[outline] duration-150" style={{ backgroundColor: t.tint }}>
      <section aria-label={`${title}, ${count}`} className="flex min-h-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-2 px-1.5 pb-2.5 pt-1">
          <h2 className="m-0 text-[12px] font-bold uppercase tracking-[0.06em]" style={{ color: t.ink, fontFamily: display }}>{title}</h2>
          <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-white px-2 text-[12px] font-bold" style={{ color: t.ink, ...NUM }}>{count}</span>
        </header>
        <div className="flex flex-1 flex-col gap-3">
          {count === 0 ? <p className="m-0 flex h-20 items-center justify-center rounded-2xl border-2 border-dashed px-3 text-center text-[13px]" style={{ borderColor: "rgba(17, 19, 40, 0.08)", color: INK.caption }}>{hint ?? "Nothing here"}</p> : children}
        </div>
      </section>
    </DropZone>
  );
}

/** A full-width white card, as tall as its content, with 20 px padding inside so nothing sits against the edge.
 *  Its children stack with an even gap. With `drag`, it can be picked up (mouse, touch, or Space and the arrow keys). */
/** A board card. `urgency` is guide v2.1's tactile time indicator: a 4 px bar down the left edge in the status colour,
 *  instead of flooding the whole card red. Pair it with an `ElapsedBadge` that says the time in words. */
export function BoardCard({ id, label, drag = true, children, urgency, ring }: { id: string; label: string; drag?: boolean; children: React.ReactNode; urgency?: string; ring?: string }) {
  const cls = "relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border bg-white p-5 transition-shadow duration-150 hover:shadow-[0_4px_14px_-4px_rgba(17,19,40,0.12)]";
  // `ring` marks a selected card (bulk actions); urgency never uses it.
  const style: React.CSSProperties = { borderColor: ring ?? SURFACE.line, boxShadow: ring ? `0 0 0 1px ${ring}` : undefined };
  const body = <>{urgency && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: urgency }} />}{children}</>;
  return drag ? <DragCard id={id} label={label} className={cls} style={style}>{body}</DragCard> : <article aria-label={label} className={cls} style={style}>{body}</article>;
}

/** "24m", "1h 10m": a span of time in the words staff use. */
export const fmtSpan = (ms: number) => {
  const m = Math.max(0, Math.round(Math.abs(ms) / 60_000)), h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
};

/** The live timer beside a status word: "24m waiting", "-1h 10m overdue", "2h 05m left". */
export function ElapsedBadge({ text, color, strong = false }: { text: string; color: string; strong?: boolean }) {
  return <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold"
    style={{ color, backgroundColor: strong ? `${color}14` : "transparent", fontVariantNumeric: "tabular-nums" }}>
    <Clock size={12} aria-hidden="true" />{text}</span>;
}

/** A 4 px rounded bar with its count, e.g. a checklist 3/8 or a stage 2 of 4. */
export function BoardProgress({ done, total, tone, label }: { done: number; total: number; tone: BoardTone; label: string }) {
  const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return (
    <div className="mt-2.5">
      <div className="mb-1 flex justify-between text-[11px] font-semibold" style={{ color: INK.caption }}><span>{label}</span><span style={NUM}>{done}/{total}</span></div>
      <div className="h-1 overflow-hidden rounded" style={{ backgroundColor: SURFACE.line }} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <div className="h-full rounded transition-[width] duration-200" style={{ width: `${pct}%`, backgroundImage: BOARD[tone].bar }} />
      </div>
    </div>
  );
}

/** Re-render every `ms` so live timers and late edges keep moving while nobody touches the board. */
export function useTicker(ms = 30_000) {
  const [, tick] = useState(0);
  useEffect(() => { const id = window.setInterval(() => tick(n => n + 1), ms); return () => window.clearInterval(id); }, [ms]);
}

const TabsContext = createContext<{ active: string } | null>(null);

/** A board's columns (guide v2.1, 7): side by side on a desk, and on a phone pill tabs that show one column at a time.
 *  `tabs` lists the columns in order with their counts; the BoardColumns go in as children.
 *  On a phone, a card dragged on to another tab moves to that column. */
export function BoardGrid({ tabs, className, children }: { tabs: { id: string; title: string; count: number }[]; className: string; children: React.ReactNode }) {
  const phone = useIsPhone();
  const [picked, setPicked] = useState<string>();
  // Start on the first column with work in it.
  const active = picked && tabs.some(t => t.id === picked) ? picked : (tabs.find(t => t.count > 0) ?? tabs[0])?.id;
  if (!phone || !active) return <div className={className}>{children}</div>;
  return (
    <div>
      <div role="tablist" aria-label="Columns" className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1">
        {tabs.map(t => {
          const on = t.id === active;
          // The other tabs are drop targets with their column's id, so a card can still be dragged on to the next stage.
          const pill = <button type="button" role="tab" aria-selected={on} onClick={() => setPicked(t.id)}
            className="inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold" style={on ? CHIP.on : CHIP.off}>
            {t.title}<span className="text-[12px]" style={NUM}>{t.count}</span>
          </button>;
          return on ? <span key={t.id} className="flex-none">{pill}</span> : <DropZone key={t.id} id={t.id} className="flex-none rounded-full">{pill}</DropZone>;
        })}
      </div>
      <TabsContext.Provider value={{ active }}>{children}</TabsContext.Provider>
    </div>
  );
}

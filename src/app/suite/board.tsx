// The work board pieces (design guide Screen 3), shared by the Housekeeping board and Maintenance's work orders:
// a tinted column that cards can be dropped on, a crisp white card that can be picked up, and a 4 px progress bar.
// A drop is only a shortcut for a button: the screen's onDrop calls the same data function and shows its refusal.
import type React from "react";
import { display } from "../constants";
import { BOARD, INK, SURFACE, type BoardTone } from "../tokens";
import { DragCard, DropZone } from "../ui";
import { NUM } from "./glass";

/** `cardMin` is the smallest a card may be (px): the column fits as many square cards across as that allows. */
export function BoardColumn({ id, title, tone, count, hint, children, cardMin = 150 }: { id: string; title: string; tone: BoardTone; count: number; hint?: string; children: React.ReactNode; cardMin?: number }) {
  const t = BOARD[tone];
  return (
    <DropZone id={id} className="flex min-h-[320px] min-w-0 flex-col rounded-2xl p-2.5 transition-[outline] duration-150" style={{ backgroundColor: t.tint }}>
      <section aria-label={`${title}, ${count}`} className="flex min-h-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-2 px-1.5 pb-2.5 pt-1">
          <h2 className="m-0 text-[12px] font-bold uppercase tracking-[0.06em]" style={{ color: t.ink, fontFamily: display }}>{title}</h2>
          <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-white px-2 text-[12px] font-bold" style={{ color: t.ink, ...NUM }}>{count}</span>
        </header>
        <div className="grid flex-1 auto-rows-min gap-2" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${cardMin}px, 1fr))` }}>
          {count === 0 ? <p className="col-span-full m-0 flex h-20 items-center justify-center rounded-2xl border-2 border-dashed px-3 text-center text-[13px]" style={{ borderColor: "rgba(17, 19, 40, 0.08)", color: INK.caption }}>{hint ?? "Nothing here"}</p> : children}
        </div>
      </section>
    </DropZone>
  );
}

/** A square white card with rounded corners: the project prefers square cards to stretched rectangles. It grows
 *  taller only if its content needs it. Give it three children (who or what, the main facts, then progress and
 *  actions): they spread top, middle and bottom so the square reads full rather than empty. With `drag`, it can be picked up (mouse, touch, or Space and the arrow keys). */
export function BoardCard({ id, label, drag = true, children, ring }: { id: string; label: string; drag?: boolean; children: React.ReactNode; ring?: string }) {
  const cls = "flex aspect-square min-w-0 flex-col justify-between gap-2 rounded-2xl border bg-white p-3 transition-shadow duration-150 hover:shadow-[0_4px_14px_-4px_rgba(17,19,40,0.12)]";
  const style: React.CSSProperties = { borderColor: ring ?? SURFACE.line, boxShadow: ring ? `0 0 0 1px ${ring}` : undefined };
  return drag ? <DragCard id={id} label={label} className={cls} style={style}>{children}</DragCard> : <article aria-label={label} className={cls} style={style}>{children}</article>;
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

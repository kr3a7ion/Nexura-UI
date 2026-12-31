// The design guide's shared pieces (PRD B4, B7): the bento card, status pill, room tile and the reservations tape chart.
// Colours come only from tokens.ts. Every number uses tabular figures; every status shows its word, not colour alone.
import type React from "react";
import { display } from "../constants";
import { BRAND_COLOR, CARD_SHADOW, INK, STATUS, SURFACE, type Status, SHADOW, AMBER, WASH, ON_DARK, GRADIENT, LOGO_STOPS, NOW_LINE } from "../tokens";

export const NUM: React.CSSProperties = { fontVariantNumeric: "tabular-nums" };

/** A white bento card with the guide's 16 px radius and soft shadow. */
export function Bento({ title, icon, actions, children, className = "", label }: { title?: string; icon?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; label?: string }) {
  return <section aria-label={label ?? title} className={`min-w-0 rounded-2xl border bg-white p-5 ${className}`} style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
    {title && <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="m-0 flex items-center gap-2 text-[15px] font-semibold leading-[22px]" style={{ fontFamily: display, color: INK.primary }}>{icon && <span aria-hidden="true" className="flex" style={{ color: BRAND_COLOR.solid }}>{icon}</span>}{title}</h2>
      {actions}
    </div>}
    {children}
  </section>;
}

/** A soft status pill: the status's tint with its own readable text. */
export function StatusPill({ status, label, solid = false }: { status: Status; label?: string; solid?: boolean }) {
  const s = STATUS[status];
  return <span className="inline-flex h-[22px] items-center whitespace-nowrap rounded-full px-2.5 text-[11px] font-semibold leading-[14px] tracking-[0.02em]"
    style={solid ? { backgroundImage: s.bar, color: s.label } : { backgroundColor: s.pill, color: s.ink }}>{label ?? s.name}</span>;
}

/** Initials in a circle, for a guest or a member of staff. */
export function Initials({ text, size = 28, on = "light" }: { text: string; size?: number; on?: "light" | "bar" }) {
  return <span aria-hidden="true" className="inline-flex flex-none items-center justify-center rounded-full font-bold"
    style={{ width: size, height: size, fontSize: size * 0.38, ...(on === "bar" ? { backgroundColor: ON_DARK.badge, color: "inherit", boxShadow: `inset 0 0 0 1px ${ON_DARK.ring}` } : { backgroundColor: STATUS.group.pill, color: STATUS.group.ink, boxShadow: `0 0 0 2px ${SURFACE.card}` }) }}>{text}</span>;
}

/** A 36 px room tile in its status gradient with the room number on it. `flag` adds an amber corner dot for a room that needs a
 *  look beyond its status, such as a long Do not disturb (H6). */
export function RoomTile({ room, status, title, onClick, flag }: { room: string; status: Status; title: string; onClick?: () => void; flag?: string }) {
  const s = STATUS[status];
  const style: React.CSSProperties = { backgroundImage: s.bar, color: s.label, fontFamily: display, boxShadow: `inset 0 0 0 1px ${ON_DARK.ring}`, outlineColor: BRAND_COLOR.solid, ...NUM };
  const cls = "flex h-9 w-full min-w-9 items-center justify-center rounded-lg text-[12px] font-bold";
  const dot = flag ? <span aria-hidden="true" className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: AMBER, boxShadow: `0 0 0 2px ${SURFACE.card}` }} /> : null;
  if (!onClick) return <span role="img" title={title} aria-label={title} className={`relative ${cls}`} style={style}>{room}{dot}</span>;
  return <button type="button" onClick={onClick} title={title} aria-label={title} className={`relative ${cls} transition-transform duration-150 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none`} style={style}>{room}{dot}</button>;
}

export type TapeBar = { id: string; room: string; guest: string; initials: string; sub: string; start: Date; end: Date; status: Status; word: string; onOpen?: () => void };
/** A row of the tape chart. `label` replaces the plain "Room 101 / Deluxe" heading when a screen needs more, such as the room's state. */
export type TapeRow = { room: string; type: string; label?: React.ReactNode };

const DAY = 86_400_000;
/** The grey hatch on nights a room is out of order (guide v2.1, 4, H8). */
export const OUT_OF_ORDER_HATCH = `repeating-linear-gradient(135deg, ${GRADIENT.hatch} 0 2px, transparent 2px 8px)`;
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** The reservations tape chart: rooms down the side, one column per night. A stay runs from the middle of its check-in day
 *  to the middle of its check-out day, as at a hotel desk. Today's column is tinted and a dashed line marks the time now. */
/** Optional parts, used by the Reservation Grid; the Front Office home leaves them out:
 *  - `isFree` + `onFree`: a free night becomes a button that books that room from that night.
 *  - `selectedId`: rings the open booking.  - `maxHeight`: how tall the rows may grow before they scroll.
 *  - `footer`: one summary row under the rooms, such as rooms booked per night.
 *  - `freeLabel`: what a free night's button says to a screen reader, when it does something other than book.
 *  - `blocked`: nights a room can't be sold (out of order), drawn with a grey hatch and never offered as free. */
export function TapeChart({ rows, bars, from, days, today, now, isFree, onFree, selectedId, maxHeight = "372px", footer, labelWidth = 128, freeLabel, blocked }: {
  rows: TapeRow[]; bars: TapeBar[]; from: Date; days: number; today: Date; now: Date;
  isFree?: (room: string, day: Date) => boolean; onFree?: (room: string, day: Date) => void; selectedId?: string; maxHeight?: string;
  footer?: { label: string; cell: (day: Date) => React.ReactNode }; labelWidth?: number;
  freeLabel?: (room: string, day: Date) => string;
  blocked?: (room: string, day: Date) => string | undefined;
}) {
  const start = dayStart(from).getTime(), span = days * DAY;
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - start) / span) * 100));
  const todayIndex = Math.round((dayStart(today).getTime() - start) / DAY);
  const nowPct = pct(dayStart(today).getTime() + (now.getHours() * 60 + now.getMinutes()) * 60_000);
  const cols = Array.from({ length: days }, (_, i) => new Date(start + i * DAY));
  const ROW = 52, LABEL = labelWidth;
  return (
    <div className="overflow-x-auto" style={{ scrollbarWidth: "thin" }}>
      <div className="min-w-[920px]">
        <div className="flex border-b" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.subtle }}>
          <div className="flex flex-none items-end px-4 pb-2 text-[11px] font-semibold" style={{ width: LABEL, color: INK.caption }}>Room</div>
          <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
            {cols.map((d, i) => <div key={i} className="border-l py-2 text-center text-[11px] leading-[14px]" style={{ borderColor: SURFACE.line, backgroundColor: i === todayIndex ? WASH.today : undefined, color: i === todayIndex ? BRAND_COLOR.solid : INK.caption, fontWeight: i === todayIndex ? 700 : 500, ...NUM }}>
              <div>{d.toLocaleDateString("en-GB", { weekday: "short" })}</div><div className="text-[12px]" style={{ color: i === todayIndex ? BRAND_COLOR.solid : INK.primary, fontWeight: 600 }}>{d.getDate()}</div>
            </div>)}
          </div>
        </div>
        <div className="relative overflow-y-auto" style={{ scrollbarWidth: "thin", maxHeight }}>
          {rows.map(row => (
            <div key={row.room} className="flex border-b last:border-b-0" style={{ borderColor: SURFACE.line, height: ROW }}>
              <div className="flex flex-none flex-col justify-center px-4" style={{ width: LABEL }}>
                {row.label ?? <>
                  <span className="text-[13px] font-semibold leading-[18px]" style={{ fontFamily: display, color: INK.primary, ...NUM }}>Room {row.room}</span>
                  <span className="text-[11px] leading-[14px]" style={{ color: INK.caption }}>{row.type}</span>
                </>}
              </div>
              <div className="relative flex-1">
                <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
                  {cols.map((d, i) => {
                    const cell = { borderColor: SURFACE.line, backgroundColor: i === todayIndex ? WASH.todayColumn : undefined };
                    const shut = blocked?.(row.room, d);
                    if (shut) return <div key={i} role="img" aria-label={shut} title={shut} className="border-l" style={{ ...cell, backgroundColor: SURFACE.subtle, backgroundImage: OUT_OF_ORDER_HATCH }} />;
                    return onFree && isFree?.(row.room, d)
                      ? <button key={i} type="button" onClick={() => onFree(row.room, d)} aria-label={freeLabel ? freeLabel(row.room, d) : `Book room ${row.room} from ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
                          className="border-l transition-colors duration-150 hover:!bg-[var(--wash-hover)] motion-reduce:transition-none" style={cell} />
                      : <div key={i} aria-hidden="true" className="border-l" style={cell} />;
                  })}
                </div>
                {bars.filter(b => b.room === row.room && b.end.getTime() > start && b.start.getTime() < start + span).map(b => {
                  const left = pct(b.start.getTime() + DAY / 2), right = pct(b.end.getTime() + DAY / 2), s = STATUS[b.status];
                  // A bar under about two columns wide has room for the initials only; its name and status stay in the tooltip.
                  const columns = ((right - left) / 100) * days, compact = columns < 1.6, roomy = columns >= 2.6;
                  return <button key={b.id} type="button" onClick={b.onOpen} title={`${b.guest}, ${b.sub}. ${b.word}.`} aria-label={`${b.guest}, room ${b.room}, ${b.sub}. ${b.word}.`}
                    className="absolute top-[7px] flex h-[38px] items-center gap-2 overflow-hidden rounded-full pl-1.5 pr-2 text-left transition-[filter] duration-150 hover:brightness-105 motion-reduce:transition-none"
                    style={{ left: `${left}%`, width: `calc(${Math.max(right - left, 100 / days / 2)}% - 4px)`, backgroundImage: s.bar, color: s.label, boxShadow: `${SHADOW.stay}, inset 0 0 0 1px ${ON_DARK.badge}`,
                      outline: selectedId === b.id ? `2px solid ${s.ink}` : undefined, outlineOffset: 2 }}>
                    <Initials text={b.initials} size={26} on="bar" />
                    {!compact && <span className="min-w-0 flex-1 leading-[14px]"><span className="block truncate text-[12px] font-semibold">{b.guest}</span><span className="block truncate text-[11px]">{b.sub}</span></span>}
                    {roomy && <span className="flex-none rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: SURFACE.card, color: s.ink }}>{b.word}</span>}
                  </button>;
                })}
              </div>
            </div>
          ))}
          {todayIndex >= 0 && todayIndex < days && <div aria-hidden="true" className="pointer-events-none absolute bottom-0 top-0" style={{ left: `calc(${LABEL}px + (100% - ${LABEL}px) * ${nowPct / 100})`, borderLeft: `2px dashed ${NOW_LINE}` }} />}
        </div>
        {footer && <div className="flex border-t" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.subtle }}>
          <div className="flex flex-none items-center px-4 py-2 text-[11px] font-semibold" style={{ width: LABEL, color: INK.caption }}>{footer.label}</div>
          <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
            {cols.map((d, i) => <div key={i} className="border-l py-2 text-center" style={{ borderColor: SURFACE.line }}>{footer.cell(d)}</div>)}
          </div>
        </div>}
      </div>
    </div>
  );
}

/** The occupancy ring: rooms sold of rooms to sell, drawn in the brand gradient. */
export function Ring({ value, total, size = 76 }: { value: number; total: number; size?: number }) {
  const r = 30, c = 2 * Math.PI * r, part = total ? Math.min(1, value / total) : 0;
  return <svg viewBox="0 0 76 76" width={size} height={size} role="img" aria-label={`${value} of ${total} rooms sold`}>
    <defs><linearGradient id="nx-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={LOGO_STOPS.from} /><stop offset="1" stopColor={BRAND_COLOR.violet} /></linearGradient></defs>
    <circle cx="38" cy="38" r={r} fill="none" stroke={SURFACE.line} strokeWidth="9" />
    <circle cx="38" cy="38" r={r} fill="none" stroke="url(#nx-ring)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${c * part} ${c}`} transform="rotate(-90 38 38)" />
  </svg>;
}

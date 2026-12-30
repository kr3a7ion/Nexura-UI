// The shared inner-screen layouts of PRD F1, built once so every department's screens look and behave the same.
// List: FilterBar + DataTable (rows open a Drawer). Detail: DetailLayout + DetailCard. Form: FormCard groups + FormFooter.
// Calendar: CalendarToolbar, DayHead, Legend and, on a phone, AgendaHead (one night at a time). The Board layout is
// suite/board.tsx.
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { display } from "../constants";
import { BRAND_COLOR, CARD_SHADOW, CHIP, INK, MAIN_FILL, STATUS, SURFACE, TONE } from "../tokens";
import { useIsPhone, useShortcuts } from "../ui";
import { NUM } from "./glass";

// ─── List ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Search box plus status chips that show their counts. Leave out `onQuery` for chips alone. */
export function FilterBar<T extends string>({
  query,
  onQuery,
  placeholder,
  chips,
  chip,
  onChip,
  children,
}: {
  query?: string;
  onQuery?: (q: string) => void;
  placeholder?: string;
  chips?: { id: T; label: string; count?: number }[];
  chip?: T;
  onChip?: (id: T) => void;
  children?: React.ReactNode;
}) {
  // "/" focuses the list's search, as on every List screen (PRD B3).
  const searchRef = useRef<HTMLInputElement>(null);
  useShortcuts(onQuery ? { "/": () => searchRef.current?.focus() } : {});
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2.5">
      {onQuery && <label className="relative flex h-10 w-full min-w-0 items-center sm:w-[280px]">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5"
          style={{ color: INK.caption }}
        />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-10 w-full rounded-full border bg-white pl-10 pr-4 text-[13px] outline-none focus:shadow-[0_0_0_3px_rgba(45,91,255,0.18)]"
          style={{ borderColor: SURFACE.line, color: INK.primary }}
        />
      </label>}
      {chips &&
        chips.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={chip === c.id}
            onClick={() => onChip?.(c.id)}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold"
            style={chip === c.id ? CHIP.on : CHIP.off}
          >
            {c.label}
            {c.count !== undefined && (
              <span className="text-[12px]" style={NUM}>
                {c.count}
              </span>
            )}
          </button>
        ))}
      {children && (
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {children}
        </div>
      )}
    </div>
  );
}

export type Column<T> = {
  label: string;
  cell: (row: T) => React.ReactNode;
  align?: "right";
  width?: string;
  /** hide on the phone card */ phoneHide?: boolean;
};

/** The List layout's table (guide Screen 5): sticky header, 52 px rows, right-aligned tabular amounts, pages above 50 rows.
 *  On a phone each row becomes a card. Rows open their record through `onRow` (usually a Drawer). */
export function DataTable<T>({
  rows,
  rowKey,
  rowLabel,
  columns,
  onRow,
  empty,
  pageSize = 50,
}: {
  rows: T[];
  rowKey: (r: T) => string;
  rowLabel: (r: T) => string;
  columns: Column<T>[];
  onRow?: (r: T) => void;
  empty: { title: string; body: string; action?: React.ReactNode };
  pageSize?: number;
}) {
  const phone = useIsPhone();
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const at = Math.min(page, pages - 1);
  const shown = rows.slice(at * pageSize, (at + 1) * pageSize);
  const shell = "overflow-hidden rounded-2xl border bg-white";
  if (!rows.length)
    return (
      <div
        className={`${shell} px-6 py-10 text-center`}
        style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
      >
        <p
          className="m-0 text-[15px] font-semibold"
          style={{ color: INK.primary }}
        >
          {empty.title}
        </p>
        <p
          className="m-0 mx-auto mt-1 max-w-md text-[13px]"
          style={{ color: INK.secondary }}
        >
          {empty.body}
        </p>
        {empty.action && (
          <div className="mt-4 flex justify-center">{empty.action}</div>
        )}
      </div>
    );
  const pager = pages > 1 && (
    <div
      className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]"
      style={{ borderTop: `1px solid ${SURFACE.line}`, color: INK.secondary }}
    >
      <span style={NUM}>
        {at * pageSize + 1}–{Math.min(rows.length, (at + 1) * pageSize)} of{" "}
        {rows.length}
      </span>
      <span className="flex gap-2">
        <button
          type="button"
          disabled={at === 0}
          onClick={() => setPage(at - 1)}
          className="h-8 rounded-lg border px-3 disabled:opacity-40"
          style={{ borderColor: SURFACE.line }}
        >
          Previous
        </button>
        <button
          type="button"
          disabled={at >= pages - 1}
          onClick={() => setPage(at + 1)}
          className="h-8 rounded-lg border px-3 disabled:opacity-40"
          style={{ borderColor: SURFACE.line }}
        >
          Next
        </button>
      </span>
    </div>
  );
  if (phone) {
    // The card title is the first column a phone shows, so a desk-only column (phoneHide) can lead the table.
    const [first, ...rest] = columns.filter((c) => !c.phoneHide);
    return (
      <div>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {shown.map((r) => {
            const body = (
              <>
                <div className="text-[15px]" style={{ color: INK.primary }}>
                  {first.cell(r)}
                </div>
                <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                  {rest
                    .filter((c) => !c.phoneHide && c.label)
                    .map((c) => (
                      <div key={c.label} className="contents">
                        <dt style={{ color: INK.caption }}>{c.label}</dt>
                        <dd
                          className="m-0 min-w-0 break-words"
                          style={{ color: INK.primary }}
                        >
                          {c.cell(r)}
                        </dd>
                      </div>
                    ))}
                </dl>
              </>
            );
            return (
              <li key={rowKey(r)}>
                {onRow ? (
                  <button
                    type="button"
                    aria-label={rowLabel(r)}
                    onClick={() => onRow(r)}
                    className="block w-full rounded-2xl border bg-white p-4 text-left"
                    style={{ borderColor: SURFACE.line }}
                  >
                    {body}
                  </button>
                ) : (
                  <div
                    className="rounded-2xl border bg-white p-4"
                    style={{ borderColor: SURFACE.line }}
                  >
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {pager && (
          <div
            className="mt-2.5 overflow-hidden rounded-2xl border bg-white"
            style={{ borderColor: SURFACE.line }}
          >
            {pager}
          </div>
        )}
      </div>
    );
  }
  return (
    <div
      className={shell}
      style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead
            className="sticky top-0 z-[1]"
            style={{ backgroundColor: SURFACE.subtle }}
          >
            <tr>
              {columns.map((c) => (
                <th
                  key={c.label}
                  scope="col"
                  className={`h-10 px-4 text-[12px] font-semibold ${c.align === "right" ? "text-right" : "text-left"}`}
                  style={{ color: INK.secondary, width: c.width }}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr
                key={rowKey(r)}
                aria-label={rowLabel(r)}
                tabIndex={onRow ? 0 : undefined}
                onClick={onRow ? () => onRow(r) : undefined}
                onKeyDown={
                  onRow
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onRow(r);
                        }
                      }
                    : undefined
                }
                className={`h-[52px] outline-none ${onRow ? "cursor-pointer hover:bg-[#F7F8FC] focus-visible:bg-[#EFF4FF]" : ""}`}
                style={{ borderTop: `1px solid ${SURFACE.line}` }}
              >
                {columns.map((c) => (
                  <td
                    key={c.label}
                    className={`px-4 py-2 text-[13px] ${c.align === "right" ? "text-right" : ""}`}
                    style={{
                      color: INK.primary,
                      ...(c.align === "right" ? NUM : {}),
                    }}
                  >
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pager}
    </div>
  );
}

// ─── Detail ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export type DetailItem = { key: string; title: string; initials: string; sub?: string; vip?: boolean; right?: React.ReactNode };

/** The Detail layout (guide Screen 2, as In-house guests): a 340 px list card on the left, the chosen record's cards on
 *  the right. On a phone the list fills the screen; a tapped record opens full width with a back link (`backLabel`). */
export function DetailLayout<T extends string>({
  label, items, selected, onSelect, query, onQuery, placeholder, chips, chip, onChip, total, empty, backLabel, children,
}: {
  label: string;
  items: DetailItem[];
  selected?: string;
  onSelect: (key: string) => void;
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  chips?: { id: T; label: string; count?: number }[];
  chip?: T;
  onChip?: (id: T) => void;
  /** how many records there are before filtering, for the "4 of 9" line */ total: number;
  empty: string;
  backLabel: string;
  children: React.ReactNode;
}) {
  const phone = useIsPhone();
  const [phoneOpen, setPhoneOpen] = useState(false);
  const pick = (k: string) => { onSelect(k); setPhoneOpen(true); };
  if (phone && phoneOpen && selected) return (
    <div>
      <button type="button" onClick={() => setPhoneOpen(false)} className="mb-3 inline-flex h-10 items-center gap-1 text-[14px] font-semibold" style={{ color: BRAND_COLOR.solid }}>
        <ChevronLeft size={16} />{backLabel}
      </button>
      <div className="space-y-5">{children}</div>
    </div>
  );
  const list = (
    <section aria-label={label} className="rounded-2xl border bg-white p-3 lg:sticky lg:top-0" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
      <label className="relative mb-2 block">
        <Search size={14} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: INK.caption }} />
        <input value={query} onChange={e => onQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder}
          className="h-10 w-full rounded-[10px] border pl-9 pr-3 text-[13px] outline-none focus:shadow-[0_0_0_3px_rgba(45,91,255,0.18)]" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.subtle, color: INK.primary }} />
      </label>
      {chips && <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Show">
        {chips.map(c => <button key={c.id} type="button" onClick={() => onChip?.(c.id)} aria-pressed={chip === c.id} className="h-8 rounded-full px-3 text-[12px] font-semibold"
          style={chip === c.id ? { backgroundImage: BRAND_COLOR.gradient, color: "#FFFFFF" } : { backgroundColor: SURFACE.subtle, color: INK.secondary }}>
          {c.label}{c.count !== undefined && <span className="ml-1 opacity-80" style={NUM}>{c.count}</span>}</button>)}
      </div>}
      <p className="m-0 mb-1.5 px-1 text-[12px]" style={{ color: INK.caption, ...NUM }}>{items.length} of {total}</p>
      {items.length === 0 && <p className="m-0 px-1 py-6 text-center text-[13px]" style={{ color: INK.secondary }}>{empty}</p>}
      <div className="space-y-1.5 overflow-y-auto pr-0.5 lg:max-h-[calc(100vh-300px)]" style={{ scrollbarWidth: "thin" }}>
        {items.map(it => {
          const on = it.key === selected && !phone;
          return (
            <button key={it.key} type="button" onClick={() => pick(it.key)} aria-current={on ? "true" : undefined}
              className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-shadow duration-150 motion-reduce:transition-none"
              style={on ? { backgroundImage: BRAND_COLOR.gradient, color: "#FFFFFF", boxShadow: BRAND_COLOR.shadow } : { border: `1px solid ${SURFACE.line}`, color: INK.primary }}>
              <span aria-hidden="true" className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-[12px] font-bold" style={on ? { backgroundColor: "rgba(255, 255, 255, 0.25)" } : { backgroundColor: STATUS.group.pill, color: STATUS.group.ink }}>{it.initials}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5"><span className="truncate text-[13px] font-semibold">{it.title}</span>
                  {it.vip && <span className="rounded-full px-1.5 text-[10px] font-bold" style={on ? { backgroundColor: "rgba(255, 255, 255, 0.25)" } : { backgroundColor: STATUS.vip.pill, color: STATUS.vip.ink }}>VIP</span>}</span>
                {it.sub && <span className="block truncate text-[12px]" style={{ color: on ? "rgba(255, 255, 255, 0.9)" : INK.caption, ...NUM }}>{it.sub}</span>}
              </span>
              {it.right !== undefined && <span className="flex-none text-[12px] font-semibold" style={{ color: on ? "#FFFFFF" : undefined, ...NUM }}>{it.right}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
      {list}
      {!phone && <div className="min-w-0 space-y-5">{selected ? children : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Pick one on the left.</p>}</div>}
    </div>
  );
}

/** A white card on the right of the Detail layout, with an optional heading, icon and actions. */
export function DetailCard({ title, icon, actions, children, label }: { title?: string; icon?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; label?: string }) {
  return (
    <section aria-label={label ?? title} className="min-w-0 rounded-2xl border bg-white p-5" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
      {(title || actions) && <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {title && <h2 className="m-0 flex items-center gap-2 text-[15px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{icon && <span aria-hidden="true" style={{ color: BRAND_COLOR.solid }}>{icon}</span>}{title}</h2>}
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>}
      {children}
    </section>
  );
}

// ─── Drawer ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The 440 px panel from the right (guide Screen 4): a record's detail, or a short form. Esc and the backdrop close it. */
export function Drawer({
  title,
  eyebrow,
  onClose,
  children,
  footer,
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const f = requestAnimationFrame(() => setShown(true));
    panel.current?.focus();
    return () => cancelAnimationFrame(f);
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      // A dialog opened from this drawer takes Esc first; the drawer stays open behind it.
      if (e.key === "Escape" && document.querySelectorAll('[role="dialog"][aria-modal="true"]').length < 2) onClose();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-40 transition-opacity duration-200 motion-reduce:transition-none"
        style={{
          backgroundColor: "rgba(17, 19, 40, 0.3)",
          opacity: shown ? 1 : 0,
        }}
      />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] flex-col bg-white outline-none transition-transform duration-200 ease-out motion-reduce:transition-none"
        style={{
          borderTopLeftRadius: 20,
          borderBottomLeftRadius: 20,
          boxShadow: "-12px 0 40px -8px rgba(17, 19, 40, 0.25)",
          transform: shown ? "translateX(0)" : "translateX(24px)",
        }}
      >
        <div
          className="flex items-start justify-between gap-3 px-6 pb-4 pt-5"
          style={{ borderBottom: `1px solid ${SURFACE.line}` }}
        >
          <div className="min-w-0">
            {eyebrow && (
              <p
                className="m-0 text-[12px] font-semibold"
                style={{ color: STATUS.checkedIn.ink }}
              >
                {eyebrow}
              </p>
            )}
            <h2
              className="m-0 mt-0.5 text-[18px] font-bold"
              style={{ color: INK.primary, fontFamily: display }}
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 flex-none items-center justify-center rounded-lg hover:bg-slate-100"
            style={{ color: INK.secondary }}
          >
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>
        {footer && (
          <div
            className="flex flex-wrap gap-2 px-6 py-4"
            style={{ borderTop: `1px solid ${SURFACE.line}` }}
          >
            {footer}
          </div>
        )}
      </div>
    </>
  );
}

/** Label and value rows inside a drawer or card. */
export function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="m-0">
      {rows.map(([k, v], i) => (
        <div
          key={`${i}-${k}`}
          className="flex justify-between gap-4 border-b py-2.5 last:border-b-0"
          style={{ borderColor: SURFACE.line }}
        >
          <dt className="text-[13px]" style={{ color: INK.secondary }}>
            {k}
          </dt>
          <dd
            className="m-0 min-w-0 text-right text-[13px] font-medium"
            style={{ color: INK.primary }}
          >
            {v}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// ─── Buttons: one set for the whole app, in suite/kit.tsx.
export { MainButton, PlainButton } from "./kit";

// ─── Form ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A titled group of fields in the Form layout. */
export function FormCard({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className="rounded-2xl border bg-white p-5"
      style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
      aria-label={title}
    >
      <h2
        className="m-0 text-[15px] font-bold"
        style={{ color: INK.primary, fontFamily: display }}
      >
        {title}
      </h2>
      {sub && (
        <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.secondary }}>
          {sub}
        </p>
      )}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

/** The Form layout's footer: stays in view at the bottom of the form with the total (where there is one) and the main button. */
export function FormFooter({ summary, children }: { summary?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-1 mt-5 flex flex-wrap items-center gap-3 rounded-2xl border bg-white px-5 py-3.5"
      style={{ borderColor: SURFACE.line, boxShadow: "0 -8px 24px -12px rgba(17, 19, 40, 0.18)" }}>
      {summary && <div className="min-w-0 flex-1 text-[13px]" style={{ color: INK.secondary }}>{summary}</div>}
      <div className="ml-auto flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

// ─── Calendar ───────────────────────────────────────────────────────────────────────────────────────────────────────
// One column per night (PRD F1 layout 5): the tape chart's grid reused for reservations, rates and availability.

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
export const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;
/** "2026-06-24" in the hotel's own time. Not toISOString(), which is UTC and gives the day before east of Greenwich. */
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** "24 Jun", the short date used in calendar ranges. */
export const shortDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** How full a night is, in the status colours: green plenty, amber low, orange nearly gone, red none left. */
export function freeTone(free: number, total: number) {
  if (free <= 0 || total === 0) return { ink: TONE.danger.ink, fill: "#DC2626", label: "Sold out" };
  if (free <= 2) return { ink: STATUS.dirty.ink, fill: "#FF6B35", label: "Nearly full" };
  if (free <= 4) return { ink: TONE.warning.ink, fill: "#F59E0B", label: "Few left" };
  return { ink: STATUS.ready.ink, fill: "#00C9A7", label: "Free" };
}

const navBtn = "flex h-9 w-9 items-center justify-center rounded-full border bg-white disabled:opacity-40";

/** Earlier / Today / Later with the range in words; the screen's own filters go on the right. */
export function CalendarToolbar({
  range,
  onPrev,
  onNext,
  onToday,
  atToday,
  prevDisabled,
  children,
}: {
  range: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  atToday?: boolean;
  prevDisabled?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 px-5 py-4" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label="Earlier nights" onClick={onPrev} disabled={prevDisabled} className={navBtn} style={{ borderColor: SURFACE.line, color: INK.secondary }}>
          <ChevronLeft size={16} />
        </button>
        <button type="button" onClick={onToday} aria-pressed={atToday} className="h-9 rounded-full border px-3.5 text-[13px] font-semibold" style={atToday ? CHIP.on : CHIP.off}>
          Today
        </button>
        <button type="button" aria-label="Later nights" onClick={onNext} className={navBtn} style={{ borderColor: SURFACE.line, color: INK.secondary }}>
          <ChevronRight size={16} />
        </button>
      </div>
      <span className="text-[14px] font-semibold" style={{ color: INK.primary, ...NUM }}>{range}</span>
      {children && <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** A small choice of two to four options, e.g. 7 or 14 nights. */
export function Segment<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full p-0.5" style={{ backgroundColor: TONE.neutral.bg }}>
      {options.map((o) => (
        <button key={String(o.id)} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className="h-8 rounded-full px-3 text-[13px] font-semibold"
          style={value === o.id ? { backgroundColor: "#FFFFFF", color: INK.primary, boxShadow: "0 1px 3px rgba(17,19,40,0.12)" } : { color: INK.secondary }}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A night's column head: weekday and date, the month on the first column and on the 1st. Today is in the brand colour. */
export function DayHead({ day, today, first }: { day: Date; today: Date; first?: boolean }) {
  const now = sameDay(day, today);
  return (
    <div className="flex h-14 flex-col items-center justify-center leading-tight" aria-current={now ? "date" : undefined}>
      <span className="text-[11px] font-semibold uppercase tracking-[0.04em]" style={{ color: now ? BRAND_COLOR.solid : INK.caption }}>
        {now ? "Today" : day.toLocaleDateString("en-GB", { weekday: "short" })}
      </span>
      <span className="text-[16px] font-bold" style={{ color: now ? BRAND_COLOR.solid : INK.primary, ...NUM }}>{day.getDate()}</span>
      {(first || day.getDate() === 1) && <span className="text-[11px]" style={{ color: INK.caption }}>{day.toLocaleDateString("en-GB", { month: "short" })}</span>}
    </div>
  );
}

/** The background of a night's column: today tinted, weekends a shade darker than weekdays. */
export const dayTint = (day: Date, today: Date) => (sameDay(day, today) ? "rgba(45, 91, 255, 0.06)" : isWeekend(day) ? SURFACE.subtle : undefined);

/** The colour key under a calendar. `note` is a short how-to on the right. */
export function Legend({ items, note }: { items: { label: string; swatch: React.CSSProperties }[]; note?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 text-[12px]" style={{ borderTop: `1px solid ${SURFACE.line}`, color: INK.secondary }}>
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-4 rounded-full" style={i.swatch} />{i.label}
        </span>
      ))}
      {note && <span className="ml-auto" style={{ color: INK.caption }}>{note}</span>}
    </div>
  );
}

/** On a phone a calendar becomes a list for one night (guide v2.1, 7): ‹ Today › above the night's rows. */
/** `todayWord` names the current day: "Tonight" for nights of a stay, "Today" for a roster. */
export function AgendaHead({ day, today, onPrev, onNext, onToday, prevDisabled, todayWord = "Tonight" }: { day: Date; today: Date; onPrev: () => void; onNext: () => void; onToday: () => void; prevDisabled?: boolean; todayWord?: string }) {
  const now = sameDay(day, today);
  return (
    <div className="flex items-center justify-between gap-2 px-4 py-3" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
      <button type="button" aria-label="Night before" onClick={onPrev} disabled={prevDisabled} className={navBtn} style={{ borderColor: SURFACE.line, color: INK.secondary }}><ChevronLeft size={16} /></button>
      <div className="text-center">
        <p className="m-0 text-[15px] font-bold" style={{ color: now ? BRAND_COLOR.solid : INK.primary, fontFamily: display }}>
          {now ? todayWord : day.toLocaleDateString("en-GB", { weekday: "long" })}
        </p>
        <button type="button" onClick={onToday} disabled={now} className="text-[12px] font-medium disabled:cursor-default" style={{ color: now ? INK.caption : BRAND_COLOR.solid }}>
          {now ? shortDate(day) : `${shortDate(day)} · back to today`}
        </button>
      </div>
      <button type="button" aria-label="Night after" onClick={onNext} className={navBtn} style={{ borderColor: SURFACE.line, color: INK.secondary }}><ChevronRight size={16} /></button>
    </div>
  );
}

/** A thin bar showing how many rooms are free out of the total. */
export function FreeBar({ free, total }: { free: number; total: number }) {
  const t = freeTone(free, total);
  const pct = total ? Math.round((Math.max(0, free) / total) * 100) : 0;
  return (
    <div className="h-1 overflow-hidden rounded-full" style={{ backgroundColor: SURFACE.line }} aria-hidden="true">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: t.fill }} />
    </div>
  );
}

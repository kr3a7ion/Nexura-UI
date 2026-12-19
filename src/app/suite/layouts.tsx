// The shared inner-screen layouts of PRD F1, built once so every department's screens look and behave the same.
// List: FilterBar + DataTable (rows open a Drawer). Form: FormCard groups + FormFooter. The Detail layout is ui.tsx's
// SplitView, and the Board layout is suite/board.tsx.
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { display } from "../constants";
import { CARD_SHADOW, CHIP, INK, MAIN_FILL, STATUS, SURFACE } from "../tokens";
import { useIsPhone } from "../ui";
import { NUM } from "./glass";

// ─── List ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Search box plus status chips that show their counts. */
export function FilterBar<T extends string>({
  query,
  onQuery,
  placeholder,
  chips,
  chip,
  onChip,
  children,
}: {
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  chips?: { id: T; label: string; count?: number }[];
  chip?: T;
  onChip?: (id: T) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2.5">
      <label className="relative flex h-10 w-full min-w-0 items-center sm:w-[280px]">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5"
          style={{ color: INK.caption }}
        />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-10 w-full rounded-full border bg-white pl-10 pr-4 text-[13px] outline-none focus:shadow-[0_0_0_3px_rgba(45,91,255,0.18)]"
          style={{ borderColor: SURFACE.line, color: INK.primary }}
        />
      </label>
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
    const [first, ...rest] = columns;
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
      if (e.key === "Escape") onClose();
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
      {rows.map(([k, v]) => (
        <div
          key={k}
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

// The Settings layout (PRD F, guide v2.1 5.3) as one shell: section links on the left, a card per section, and a save bar
// that floats at the bottom only while something is changed. Department Setup and the hotel's own settings both use it.
import { Lock } from "lucide-react";
import { display } from "../constants";
import { CARD_SHADOW, INK, SURFACE, TONE, SHADOW } from "../tokens";
import { NUM } from "./glass";
import { MainButton, PlainButton } from "./layouts";

export type SettingsSection = {
  title: string;
  sub?: string;
  body: React.ReactNode;
};

export function SettingsShell({
  title,
  sub,
  actions,
  lockedNote,
  sections,
  changed,
  err,
  onDiscard,
  onSave,
  saveLabel = "Save changes",
}: {
  title: string;
  sub?: string;
  actions?: React.ReactNode;
  /** Shown when the person can read but not change these settings. */
  lockedNote?: string;
  sections: SettingsSection[];
  /** How many settings differ from what is saved; the save bar shows while this is above 0. */
  changed: number;
  err?: string | null;
  onDiscard: () => void;
  onSave: () => void;
  saveLabel?: string;
}) {
  const id = (t: string) =>
    `set-${t.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="pb-24">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1
            className="m-0 text-[22px] font-bold leading-tight"
            style={{ color: INK.primary, fontFamily: display }}
          >
            {title}
          </h1>
          {sub && (
            <p
              className="m-0 mt-1 text-[14px]"
              style={{ color: INK.secondary }}
            >
              {sub}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
      {lockedNote && (
        <p
          className="m-0 mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-[13px]"
          style={{ backgroundColor: TONE.neutral.bg, color: TONE.neutral.ink }}
        >
          <Lock size={15} aria-hidden="true" />
          {lockedNote}
        </p>
      )}
      <div
        className={`grid gap-5 ${sections.length > 1 ? "lg:grid-cols-[200px_minmax(0,1fr)]" : ""}`}
      >
        {sections.length > 1 && (
          <nav aria-label="Sections" className="hidden lg:block">
            <ul className="sticky top-4 m-0 list-none space-y-0.5 p-0">
              {sections.map((s) => (
                <li key={s.title}>
                  <a
                    href={`#${id(s.title)}`}
                    className="block rounded-[10px] px-3 py-2 text-[13px] font-medium hover:bg-white"
                    style={{ color: INK.secondary }}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="min-w-0 space-y-4">
          {sections.map((sec) => (
            <section
              key={sec.title}
              id={id(sec.title)}
              aria-label={sec.title}
              className="scroll-mt-4 rounded-2xl border bg-white p-5"
              style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
            >
              <h2
                className="m-0 text-[15px] font-bold"
                style={{ color: INK.primary, fontFamily: display }}
              >
                {sec.title}
              </h2>
              {sec.sub && (
                <p
                  className="m-0 mt-0.5 text-[13px]"
                  style={{ color: INK.secondary }}
                >
                  {sec.sub}
                </p>
              )}
              <div className="mt-3">{sec.body}</div>
            </section>
          ))}
        </div>
      </div>
      {changed > 0 && (
        <div
          role="region"
          aria-label="Unsaved changes"
          className="fixed bottom-4 left-1/2 z-30 flex w-[min(680px,calc(100vw-32px))] -translate-x-1/2 flex-wrap items-center gap-3 rounded-2xl border bg-white px-5 py-3 lg:left-[calc(50%+120px)]"
          style={{
            borderColor: SURFACE.line,
            boxShadow: SHADOW.bar,
          }}
        >
          <span
            className="min-w-0 flex-1 text-[13px]"
            style={{ color: err ? TONE.danger.ink : INK.secondary }}
            role={err ? "alert" : undefined}
          >
            {err ?? (
              <>
                <b style={{ color: INK.primary, ...NUM }}>{changed}</b> unsaved
                change{changed === 1 ? "" : "s"}
              </>
            )}
          </span>
          <PlainButton onClick={onDiscard}>Discard</PlainButton>
          <MainButton onClick={onSave}>{saveLabel}</MainButton>
        </div>
      )}
    </div>
  );
}

/** One setting: its label and hint on the left, its control on the right (or below, for wide controls). */
/** `small` is for a switch or a short value: it stays beside the label, even on a phone. */
export function SettingRow({
  id,
  label,
  hint,
  dirty,
  stacked,
  small,
  children,
}: {
  id?: string;
  label: string;
  hint?: string;
  dirty?: boolean;
  stacked?: boolean;
  small?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`flex gap-x-6 gap-y-2 border-t py-3 first:border-t-0 ${stacked ? "flex-col" : small ? "items-center justify-between" : "flex-wrap items-center justify-between"}`}
      style={{ borderColor: SURFACE.line }}
    >
      <div className={`min-w-0 max-w-[460px] ${small ? "flex-1" : ""}`}>
        <label
          htmlFor={id}
          className="block text-[14px] font-semibold"
          style={{ color: INK.primary }}
        >
          {label}
          {dirty && (
            <span
              className="ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: TONE.info.bg, color: TONE.info.ink }}
            >
              Changed
            </span>
          )}
        </label>
        {hint && (
          <p className="m-0 mt-0.5 text-[12px]" style={{ color: INK.caption }}>
            {hint}
          </p>
        )}
      </div>
      <div className={stacked ? "w-full max-w-[460px]" : small ? "shrink-0" : "flex w-full justify-end sm:w-[280px]"}>{children}</div>
    </div>
  );
}

/** An on/off switch with its own accessible name. */
export function Switch({
  id,
  label,
  on,
  disabled,
  onChange,
}: {
  id?: string;
  label: string;
  on: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="relative h-6 w-11 shrink-0 rounded-full transition-colors duration-150 disabled:opacity-60 motion-reduce:transition-none"
      style={{ backgroundColor: on ? TONE.info.ink : SURFACE.lineStrong }}
    >
      <span
        className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all duration-150 motion-reduce:transition-none"
        style={{ left: on ? "calc(100% - 1.25rem - 2px)" : 2 }}
      />
    </button>
  );
}

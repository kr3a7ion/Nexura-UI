// A department's Setup (guide v2.1, 5.3), one screen for every department that runs shifts: the Settings layout,
// a card per section, and a save bar that floats at the bottom once anything is changed. Everything is saved at once.
// People who cannot change the setup see the same page with the fields locked.
import { useMemo, useState } from "react";
import { ArrowRight, Lock } from "lucide-react";
import type { AddToast, Screen } from "../../constants";
import { display } from "../../constants";
import { PageHeader } from "../../UIKit";
import { controlClass, controlStyle } from "../../ui";
import { CARD_SHADOW, INK, STATUS, SURFACE, TONE, SHADOW } from "../../tokens";
import { NUM } from "../glass";
import { MainButton, PlainButton } from "../layouts";
import { useNav } from "../opens";
import { priceFields, priceLine, type PriceFields } from "../../mock/priceLines";
import { teamOf, type TeamDept } from "../../mock/teams";
import {
  canSetUpTeam,
  saveSetup,
  sectionsFor,
  valuesFor,
  type Setting,
  type Value,
} from "../../mock/deptSetup";

/** A locked field reads as plain text on a grey well, not as a box to type in. */
const LOCKED = { backgroundColor: SURFACE.subtle, borderColor: SURFACE.line, color: INK.secondary };
const same = (a: Value, b: Value) => JSON.stringify(a) === JSON.stringify(b);

/** One setting's control. `locked` shows the value without letting it change. */
function Control({
  s,
  v,
  locked,
  onChange,
  onLink,
}: {
  s: Setting;
  v: Value;
  locked: boolean;
  onChange: (v: Value) => void;
  onLink: () => void;
}) {
  const id = `setup-${s.key}`;
  if (s.kind === "link")
    return (
      <PlainButton onClick={onLink}>
        {s.linkLabel}
        <ArrowRight size={14} aria-hidden="true" />
      </PlainButton>
    );
  if (s.kind === "toggle")
    return (
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={!!v}
        aria-label={s.label}
        disabled={locked}
        onClick={() => onChange(!v)}
        className="relative h-6 w-11 flex-none rounded-full transition-colors duration-150 disabled:opacity-60"
        style={{
          backgroundColor: v ? STATUS.checkedIn.ink : TONE.neutral.line,
        }}
      >
        <span
          className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all duration-150"
          style={{
            left: v ? 22 : 2,
            boxShadow: SHADOW.small,
          }}
        />
      </button>
    );
  if (s.kind === "list" && s.prices) {
    const rows = (v as string[]).map(priceFields), p = s.prices;
    const put = (i: number, f: Partial<PriceFields>) => onChange(rows.map((r, j) => priceLine(j === i ? { ...r, ...f } : r)));
    const box = { height: 38, ...(locked ? LOCKED : {}) };
    return (
      <div className="w-full">
        <ul className="m-0 list-none space-y-3 p-0 sm:space-y-1.5">
          {rows.map((r, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <input aria-label={`${p.name} ${i + 1}`} value={r.name} disabled={locked} placeholder={p.name} onChange={e => put(i, { name: e.target.value })}
                className={`${controlClass} !w-full sm:!w-auto sm:flex-1`} style={{ ...controlStyle(!r.name.trim()), ...box }} />
              <input aria-label={`${p.price}, ${r.name || `row ${i + 1}`}`} value={r.price && Number(r.price).toLocaleString("en-NG")} disabled={locked} inputMode="numeric" placeholder={p.price}
                onChange={e => put(i, { price: e.target.value.replace(/\D/g, "") })} className={`${controlClass} !w-28`} style={{ ...controlStyle(!r.price), ...box, textAlign: "right", ...NUM }} />
              {p.nightly && <select aria-label={`How ${r.name || `row ${i + 1}`} is charged`} value={r.nightly ? "night" : "once"} disabled={locked} onChange={e => put(i, { nightly: e.target.value === "night" })}
                className={`${controlClass} !w-40`} style={{ ...controlStyle(), ...box }}><option value="once">Once a stay</option><option value="night">Every night</option></select>}
              {!locked && <button type="button" aria-label={`Remove ${r.name || `row ${i + 1}`}`} onClick={() => onChange((v as string[]).filter((_, j) => j !== i))}
                className="min-h-9 flex-none px-1 text-[12px] font-semibold" style={{ color: STATUS.vip.ink }}>Remove</button>}
            </li>
          ))}
        </ul>
        {!locked && <button type="button" onClick={() => onChange([...(v as string[]), priceLine({ name: "", price: "", nightly: false })])}
          className="mt-2 min-h-9 text-[13px] font-semibold" style={{ color: STATUS.checkedIn.ink }}>Add {p.name === "Airport" || p.name === "Extra" ? "an" : "a"} {p.name.toLowerCase()}</button>}
      </div>
    );
  }
  if (s.kind === "list") {
    const lines = v as string[];
    return (
      <ol className="m-0 w-full list-none space-y-1.5 p-0">
        {lines.map((line, i) => (
          <li key={i} className="flex items-center gap-2">
            <span
              className="w-6 flex-none text-right text-[12px]"
              style={{ color: INK.caption, ...NUM }}
            >
              {i + 1}
            </span>
            <input
              aria-label={`${s.label}, line ${i + 1}`}
              value={line}
              disabled={locked}
              onChange={(e) =>
                onChange(lines.map((x, j) => (j === i ? e.target.value : x)))
              }
              className={controlClass}
              style={{ ...controlStyle(!line.trim()), height: 38, ...(locked ? LOCKED : {}) }}
            />
            {!s.lines && !locked && lines.length > 1 && (
              <button
                type="button"
                aria-label={`Remove line ${i + 1}`}
                onClick={() => onChange(lines.filter((_, j) => j !== i))}
                className="flex-none px-1 text-[12px] font-semibold"
                style={{ color: STATUS.vip.ink }}
              >
                Remove
              </button>
            )}
          </li>
        ))}
        {!s.lines && !locked && (
          <li>
            <button
              type="button"
              onClick={() => onChange([...lines, ""])}
              className="ml-8 text-[13px] font-semibold"
              style={{ color: STATUS.checkedIn.ink }}
            >
              Add a line
            </button>
          </li>
        )}
      </ol>
    );
  }
  return (
    <span className="flex items-center gap-2">
      <input
        id={id}
        disabled={locked}
        inputMode={s.kind === "number" ? "numeric" : undefined}
        placeholder={s.kind === "time" ? "14:00" : undefined}
        value={String(v)}
        onChange={(e) =>
          onChange(
            s.kind === "number"
              ? e.target.value.trim() === ""
                ? NaN
                : Number(e.target.value.replace(/[,\s]/g, ""))
              : e.target.value,
          )
        }
        className={controlClass}
        style={{
          ...controlStyle(),
          ...(locked ? LOCKED : {}),
          width: s.kind === "time" ? 96 : 112,
          textAlign: "right",
          ...NUM,
        }}
      />
      {s.unit && (
        <span className="text-[13px]" style={{ color: INK.secondary }}>
          {s.unit}
        </span>
      )}
    </span>
  );
}

export function TeamSetup({
  dept,
  add,
  staffName,
  role,
}: {
  dept: TeamDept;
  add: AddToast;
  staffName: string;
  role: string;
}) {
  const team = teamOf(dept),
    nav = useNav(),
    by = { name: staffName, role };
  const locked = !canSetUpTeam(by, dept);
  const [saved, setSaved] = useState(() => valuesFor(dept));
  const [draft, setDraft] = useState(saved);
  const [err, setErr] = useState<string | null>(null);
  const sections = useMemo(() => sectionsFor(dept), [dept]);
  const changed = Object.keys(draft).filter((k) => !same(draft[k], saved[k]));

  const save = () => {
    const why = saveSetup(by, dept, draft);
    if (why) {
      setErr(why);
      return;
    }
    const now = valuesFor(dept);
    setSaved(now);
    setDraft(now);
    setErr(null);
    add({
      type: "success",
      title: `${team.name} setup saved`,
      body: `${changed.length} setting${changed.length === 1 ? "" : "s"} changed.`,
    });
  };

  return (
    <div className="pb-24">
      <PageHeader
        title={`${team.name} Setup`}
        sub={`${team.name}'s own rules. The hotel-wide ones stay in Properties & Settings.`}
      />
      {locked && (
        <p
          className="m-0 mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-[13px]"
          style={{ backgroundColor: TONE.neutral.bg, color: TONE.neutral.ink }}
        >
          <Lock size={15} aria-hidden="true" />
          Only {team.name}'s manager or a hotel manager changes these. You can
          read them.
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="Sections" className="hidden lg:block">
          <ul className="sticky top-4 m-0 list-none space-y-0.5 p-0">
            {sections.map((s) => (
              <li key={s.title}>
                <a
                  href={`#setup-${s.title}`}
                  className="block rounded-[10px] px-3 py-2 text-[13px] font-medium hover:bg-white"
                  style={{ color: INK.secondary }}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-4">
          {sections.map((sec) => (
            <section
              key={sec.title}
              id={`setup-${sec.title}`}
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
              <div className="mt-3">
                {sec.settings.map((s) => {
                  const v = draft[s.key],
                    dirty = s.kind !== "link" && !same(v, saved[s.key]);
                  return (
                    <div
                      key={s.key}
                      className={`flex gap-x-6 gap-y-2 border-t py-3 first:border-t-0 ${s.kind === "list" ? "flex-col" : "flex-wrap items-center justify-between"}`}
                      style={{ borderColor: SURFACE.line }}
                    >
                      <div className="min-w-0 max-w-[460px]">
                        <label
                          htmlFor={`setup-${s.key}`}
                          className="block text-[14px] font-semibold"
                          style={{ color: INK.primary }}
                        >
                          {s.label}
                          {dirty && (
                            <span
                              className="ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                              style={{
                                backgroundColor: TONE.info.bg,
                                color: TONE.info.ink,
                              }}
                            >
                              Changed
                            </span>
                          )}
                        </label>
                        {s.hint && (
                          <p
                            className="m-0 mt-0.5 text-[12px]"
                            style={{ color: INK.caption }}
                          >
                            {s.hint}
                          </p>
                        )}
                      </div>
                      <Control
                        s={s}
                        v={v}
                        locked={locked}
                        onChange={(nv) => {
                          setDraft((d) => ({ ...d, [s.key]: nv }));
                          setErr(null);
                        }}
                        onLink={() =>
                          s.screen &&
                          nav?.(s.screen as Screen, s.linkLabel ?? s.label)
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* The floating save bar: only there while something is changed. */}
      {changed.length > 0 && (
        <div
          role="region"
          aria-label="Unsaved changes"
          className="fixed bottom-4 left-1/2 z-30 lg:left-[calc(50%+120px)] flex w-[min(680px,calc(100vw-32px))] -translate-x-1/2 flex-wrap items-center gap-3 rounded-2xl border bg-white px-5 py-3"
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
                <b style={{ color: INK.primary, ...NUM }}>{changed.length}</b>{" "}
                unsaved change{changed.length === 1 ? "" : "s"}
              </>
            )}
          </span>
          <PlainButton
            onClick={() => {
              setDraft(saved);
              setErr(null);
            }}
          >
            Discard
          </PlainButton>
          <MainButton onClick={save}>Save changes</MainButton>
        </div>
      )}
    </div>
  );
}

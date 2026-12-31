// A department's roster (guide v2.1, 5.1), one screen for every department that runs shifts. The Calendar layout:
// a week of days across, the shift cover on top (amber when short), then one row per person from HR.
// On a phone it becomes one day at a time: the three shifts with the people on each.
import type React from "react";
import { useState } from "react";
import { TriangleAlert, CircleCheck } from "lucide-react";
import type { AddToast } from "../../constants";
import { PageHeader } from "../../UIKit";
import { useIsPhone } from "../../ui";
import { CARD_SHADOW, INK, STATUS, SURFACE, TONE, AMBER } from "../../tokens";
import { NUM, Initials } from "../glass";
import {
  AgendaHead,
  CalendarToolbar,
  DayHead,
  Drawer,
  Facts,
  Legend,
  MainButton,
  PlainButton,
  dayTint,
  shortDate,
} from "../layouts";
import { addDays, parseDay, weekOf, weekStart } from "../../mock/roster";
import {
  canPlan,
  cell,
  need,
  onShift,
  setShift,
  shortShifts,
  teamPeople,
  today,
  type RosterCell,
} from "../../mock/teamRoster";
import {
  SHIFTS,
  shiftHours,
  teamOf,
  type ShiftName,
  type TeamDept,
} from "../../mock/teams";

/** Each shift's colour on the grid. Not room statuses: the legend under the grid names them. */
const SHIFT_TONE: Record<ShiftName, { bg: string; ink: string }> = {
  Morning: { bg: TONE.info.bg, ink: TONE.info.ink },
  Afternoon: { bg: TONE.violet.bg, ink: TONE.violet.ink },
  Night: { bg: SURFACE.sidebar, ink: INK.onDark },
};
/** The dot beside a shift's name and in the legend. */
const SHIFT_DOT: Record<ShiftName, string> = { Morning: TONE.info.ink, Afternoon: TONE.violet.ink, Night: SURFACE.sidebar };
const LABEL_W = 208,
  DAY_W = 96;
const dayName = (d: string) =>
  parseDay(d).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
const shiftTimes = (s: ShiftName) => {
  return shiftHours(SHIFTS.find((y) => y.name === s)!);
};

/** The soft amber pill for a short shift (guide: "Night Shift: 0 Staff Assigned"). */
function ShortPill({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold"
      style={{
        backgroundColor: TONE.warning.bg,
        borderColor: TONE.warning.line,
        color: TONE.warning.ink,
        ...NUM,
      }}
    >
      {children}
    </span>
  );
}

/** What a person's day shows: their shift, off, on leave or absent. */
function DayChip({ c, big }: { c: RosterCell; big?: boolean }) {
  const pad = big ? "px-3 py-1 text-[13px]" : "px-2 py-0.5 text-[12px]";
  if (c.state === "On leave")
    return (
      <span
        className={`rounded-full font-semibold ${pad}`}
        style={{ backgroundColor: TONE.neutral.bg, color: TONE.neutral.ink }}
        title={c.why}
      >
        Leave
      </span>
    );
  if (c.state === "Absent")
    return (
      <span
        className={`rounded-full font-semibold ${pad}`}
        style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}
        title={c.why}
      >
        Absent
      </span>
    );
  if (!c.shift)
    return (
      <span className="text-[12px]" style={{ color: INK.caption }}>
        Off
      </span>
    );
  const t = SHIFT_TONE[c.shift];
  return (
    <span
      className={`rounded-full font-semibold ${pad}`}
      style={{ backgroundColor: t.bg, color: t.ink }}
    >
      {c.shift}
    </span>
  );
}

export function TeamRoster({
  dept,
  add,
  staffName,
  role,
  bare,
}: {
  dept: TeamDept;
  add: AddToast;
  staffName: string;
  role: string;
  /** Inside another roster page (Security's), which has its own heading and warnings. */
  bare?: boolean;
}) {
  const team = teamOf(dept),
    phone = useIsPhone(),
    T = today();
  const [from, setFrom] = useState(weekStart(T));
  const [day, setDay] = useState(T);
  const [open, setOpen] = useState<{ person: string; date: string } | null>(
    null,
  );
  const [, redraw] = useState(0);
  const by = { name: staffName, role };
  const planner = canPlan(by, dept);
  const days = weekOf(from),
    people = teamPeople(dept);
  const short = shortShifts(dept, days[0], days[6]);
  const runs = SHIFTS.filter(
    (s) =>
      need(dept, s.name) > 0 ||
      days.some((d) => onShift(dept, d, s.name).length),
  );
  const atToday = from === weekStart(T);

  const editable = (person: string, date: string) =>
    planner && date >= T && person !== staffName;
  const coverCell = (date: string, s: ShiftName) => {
    const have = onShift(dept, date, s).length,
      want = need(dept, s);
    return want > have ? (
      <ShortPill>
        <TriangleAlert size={12} aria-hidden="true" />
        {have} on, {want} needed
      </ShortPill>
    ) : (
      <span
        className="text-[13px] font-semibold"
        style={{ color: want ? STATUS.ready.ink : INK.caption, ...NUM }}
      >
        {have} on
        {want ? <span className="font-normal" style={{ color: INK.caption }}>{`, ${want} needed`}</span> : ""}
      </span>
    );
  };

  return (
    <div>
      {!bare && <PageHeader
        title={`${team.name} Roster`}
        sub={`Who works the morning, afternoon and night shifts. People, leave and today's absences come from HR.`}
      />}

      {/* Short shifts first: the one thing a supervisor must act on. */}
      {!bare && <div
        className="mb-4 flex flex-wrap items-center gap-2"
        aria-live="polite"
      >
        {short.length ? (
          <>
            <span
              className="text-[13px] font-semibold"
              style={{ color: TONE.warning.ink }}
            >
              {short.length} short shift{short.length === 1 ? "" : "s"} this
              week:
            </span>
            {short.slice(0, 6).map((s) => (
              <ShortPill key={s.date + s.shift}>
                {s.shift} shift, {dayName(s.date)}: {s.have} of {s.need} staff
              </ShortPill>
            ))}
            {short.length > 6 && (
              <span className="text-[12px]" style={{ color: INK.caption }}>
                and {short.length - 6} more
              </span>
            )}
          </>
        ) : (
          <span
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold"
            style={{ color: STATUS.ready.ink }}
          >
            <CircleCheck size={15} aria-hidden="true" />
            Every shift has enough people this week.
          </span>
        )}
      </div>}

      <section
        className="overflow-hidden bg-white"
        style={{
          border: `1px solid ${SURFACE.line}`,
          borderRadius: 16,
          boxShadow: CARD_SHADOW,
        }}
      >
        {phone ? (
          <>
            <AgendaHead
              day={parseDay(day)}
              today={parseDay(T)}
              onPrev={() => setDay(addDays(day, -1))}
              onNext={() => setDay(addDays(day, 1))}
              onToday={() => setDay(T)}
            todayWord="Today"
            />
            <ul className="m-0 list-none p-0">
              {runs.map((s) => (
                <li
                  key={s.name}
                  className="px-4 py-3"
                  style={{ borderBottom: `1px solid ${SURFACE.line}` }}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span
                      className="text-[14px] font-bold"
                      style={{ color: INK.primary }}
                    >
                      {s.name}{" "}
                      <span
                        className="text-[12px] font-normal"
                        style={{ color: INK.caption }}
                      >
                        {s.start}–{s.end}
                      </span>
                    </span>
                    {coverCell(day, s.name)}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {people
                      .map((p) => cell(dept, p.name, day))
                      .filter((c) => c.shift === s.name)
                      .map((c) => (
                        <button
                          key={c.person}
                          type="button"
                          onClick={() =>
                            setOpen({ person: c.person, date: day })
                          }
                          className="inline-flex items-center gap-1.5 rounded-[10px] border px-2.5 py-1.5 text-[13px]"
                          style={{
                            borderColor: SURFACE.line,
                            color: INK.primary,
                          }}
                        >
                          {c.person}
                          {c.state !== "On" && <DayChip c={c} />}
                        </button>
                      ))}
                    {!people.some(
                      (p) => cell(dept, p.name, day).shift === s.name,
                    ) && (
                      <span
                        className="text-[13px]"
                        style={{ color: INK.caption }}
                      >
                        Nobody on this shift.
                      </span>
                    )}
                  </div>
                </li>
              ))}
              <li className="px-4 py-3">
                <p
                  className="m-0 mb-2 text-[12px] font-semibold uppercase tracking-[0.04em]"
                  style={{ color: INK.caption }}
                >
                  Off or away
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {people
                    .map((p) => cell(dept, p.name, day))
                    .filter((c) => !c.shift || c.state === "On leave")
                    .map((c) => (
                      <button
                        key={c.person}
                        type="button"
                        onClick={() => setOpen({ person: c.person, date: day })}
                        className="inline-flex items-center gap-1.5 rounded-[10px] border px-2.5 py-1.5 text-[13px]"
                        style={{
                          borderColor: SURFACE.line,
                          color: INK.secondary,
                        }}
                      >
                        {c.person}
                        <DayChip c={c} />
                      </button>
                    ))}
                </div>
              </li>
            </ul>
          </>
        ) : (
          <>
            <CalendarToolbar
              range={`${shortDate(parseDay(days[0]))} – ${shortDate(parseDay(days[6]))} ${parseDay(days[6]).getFullYear()}`}
              onPrev={() => setFrom(addDays(from, -7))}
              onNext={() => setFrom(addDays(from, 7))}
              onToday={() => setFrom(weekStart(T))}
              atToday={atToday}
            />
            <div className="overflow-x-auto">
              <div style={{ minWidth: LABEL_W + DAY_W * 7 }}>
                <div
                  className="flex"
                  style={{ borderBottom: `1px solid ${SURFACE.line}` }}
                >
                  <div
                    className="sticky left-0 z-10 flex flex-shrink-0 items-end bg-white px-4 pb-2 text-[12px] font-semibold uppercase tracking-[0.04em]"
                    style={{
                      width: LABEL_W,
                      color: INK.caption,
                      borderRight: `1px solid ${SURFACE.line}`,
                    }}
                  >
                    Shift cover
                  </div>
                  {days.map((d, i) => (
                    <div
                      key={d}
                      className="flex-1"
                      style={{
                        minWidth: DAY_W,
                        backgroundColor: dayTint(parseDay(d), parseDay(T)),
                        borderRight: `1px solid ${SURFACE.line}`,
                      }}
                    >
                      <DayHead
                        day={parseDay(d)}
                        today={parseDay(T)}
                        first={i === 0}
                      />
                    </div>
                  ))}
                </div>
                {runs.map((s) => (
                  <div
                    key={s.name}
                    className="flex"
                    style={{
                      borderBottom: `1px solid ${SURFACE.line}`,
                      backgroundColor: SURFACE.subtle,
                    }}
                  >
                    <div
                      className="sticky left-0 z-10 flex flex-shrink-0 items-center gap-2 px-4 py-2"
                      style={{
                        width: LABEL_W,
                        backgroundColor: SURFACE.subtle,
                        borderRight: `1px solid ${SURFACE.line}`,
                      }}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        aria-hidden="true"
                        style={{ backgroundColor: SHIFT_DOT[s.name] }}
                      />
                      <span
                        className="text-[13px] font-semibold"
                        style={{ color: INK.primary }}
                      >
                        {s.name}
                      </span>
                      <span
                        className="text-[12px]"
                        style={{ color: INK.caption, ...NUM }}
                      >
                        {s.start}–{s.end}
                      </span>
                    </div>
                    {days.map((d) => (
                      <div
                        key={d}
                        className="flex flex-1 items-center justify-center py-2"
                        style={{
                          minWidth: DAY_W,
                          borderRight: `1px solid ${SURFACE.line}`,
                        }}
                      >
                        {coverCell(d, s.name)}
                      </div>
                    ))}
                  </div>
                ))}
                <div
                  className="flex"
                  style={{ borderBottom: `1px solid ${SURFACE.line}` }}
                >
                  <div
                    className="sticky left-0 z-10 flex-shrink-0 bg-white px-4 pb-2 pt-4 text-[12px] font-semibold uppercase tracking-[0.04em]"
                    style={{
                      width: LABEL_W,
                      color: INK.caption,
                      borderRight: `1px solid ${SURFACE.line}`,
                    }}
                  >
                    Staff ({people.length})
                  </div>
                  <div className="flex-1" />
                </div>
                {people.map((p) => (
                  <div
                    key={p.name}
                    className="flex"
                    style={{ borderBottom: `1px solid ${SURFACE.line}` }}
                  >
                    <div
                      className="sticky left-0 z-10 flex flex-shrink-0 items-center gap-2.5 bg-white px-4 py-2.5"
                      style={{
                        width: LABEL_W,
                        borderRight: `1px solid ${SURFACE.line}`,
                      }}
                    >
                      <Initials
                        text={p.name
                          .split(" ")
                          .map((w) => w[0])
                          .join("")
                          .slice(0, 2)}
                        size={28}
                      />
                      <span className="min-w-0">
                        <span
                          className="block truncate text-[13px] font-semibold"
                          style={{ color: INK.primary }}
                        >
                          {p.name}
                        </span>
                        <span
                          className="block truncate text-[12px]"
                          style={{ color: INK.caption }}
                        >
                          {p.role}
                        </span>
                      </span>
                    </div>
                    {days.map((d) => {
                      const c = cell(dept, p.name, d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setOpen({ person: p.name, date: d })}
                          aria-label={`${p.name}, ${dayName(d)}: ${c.state === "On" ? `${c.shift} shift` : c.state}`}
                          className="flex flex-1 items-center justify-center py-2.5 transition-colors duration-150 hover:bg-[var(--wash-hover)]"
                          style={{
                            minWidth: DAY_W,
                            backgroundColor: dayTint(parseDay(d), parseDay(T)),
                            borderRight: `1px solid ${SURFACE.line}`,
                          }}
                        >
                          <DayChip c={c} />
                        </button>
                      );
                    })}
                  </div>
                ))}
                {people.length === 0 && (
                  <p
                    className="m-0 px-5 py-6 text-[13px]"
                    style={{ color: INK.caption }}
                  >
                    HR has nobody in {team.name} yet. Add people in HR & Staff,
                    Staff.
                  </p>
                )}
              </div>
            </div>
            <Legend
              items={[
                ...SHIFTS.map((s) => ({
                  label: `${s.name} ${s.start}–${s.end}`,
                  swatch: { backgroundColor: SHIFT_DOT[s.name] },
                })),
                {
                  label: "Short of people",
                  swatch: { backgroundColor: AMBER },
                },
              ]}
              note={
                planner
                  ? "Pick a day to change someone's shift"
                  : "Pick a day to see it. Supervisors change shifts."
              }
            />
          </>
        )}
      </section>

      {open &&
        (() => {
          const c = cell(dept, open.person, open.date),
            canEdit =
              editable(open.person, open.date) && c.state !== "On leave";
          return (
            <ShiftDrawer
              key={`${open.person}|${open.date}`}
              c={c}
              canEdit={canEdit}
             
              why={
                !planner
                  ? `Only ${team.name}'s supervisors and managers change shifts.`
                  : open.date < T
                    ? "Past days stay as they were worked."
                    : open.person === staffName
                      ? "Nobody changes their own shifts. Ask another supervisor or a manager."
                      : c.state === "On leave"
                        ? "HR changes leave, not the roster."
                        : null
              }
              onClose={() => setOpen(null)}
              onSave={(shift) => {
                const err = setShift(by, dept, open.person, open.date, shift);
                if (err) return err;
                add({
                  type: "success",
                  title: shift
                    ? `${open.person} is on the ${shift.toLowerCase()} shift`
                    : `${open.person} is off`,
                  body: `${dayName(open.date)}. They have been told.`,
                });
                setOpen(null);
                redraw((n) => n + 1);
                return null;
              }}
            />
          );
        })()}
    </div>
  );
}

/** One person's day: what they work, and (for a supervisor) a choice to change it. */
function ShiftDrawer({
  c,
  canEdit,
  why,
  onClose,
  onSave,
}: {
  c: RosterCell;
  canEdit: boolean;
  why: string | null;
  onClose: () => void;
  onSave: (s: ShiftName | null) => string | null;
}) {
  const [pick, setPick] = useState<ShiftName | null>(c.shift);
  const [err, setErr] = useState<string | null>(null);
  const options: { id: ShiftName | null; label: string; sub: string }[] = [
    ...SHIFTS.map((s) => ({
      id: s.name,
      label: s.name,
      sub: shiftTimes(s.name),
    })),
    { id: null, label: "Off", sub: "Rest day" },
  ];
  return (
    <Drawer
      eyebrow={parseDay(c.date).toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
      })}
      title={c.person}
      onClose={onClose}
      footer={
        canEdit ? (
          <>
            <MainButton
              full
              disabled={pick === c.shift}
              onClick={() => setErr(onSave(pick))}
            >
              Save shift
            </MainButton>
            <PlainButton onClick={onClose}>Cancel</PlainButton>
          </>
        ) : (
          <PlainButton full onClick={onClose}>
            Close
          </PlainButton>
        )
      }
    >
      <Facts
        rows={[
          ["Shift", <DayChip c={c} big />],
          ...(c.shift
            ? [
                ["Hours", <span style={NUM}>{shiftTimes(c.shift)}</span>] as [
                  string,
                  React.ReactNode,
                ],
              ]
            : []),
          ...(c.why ? [["Why", c.why] as [string, React.ReactNode]] : []),
          ...(c.changedBy
            ? [["Changed by", c.changedBy] as [string, React.ReactNode]]
            : []),
        ]}
      />
      {canEdit ? (
        <fieldset className="m-0 mt-5 border-0 p-0">
          <legend
            className="mb-2 text-[13px] font-bold"
            style={{ color: INK.primary }}
          >
            Change to
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {options.map((o) => {
              const on = pick === o.id;
              return (
                <button
                  key={o.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setPick(o.id);
                    setErr(null);
                  }}
                  className="rounded-[10px] border px-3 py-2.5 text-left"
                  style={{
                    borderColor: on ? TONE.info.line : SURFACE.line,
                    backgroundColor: on ? STATUS.checkedIn.pill : SURFACE.card,
                  }}
                >
                  <span
                    className="block text-[14px] font-semibold"
                    style={{ color: on ? STATUS.checkedIn.ink : INK.primary }}
                  >
                    {o.label}
                  </span>
                  <span
                    className="block text-[12px]"
                    style={{ color: INK.caption, ...NUM }}
                  >
                    {o.sub}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="m-0 mt-3 text-[12px]" style={{ color: INK.caption }}>
            {c.person} is told as soon as you save.
          </p>
        </fieldset>
      ) : (
        why && (
          <p
            className="m-0 mt-5 rounded-xl px-3 py-2 text-[13px]"
            style={{
              backgroundColor: TONE.neutral.bg,
              color: TONE.neutral.ink,
            }}
          >
            {why}
          </p>
        )
      )}
      {err && (
        <p
          role="alert"
          className="m-0 mt-3 rounded-xl px-3 py-2 text-[13px]"
          style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}
        >
          {err}
        </p>
      )}
    </Drawer>
  );
}

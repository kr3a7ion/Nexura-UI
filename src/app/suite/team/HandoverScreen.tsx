// A department's shift handover (guide v2.1, 5.2), one screen for every department that runs shifts.
// Top: a handover waiting for you, then what the next shift inherits right now (read from live records).
// Below: the log of handovers. A handover opens in the side drawer, where the incoming person acknowledges it.
// "Hand over my shift" opens the same drawer as a short form: who takes over, the count, and notes.
import type React from "react";
import { useState } from "react";
import { ArrowRight, CircleCheck, Clock, TriangleAlert } from "lucide-react";
import type { AddToast, Screen } from "../../constants";
import { PageHeader } from "../../UIKit";
import { Field, controlClass, controlStyle } from "../../ui";
import { CARD_SHADOW, INK, STATUS, SURFACE, TONE } from "../../tokens";
import { NUM, Initials } from "../glass";
import { Drawer, Facts, MainButton, PlainButton } from "../layouts";
import { useNav } from "../opens";
import { HandshakeChip } from "../handshake";
import { originOfStaffKey } from "../../mock/handshake";
import { teamOf, type TeamDept } from "../../mock/teams";
import { teamPeople } from "../../mock/teamRoster";
import {
  acknowledgeTeamHandover,
  countRule,
  naira,
  openItems,
  submitTeamHandover,
  takersFor,
  teamHandovers,
  waitingFor,
  type OpenItem,
  type TeamHandover,
} from "../../mock/teamHandover";

const initials = (n: string) =>
  n
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
const when = (d: Date) =>
  d.toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const amount = (n: number, money: boolean) => (money ? naira(n) : String(n));

function StatePill({ h }: { h: TeamHandover }) {
  const done = h.status === "Acknowledged";
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
      style={
        done
          ? { backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }
          : { backgroundColor: TONE.warning.bg, color: TONE.warning.ink }
      }
    >
      {done ? (
        <CircleCheck size={12} aria-hidden="true" />
      ) : (
        <Clock size={12} aria-hidden="true" />
      )}
      {done ? "Acknowledged" : "Waiting"}
    </span>
  );
}

/** The open items as a list; each one opens the screen where it is dealt with. */
function Items({
  items,
  empty,
  onOpen,
}: {
  items: OpenItem[];
  empty: string;
  onOpen?: (i: OpenItem) => void;
}) {
  if (!items.length)
    return (
      <p className="m-0 text-[13px]" style={{ color: INK.caption }}>
        {empty}
      </p>
    );
  return (
    <ul className="m-0 list-none space-y-1.5 p-0">
      {items.map((i) => (
        <li
          key={i.id}
          className="flex items-start gap-2.5 rounded-xl px-3 py-2"
          style={{
            backgroundColor: i.alert ? TONE.danger.bg : SURFACE.subtle,
            border: `1px solid ${i.alert ? TONE.danger.line : SURFACE.line}`,
          }}
        >
          {i.alert && (
            <TriangleAlert
              size={15}
              className="mt-0.5 flex-none"
              style={{ color: TONE.danger.ink }}
              aria-label="Must not be missed"
            />
          )}
          <span
            className="min-w-0 flex-1 text-[13px]"
            style={{
              color: i.alert ? TONE.danger.ink : INK.primary,
              fontWeight: i.alert ? 600 : 400,
            }}
          >
            {i.text}
            {i.key && (
              <span className="mt-1 block">
                <HandshakeChip origin={originOfStaffKey(i.key)} />
              </span>
            )}
          </span>
          {onOpen && i.screen && (
            <button
              type="button"
              onClick={() => onOpen(i)}
              className="flex-none text-[12px] font-semibold"
              style={{ color: STATUS.checkedIn.ink }}
            >
              {i.label}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function TeamHandoverScreen({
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
  const [open, setOpen] = useState<string | "new" | null>(null);
  const [, redraw] = useState(0);
  const list = teamHandovers(dept),
    mine = waitingFor(dept, staffName),
    live = openItems(dept);
  const inTeam = teamPeople(dept).some((p) => p.name === staffName);
  const go = (i: OpenItem) =>
    i.screen && nav?.(i.screen as Screen, i.label ?? "");
  const current =
    open && open !== "new" ? list.find((h) => h.id === open) : undefined;

  return (
    <div>
      <PageHeader
        title={`${team.name} Shift Handover`}
        sub="What the next shift inherits, counted and signed by both: the outgoing person submits, the incoming person acknowledges."
        actions={
          inTeam ? (
            <MainButton onClick={() => setOpen("new")}>
              Hand over my shift
            </MainButton>
          ) : undefined
        }
      />

      {mine && (
        <button
          type="button"
          onClick={() => setOpen(mine.id)}
          className="mb-4 flex w-full flex-wrap items-center gap-3 rounded-2xl border px-5 py-4 text-left"
          style={{
            backgroundColor: TONE.warning.bg,
            borderColor: TONE.warning.line,
          }}
        >
          <Clock
            size={18}
            style={{ color: TONE.warning.ink }}
            aria-hidden="true"
          />
          <span
            className="min-w-0 flex-1 text-[14px]"
            style={{ color: TONE.warning.ink }}
          >
            <b>
              {mine.from} handed the {mine.shift.toLowerCase()} shift over to
              you
            </b>{" "}
            at{" "}
            {mine.at.toLocaleTimeString("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
            })}
            . Read it and acknowledge it.
          </span>
          <span
            className="text-[13px] font-semibold"
            style={{ color: TONE.warning.ink }}
          >
            Read handover
          </span>
        </button>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section
          className="rounded-2xl border bg-white p-5"
          style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
          aria-label="Open right now"
        >
          <h2
            className="m-0 text-[15px] font-bold"
            style={{ color: INK.primary }}
          >
            Open right now{" "}
            <span
              className="font-normal"
              style={{ color: INK.caption, ...NUM }}
            >
              ({live.length})
            </span>
          </h2>
          <p
            className="m-0 mb-3 mt-0.5 text-[13px]"
            style={{ color: INK.secondary }}
          >
            Carried into the next handover automatically.
          </p>
          <Items
            items={live}
            empty="Nothing open. The next shift starts clean."
            onOpen={go}
          />
        </section>

        <section
          className="overflow-hidden rounded-2xl border bg-white"
          style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
          aria-label="Handovers"
        >
          <h2
            className="m-0 px-5 pb-2 pt-5 text-[15px] font-bold"
            style={{ color: INK.primary }}
          >
            Handovers
          </h2>
          {list.length === 0 ? (
            <p
              className="m-0 px-5 pb-5 text-[13px]"
              style={{ color: INK.caption }}
            >
              No handovers yet.
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {list.map((h) => (
                <li
                  key={h.id}
                  style={{ borderTop: `1px solid ${SURFACE.line}` }}
                >
                  <button
                    type="button"
                    onClick={() => setOpen(h.id)}
                    className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3.5 text-left hover:bg-[rgba(45,91,255,0.04)]"
                  >
                    <span
                      className="flex items-center gap-1.5 text-[13px] font-semibold"
                      style={{ color: INK.primary }}
                    >
                      <Initials text={initials(h.from)} size={24} />
                      {h.from}
                      <ArrowRight
                        size={14}
                        style={{ color: INK.caption }}
                        aria-hidden="true"
                      />
                      <Initials text={initials(h.to)} size={24} />
                      {h.to}
                    </span>
                    <span
                      className="text-[12px]"
                      style={{ color: INK.caption, ...NUM }}
                    >
                      {h.shift} shift · {when(h.at)} · {h.items.length} open
                    </span>
                    <span className="ml-auto">
                      <StatePill h={h} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {open === "new" && (
        <NewHandover
          dept={dept}
          by={by}
          onClose={() => setOpen(null)}
          onDone={(h) => {
            add({
              type: "success",
              title: `Handed over to ${h.to}`,
              body: `${h.items.length} open item${h.items.length === 1 ? "" : "s"} carried over. ${h.to} has been told.`,
            });
            setOpen(null);
            redraw((n) => n + 1);
          }}
        />
      )}
      {current && (
        <HandoverDrawer
          h={current}
          me={staffName}
          onClose={() => setOpen(null)}
          onOpen={(i) => {
            setOpen(null);
            go(i);
          }}
          onAcknowledge={() => {
            const err = acknowledgeTeamHandover(current.id, by);
            if (err) return err;
            add({
              type: "success",
              title: "Handover acknowledged",
              body: `${current.from} has been told.`,
            });
            setOpen(null);
            redraw((n) => n + 1);
            return null;
          }}
        />
      )}
    </div>
  );
}

/** One handover: what was carried over, the count, the notes, and both signatures. */
function HandoverDrawer({
  h,
  me,
  onClose,
  onAcknowledge,
  onOpen,
}: {
  h: TeamHandover;
  me: string;
  onClose: () => void;
  onAcknowledge: () => string | null;
  onOpen: (i: OpenItem) => void;
}) {
  const [err, setErr] = useState<string | null>(null);
  const canAck = h.status === "Waiting" && h.to === me;
  const why =
    h.status === "Acknowledged"
      ? null
      : h.from === me
        ? "You wrote this handover, so the incoming shift acknowledges it."
        : h.to !== me
          ? `Waiting for ${h.to} to acknowledge it.`
          : null;
  const diff = h.count ? h.count.counted - h.count.expected : 0;
  return (
    <Drawer
      eyebrow={`${h.shift} shift · ${when(h.at)}`}
      title={`${h.from} to ${h.to}`}
      onClose={onClose}
      footer={
        canAck ? (
          <>
            <MainButton full onClick={() => setErr(onAcknowledge())}>
              Acknowledge handover
            </MainButton>
            <PlainButton onClick={onClose}>Later</PlainButton>
          </>
        ) : (
          <PlainButton full onClick={onClose}>
            Close
          </PlainButton>
        )
      }
    >
      <h3
        className="m-0 mb-2 text-[13px] font-bold"
        style={{ color: INK.primary }}
      >
        Open items carried over ({h.items.length})
      </h3>
      <Items items={h.items} empty="Nothing was open." onOpen={onOpen} />
      {h.count && (
        <>
          <h3
            className="m-0 mb-1 mt-5 text-[13px] font-bold"
            style={{ color: INK.primary }}
          >
            {h.count.label}
          </h3>
          <Facts
            rows={[
              [
                "Expected",
                <span style={NUM}>
                  {amount(h.count.expected, h.count.money)}
                </span>,
              ],
              [
                "Counted",
                <span style={NUM}>
                  {amount(h.count.counted, h.count.money)}
                </span>,
              ],
              [
                "Difference",
                <b
                  style={{
                    color: diff ? TONE.danger.ink : STATUS.ready.ink,
                    ...NUM,
                  }}
                >
                  {diff
                    ? `${amount(Math.abs(diff), h.count.money)} ${diff < 0 ? "short" : "over"}`
                    : "None"}
                </b>,
              ],
              ...(h.count.note
                ? [["Why", h.count.note] as [string, React.ReactNode]]
                : []),
            ]}
          />
        </>
      )}
      <h3
        className="m-0 mb-1 mt-5 text-[13px] font-bold"
        style={{ color: INK.primary }}
      >
        Notes
      </h3>
      <p
        className="m-0 whitespace-pre-wrap text-[13px]"
        style={{ color: INK.primary }}
      >
        {h.notes}
      </p>
      <h3
        className="m-0 mb-1 mt-5 text-[13px] font-bold"
        style={{ color: INK.primary }}
      >
        Sign-off
      </h3>
      <Facts
        rows={[
          ["Submitted", `${h.from}, ${when(h.at)}`],
          [
            "Acknowledged",
            h.acknowledgedAt ? (
              `${h.acknowledgedBy}, ${when(h.acknowledgedAt)}`
            ) : (
              <StatePill h={h} />
            ),
          ],
        ]}
      />
      {why && (
        <p
          className="m-0 mt-4 rounded-xl px-3 py-2 text-[13px]"
          style={{ backgroundColor: TONE.neutral.bg, color: TONE.neutral.ink }}
        >
          {why}
        </p>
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

/** The outgoing person's form: who takes over, the count (where the department has one), and notes. */
function NewHandover({
  dept,
  by,
  onClose,
  onDone,
}: {
  dept: TeamDept;
  by: { name: string; role: string };
  onClose: () => void;
  onDone: (h: TeamHandover) => void;
}) {
  const rule = countRule(dept),
    takers = takersFor(dept, by.name),
    items = openItems(dept);
  const [to, setTo] = useState(takers[0] ?? "");
  const [counted, setCounted] = useState("");
  const [countNote, setCountNote] = useState("");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const expected = rule?.expected() ?? 0,
    n =
      counted.trim() === ""
        ? undefined
        : Number(counted.replace(/[,\s₦]/g, ""));
  const diff = n != null && Number.isFinite(n) ? n - expected : 0;
  const submit = () => {
    const r = submitTeamHandover(by, dept, {
      to,
      notes,
      counted: n,
      countNote,
    });
    if (typeof r === "string") setErr(r);
    else onDone(r);
  };
  return (
    <Drawer
      eyebrow={teamOf(dept).name}
      title="Hand over my shift"
      onClose={onClose}
      footer={
        <>
          <MainButton full onClick={submit}>
            Submit handover
          </MainButton>
          <PlainButton onClick={onClose}>Cancel</PlainButton>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label="Taking over"
          htmlFor="ho-to"
          hint={
            takers.length
              ? "Someone in the department who is at work today."
              : undefined
          }
        >
          {takers.length ? (
            <select
              id="ho-to"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setErr(null);
              }}
              className={controlClass}
              style={controlStyle()}
            >
              {takers.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          ) : (
            <p className="m-0 text-[13px]" style={{ color: TONE.danger.ink }}>
              Nobody else in the department is at work today.
            </p>
          )}
        </Field>
        <div>
          <p
            className="m-0 mb-2 text-[13px] font-bold"
            style={{ color: INK.primary }}
          >
            Carried over ({items.length})
          </p>
          <Items items={items} empty="Nothing open." />
        </div>
        {rule && (
          <Field
            label={rule.label}
            htmlFor="ho-count"
            hint={`Expected ${amount(expected, rule.money)}. ${rule.how}`}
          >
            <input
              id="ho-count"
              inputMode="numeric"
              value={counted}
              onChange={(e) => {
                setCounted(e.target.value);
                setErr(null);
              }}
              placeholder={
                rule.money ? "Total counted, in naira" : "Number counted"
              }
              className={controlClass}
              style={{ ...controlStyle(), ...NUM }}
            />
          </Field>
        )}
        {rule && diff !== 0 && (
          <Field
            label={`Why is it ${amount(Math.abs(diff), rule.money)} ${diff < 0 ? "short" : "over"}?`}
            htmlFor="ho-why"
          >
            <input
              id="ho-why"
              value={countNote}
              onChange={(e) => {
                setCountNote(e.target.value);
                setErr(null);
              }}
              className={controlClass}
              style={controlStyle()}
            />
          </Field>
        )}
        <Field
          label="Notes for the next shift"
          htmlFor="ho-notes"
          hint="Only what the system cannot know: promises to guests, things to watch."
        >
          <textarea
            id="ho-notes"
            rows={4}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setErr(null);
            }}
            className={`${controlClass} py-2.5`}
            style={{ ...controlStyle(), height: "auto" }}
          />
        </Field>
        {err && (
          <p
            role="alert"
            className="m-0 rounded-xl px-3 py-2 text-[13px]"
            style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}
          >
            {err}
          </p>
        )}
      </div>
    </Drawer>
  );
}

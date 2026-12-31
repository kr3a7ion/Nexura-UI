// A department's shift handover (guide v2.1, 5.2), one screen for every department that runs shifts.
// Top: a handover waiting for you, then what the next shift inherits right now (read from live records).
// Below: the log of handovers. A handover opens in the side drawer, where the incoming person acknowledges it.
// "Hand over my shift" opens the steps in HandOverPage.tsx: what is open, the count, notes, and both signatures.
import type React from "react";
import { useState } from "react";
import { ArrowRight, CircleCheck, Clock } from "lucide-react";
import type { AddToast, Screen } from "../../constants";
import { PageHeader } from "../../UIKit";
import { CARD_SHADOW, INK, STATUS, SURFACE, TONE } from "../../tokens";
import { NUM, Initials } from "../glass";
import { Drawer, Facts, MainButton, PlainButton } from "../layouts";
import { useNav } from "../opens";
import { HandOverPage, OpenRows } from "./HandOverPage";
import { teamOf, type TeamDept } from "../../mock/teams";
import { teamPeople } from "../../mock/teamRoster";
import {
  acknowledgeTeamHandover,
  naira,
  openItems,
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

  if (open === "new")
    return (
      <HandOverPage
        dept={dept}
        by={by}
        onBack={() => setOpen(null)}
        onOpen={go}
        onDone={(h) => {
          add({
            type: "success",
            title: `Handed over to ${h.to}`,
            body: `${h.items.length} open item${h.items.length === 1 ? "" : "s"} carried over. ${h.to} has been told.`,
          });
          setOpen(null);
        }}
      />
    );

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
          <OpenRows items={live} onOpen={go} />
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
                    className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3.5 text-left hover:bg-[var(--wash-hover)]"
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
                      {h.place ? `${h.place} · ` : ""}{h.shift} shift · {when(h.at)} · {h.items.length} open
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
  // What the big notes do not add up to was counted as smaller notes and coins.
  const smaller = (h.count?.counted ?? 0) - (h.count?.notes ?? []).reduce((n, [v, c]) => n + v * c, 0);
  const diff = h.count ? h.count.counted - h.count.expected : 0;
  return (
    <Drawer
      eyebrow={`${h.place ? `${h.place} · ` : ""}${h.shift} shift · ${when(h.at)}`}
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
      <OpenRows items={h.items} onOpen={onOpen} />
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
              ...(h.count.notes && h.count.counted > 0
                ? [
                    [
                      "Notes counted",
                      <span style={NUM}>
                        {[...h.count.notes.map(([v, n]) => `${n} × ${naira(v)}`), ...(smaller > 0 ? [`${naira(smaller)} in smaller notes and coins`] : [])].join(", ")}
                      </span>,
                    ] as [string, React.ReactNode],
                  ]
                : []),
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

// The pieces that show one department's signal on another department's screen (mock/roomSignals.ts).
// Each strip shows only where the department that acts on it works (gap analysis, section 14):
//   OutOfOrderConflicts  Front Office and Reservations: a booking sits in a room Maintenance has closed (H8).
//   HeldItemsStrip       Front Office: Housekeeping holds something for this guest (H5).
//   WelfareChecks        Security, and the desk's DND Log: Do not disturb has run 24 hours (H6).
import { useEffect, useState } from "react";
import { HandshakeChip } from "./handshake";
import { MainButton, PlainButton } from "./kit";
import { NUM } from "./glass";
import { originOfClosure, originOfFoundItem } from "../mock/handshake";
import {
  announceWelfareChecks,
  dndHours,
  dndSince,
  heldFor,
  moveOutOfClosedRoom,
  outOfOrderConflicts,
  recordWelfareCheck,
  roomToMoveTo,
  welfareChecks,
  welfareDueList,
  WELFARE_HOURS,
  WELFARE_OUTCOMES,
  type WelfareOutcome,
} from "../mock/roomSignals";
import { fmtWhen } from "../mock/maintenance";
import { Field, controlClass, controlStyle } from "../ui";
import { Drawer, Facts } from "./layouts";
import { INK, TONE } from "../tokens";
import type { AddToast } from "../constants";

const short = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** H8: every booking in a room that is out of order on one of its nights, with a one-step move to a free room of the same type. */
export function OutOfOrderConflicts({
  add,
  staffName,
  onChange,
}: {
  add: AddToast;
  staffName: string;
  onChange?: () => void;
}) {
  const [, redraw] = useState(0);
  const list = outOfOrderConflicts();
  if (list.length === 0) return null;
  return (
    <section
      aria-label="Bookings in out-of-order rooms"
      className="space-y-2 rounded-2xl border px-4 py-3"
      style={{ backgroundColor: TONE.danger.bg, borderColor: TONE.danger.line }}
    >
      <p
        className="m-0 text-[13px] font-semibold"
        style={{ color: TONE.danger.ink }}
      >
        {list.length === 1
          ? "1 booking is in a room that is out of order"
          : `${list.length} bookings are in rooms that are out of order`}
        . Move {list.length === 1 ? "it" : "them"} before the guest arrives.
      </p>
      <ul className="m-0 list-none space-y-2 p-0">
        {list.map((c) => {
          const to = roomToMoveTo(c),
            inHouse = c.booking.status === "Checked in";
          return (
            <li
              key={c.booking.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white px-3 py-2.5"
              style={{ boxShadow: `inset 0 0 0 1px ${TONE.danger.line}` }}
            >
              <span
                className="w-full min-w-0 text-[13px] sm:w-auto sm:flex-1"
                style={{ color: INK.primary }}
              >
                <b className="font-semibold">Room {c.booking.room}</b>
                {inHouse
                  ? `: ${c.booking.guest} is staying in it`
                  : `: ${c.booking.guest} is booked from ${short(c.booking.checkin)}`}
                <span style={{ color: INK.secondary }}>
                  . {c.closure.overdue ? "Closed until Maintenance clears it (the job is overdue)" : `Closed until ${short(c.closure.until)}`} for{" "}
                  {c.closure.job.title.toLowerCase()}.
                </span>
              </span>
              <HandshakeChip origin={originOfClosure(c.closure)} />
              {to ? (
                <PlainButton
                  onClick={() => {
                    const why = moveOutOfClosedRoom(c, to, staffName);
                    if (why) {
                      add({ type: "error", title: why });
                      return;
                    }
                    add({
                      type: "success",
                      title: `${c.booking.guest} moved to room ${to}`,
                      body: inHouse
                        ? "New keys are issued and Housekeeping is told."
                        : "The tape chart shows the new room.",
                    });
                    redraw((n) => n + 1);
                    onChange?.();
                  }}
                >
                  {inHouse ? `Move guest to ${to}` : `Move to room ${to}`}
                </PlainButton>
              ) : (
                <span
                  className="text-[12px] font-semibold"
                  style={{ color: TONE.danger.ink }}
                >
                  No free room of this type. Call the guest.
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** H5: what Housekeeping holds for this guest, so the desk hands it over before they leave. */
export function HeldItemsStrip({
  guest,
}: {
  guest: { id?: string; guest: string };
}) {
  const items = heldFor(guest);
  if (items.length === 0) return null;
  return (
    <div
      className="mt-4 rounded-xl border px-4 py-3"
      style={{
        backgroundColor: TONE.warning.bg,
        borderColor: TONE.warning.line,
      }}
    >
      <p
        className="m-0 text-[13px] font-semibold"
        style={{ color: TONE.warning.ink }}
      >
        {items.length === 1
          ? "1 Lost & Found item held"
          : `${items.length} Lost & Found items held`}{" "}
        for {guest.guest}. Hand {items.length === 1 ? "it" : "them"} over before
        they leave.
      </p>
      <ul className="m-0 mt-2 list-none space-y-1.5 p-0">
        {items.map((i) => (
          <li
            key={i.id}
            className="flex flex-wrap items-center gap-2 text-[13px]"
            style={{ color: INK.primary }}
          >
            <span className="min-w-0">
              {i.desc}{" "}
              <span style={{ color: INK.secondary }}>· {i.storage}</span>
            </span>
            <HandshakeChip origin={originOfFoundItem(i)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** H6: guests whose Do not disturb has run 24 hours with nobody seeing them well, and the form to record a check. */
export function WelfareChecks({
  add,
  staffName,
}: {
  add: AddToast;
  staffName: string;
}) {
  const [, redraw] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<WelfareOutcome>(WELFARE_OUTCOMES[0]);
  const [note, setNote] = useState("");
  useEffect(() => {
    announceWelfareChecks();
  }, []);
  const due = welfareDueList(),
    open = due.find((s) => s.id === openId);
  const close = () => {
    setOpenId(null);
    setOutcome(WELFARE_OUTCOMES[0]);
    setNote("");
  };
  if (due.length === 0) return null;
  return (
    <section
      aria-label="Welfare checks due"
      className="rounded-2xl border px-4 py-3"
      style={{
        backgroundColor: TONE.warning.bg,
        borderColor: TONE.warning.line,
      }}
    >
      <p
        className="m-0 text-[13px] font-semibold"
        style={{ color: TONE.warning.ink }}
      >
        Welfare check{due.length === 1 ? "" : "s"} due: Do not disturb has been
        on for {WELFARE_HOURS} hours or more and nobody has seen the guest well
        since.
      </p>
      <ul className="m-0 mt-2 list-none space-y-2 p-0">
        {due.map((s) => {
          const last = welfareChecks(s.id)[0];
          return (
            <li
              key={s.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white px-3 py-2.5"
              style={{ boxShadow: `inset 0 0 0 1px ${TONE.warning.line}` }}
            >
              <span
                className="w-full min-w-0 text-[13px] sm:w-auto sm:flex-1"
                style={{ color: INK.primary }}
              >
                <b className="font-semibold">Room {s.room}</b>, {s.guest}{" "}
                <span style={{ color: INK.secondary, ...NUM }}>
                  · {Math.floor(dndHours(s))} hours
                  {last
                    ? ` · last check ${fmtWhen(last.at)}: ${last.outcome.toLowerCase()}`
                    : " · no check yet"}
                </span>
              </span>
              <PlainButton onClick={() => setOpenId(s.id)}>
                Record check
              </PlainButton>
            </li>
          );
        })}
      </ul>
      {open && (
        <Drawer
          eyebrow={`Room ${open.room} · ${open.id}`}
          title="Record a welfare check"
          onClose={close}
          footer={
            <>
              <MainButton
                full
                onClick={() => {
                  const why = recordWelfareCheck(
                    open.id,
                    staffName,
                    outcome,
                    note,
                  );
                  if (why) {
                    add({ type: "error", title: why });
                    return;
                  }
                  add({
                    type:
                      outcome === "Guest answered, all well"
                        ? "success"
                        : "warning",
                    title: `Room ${open.room}: check recorded`,
                    body:
                      outcome === "No answer"
                        ? "The check stays due until someone sees the guest well."
                        : outcome,
                  });
                  close();
                  redraw((n) => n + 1);
                }}
              >
                Save check
              </MainButton>
              <PlainButton onClick={close}>Cancel</PlainButton>
            </>
          }
        >
          <Facts
            rows={[
              ["Guest", open.guest],
              ["Do not disturb since", fmtWhen(dndSince(open)!)],
              ["Checks so far", String(welfareChecks(open.id).length)],
            ]}
          />
          <div className="mt-4 space-y-4">
            <Field label="What happened" htmlFor="wf-outcome" required>
              <select
                id="wf-outcome"
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as WelfareOutcome)}
                className={controlClass}
                style={controlStyle()}
              >
                {WELFARE_OUTCOMES.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </Field>
            <Field
              label="Note"
              htmlFor="wf-note"
              required={outcome !== "Guest answered, all well"}
              hint="If nobody answers, tell the duty manager and enter with a second person."
            >
              <textarea
                id="wf-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className={`${controlClass} resize-none py-2.5`}
                style={{ ...controlStyle(), height: "auto" }}
              />
            </Field>
          </div>
        </Drawer>
      )}
    </section>
  );
}

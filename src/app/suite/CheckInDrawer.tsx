// The slide-in check-in (design guide Screen 4): a 440 px panel from the right over a dimmed page, in three steps:
// Guest, Room and key, Payment. Any "Check in" button opens it, so the desk never loses the page it was on.
// It saves through the same checkIn() as the full Check-In screen (mock/hotel), so rooms, prices and keys agree.
import { lastReceipt } from "../mock/papers";
import { arrivalPapers, openPaper, papersFor } from "./Paper";
import { vatLabel } from "../mock/tax";
import { useEffect, useRef, useState } from "react";
import { Check, CreditCard, KeyRound, Nfc, X } from "lucide-react";
import {
  BUSINESS_DATE,
  PROPERTY_PROFILE,
  display,
  fmtDate,
} from "../constants";
import { BRAND_COLOR, INK, STATUS, SURFACE, WASH, SCRIM, SHADOW, ON_DARK, GRADIENT } from "../tokens";
import { Initials, NUM, StatusPill } from "./glass";
import { LINE, MainButton, PlainButton } from "./kit";
import { setBookingDetails } from "../mock/frontOffice";
import { checkIn } from "../mock/hotel";
import { activeKeysFor, newPasscode } from "../mock/access";
import {
  PAY_METHODS,
  paymentAtCheckIn,
  pendingArrival,
  pendingArrivals,
  quote,
  lowerThanBooked,
  roomsForArrival,
  stepProblem,
  suggestedRoom,
  type KeyKind,
  type QuickState,
} from "../mock/quickCheckIn";
import { ID_TYPES } from "../mock/guests";

const STEPS = ["Guest", "Room and key", "Payment"] as const;
const naira = (n: number) => `₦${n.toLocaleString()}`;
const KEY_CHOICES: { id: KeyKind; label: string }[] = [
  { id: "both", label: "Card and passcode" },
  { id: "card", label: "Card only" },
  { id: "pin", label: "Passcode only" },
];

const blank = (): QuickState => ({
  idNumber: "",
  idSeen: false,
  signed: false,
  room: null,
  ready: false,
  keys: "both",
  cards: 1,
  encoded: false,
  code: "",
  method: "Cash",
  cash: 0,
  reference: "",
  po: "",
});

type Done = {
  id: string;
  guest: string;
  room: string;
  type: string;
  cards: number;
  code?: string;
  until: string;
};

/** `arrivalId` "" opens on today's arrivals to pick from. `onClose` closes; `openFull` goes to the full six-step screen. */
export function CheckInDrawer({
  arrivalId,
  staffName,
  onClose,
  openFull,
  openGuests,
}: {
  arrivalId: string;
  staffName: string;
  onClose: () => void;
  openFull: (id: string) => void;
  openGuests: () => void;
}) {
  const [picked, setPicked] = useState(arrivalId);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [s, setS] = useState<QuickState>(blank);
  const [idType, setIdType] = useState(ID_TYPES[0]);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const [shown, setShown] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const set = (patch: Partial<QuickState>) => {
    setS((v) => ({ ...v, ...patch }));
    setError("");
  };

  const a = picked ? pendingArrival(picked) : undefined;
  // A lower room needs a reason, which the full screen asks for.
  const rooms = a ? roomsForArrival(a).filter((r) => r.booked || !lowerThanBooked(a, r.type)) : [];
  const chosen = rooms.find((r) => r.id === s.room);
  const q = a ? quote(a, chosen?.type) : null;
  const problem = a && q ? stepProblem(step, s, q.deposit) : null;
  const checkout = a
    ? new Date(
        BUSINESS_DATE.getFullYear(),
        BUSINESS_DATE.getMonth(),
        BUSINESS_DATE.getDate() + a.nights,
      )
    : BUSINESS_DATE;
  const until = `${fmtDate(checkout)}, ${PROPERTY_PROFILE.checkOutTime}`;

  // Slide in on the next frame, put the focus in the panel, and close on Escape.
  useEffect(() => {
    const t = requestAnimationFrame(() => setShown(true));
    panel.current?.focus();
    return () => cancelAnimationFrame(t);
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  // A new guest starts clean, with the room the desk would pick anyway.
  useEffect(() => {
    if (!a) return;
    const id = suggestedRoom(a);
    setS({
      ...blank(),
      idNumber: a.details?.idNumber ?? "",
      room: id,
      ready: !!id,
    });
    setIdType(ID_TYPES.find((t) => t === a.details?.idType) ?? ID_TYPES[0]);
    setStep(1);
    setTried(false);
  }, [picked]);

  const next = () => {
    if (problem) {
      setTried(true);
      return;
    }
    setTried(false);
    if (step < 3) {
      setStep((step + 1) as 2 | 3);
      return;
    }
    if (!a || !s.room) return;
    setBookingDetails(a.id, { idType, idNumber: s.idNumber.trim() });
    const stay = checkIn(
      a.id,
      s.room,
      q!.nightly,
      paymentAtCheckIn(
        q!.deposit,
        s.method,
        s.method === "Cash" ? undefined : s.reference,
      ),
      staffName,
      {
        cards: s.keys === "pin" ? 0 : s.cards,
        passcode: s.keys !== "card",
        code: s.code,
      },
    );
    if (!stay) {
      setError(
        `Room ${s.room} was just taken. Go back and choose another room.`,
      );
      return;
    }
    const ks = activeKeysFor(stay.id);
    setDone({
      id: stay.id,
      guest: stay.guest,
      room: stay.room,
      type: chosen?.type ?? a.type,
      cards: ks.filter((k) => k.kind === "Card").length,
      code: ks.find((k) => k.kind === "Passcode")?.code,
      until,
    });
    papersFor(...arrivalPapers(stay.id, q!.deposit > 0));
  };

  const label = (text: string) => (
    <p
      className="m-0 mb-2 text-[12px] font-semibold uppercase tracking-[0.06em]"
      style={{ color: INK.caption }}
    >
      {text}
    </p>
  );
  const tick = (on: boolean, text: string, toggle: () => void) => (
    <label
      className="flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm"
      style={{
        borderColor: on ? BRAND_COLOR.solid : LINE,
        color: INK.primary,
        backgroundColor: on ? WASH.picked : "white",
      }}
    >
      <input
        type="checkbox"
        checked={on}
        onChange={toggle}
        className="h-4 w-4 accent-[var(--ring)]"
      />
      {text}
    </label>
  );
  const chip = (on: boolean, text: string, pick: () => void) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={pick}
      className="h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-colors duration-150"
      style={
        on
          ? {
              backgroundImage: BRAND_COLOR.gradient,
              color: "white",
              borderColor: "transparent",
            }
          : {
              borderColor: LINE,
              color: INK.secondary,
              backgroundColor: "white",
            }
      }
    >
      {text}
    </button>
  );
  const input =
    "h-10 w-full rounded-[10px] border bg-white px-3 text-sm outline-none focus:border-[var(--ring)] focus:ring-2 focus:ring-[var(--ring)]/20";

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-40 transition-opacity duration-200"
        style={{
          backgroundColor: SCRIM.drawer,
          backdropFilter: "blur(2px)",
          opacity: shown ? 1 : 0,
        }}
      />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Check in a guest"
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] flex-col bg-white outline-none transition-transform duration-200 ease-out"
        style={{
          borderTopLeftRadius: 20,
          borderBottomLeftRadius: 20,
          boxShadow: SHADOW.drawer,
          transform: shown ? "translateX(0)" : "translateX(24px)",
        }}
      >
        {/* Heading and the three steps */}
        <div
          className="px-6 pt-5 pb-4"
          style={{ borderBottom: `1px solid ${LINE}` }}
        >
          <div className="flex items-center justify-between gap-3">
            <h2
              className="m-0 text-[18px] font-bold"
              style={{ fontFamily: display, color: INK.primary }}
            >
              {done ? "Checked in" : "Check in"}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-slate-100"
              style={{ color: INK.secondary }}
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>
          {!done && a && (
            <ol
              className="relative m-0 mt-4 grid list-none grid-cols-3 p-0"
              aria-label="Steps"
            >
              <span
                aria-hidden="true"
                className="absolute top-[13px] h-[3px] rounded-full"
                style={{
                  left: "16.6%",
                  right: "16.6%",
                  backgroundColor: SURFACE.line,
                }}
              />
              <span
                aria-hidden="true"
                className="absolute top-[13px] h-[3px] rounded-full transition-[width] duration-200"
                style={{
                  left: "16.6%",
                  width: `${(step - 1) * 33.4}%`,
                  backgroundImage: BRAND_COLOR.gradient,
                }}
              />
              {STEPS.map((name, i) => {
                const n = i + 1,
                  reached = n <= step;
                return (
                  <li
                    key={name}
                    className="relative flex flex-col items-center gap-1.5"
                    aria-current={n === step ? "step" : undefined}
                  >
                    <button
                      type="button"
                      disabled={n > step}
                      onClick={() => setStep(n as 1 | 2 | 3)}
                      aria-label={`Step ${n}: ${name}`}
                      className="flex h-[29px] w-[29px] items-center justify-center rounded-full text-[12px] font-bold disabled:cursor-default"
                      style={
                        reached
                          ? {
                              backgroundImage: BRAND_COLOR.gradient,
                              color: "white",
                              boxShadow: BRAND_COLOR.shadow,
                            }
                          : {
                              backgroundColor: "white",
                              color: INK.caption,
                              boxShadow: `inset 0 0 0 2px ${SURFACE.line}`,
                            }
                      }
                    >
                      {n < step ? <Check size={14} strokeWidth={2.5} /> : n}
                    </button>
                    <span
                      className="text-[12px] font-semibold"
                      style={{ color: reached ? INK.primary : INK.caption }}
                    >
                      {name}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {done ? (
            <div className="space-y-4">
              <div
                className="flex items-center gap-3 rounded-2xl px-4 py-3"
                style={{
                  backgroundColor: STATUS.ready.pill,
                  color: STATUS.ready.ink,
                }}
              >
                <Check size={20} strokeWidth={2.5} />
                <p className="m-0 text-sm font-semibold">
                  {done.guest} is in room {done.room}.
                </p>
              </div>
              <KeyCard
                room={done.room}
                type={done.type}
                cards={done.cards}
                code={done.code}
                until={done.until}
              />
              <p className="m-0 text-sm" style={{ color: INK.secondary }}>
                Housekeeping now shows the room as a stayover, and the keys stop
                working at check-out.
              </p>
            </div>
          ) : !a ? (
            <div>
              {label("Today's arrivals")}
              {pendingArrivals().length === 0 ? (
                <p
                  className="m-0 rounded-xl border border-dashed px-4 py-8 text-center text-sm"
                  style={{ borderColor: LINE, color: INK.secondary }}
                >
                  Everyone due today has checked in.
                </p>
              ) : (
                <div className="space-y-2">
                  {pendingArrivals().map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      onClick={() => setPicked(x.id)}
                      className="flex w-full items-center gap-3 rounded-xl border bg-white px-3 py-2.5 text-left transition-transform duration-150 hover:-translate-y-px"
                      style={{ borderColor: LINE }}
                    >
                      <Initials text={x.av} size={34} />
                      <span className="min-w-0 flex-1">
                        <span
                          className="flex items-center gap-2 text-sm font-semibold"
                          style={{ color: INK.primary }}
                        >
                          {x.guest}
                          {x.vip && <StatusPill status="vip" />}
                        </span>
                        <span
                          className="block text-[12px]"
                          style={{ color: INK.secondary }}
                        >
                          {x.type}
                          {x.room ? ` · Rm ${x.room}` : " · no room yet"} · ETA{" "}
                          {x.eta} · {x.nights} night{x.nights > 1 ? "s" : ""}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Who is arriving, on every step */}
              <div
                className="flex items-center gap-3 rounded-2xl border px-4 py-3"
                style={{ borderColor: LINE }}
              >
                <Initials text={a.av} size={40} />
                <div className="min-w-0 flex-1">
                  <p
                    className="m-0 flex flex-wrap items-center gap-2 text-[15px] font-semibold"
                    style={{ color: INK.primary }}
                  >
                    {a.guest}
                    {a.vip && <StatusPill status="vip" />}
                  </p>
                  <p
                    className="m-0 text-[12px]"
                    style={{ color: INK.secondary, ...NUM }}
                  >
                    {a.id} · {a.type} · {a.nights} night
                    {a.nights > 1 ? "s" : ""} · out {fmtDate(checkout)}
                  </p>
                </div>
                {!arrivalId && (
                  <button
                    type="button"
                    onClick={() => setPicked("")}
                    className="text-[13px] font-semibold"
                    style={{ color: BRAND_COLOR.solid }}
                  >
                    Change
                  </button>
                )}
              </div>

              {step === 1 && (
                <>
                  {(a.requests || (a.notes ?? []).length > 0) && (
                    <div
                      className="rounded-xl px-3 py-2.5 text-[13px]"
                      style={{
                        backgroundColor: STATUS.checkedIn.pill,
                        color: STATUS.checkedIn.ink,
                      }}
                    >
                      {a.requests && (
                        <p className="m-0">Requests: {a.requests}</p>
                      )}
                      {(a.notes ?? []).map((n, i) => (
                        <p key={i} className="m-0">
                          {n.kind}: {n.text} ({n.by})
                        </p>
                      ))}
                    </div>
                  )}
                  <div>
                    {label("Identity")}
                    <div className="grid grid-cols-1 gap-2">
                      <select
                        aria-label="ID type"
                        value={idType}
                        onChange={(e) => setIdType(e.target.value)}
                        className={input}
                        style={{ borderColor: LINE, color: INK.primary }}
                      >
                        {ID_TYPES.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                      <input
                        aria-label="ID number"
                        placeholder="ID number"
                        value={s.idNumber}
                        onChange={(e) => set({ idNumber: e.target.value })}
                        className={input}
                        aria-invalid={
                          tried && !s.idNumber.trim() ? true : undefined
                        }
                        style={{
                          borderColor:
                            tried && !s.idNumber.trim()
                              ? STATUS.dirty.ink
                              : LINE,
                          color: INK.primary,
                        }}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    {tick(
                      s.idSeen,
                      `I have seen the guest's ${idType === "NIN" ? "NIN" : idType.toLowerCase()}`,
                      () => set({ idSeen: !s.idSeen }),
                    )}
                    {tick(
                      s.signed,
                      "The guest signed the registration card",
                      () => set({ signed: !s.signed }),
                    )}
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div>
                    {label("Room")}
                    {rooms.length === 0 ? (
                      <p
                        className="m-0 text-sm"
                        style={{ color: INK.secondary }}
                      >
                        No room is free for all {a.nights} nights. Use the full
                        check-in to plan a move.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {rooms.slice(0, 9).map((r) => {
                          const on = s.room === r.id;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              aria-pressed={on}
                              onClick={() =>
                                set({
                                  room: r.id,
                                  ready: r.ready,
                                  encoded: false,
                                  code: "",
                                })
                              }
                              className="rounded-xl border px-2.5 py-2 text-left transition-transform duration-150 hover:-translate-y-px"
                              style={{
                                borderColor: on ? BRAND_COLOR.solid : LINE,
                                boxShadow: on
                                  ? `0 0 0 2px ${BRAND_COLOR.solid}33`
                                  : undefined,
                                backgroundColor: on ? WASH.picked : "white",
                              }}
                            >
                              <span
                                className="block text-[15px] font-bold"
                                style={{
                                  color: INK.primary,
                                  fontFamily: display,
                                  ...NUM,
                                }}
                              >
                                {r.id}
                              </span>
                              <span
                                className="block truncate text-[11px]"
                                style={{ color: INK.secondary }}
                              >
                                {r.type}
                                {r.booked ? " · booked" : ""}
                              </span>
                              <span
                                className="mt-1 block text-[11px] font-semibold"
                                style={{
                                  color: r.ready
                                    ? STATUS.ready.ink
                                    : STATUS.dirty.ink,
                                }}
                              >
                                {r.ready ? r.hkSt : `${r.hkSt}, not ready`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {q?.upgrade && chosen && (
                      <p
                        className="m-0 mt-2 text-[13px]"
                        style={{ color: STATUS.group.ink }}
                      >
                        Upgrade: {chosen.type} at {naira(q.nightly)} a night.
                        The guest pays the room's own rate.
                      </p>
                    )}
                  </div>
                  <div>
                    {label("Keys")}
                    <div className="flex flex-wrap gap-2">
                      {KEY_CHOICES.map((k) => (
                        <span key={k.id}>
                          {chip(s.keys === k.id, k.label, () =>
                            set({ keys: k.id }),
                          )}
                        </span>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {s.keys !== "pin" && (
                        <>
                          <div
                            className="flex h-9 items-center rounded-[10px] border"
                            style={{ borderColor: LINE }}
                            aria-label="Cards to encode"
                          >
                            <button
                              type="button"
                              aria-label="One card fewer"
                              disabled={s.cards <= 1}
                              onClick={() =>
                                set({ cards: s.cards - 1, encoded: false })
                              }
                              className="h-full w-8 disabled:opacity-40"
                              style={{ color: INK.secondary }}
                            >
                              −
                            </button>
                            <span
                              className="w-14 text-center text-[13px] font-semibold"
                              style={{ color: INK.primary }}
                            >
                              {s.cards} card{s.cards > 1 ? "s" : ""}
                            </span>
                            <button
                              type="button"
                              aria-label="One card more"
                              disabled={s.cards >= 3}
                              onClick={() =>
                                set({ cards: s.cards + 1, encoded: false })
                              }
                              className="h-full w-8 disabled:opacity-40"
                              style={{ color: INK.secondary }}
                            >
                              +
                            </button>
                          </div>
                          <PlainButton
                            type="button"
                            disabled={!s.room || !s.ready}
                            onClick={() => set({ encoded: true })}
                            className="inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <CreditCard size={15} strokeWidth={1.75} />
                            {s.encoded ? "Encoded" : "Encode"}
                          </PlainButton>
                        </>
                      )}
                      {s.keys !== "card" && (
                        <PlainButton
                          type="button"
                          disabled={!s.room || !s.ready}
                          onClick={() => set({ code: newPasscode(s.room!) })}
                          className="inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <KeyRound size={15} strokeWidth={1.75} />
                          {s.code ? "New passcode" : "Make passcode"}
                        </PlainButton>
                      )}
                    </div>
                  </div>
                  {s.room && chosen && (
                    <KeyCard
                      room={s.room}
                      type={chosen.type}
                      cards={s.keys === "pin" ? 0 : s.encoded ? s.cards : 0}
                      code={s.keys === "card" ? undefined : s.code || undefined}
                      until={until}
                      draft
                    />
                  )}
                </>
              )}

              {step === 3 && q && (
                <>
                  <div
                    className="rounded-2xl border px-4 py-3"
                    style={{ borderColor: LINE }}
                  >
                    {[
                      [
                        `Room ${s.room}, ${a.nights} × ${naira(q.nightly)}`,
                        naira(q.rooms),
                      ],
                      ...(q.extras > 0
                        ? [["Extras from the booking", naira(q.extras)]]
                        : []),
                      [vatLabel(), naira(q.vat)],
                      ["Stay total", naira(q.total)],
                      ["Already paid", naira(q.paid)],
                    ].map(([k, v]) => (
                      <div
                        key={k}
                        className="flex justify-between py-1 text-sm"
                        style={{
                          color: k === "Stay total" ? INK.primary : INK.secondary,
                          fontWeight: k === "Stay total" ? 600 : 400,
                        }}
                      >
                        <span>{k}</span>
                        <span style={NUM}>{v}</span>
                      </div>
                    ))}
                    <div
                      className="mt-2 flex items-center justify-between rounded-xl px-3 py-2"
                      style={{
                        backgroundColor: STATUS.checkedIn.pill,
                        color: STATUS.checkedIn.ink,
                      }}
                    >
                      <span className="text-sm font-semibold">
                        Deposit due now
                      </span>
                      <span className="text-base font-bold" style={NUM}>
                        {naira(q.deposit)}
                      </span>
                    </div>
                  </div>
                  {q.deposit <= 0 ? (
                    <p
                      className="m-0 text-sm"
                      style={{ color: STATUS.ready.ink }}
                    >
                      {q.paid > 0
                        ? "The deposit is already paid. Nothing to take now."
                        : "The hotel's terms ask for no deposit."}
                    </p>
                  ) : (
                  <div>
                    {label("How the guest pays")}
                    <div className="flex flex-wrap gap-2">
                      {PAY_METHODS.map((m) => (
                        <span key={m}>
                          {chip(
                            s.method === m,
                            m === "Corporate" ? "Company account" : m,
                            () => set({ method: m }),
                          )}
                        </span>
                      ))}
                    </div>
                    <div className="mt-3">
                      {s.method === "Cash" && (
                        <>
                          <input
                            aria-label="Cash received"
                            inputMode="numeric"
                            placeholder={`Cash received, at least ${naira(q.deposit)}`}
                            value={s.cash ? s.cash.toLocaleString() : ""}
                            onChange={(e) =>
                              set({
                                cash:
                                  parseInt(e.target.value.replace(/\D/g, "")) ||
                                  0,
                              })
                            }
                            className={input}
                            style={{
                              borderColor: LINE,
                              color: INK.primary,
                              ...NUM,
                            }}
                          />
                          {s.cash > q.deposit && (
                            <p
                              className="m-0 mt-2 text-sm font-semibold"
                              style={{ color: STATUS.ready.ink }}
                            >
                              Change to give: {naira(s.cash - q.deposit)}
                            </p>
                          )}
                        </>
                      )}
                      {(s.method === "Card" || s.method === "Transfer") && (
                        <input
                          aria-label={`${s.method} reference`}
                          placeholder={
                            s.method === "Card"
                              ? "Card terminal reference"
                              : "Transfer reference"
                          }
                          value={s.reference}
                          onChange={(e) => set({ reference: e.target.value })}
                          className={input}
                          style={{ borderColor: LINE, color: INK.primary }}
                        />
                      )}
                      {s.method === "Corporate" && (
                        <>
                          <input
                            aria-label="Purchase order number"
                            placeholder="Company purchase order number"
                            value={s.po}
                            onChange={(e) => set({ po: e.target.value })}
                            className={input}
                            style={{ borderColor: LINE, color: INK.primary }}
                          />
                          <p
                            className="m-0 mt-2 text-[13px]"
                            style={{ color: INK.secondary }}
                          >
                            Nothing is taken now. The bill moves to the
                            company at check-out.
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                  )}
                </>
              )}
            </>
          )}
        </div>

        {/* What is missing, and the next step */}
        <div
          className="space-y-2 px-6 py-4"
          style={{
            borderTop: `1px solid ${LINE}`,
            backgroundColor: SURFACE.subtle,
            borderBottomLeftRadius: 20,
          }}
        >
          {!done && a && ((tried && problem) || error) && (
            <p
              role="alert"
              className="m-0 text-[13px] font-semibold"
              style={{ color: STATUS.dirty.ink }}
            >
              {error || problem}
            </p>
          )}
          {done && (
            <div className="mb-2 flex gap-2">
              <PlainButton onClick={() => { onClose(); openPaper("registration", done.id); }} className="h-10 flex-1">
                Registration card
              </PlainButton>
              {lastReceipt(done.id) && (
                <PlainButton onClick={() => { onClose(); openPaper("receipt", lastReceipt(done.id)!); }} className="h-10 flex-1">
                  Receipt
                </PlainButton>
              )}
            </div>
          )}
          {done ? (
            <div className="flex gap-2">
              <PlainButton
                type="button"
                onClick={openGuests}
                className="h-10 flex-1"
              >
                Open in-house guests
              </PlainButton>
              <MainButton type="button" onClick={onClose} className="flex-1">
                Done
              </MainButton>
            </div>
          ) : a ? (
            <div className="flex items-center gap-2">
              {step > 1 && (
                <PlainButton
                  type="button"
                  onClick={() => {
                    setStep((step - 1) as 1 | 2);
                    setTried(false);
                  }}
                  className="h-10"
                >
                  Back
                </PlainButton>
              )}
              <MainButton type="button" onClick={next} className="flex-1">
                {step === 1
                  ? "Continue to room and key"
                  : step === 2
                    ? "Continue to payment"
                    : "Complete check-in"}
              </MainButton>
            </div>
          ) : null}
          {!done && (
            <button
              type="button"
              onClick={() => openFull(a?.id ?? "")}
              className="block w-full text-center text-[13px] font-semibold"
              style={{ color: BRAND_COLOR.solid }}
            >
              Open the full check-in (ID dates, vehicle)
            </button>
          )}
        </div>
      </div>
    </>
  );
}

/** The guide's "Digital key preview": a midnight card showing what Access and Security will encode. */
function KeyCard({
  room,
  type,
  cards,
  code,
  until,
  draft,
}: {
  room: string;
  type: string;
  cards: number;
  code?: string;
  until: string;
  draft?: boolean;
}) {
  return (
    <div
      aria-label={`Key for room ${room}`}
      className="relative overflow-hidden rounded-2xl px-5 py-4"
      style={{
        backgroundImage:
          GRADIENT.guestCard,
        color: INK.onDark,
      }}
    >
      <span
        aria-hidden="true"
        className="absolute -right-10 -top-12 h-36 w-36 rounded-full opacity-50"
        style={{ backgroundImage: BRAND_COLOR.logo, filter: "blur(36px)" }}
      />
      <div className="relative flex items-start justify-between">
        <div>
          <p
            className="m-0 text-[11px] font-semibold uppercase tracking-[0.08em]"
            style={{ color: INK.onDarkSoft }}
          >
            {PROPERTY_PROFILE.name}
          </p>
          <p
            className="m-0 mt-1 text-[26px] font-bold leading-8"
            style={{ fontFamily: display, ...NUM }}
          >
            Room {room}
          </p>
          <p className="m-0 text-[13px]" style={{ color: INK.onDarkSoft }}>
            {type}
          </p>
        </div>
        <Nfc
          size={22}
          strokeWidth={1.75}
          style={{ color: ON_DARK.accent }}
          aria-hidden="true"
        />
      </div>
      <div className="relative mt-4 flex items-end justify-between gap-3 text-[13px]">
        <div>
          <p className="m-0" style={{ color: INK.onDarkSoft }}>
            {cards
              ? `${cards} card${cards > 1 ? "s" : ""} ${draft ? "encoded" : "working"}`
              : draft
                ? "No card encoded yet"
                : "No card"}
          </p>
          <p className="m-0" style={{ color: INK.onDarkSoft }}>
            Valid until {until}
          </p>
        </div>
        <div className="text-right">
          <p
            className="m-0 text-[11px] uppercase tracking-[0.08em]"
            style={{ color: INK.onDarkSoft }}
          >
            Door passcode
          </p>
          <p
            className="m-0 text-[18px] font-bold tracking-[0.12em]"
            style={{ fontFamily: "ui-monospace, monospace" }}
          >
            {code ?? "—"}
          </p>
        </div>
      </div>
    </div>
  );
}

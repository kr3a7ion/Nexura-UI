// The Guest Portal, on the hotel's own records (gaps 10, 26 to 28). A guest opens it from the private link the desk gave
// them (#guest/<token>). It shows only their stay, sends what they ask for to the same Guest Requests list the desk and
// Housekeeping already work from, and shows their bill as the desk sees it. At check-out the link stops working.
// Phone first: guests open it on their own phone, so it is one column with tabs at the bottom.
import { useEffect, useState } from "react";
import {
  BedDouble,
  CalendarDays,
  Check,
  ClipboardList,
  House,
  Minus,
  Phone,
  Plus,
  Receipt,
  Send,
} from "lucide-react";
import { display, sans } from "./constants";
import {
  folioSummary,
  paymentsFor,
  stayProgress,
  type Stay,
} from "./mock/frontOffice";
import {
  REQUEST_KINDS,
  addGuestRequest,
  guestRequests,
  isOpenRequest,
  laundryPrices,
  requestDue,
  type GuestRequest,
  type RequestKind,
} from "./mock/guestRequests";
import { hotelDetails } from "./mock/settings";
import { linkStillOpen } from "./mock/guestLinks";
import { StatusPill, NUM } from "./suite/glass";
import { MainButton, PlainButton } from "./suite/kit";
import {
  CARD_SHADOW,
  INK,
  MAIN_FILL,
  STATUS,
  SURFACE,
  TONE,
  type Status,
} from "./tokens";
import { controlClass, controlStyle } from "./ui";

type Tab = "home" | "ask" | "requests" | "bill";
const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;
const time = (d: Date) =>
  d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
/** What the guest sees for each request state, in plain words. */
const STATE: Record<GuestRequest["status"], [Status, string]> = {
  Open: ["checkedIn", "Received"],
  Started: ["inspect", "On the way"],
  Done: ["ready", "Done"],
  "Not done": ["vip", "Couldn't be done"],
};
/** The portal's own name for each request the guest can make. */
const ASKS: { kind: RequestKind; label: string; hint: string }[] = [
  {
    kind: "Towels or toiletries",
    label: "Towels or toiletries",
    hint: "Fresh towels, soap, shampoo",
  },
  {
    kind: "Clean the room",
    label: "Clean my room",
    hint: "Housekeeping comes when you say",
  },
  {
    kind: "Change the bedding",
    label: "Change the bedding",
    hint: "Fresh sheets and pillowcases",
  },
  {
    kind: "Extra bed or cot",
    label: "Extra bed or cot",
    hint: "The desk confirms any charge",
  },
  {
    kind: "Laundry",
    label: "Laundry",
    hint: "Collected from your room, priced per piece",
  },
  {
    kind: "Wake-up call",
    label: "Wake-up call",
    hint: "The desk rings your room",
  },
  {
    kind: "Extend my stay",
    label: "Stay longer",
    hint: "The desk checks the room is free and confirms",
  },
  {
    kind: "Lost key",
    label: "Lost my key card",
    hint: "The desk stops the old card and makes a new one",
  },
  {
    kind: "Allergy or diet note",
    label: "Allergy or diet",
    hint: "So the kitchen knows before you order",
  },
  {
    kind: "Something else",
    label: "Something else",
    hint: "Tell the front desk what you need",
  },
];

function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border bg-white p-5 ${className}`}
      style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
    >
      {children}
    </section>
  );
}

export function GuestPortal({
  stay,
  token,
  onEnded,
}: {
  stay: Stay;
  /** The link this page was opened with. The desk can replace it, and check-out ends it. */
  token: string;
  onEnded: () => void;
}) {
  const hotel = hotelDetails();
  const [tab, setTab] = useState<Tab>("home");
  const [, redraw] = useState(0);
  // The link can end while the page is open (check-out, or the desk made a new link): look again every half minute.
  useEffect(() => {
    const t = window.setInterval(() => {
      if (!linkStillOpen(token, stay.id)) onEnded();
      else redraw((n) => n + 1);
    }, 30_000);
    return () => window.clearInterval(t);
  }, [stay.id, onEnded]);
  const mine = guestRequests().filter((r) => r.stayId === stay.id);
  const first = stay.guest.split(" ")[0];
  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "home", label: "My stay", icon: House },
    { id: "ask", label: "Ask", icon: Send },
    { id: "requests", label: "Requests", icon: ClipboardList },
    { id: "bill", label: "My bill", icon: Receipt },
  ];
  return (
    <div
      className="flex min-h-[100dvh] flex-col"
      style={{ backgroundColor: SURFACE.canvas, fontFamily: sans }}
    >
      <header
        className="sticky top-0 z-20 border-b bg-white px-5 py-3"
        style={{ borderColor: SURFACE.line }}
      >
        <div className="mx-auto flex max-w-[560px] items-center justify-between gap-3">
          <div className="min-w-0">
            <p
              className="m-0 truncate text-[16px] font-bold"
              style={{ color: INK.primary, fontFamily: display }}
            >
              {hotel.name}
            </p>
            <p className="m-0 text-[12px]" style={{ color: INK.caption }}>
              Room {stay.room} · {stay.guest}
            </p>
          </div>
          {hotel.phone && (
            <a
              href={`tel:${hotel.phone.replace(/[^\d+]/g, "")}`}
              aria-label={`Call the front desk on ${hotel.phone}`}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
              style={{ borderColor: SURFACE.line, color: INK.primary }}
            >
              <Phone size={18} />
            </a>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-[560px] flex-1 px-4 pb-28 pt-5">
        {tab === "home" && (
          <Home
            stay={stay}
            first={first}
            open={
              mine.filter((r) => r.status === "Open" || r.status === "Started")
                .length
            }
            go={setTab}
            checkOutTime={hotel.checkOutTime}
          />
        )}
        {tab === "ask" && <Ask stay={stay} open={() => linkStillOpen(token, stay.id)} onEnded={onEnded} onSent={() => setTab("requests")} />}
        {tab === "requests" && <Requests list={mine} go={setTab} />}
        {tab === "bill" && <Bill stay={stay} open={() => linkStillOpen(token, stay.id)} onEnded={onEnded} onAsked={() => setTab("requests")} />}
      </main>
      <nav
        aria-label="Guest portal"
        className="fixed inset-x-0 bottom-0 z-20 border-t bg-white"
        style={{
          borderColor: SURFACE.line,
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <div className="mx-auto grid max-w-[560px] grid-cols-4">
          {tabs.map((t) => {
            const Icon = t.icon,
              on = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={on ? "page" : undefined}
                className="flex h-16 flex-col items-center justify-center gap-1 text-[12px] font-semibold"
                style={{ color: on ? STATUS.checkedIn.ink : INK.caption }}
              >
                <Icon size={20} aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function Home({
  stay,
  first,
  open,
  go,
  checkOutTime,
}: {
  stay: Stay;
  first: string;
  open: number;
  go: (t: Tab) => void;
  checkOutTime?: string;
}) {
  const { done, total } = stayProgress(stay);
  return (
    <div className="space-y-4">
      <div>
        <h1
          className="m-0 text-[26px] font-bold leading-tight"
          style={{ color: INK.primary, fontFamily: display }}
        >
          Welcome, {first}
        </h1>
        <p className="m-0 mt-1 text-[15px]" style={{ color: INK.secondary }}>
          Ask for anything here and the right team is told straight away.
        </p>
      </div>
      <Card>
        <div className="grid grid-cols-2 gap-4">
          <p
            className="m-0 flex items-start gap-2 text-[14px]"
            style={{ color: INK.secondary }}
          >
            <BedDouble
              size={18}
              aria-hidden="true"
              style={{ color: INK.caption }}
            />
            <span>
              Room
              <br />
              <b className="text-[17px]" style={{ color: INK.primary }}>
                {stay.room}
              </b>{" "}
              <span className="text-[13px]">{stay.type}</span>
            </span>
          </p>
          <p
            className="m-0 flex items-start gap-2 text-[14px]"
            style={{ color: INK.secondary }}
          >
            <CalendarDays
              size={18}
              aria-hidden="true"
              style={{ color: INK.caption }}
            />
            <span>
              Check-out
              <br />
              <b className="text-[17px]" style={{ color: INK.primary }}>
                {stay.checkout}
              </b>
              {checkOutTime && (
                <span className="text-[13px]"> by {checkOutTime}</span>
              )}
            </span>
          </p>
        </div>
        <div className="mt-4">
          <div
            className="flex justify-between text-[13px]"
            style={{ color: INK.caption }}
          >
            <span>
              Night {Math.min(total, done + 1)} of {total}
            </span>
            <span>
              {stay.checkin} to {stay.checkout}
            </span>
          </div>
          <div
            className="mt-1.5 h-2 overflow-hidden rounded-full"
            style={{ backgroundColor: SURFACE.subtle }}
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.round(((done + 1) / (total + 1)) * 100)}%`,
                backgroundImage: MAIN_FILL.backgroundImage,
              }}
            />
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => go("ask")}
          className="rounded-2xl p-4 text-left text-white"
          style={MAIN_FILL}
        >
          <Send size={20} aria-hidden="true" />
          <p className="m-0 mt-3 text-[15px] font-bold">Ask for something</p>
          <p className="m-0 text-[13px] opacity-90">
            Towels, cleaning, laundry
          </p>
        </button>
        <button
          type="button"
          onClick={() => go("requests")}
          className="rounded-2xl border bg-white p-4 text-left"
          style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
        >
          <ClipboardList
            size={20}
            aria-hidden="true"
            style={{ color: INK.secondary }}
          />
          <p
            className="m-0 mt-3 text-[15px] font-bold"
            style={{ color: INK.primary }}
          >
            My requests
          </p>
          <p className="m-0 text-[13px]" style={{ color: INK.caption }}>
            {open ? `${open} on the way` : "Nothing waiting"}
          </p>
        </button>
      </div>
      <p className="m-0 text-center text-[13px]" style={{ color: INK.caption }}>
        For meals, call room service. For anything broken in the room, tell the
        front desk.
      </p>
    </div>
  );
}

function Ask({ stay, open, onEnded, onSent }: { stay: Stay; open: () => boolean; onEnded: () => void; onSent: () => void }) {
  const [kind, setKind] = useState<RequestKind | null>(null);
  const [note, setNote] = useState("");
  const [at, setAt] = useState("06:30");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [err, setErr] = useState("");
  const prices = laundryPrices();
  const send = () => {
    if (!kind) return;
    if (!open()) return onEnded();
    const laundry = prices
      .map((p) => ({ item: p.item, price: p.price, qty: qty[p.item] ?? 0 }))
      .filter((l) => l.qty > 0);
    const r = addGuestRequest("Guest (portal)", {
      stayId: stay.id,
      kind,
      note,
      time: kind === "Wake-up call" ? at : undefined,
      laundry,
    });
    if (typeof r === "string") {
      setErr(
        r
          .replace("Write what the guest asked for", "Write what you need")
          .replace(
            "Say what is in the laundry",
            "Choose at least one piece of laundry",
          ) + ".",
      );
      return;
    }
    onSent();
  };
  if (!kind)
    return (
      <div>
        <h1
          className="m-0 text-[24px] font-bold"
          style={{ color: INK.primary, fontFamily: display }}
        >
          What do you need?
        </h1>
        <p
          className="m-0 mb-4 mt-1 text-[15px]"
          style={{ color: INK.secondary }}
        >
          {REQUEST_KINDS["Clean the room"]} or the front desk gets it straight
          away.
        </p>
        <div className="space-y-2.5">
          {ASKS.map((a) => (
            <button
              key={a.kind}
              type="button"
              onClick={() => {
                setKind(a.kind);
                setErr("");
              }}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3.5 text-left"
              style={{ borderColor: SURFACE.line }}
            >
              <span>
                <span
                  className="block text-[15px] font-semibold"
                  style={{ color: INK.primary }}
                >
                  {a.label}
                </span>
                <span
                  className="block text-[13px]"
                  style={{ color: INK.caption }}
                >
                  {a.hint}
                </span>
              </span>
              <Plus
                size={18}
                aria-hidden="true"
                style={{ color: INK.caption }}
              />
            </button>
          ))}
        </div>
      </div>
    );
  const label = ASKS.find((a) => a.kind === kind)!.label;
  const laundryTotal = prices.reduce(
    (n, p) => n + (qty[p.item] ?? 0) * p.price,
    0,
  );
  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setKind(null)}
        className="text-[14px] font-semibold"
        style={{ color: STATUS.checkedIn.ink }}
      >
        ‹ Back
      </button>
      <h1
        className="m-0 text-[24px] font-bold"
        style={{ color: INK.primary, fontFamily: display }}
      >
        {label}
      </h1>
      <Card className="space-y-4">
        {kind === "Wake-up call" && (
          <label
            className="block text-[14px] font-semibold"
            style={{ color: INK.primary }}
          >
            What time?
            <input
              type="time"
              value={at}
              onChange={(e) => {
                setAt(e.target.value);
                setErr("");
              }}
              className={`${controlClass} mt-2 h-12`}
              style={controlStyle()}
            />
          </label>
        )}
        {kind === "Laundry" &&
          (prices.length ? (
            <div>
              {prices.map((p) => {
                const n = qty[p.item] ?? 0;
                return (
                  <div
                    key={p.item}
                    className="flex items-center justify-between gap-3 border-b py-2.5 last:border-b-0"
                    style={{ borderColor: SURFACE.line }}
                  >
                    <span
                      className="text-[15px]"
                      style={{ color: INK.primary }}
                    >
                      {p.item}
                      <span
                        className="block text-[13px]"
                        style={{ color: INK.caption, ...NUM }}
                      >
                        {naira(p.price)} each
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`One less ${p.item}`}
                        disabled={!n}
                        onClick={() =>
                          setQty((q) => ({ ...q, [p.item]: n - 1 }))
                        }
                        className="flex h-10 w-10 items-center justify-center rounded-xl border disabled:opacity-40"
                        style={{ borderColor: SURFACE.line }}
                      >
                        <Minus size={16} />
                      </button>
                      <span
                        className="w-6 text-center text-[16px] font-bold"
                        style={{ color: INK.primary, ...NUM }}
                      >
                        {n}
                      </span>
                      <button
                        type="button"
                        aria-label={`One more ${p.item}`}
                        onClick={() => {
                          setQty((q) => ({ ...q, [p.item]: n + 1 }));
                          setErr("");
                        }}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border"
                        style={{ borderColor: SURFACE.line }}
                      >
                        <Plus size={16} />
                      </button>
                    </span>
                  </div>
                );
              })}
              {laundryTotal > 0 && (
                <p
                  className="m-0 mt-2 text-right text-[14px]"
                  style={{ color: INK.secondary }}
                >
                  Goes on your bill when it is returned:{" "}
                  <b style={{ color: INK.primary, ...NUM }}>
                    {naira(laundryTotal)}
                  </b>
                </p>
              )}
            </div>
          ) : (
            <p className="m-0 text-[14px]" style={{ color: INK.secondary }}>
              Laundry prices aren't set yet. Ask the front desk, or choose
              Something else.
            </p>
          ))}
        <label
          className="block text-[14px] font-semibold"
          style={{ color: INK.primary }}
        >
          {kind === "Something else"
            ? "What do you need?"
            : "Anything to add? (optional)"}
          <textarea
            value={note}
            onChange={(e) => {
              setNote(e.target.value.slice(0, 300));
              setErr("");
            }}
            rows={3}
            className={`${controlClass} mt-2 rounded-xl py-3`}
            style={controlStyle()}
            placeholder={
              kind === "Clean the room" ? "For example: after 2 pm, please" : ""
            }
          />
        </label>
        {err && (
          <p
            role="alert"
            className="m-0 text-[14px]"
            style={{ color: TONE.danger.ink }}
          >
            {err}
          </p>
        )}
        <MainButton full onClick={send}>
          <Send size={16} aria-hidden="true" />
          Send to the hotel
        </MainButton>
      </Card>
    </div>
  );
}

function Requests({
  list,
  go,
}: {
  list: GuestRequest[];
  go: (t: Tab) => void;
}) {
  return (
    <div>
      <h1
        className="m-0 mb-4 text-[24px] font-bold"
        style={{ color: INK.primary, fontFamily: display }}
      >
        My requests
      </h1>
      {list.length === 0 ? (
        <Card className="text-center">
          <p className="m-0 text-[15px]" style={{ color: INK.secondary }}>
            You haven't asked for anything yet.
          </p>
          <div className="mt-4 flex justify-center">
            <MainButton onClick={() => go("ask")}>
              <Send size={16} aria-hidden="true" />
              Ask for something
            </MainButton>
          </div>
        </Card>
      ) : (
        <ul className="m-0 list-none space-y-2.5 p-0">
          {list.map((r) => {
            const [tone, word] = STATE[r.status];
            return (
              <li key={r.id}>
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className="m-0 text-[15px] font-semibold"
                        style={{ color: INK.primary }}
                      >
                        {ASKS.find((a) => a.kind === r.kind)?.label ?? r.kind}
                      </p>
                      <p
                        className="m-0 mt-0.5 text-[13px]"
                        style={{ color: INK.caption }}
                      >
                        Sent {time(r.at)}
                        {r.kind === "Wake-up call"
                          ? `, for ${time(requestDue(r))}`
                          : ""}{" "}
                        · {r.dept}
                      </p>
                      {r.laundry.length > 0 && (
                        <p className="m-0 mt-1.5 text-[14px]" style={{ color: INK.secondary }}>
                          {r.laundry.map((l) => `${l.qty} × ${l.item}`).join(", ")}
                        </p>
                      )}
                      {r.note && (
                        <p
                          className="m-0 mt-1.5 text-[14px]"
                          style={{ color: INK.secondary }}
                        >
                          {r.note}
                        </p>
                      )}
                      {r.status === "Not done" && r.reason && (
                        <p
                          className="m-0 mt-1.5 text-[14px]"
                          style={{ color: TONE.danger.ink }}
                        >
                          {r.reason}
                        </p>
                      )}
                    </div>
                    <StatusPill status={tone} label={word} />
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Bill({
  stay,
  open,
  onEnded,
  onAsked,
}: {
  stay: Stay;
  open: () => boolean;
  onEnded: () => void;
  onAsked: () => void;
}) {
  const f = folioSummary(stay.id);
  const paid = paymentsFor(stay.id);
  const asked = guestRequests().some(
    (r) => r.stayId === stay.id && r.kind === "Pay my bill" && isOpenRequest(r),
  );
  const [err, setErr] = useState("");
  // Paying online needs a payment provider, which comes with the backend. Until then the guest asks and the desk
  // brings the card machine or sends the bank details.
  const askToPay = (how: string) => {
    if (!open()) return onEnded();
    const r = addGuestRequest("Guest (portal)", {
      stayId: stay.id,
      kind: "Pay my bill",
      note: `${how}. ${naira(Math.max(0, f.balance))} left to pay`,
      laundry: [],
    });
    if (typeof r === "string") setErr(r);
    else onAsked();
  };
  const rows: [string, number][] = [
    ...f.kinds.map((k) => [k.kind, k.total] as [string, number]),
    ...(f.discount ? [["Discount", -f.discount] as [string, number]] : []),
    ["Paid so far", -f.paid],
  ];
  return (
    <div>
      <h1
        className="m-0 text-[24px] font-bold"
        style={{ color: INK.primary, fontFamily: display }}
      >
        My bill
      </h1>
      <p className="m-0 mb-4 mt-1 text-[15px]" style={{ color: INK.secondary }}>
        As the front desk sees it now. Pay any time before check-out.
      </p>
      <Card>
        <dl className="m-0">
          {rows.map(([k, v]) => (
            <div
              key={k}
              className="flex justify-between gap-3 border-b py-2.5 last:border-b-0"
              style={{ borderColor: SURFACE.line }}
            >
              <dt className="text-[15px]" style={{ color: INK.secondary }}>
                {k}
              </dt>
              <dd
                className="m-0 text-[15px] font-semibold"
                style={{ color: INK.primary, ...NUM }}
              >
                {v < 0 ? `−${naira(-v)}` : naira(v)}
              </dd>
            </div>
          ))}
        </dl>
        <div
          className="mt-3 flex items-center justify-between rounded-xl px-4 py-3"
          style={{
            backgroundColor:
              f.balance > 0 ? STATUS.dirty.pill : STATUS.ready.pill,
          }}
        >
          <span
            className="text-[15px] font-semibold"
            style={{
              color: f.balance > 0 ? STATUS.dirty.ink : STATUS.ready.ink,
            }}
          >
            {f.balance > 0 ? (
              "Left to pay"
            ) : (
              <span className="flex items-center gap-1.5">
                <Check size={16} aria-hidden="true" />
                All paid
              </span>
            )}
          </span>
          <span
            className="text-[20px] font-bold"
            style={{ color: INK.primary, ...NUM }}
          >
            {naira(Math.max(0, f.balance))}
          </span>
        </div>
      </Card>
      {f.balance > 0 && (
        <Card className="mt-4">
          <h2 className="m-0 text-[17px] font-semibold" style={{ color: INK.primary }}>
            Pay now
          </h2>
          {asked ? (
            <p className="m-0 mt-1.5 text-[15px]" style={{ color: INK.secondary }}>
              The front desk has your request and will be in touch shortly.
            </p>
          ) : (
            <>
              <p className="m-0 mt-1.5 text-[15px]" style={{ color: INK.secondary }}>
                Choose how you want to pay and the front desk takes it from there.
              </p>
              <div className="mt-3 flex flex-col gap-2">
                <MainButton className="h-11 w-full text-[15px]" onClick={() => askToPay("Bring the card machine to my room")}>
                  Card, in my room
                </MainButton>
                <PlainButton className="h-11 w-full text-[15px]" onClick={() => askToPay("Send me the bank transfer details")}>
                  Bank transfer
                </PlainButton>
              </div>
            </>
          )}
          {err && (
            <p role="alert" className="m-0 mt-2 text-[14px]" style={{ color: STATUS.dirty.ink }}>
              {err}
            </p>
          )}
        </Card>
      )}
      {paid.length > 0 && (
        <Card className="mt-4">
          <h2 className="m-0 text-[17px] font-semibold" style={{ color: INK.primary }}>
            Payments received
          </h2>
          <ul className="m-0 mt-2 list-none p-0">
            {paid.map((p, i) => (
              <li
                key={i}
                className="flex justify-between gap-3 border-b py-2.5 last:border-b-0"
                style={{ borderColor: SURFACE.line }}
              >
                <span className="text-[15px]" style={{ color: INK.secondary }}>
                  {p.method}
                  {p.ref ? ` · ${p.ref}` : ""}
                </span>
                <span className="text-[15px] font-semibold" style={{ color: INK.primary, ...NUM }}>
                  {naira(p.amount)}
                </span>
              </li>
            ))}
          </ul>
          <p className="m-0 mt-2 text-[13px]" style={{ color: INK.caption }}>
            The front desk prints a full receipt at check-out.
          </p>
        </Card>
      )}
    </div>
  );
}

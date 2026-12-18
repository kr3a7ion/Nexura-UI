// Store House home, in the design guide's look: three figures, a card for every store in the hotel (what it holds, what
// runs low, what it asked for), then the requests waiting on the store house and what the store house must reorder.
// Everything is read from the stores, requests and orders (mock/inventoryHome.ts). Issue here is the same
// issueRequisition() as the Requests screen, so its rules (store house staff, not your own request, enough stock) hold.
import { useState } from "react";
import { PackageCheck, ShoppingCart } from "lucide-react";
import { useOpens } from "../opens";
import type { Screen, Toast } from "../../constants";
import { display } from "../../constants";
import {
  reorderList,
  storeFigures,
  storeSummary,
  waitingRequests,
} from "../../mock/inventoryHome";
import { issueRequisition } from "../../mock/requisitions";
import {
  BRAND_COLOR,
  CARD_SHADOW,
  INK,
  STATUS,
  SURFACE,
  type Status,
} from "../../tokens";
import { Initials, NUM, StatusPill } from "../glass";
import { MainButton, PageHead, PlainButton } from "../kit";

type Nav = (screen: Screen, label: string, param?: string) => void;
const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function Figure({
  label,
  value,
  note,
  tone,
  onClick,
}: {
  label: string;
  value: string;
  note: string;
  tone: Status;
  onClick?: () => void;
}) {
  const body = (
    <>
      <p
        className="m-0 text-[13px] font-semibold"
        style={{ color: INK.secondary }}
      >
        {label}
      </p>
      <p
        className="m-0 mt-1 text-[26px] font-bold leading-8"
        style={{ color: INK.primary, fontFamily: display, ...NUM }}
      >
        {value}
      </p>
      <div className="mt-2">
        <StatusPill status={tone} label={note} />
      </div>
    </>
  );
  const cls = "rounded-2xl border bg-white px-5 py-4 text-left",
    style = { borderColor: SURFACE.line, boxShadow: CARD_SHADOW };
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`${cls} transition-transform duration-150 hover:-translate-y-px`}
      style={style}
    >
      {body}
    </button>
  ) : (
    <section aria-label={label} className={cls} style={style}>
      {body}
    </section>
  );
}

export default function InventoryHome({
  nav,
  add,
  staffName,
  role,
}: {
  nav: Nav;
  add: (t: Omit<Toast, "id">) => void;
  staffName: string;
  role: string;
}) {
  const opens = useOpens();
  const [, redraw] = useState(0);
  const f = storeFigures(),
    stores = storeSummary(),
    waiting = waitingRequests(),
    reorder = reorderList();
  const go = (screen: Screen, label: string, param?: string) =>
    opens(screen) && nav(screen, label, param);
  // What waits on the store house: requests to issue, orders to receive and
  // orders to approve. The figure opens the queue where that work is done.
  const pending = f.waiting + f.toReceive + f.toApprove;
  const pendingScreen: [Screen, string] | null =
    f.waiting && opens("store-requests")
      ? ["store-requests", "Requests"]
      : f.toReceive + f.toApprove && opens("purchase-orders")
        ? ["purchase-orders", "Purchase Orders"]
        : opens("store-requests")
          ? ["store-requests", "Requests"]
          : null;
  const pendingTarget = pendingScreen
    ? () => nav(pendingScreen[0], pendingScreen[1])
    : undefined;
  const issue = (id: string, store: string) => {
    const err = issueRequisition(id, staffName, role);
    if (err) add({ type: "error", title: err });
    else {
      add({
        type: "success",
        title: `${id} issued to ${store}`,
        body: "The person who asked has been told.",
      });
      redraw((n) => n + 1);
    }
  };
  // The store house first, then the stores that need something, then the rest by name.
  const ordered = [...stores].sort(
    (a, b) =>
      Number(b.store === "Store house") - Number(a.store === "Store house") ||
      b.low + b.waitingRequests - (a.low + a.waitingRequests) ||
      a.store.localeCompare(b.store),
  );

  return (
    <div>
      <PageHead
        title="Store House"
        sub="Every store in the hotel, what it holds and what needs attention."
        actions={
          <>
            {opens("store-requests") && (
              <PlainButton
                onClick={() => nav("store-requests", "Requests")}
                className="inline-flex items-center gap-1.5"
              >
                <PackageCheck size={15} strokeWidth={1.75} />
                Requests
              </PlainButton>
            )}
            {opens("purchase-orders") && (
              <MainButton
                onClick={() => nav("purchase-orders", "Purchase Orders")}
                className="inline-flex items-center gap-1.5"
              >
                <ShoppingCart size={16} strokeWidth={1.75} />
                Purchase orders
              </MainButton>
            )}
          </>
        }
      />

      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <Figure
          label="Stock value, all stores"
          value={naira(f.value)}
          note={plural(f.stores, "store", "stores")}
          tone="checkedIn"
        />
        <Figure
          label="At or under reorder level"
          value={String(f.lowHere + f.lowElsewhere)}
          note={`${f.lowHere} in the store house, ${f.lowElsewhere} in departments`}
          tone={f.lowHere ? "dirty" : "inspected"}
          onClick={
            opens("products") ? () => nav("products", "Products") : undefined
          }
        />
        <Figure
          label="Waiting on the store house"
          value={String(pending)}
          note={
            [
              f.waiting ? plural(f.waiting, "request", "requests") : "",
              f.toReceive ? `${plural(f.toReceive, "order", "orders")} to receive` : "",
              f.toApprove ? `${f.toApprove} to approve` : "",
            ]
              .filter(Boolean)
              .join(", ") || "Nothing waiting"
          }
          tone={pending ? "group" : "inspected"}
          onClick={pendingTarget}
        />
      </div>

      <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section
          aria-label="Requests waiting"
          className="min-w-0 rounded-2xl border bg-white px-5 py-4"
          style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
        >
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2
              className="m-0 text-[15px] font-semibold"
              style={{ color: INK.primary, fontFamily: display }}
            >
              Requests waiting
            </h2>
            {opens("store-requests") && (
              <button
                onClick={() => nav("store-requests", "Requests")}
                className="text-[13px] font-semibold"
                style={{ color: BRAND_COLOR.solid }}
              >
                All requests
              </button>
            )}
          </div>
          {waiting.length === 0 ? (
            <p
              className="m-0 rounded-xl px-3 py-2.5 text-sm font-semibold"
              style={{
                backgroundColor: STATUS.inspected.pill,
                color: STATUS.inspected.ink,
              }}
            >
              Every request is answered.
            </p>
          ) : (
            <ul className="m-0 list-none space-y-2 p-0">
              {waiting.slice(0, 5).map((r) => (
                <li
                  key={r.id}
                  className="rounded-xl border px-3 py-2.5"
                  style={{ borderColor: SURFACE.line }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className="m-0 text-sm font-semibold"
                        style={{ color: INK.primary }}
                      >
                        {r.store}{" "}
                        <span
                          className="text-[12px] font-normal"
                          style={{ color: INK.caption }}
                        >
                          {r.id}
                        </span>
                      </p>
                      <p
                        className="m-0 mt-0.5 text-[13px]"
                        style={{ color: INK.secondary }}
                      >
                        {r.lineText.join(", ")}
                      </p>
                      <p
                        className="m-0 mt-1 flex items-center gap-1.5 text-[12px]"
                        style={{ color: INK.caption }}
                      >
                        <Initials text={initials(r.askedBy)} size={20} />
                        {r.askedBy}
                        {r.note ? ` · ${r.note}` : ""}
                      </p>
                    </div>
                    {r.short.length ? (
                      <StatusPill
                        status="dirty"
                        label={`Short: ${r.short.join(", ")}`}
                      />
                    ) : (
                      <MainButton
                        onClick={() => issue(r.id, r.store)}
                        className="h-9 px-3"
                      >
                        Issue
                      </MainButton>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-label="To reorder in the store house"
          className="min-w-0 rounded-2xl border bg-white px-5 py-4"
          style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
        >
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2
              className="m-0 text-[15px] font-semibold"
              style={{ color: INK.primary, fontFamily: display }}
            >
              To reorder in the store house
            </h2>
            {opens("purchase-orders") && reorder.length > 0 && (
              <button
                onClick={() => nav("purchase-orders", "Purchase Orders")}
                className="text-[13px] font-semibold"
                style={{ color: BRAND_COLOR.solid }}
              >
                Raise an order
              </button>
            )}
          </div>
          {reorder.length === 0 ? (
            <p
              className="m-0 rounded-xl px-3 py-2.5 text-sm font-semibold"
              style={{
                backgroundColor: STATUS.inspected.pill,
                color: STATUS.inspected.ink,
              }}
            >
              Nothing is under its reorder level.
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {reorder.slice(0, 6).map((x) => {
                const pct = x.min
                  ? Math.min(100, Math.round((x.left / x.min) * 100))
                  : 0;
                return (
                  <li
                    key={x.sku}
                    className="flex items-center gap-3 py-2"
                    style={{ borderTop: `1px solid ${SURFACE.line}` }}
                  >
                    <span
                      className="min-w-0 flex-1 truncate text-sm"
                      style={{ color: INK.primary }}
                    >
                      {x.name}
                    </span>
                    <span
                      className="h-1 w-24 shrink-0 overflow-hidden rounded"
                      style={{ backgroundColor: SURFACE.line }}
                      role="img"
                      aria-label={`${x.left} left of a ${x.min} reorder level`}
                    >
                      <span
                        className="block h-full rounded"
                        style={{
                          width: `${pct}%`,
                          backgroundImage: STATUS.dirty.bar,
                        }}
                      />
                    </span>
                    <span
                      className="shrink-0 whitespace-nowrap text-right text-[13px] font-semibold"
                      style={{
                        color: x.left ? STATUS.dirty.ink : STATUS.vip.ink,
                        ...NUM,
                      }}
                    >
                      {x.left} of {x.min} {x.unit}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <h2
        className="m-0 mb-3 text-[15px] font-semibold"
        style={{ color: INK.primary, fontFamily: display }}
      >
        Every store
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {ordered.map((s) => {
          const okShare = s.items
            ? Math.round(((s.items - s.low) / s.items) * 100)
            : 100;
          return (
            <button
              key={s.store}
              type="button"
              onClick={() => go("inv-stores", "Stores", s.store)}
              aria-label={`Open ${s.store}`}
              className="rounded-2xl border bg-white px-4 py-3.5 text-left transition-transform duration-150 hover:-translate-y-px"
              style={{
                borderColor:
                  s.store === "Store house" ? BRAND_COLOR.solid : SURFACE.line,
                boxShadow: CARD_SHADOW,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p
                    className="m-0 truncate text-[15px] font-semibold"
                    style={{ color: INK.primary }}
                  >
                    {s.store}
                  </p>
                  <p
                    className="m-0 text-[12px]"
                    style={{ color: INK.secondary }}
                  >
                    {s.dept === s.store ? "Main store" : s.dept}
                  </p>
                </div>
                {s.waitingRequests > 0 && (
                  <StatusPill
                    status="group"
                    label={`${s.waitingRequests} asked`}
                  />
                )}
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span
                  className="text-[18px] font-bold"
                  style={{ color: INK.primary, fontFamily: display, ...NUM }}
                >
                  {naira(s.value)}
                </span>
                <span className="text-[12px]" style={{ color: INK.secondary }}>
                  {plural(s.items, "item", "items")}
                </span>
              </div>
              <div
                className="mt-2 h-1 overflow-hidden rounded"
                style={{
                  backgroundColor: s.low ? STATUS.dirty.pill : SURFACE.line,
                }}
              >
                <div
                  className="h-full rounded"
                  style={{
                    width: `${okShare}%`,
                    backgroundImage: STATUS.ready.bar,
                  }}
                />
              </div>
              <p
                className="m-0 mt-1.5 text-[12px] font-semibold"
                style={{ color: s.low ? STATUS.dirty.ink : STATUS.ready.ink }}
              >
                {s.low
                  ? `${s.low} low`
                  : s.items
                    ? "All above reorder level"
                    : "Nothing stocked yet"}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

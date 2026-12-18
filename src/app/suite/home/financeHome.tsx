// Finance home, on the design guide's Screen 5: the day's three figures, then a tabbed ledger: guest folios,
// company accounts, room rates and the night audit. Every number is read from the data (mock/financeHome.ts);
// each row and button opens the full screen where the work is done.
import { useState } from "react";
import { Download, MoonStar } from "lucide-react";
import { useOpens } from "../opens";
import type { Screen } from "../../constants";
import { display } from "../../constants";
import { Totals } from "../../FinanceScreens";
import { businessDay } from "../../mock/day";
import {
  accountRows,
  financeToday,
  folioRows,
  ledgerFigures,
  rateRows,
  type FolioState,
} from "../../mock/financeHome";
import { downloadCsv } from "../../ui";
import {
  BRAND_COLOR,
  CARD_SHADOW,
  INK,
  STATUS,
  SURFACE,
  type Status,
} from "../../tokens";
import { NUM, StatusPill } from "../glass";
import { MainButton, PageHead, PlainButton } from "../kit";

type Nav = (screen: Screen, label: string, param?: string) => void;
const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;
const TABS = [
  "Guest folios",
  "Company accounts",
  "Room rates",
  "Night audit",
] as const;
type Tab = (typeof TABS)[number];
const FOLIO_TONE: Record<FolioState, Status> = {
  Settled: "inspected",
  Owes: "dirty",
  "In credit": "group",
};
const ACCOUNT_TONE: Record<string, Status> = {
  Clear: "inspected",
  Owes: "checkedIn",
  "Near limit": "dirty",
  "Over limit": "vip",
};

function Figure({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  tone: Status;
}) {
  return (
    <section
      aria-label={label}
      className="rounded-2xl border bg-white px-5 py-4"
      style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
    >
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
    </section>
  );
}

const th =
  "h-11 px-4 text-left text-[12px] font-semibold uppercase tracking-[0.05em] whitespace-nowrap";
const td = "h-[52px] px-4 text-sm whitespace-nowrap";

export default function FinanceHome({ nav }: { nav: Nav }) {
  const opens = useOpens();
  const [tab, setTab] = useState<Tab>("Guest folios");
  const f = ledgerFigures(),
    day = financeToday(),
    folios = folioRows(),
    accts = accountRows(),
    rates = rateRows();
  const go = (screen: Screen, label: string) =>
    opens(screen) && nav(screen, label);
  const exportTab = () => {
    if (tab === "Guest folios")
      downloadCsv("folios.csv", [
        ["Folio", "Guest", "Room", "Charged", "Paid", "Balance", "Status"],
        ...folios.map((r) => [
          r.folio,
          r.guest,
          r.room,
          r.charged,
          r.paid,
          r.due,
          r.state,
        ]),
      ]);
    else if (tab === "Company accounts")
      downloadCsv("company-accounts.csv", [
        ["Account", "Name", "Contact", "Credit limit", "Balance", "Status"],
        ...accts.map((a) => [
          a.id,
          a.name,
          a.contact,
          a.creditLimit,
          a.balance,
          a.state,
        ]),
      ]);
    else if (tab === "Room rates")
      downloadCsv("room-rates.csv", [
        ["Code", "Room type", "Rooms", "Sold tonight", "Price", "Average paid"],
        ...rates.map((r) => [
          r.code,
          r.name,
          r.rooms,
          r.sold,
          r.base,
          r.average,
        ]),
      ]);
    else
      downloadCsv("day-totals.csv", [
        ["Item", "Amount"],
        ...Object.entries(day.totals.revenue).map(([k, v]) => [k, v]),
        ["VAT", day.totals.vat],
        ...Object.entries(day.totals.payments).map(([k, v]) => [
          `Paid by ${k}`,
          v,
        ]),
      ]);
  };
  const head = (cols: [string, boolean?][]) => (
    <thead>
      <tr style={{ backgroundColor: SURFACE.subtle, color: INK.caption }}>
        {cols.map(([c, right]) => (
          <th
            key={c}
            className={th}
            style={{ textAlign: right ? "right" : "left" }}
          >
            {c}
          </th>
        ))}
      </tr>
    </thead>
  );
  const row =
    "cursor-pointer transition-colors duration-150 hover:bg-[#F8FAFC]";

  return (
    <div>
      <PageHead
        title="Billing, rates and night audit"
        sub={`Where ${businessDay().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} stands.`}
        actions={
          <>
            <PlainButton
              onClick={exportTab}
              className="inline-flex items-center gap-1.5"
            >
              <Download size={15} strokeWidth={1.75} />
              Export CSV
            </PlainButton>
            {opens("night-audit") && (
              <MainButton
                onClick={() => nav("night-audit", "Night audit")}
                className="inline-flex items-center gap-1.5"
              >
                <MoonStar size={16} strokeWidth={1.75} />
                Night audit
              </MainButton>
            )}
          </>
        }
      />

      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <Figure
          label="Revenue today, with VAT"
          value={naira(f.revenue)}
          note={`${naira(f.taken)} taken`}
          tone="checkedIn"
        />
        <Figure
          label="Balances still due"
          value={naira(f.due)}
          note={`${f.owingGuests} guest${f.owingGuests === 1 ? "" : "s"}, ${f.owingAccounts} compan${f.owingAccounts === 1 ? "y" : "ies"}`}
          tone={f.due ? "dirty" : "inspected"}
        />
        <Figure
          label="ADR / RevPAR tonight"
          value={`${naira(f.adr)} / ${naira(f.revpar)}`}
          note={`${f.sold} of ${f.toSell} rooms sold`}
          tone="group"
        />
      </div>

      <section
        className="overflow-hidden rounded-2xl border bg-white"
        style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
      >
        <div
          role="tablist"
          aria-label="Ledger"
          className="flex gap-1 overflow-x-auto px-3"
          style={{ borderBottom: `1px solid ${SURFACE.line}` }}
        >
          {TABS.map((t) => {
            const on = tab === t,
              badge =
                t === "Night audit" && day.blockers.length
                  ? day.blockers.length
                  : 0;
            return (
              <button
                key={t}
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t)}
                className="relative flex h-12 items-center gap-1.5 whitespace-nowrap px-3 text-sm font-semibold transition-colors duration-150"
                style={{ color: on ? INK.primary : INK.secondary }}
              >
                {t}
                {badge > 0 && (
                  <span
                    className="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: STATUS.dirty.pill,
                      color: STATUS.dirty.ink,
                    }}
                  >
                    {badge}
                  </span>
                )}
                {on && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-0 h-[3px] rounded-full"
                    style={{ backgroundImage: BRAND_COLOR.gradient }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" aria-label={tab} className="overflow-x-auto">
          {tab === "Guest folios" && (
            <table className="w-full border-collapse">
              {head([
                ["Guest"],
                ["Room"],
                ["Folio"],
                ["Charged", true],
                ["Paid", true],
                ["Status"],
                ["Balance", true],
              ])}
              <tbody>
                {folios.map((r) => (
                  <tr
                    key={r.stayId}
                    className={row}
                    style={{ borderTop: `1px solid ${SURFACE.line}` }}
                    onClick={() => go("finance-folio", "Folios")}
                  >
                    <td className={td} style={{ color: INK.primary }}>
                      <span className="font-semibold">{r.guest}</span>
                      {r.leaving && (
                        <span className="ml-2">
                          <StatusPill status="dirty" label="Leaving today" />
                        </span>
                      )}
                    </td>
                    <td className={td} style={{ color: INK.secondary, ...NUM }}>
                      {r.room}
                    </td>
                    <td className={td} style={{ color: INK.secondary }}>
                      {r.folio}
                    </td>
                    <td
                      className={td}
                      style={{
                        color: INK.secondary,
                        textAlign: "right",
                        ...NUM,
                      }}
                    >
                      {naira(r.charged)}
                    </td>
                    <td
                      className={td}
                      style={{
                        color: INK.secondary,
                        textAlign: "right",
                        ...NUM,
                      }}
                    >
                      {naira(r.paid)}
                    </td>
                    <td className={td}>
                      <StatusPill
                        status={FOLIO_TONE[r.state]}
                        label={r.state}
                      />
                    </td>
                    <td
                      className={td}
                      style={{
                        color:
                          r.due > 0
                            ? STATUS.dirty.ink
                            : r.due < 0
                              ? STATUS.group.ink
                              : INK.primary,
                        textAlign: "right",
                        fontWeight: 600,
                        ...NUM,
                      }}
                    >
                      {r.due < 0 ? `${naira(-r.due)} over` : naira(r.due)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "Company accounts" && (
            <table className="w-full border-collapse">
              {head([
                ["Company"],
                ["Contact"],
                ["Credit limit", true],
                ["Used", true],
                ["Status"],
                ["Balance", true],
              ])}
              <tbody>
                {accts.map((a) => (
                  <tr
                    key={a.id}
                    className={row}
                    style={{ borderTop: `1px solid ${SURFACE.line}` }}
                    onClick={() => go("city-ledger", "City ledger")}
                  >
                    <td className={td} style={{ color: INK.primary }}>
                      <span className="font-semibold">{a.name}</span>
                      <span
                        className="ml-2 text-[12px]"
                        style={{ color: INK.caption }}
                      >
                        {a.id}
                      </span>
                    </td>
                    <td className={td} style={{ color: INK.secondary }}>
                      {a.contact}
                    </td>
                    <td
                      className={td}
                      style={{
                        color: INK.secondary,
                        textAlign: "right",
                        ...NUM,
                      }}
                    >
                      {naira(a.creditLimit)}
                    </td>
                    <td className={td} style={{ textAlign: "right" }}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-1 w-16 overflow-hidden rounded"
                          style={{ backgroundColor: SURFACE.line }}
                        >
                          <span
                            className="block h-full rounded"
                            style={{
                              width: `${Math.min(100, Math.round(a.used * 100))}%`,
                              backgroundImage:
                                a.used >= 0.8
                                  ? STATUS.dirty.bar
                                  : BRAND_COLOR.gradient,
                            }}
                          />
                        </span>
                        <span style={{ color: INK.secondary, ...NUM }}>
                          {Math.round(a.used * 100)}%
                        </span>
                      </span>
                    </td>
                    <td className={td}>
                      <StatusPill
                        status={ACCOUNT_TONE[a.state]}
                        label={a.state}
                      />
                    </td>
                    <td
                      className={td}
                      style={{
                        color: INK.primary,
                        textAlign: "right",
                        fontWeight: 600,
                        ...NUM,
                      }}
                    >
                      {naira(a.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "Room rates" && (
            <table className="w-full border-collapse">
              {head([
                ["Room type"],
                ["Rooms", true],
                ["Sold tonight", true],
                ["Occupancy"],
                ["Price a night", true],
                ["Average paid", true],
              ])}
              <tbody>
                {rates.map((r) => (
                  <tr
                    key={r.code}
                    className={row}
                    style={{ borderTop: `1px solid ${SURFACE.line}` }}
                    onClick={() => go("rate-management", "Rate Management")}
                  >
                    <td className={td} style={{ color: INK.primary }}>
                      <span className="font-semibold">{r.name}</span>
                      <span
                        className="ml-2 text-[12px]"
                        style={{ color: INK.caption }}
                      >
                        {r.code}
                      </span>
                    </td>
                    <td
                      className={td}
                      style={{
                        color: INK.secondary,
                        textAlign: "right",
                        ...NUM,
                      }}
                    >
                      {r.rooms}
                    </td>
                    <td
                      className={td}
                      style={{
                        color: INK.secondary,
                        textAlign: "right",
                        ...NUM,
                      }}
                    >
                      {r.sold}
                    </td>
                    <td className={td}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-1 w-24 overflow-hidden rounded"
                          style={{ backgroundColor: SURFACE.line }}
                        >
                          <span
                            className="block h-full rounded"
                            style={{
                              width: `${r.rooms ? Math.round((r.sold / r.rooms) * 100) : 0}%`,
                              backgroundImage: BRAND_COLOR.gradient,
                            }}
                          />
                        </span>
                        <span style={{ color: INK.secondary, ...NUM }}>
                          {r.rooms ? Math.round((r.sold / r.rooms) * 100) : 0}%
                        </span>
                      </span>
                    </td>
                    <td
                      className={td}
                      style={{
                        color: INK.primary,
                        textAlign: "right",
                        fontWeight: 600,
                        ...NUM,
                      }}
                    >
                      {naira(r.base)}
                    </td>
                    <td
                      className={td}
                      style={{
                        color:
                          r.average && r.average < r.base
                            ? STATUS.dirty.ink
                            : INK.secondary,
                        textAlign: "right",
                        ...NUM,
                      }}
                    >
                      {r.average ? naira(r.average) : "None sold"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "Night audit" && (
            <div className="grid gap-6 p-5 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div>
                <h2
                  className="m-0 mb-2 text-[15px] font-semibold"
                  style={{ color: INK.primary, fontFamily: display }}
                >
                  The day so far
                </h2>
                <Totals t={day.totals} />
              </div>
              <div className="space-y-4">
                <div>
                  <h2
                    className="m-0 mb-2 text-[15px] font-semibold"
                    style={{ color: INK.primary, fontFamily: display }}
                  >
                    Before the day can close
                  </h2>
                  {day.blockers.length ? (
                    <ul className="m-0 list-none space-y-2 p-0">
                      {day.blockers.map((b) => (
                        <li key={b.text}>
                          <button
                            onClick={() => go(b.screen, b.label)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-colors duration-150 hover:bg-[#F8FAFC]"
                            style={{
                              borderColor: SURFACE.line,
                              color: STATUS.dirty.ink,
                            }}
                          >
                            {b.text}
                            <span aria-hidden="true">›</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p
                      className="m-0 rounded-xl px-3 py-2.5 text-sm font-semibold"
                      style={{
                        backgroundColor: STATUS.inspected.pill,
                        color: STATUS.inspected.ink,
                      }}
                    >
                      Nothing left. The day can be closed.
                    </p>
                  )}
                </div>
                <div
                  className="rounded-xl border px-3 py-2.5 text-sm"
                  style={{
                    borderColor: SURFACE.line,
                    color: day.waiting ? STATUS.dirty.ink : INK.secondary,
                  }}
                >
                  {day.waiting
                    ? `${day.waiting} ${day.waiting === 1 ? "refund or write-off waits" : "refunds and write-offs wait"} on a manager.`
                    : "No refunds or write-offs waiting."}
                  {day.waiting > 0 && opens("refund-processing") && (
                    <button
                      onClick={() =>
                        nav("refund-processing", "Refunds and write-offs")
                      }
                      className="ml-1 font-semibold"
                      style={{ color: BRAND_COLOR.solid }}
                    >
                      See them
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

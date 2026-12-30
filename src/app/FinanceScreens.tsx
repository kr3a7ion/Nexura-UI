// Finance screens on mock/finance.ts (PRD E2, F): the night audit, the day's payments, the city ledger, guest folios,
// and refunds and write-offs. Lists use the shared List layout (suite/layouts.tsx); a row opens its record in a drawer.
import { papersFor } from "./suite/Paper";
import { vatLabel } from "./mock/tax";
import { useState } from "react";
import { Circle, CircleCheck } from "lucide-react";
import type { Screen, Toast } from "./constants";
import { display } from "./constants";
import { INK, STATUS, SURFACE, type Status } from "./tokens";
import { Dialog, Field, Segmented, controlClass, controlStyle } from "./ui";
import { NUM, StatusPill } from "./suite/glass";
import { Figure, MainButton, PageHead, PlainButton } from "./suite/kit";
import {
  DataTable,
  DetailCard,
  Drawer,
  Facts,
  FilterBar,
} from "./suite/layouts";
import {
  CHARGES,
  STAYS,
  balanceOf,
  chargesTotal,
  paymentsFor,
  refundsToPay,
  takePayment,
  type Stay,
} from "./mock/frontOffice";
import { approvalsOf, askAgain, type Approval } from "./mock/approvals";
import { RefundsToPay } from "./suite/RefundsToPay";
import { businessDay } from "./mock/day";
import {
  addAccount,
  isFinance,
  accountBalance,
  accountLines,
  accountReceipts,
  accounts,
  auditBlockers,
  closedDays,
  dayTotals,
  moveToAccount,
  paymentsToday,
  receiveOnAccount,
  refund,
  runNightAudit,
  writeOff,
  type Account,
  type Blocker,
  type DayTotals,
} from "./mock/finance";

type Add = (t: Omit<Toast, "id">) => void;
type Nav = (s: Screen, label: string, param?: string) => void;
type Row = [string, React.ReactNode];
const naira = (n: number) => `₦${n.toLocaleString()}`;
const money = (n: number, tone?: Status) => (
  <span style={{ ...NUM, color: tone ? STATUS[tone].ink : undefined }}>
    {naira(n)}
  </span>
);
const dayLabel = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
const sum = (r: Record<string, number>) =>
  Object.values(r).reduce((a, b) => a + b, 0);
/** A sub-heading inside a drawer or card. */
const Sub = ({ children }: { children: React.ReactNode }) => (
  <h3
    className="m-0 mb-1 mt-5 text-[13px] font-bold"
    style={{ color: INK.primary, fontFamily: display }}
  >
    {children}
  </h3>
);
const Quiet = ({ children }: { children: React.ReactNode }) => (
  <p className="m-0 py-2 text-[13px]" style={{ color: INK.caption }}>
    {children}
  </p>
);

/** The day's totals, used by the audit, a closed day and the Finance home. */
export function Totals({ t }: { t: DayTotals }) {
  const pay = Object.entries(t.payments).sort();
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div>
        <Sub>Revenue</Sub>
        <Facts
          rows={[
            ...Object.entries(t.revenue)
              .sort()
              .map(([k, v]): Row => [k, money(v)]),
            [vatLabel(), money(t.vat)],
            [
              "Revenue with VAT",
              <b key="r">{money(sum(t.revenue) + t.vat)}</b>,
            ],
          ]}
        />
      </div>
      <div>
        <Sub>Payments</Sub>
        <Facts
          rows={[
            ...(pay.length
              ? pay.map(
                  ([k, v]): Row => [k, money(v, v < 0 ? "vip" : undefined)],
                )
              : [["None yet", money(0)] as Row]),
            ["Taken today", <b key="p">{money(sum(t.payments))}</b>],
            ["Restaurant charged to rooms", money(t.roomCharges)],
            [
              "Balances still due",
              money(t.balancesDue, t.balancesDue ? "dirty" : undefined),
            ],
          ]}
        />
      </div>
    </div>
  );
}

const AUDIT_ROWS: { kind: Blocker["kind"]; label: string }[] = [
  { kind: "arrivals", label: "Arrivals checked in or marked no-show" },
  { kind: "departures", label: "Guests due out checked out or extended" },
  { kind: "bills", label: "Restaurant bills closed" },
  { kind: "approvals", label: "Approvals decided" },
];

export function NightAuditScreen({
  add,
  nav,
  staffName,
  role,
}: {
  add: Add;
  nav: Nav;
  staffName: string;
  role: string;
}) {
  const [, redraw] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const blockers = auditBlockers(),
    t = dayTotals(),
    past = closedDays().slice().reverse();
  const close = () => {
    const r = runNightAudit(staffName, role);
    setConfirm(false);
    if (typeof r === "string") add({ type: "error", title: r });
    else
      add({
        type: "success",
        title: `${dayLabel(r.date)} closed`,
        body: `The business day is now ${dayLabel(businessDay())}.`,
      });
    redraw((n) => n + 1);
  };
  const done = AUDIT_ROWS.length - new Set(blockers.map((b) => b.kind)).size;
  return (
    <div>
      <PageHead
        title="Night audit"
        sub={`Closes ${dayLabel(businessDay())}. Everything on the list must be done first; then the day's totals are kept and the next day starts.`}
      />
      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <DetailCard
          title="Before closing"
          actions={
            <StatusPill
              status={blockers.length ? "dirty" : "ready"}
              label={`${done} of ${AUDIT_ROWS.length} done`}
            />
          }
        >
          <ul className="m-0 list-none p-0">
            {AUDIT_ROWS.map(({ kind, label }) => {
              const b = blockers.find((x) => x.kind === kind);
              return (
                <li
                  key={kind}
                  className="flex items-start gap-2.5 border-t py-2.5 text-[13px] first:border-t-0"
                  style={{ borderColor: SURFACE.line }}
                >
                  {b ? (
                    <Circle
                      size={18}
                      aria-label="Not done"
                      style={{ color: STATUS.dirty.ink }}
                      className="mt-0.5 shrink-0"
                    />
                  ) : (
                    <CircleCheck
                      size={18}
                      aria-label="Done"
                      style={{ color: STATUS.ready.ink }}
                      className="mt-0.5 shrink-0"
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span style={{ color: INK.primary }}>{label}</span>
                    {b && (
                      <button
                        type="button"
                        onClick={() => nav(b.screen, b.label)}
                        className="block text-left font-semibold underline-offset-4 hover:underline"
                        style={{ color: STATUS.dirty.ink }}
                      >
                        {b.text}. Open {b.label}
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-4">
            {blockers.length ? (
              <Quiet>The day can be closed once every item is ticked.</Quiet>
            ) : (
              <MainButton full onClick={() => setConfirm(true)}>
                Close the day
              </MainButton>
            )}
          </div>
        </DetailCard>
        <DetailCard title={`Totals for ${dayLabel(businessDay())}`}>
          <Totals t={t} />
        </DetailCard>
      </div>
      {past.length > 0 && (
        <div className="mt-4">
          <DetailCard title="Closed days">
            {past.map((d) => (
              <details
                key={d.at.getTime()}
                className="border-t py-2.5 first:border-t-0"
                style={{ borderColor: SURFACE.line }}
              >
                <summary
                  className="cursor-pointer text-[13px]"
                  style={{ color: INK.primary }}
                >
                  {dayLabel(d.date)}, closed by {d.closedBy}: revenue{" "}
                  {naira(sum(d.totals.revenue) + d.totals.vat)}, payments{" "}
                  {naira(sum(d.totals.payments))}
                </summary>
                <div className="mt-2">
                  <Totals t={d.totals} />
                </div>
              </details>
            ))}
          </DetailCard>
        </div>
      )}
      {confirm && (
        <Dialog
          title="Close the day?"
          sub={`${dayLabel(businessDay())} will be locked with its totals, and ${dayLabel(new Date(businessDay().getTime() + 864e5))} starts. This cannot be undone.`}
          onClose={() => setConfirm(false)}
          footer={
            <>
              <PlainButton onClick={() => setConfirm(false)}>
                Cancel
              </PlainButton>
              <MainButton onClick={close}>Close the day</MainButton>
            </>
          }
        >
          <p className="m-0 text-sm" style={{ color: INK.primary }}>
            Revenue with VAT {naira(sum(t.revenue) + t.vat)}; payments{" "}
            {naira(sum(t.payments))}.
          </p>
        </Dialog>
      )}
    </div>
  );
}

type SourceChip = "All" | "Front desk" | "Restaurant" | "City ledger";
const SOURCES: SourceChip[] = [
  "All",
  "Front desk",
  "Restaurant",
  "City ledger",
];
export function PaymentsToday() {
  const [q, setQ] = useState("");
  const [source, setSource] = useState<SourceChip>("All");
  const [method, setMethod] = useState("All");
  const all = paymentsToday().map((p, i) => ({ ...p, key: String(i) }));
  const methods = ["All", ...new Set(all.map((p) => p.method))];
  const inSource = (s: SourceChip) =>
    all.filter((p) => s === "All" || p.source.startsWith(s));
  const rows = inSource(source).filter(
    (p) =>
      (method === "All" || p.method === method) &&
      `${p.source} ${p.by}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const byMethod = (m: string) =>
    all.filter((p) => p.method === m).reduce((n, p) => n + p.amount, 0);
  const others = [...new Set(all.map((p) => p.method))].filter((m) => m !== "Cash" && m !== "Card").sort();
  const otherTotal = others.reduce((n, m) => n + byMethod(m), 0);
  return (
    <div>
      <PageHead
        title="Payments"
        sub={`Every payment taken on ${dayLabel(businessDay())}, at the desk, the restaurant and on company accounts. The night audit starts a new list.`}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure
          label="Taken today"
          value={naira(all.reduce((n, p) => n + p.amount, 0))}
          note={`${all.length} payments`}
          tone="ready"
        />
        <Figure
          label="Cash"
          value={naira(byMethod("Cash"))}
          note="Count the drawers"
          tone="dirty"
        />
        <Figure
          label="Card"
          value={naira(byMethod("Card"))}
          note="Match the terminal"
          tone="checkedIn"
        />
        {/* Everything that isn't cash or card (transfers, cheques, refunds), so the four figures add up to the total. */}
        <Figure
          label="Transfer and other"
          value={naira(otherTotal)}
          note={others.length ? others.map((m) => `${m} ${naira(byMethod(m))}`).join(" · ") : "Match the bank"}
          tone="group"
        />
      </div>
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search guest, bill or staff"
        chips={SOURCES.map((id) => ({
          id,
          label: id,
          count: inSource(id).length,
        }))}
        chip={source}
        onChip={setSource}
      >
        <select
          aria-label="Paid by"
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className={`${controlClass} h-10 max-w-[180px]`}
          style={controlStyle()}
        >
          {methods.map((m) => (
            <option key={m} value={m}>
              {m === "All" ? "Any method" : m}
            </option>
          ))}
        </select>
      </FilterBar>
      <DataTable
        rows={rows}
        rowKey={(p) => p.key}
        rowLabel={(p) => `${p.source}, ${naira(p.amount)}`}
        empty={{
          title: "No payments",
          body: all.length
            ? "Nothing matches these filters."
            : "No payments taken yet today.",
        }}
        columns={[
          {
            label: "From",
            cell: (p) => <b style={{ color: INK.primary }}>{p.source}</b>,
          },
          { label: "Paid by", cell: (p) => p.method },
          {
            label: "Amount",
            cell: (p) => money(p.amount, p.amount < 0 ? "vip" : undefined),
            align: "right",
          },
          { label: "Taken by", cell: (p) => p.by, phoneHide: true },
        ]}
      />
    </div>
  );
}

/** How much of an account's credit is used, as a pill: amber from 75%, red from 90%. */
const creditTone = (a: Account): Status => {
  const used = accountBalance(a.id) / a.creditLimit;
  return used >= 0.9 ? "vip" : used >= 0.75 ? "dirty" : "ready";
};

export function CityLedger({
  add,
  staffName,
  role,
}: {
  add: Add;
  staffName: string;
  role: string;
}) {
  const [, redraw] = useState(0);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string>();
  const [dialog, setDialog] = useState<null | "pay" | "move" | "new">(null);
  const all = accounts();
  const rows = all.filter((a) =>
    `${a.name} ${a.contact}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const open = all.find((a) => a.id === openId);
  const owed = all.reduce((n, a) => n + accountBalance(a.id), 0);
  const done = (r: string | null, ok: string) => {
    if (r) {
      add({ type: "error", title: r });
      return;
    }
    add({ type: "success", title: ok });
    setDialog(null);
    redraw((n) => n + 1);
  };
  return (
    <div>
      <PageHead
        title="City ledger"
        sub="Companies the hotel bills later. A guest's balance moves to their company before they check out; the company pays the account."
        actions={
          isFinance(staffName, role) && (
            <MainButton onClick={() => setDialog("new")}>
              Open an account
            </MainButton>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Figure
          label="Owed by companies"
          value={naira(owed)}
          note={`${all.length} ${all.length === 1 ? "account" : "accounts"}`}
          tone="group"
        />
        <Figure
          label="Near their limit"
          value={String(all.filter((a) => creditTone(a) !== "ready").length)}
          note="75% or more used"
          tone="dirty"
        />
      </div>
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search company or contact"
      />
      <DataTable
        rows={rows}
        rowKey={(a) => a.id}
        rowLabel={(a) => a.name}
        onRow={(a) => setOpenId(a.id)}
        empty={{
          title: "No company accounts",
          body: q
            ? "Nothing matches that search."
            : "Companies billed later show here.",
        }}
        columns={[
          {
            label: "Company",
            cell: (a) => <b style={{ color: INK.primary }}>{a.name}</b>,
          },
          {
            label: "Owes",
            cell: (a) => money(accountBalance(a.id)),
            align: "right",
          },
          {
            label: "Credit limit",
            cell: (a) => money(a.creditLimit),
            align: "right",
            phoneHide: true,
          },
          {
            label: "Credit left",
            cell: (a) => (
              <StatusPill
                status={creditTone(a)}
                label={naira(a.creditLimit - accountBalance(a.id))}
              />
            ),
          },
        ]}
      />
      {open && (
        <Drawer
          eyebrow={open.id}
          title={open.name}
          onClose={() => {
            setOpenId(undefined);
            setDialog(null);
          }}
          footer={
            <div className="flex w-full flex-wrap gap-2">
              <MainButton onClick={() => setDialog("pay")}>
                Receive payment
              </MainButton>
              <PlainButton onClick={() => setDialog("move")}>
                Move a guest's balance here
              </PlainButton>
            </div>
          }
        >
          <Facts
            rows={[
              ["Contact", open.contact],
              ["Owes", <b key="o">{money(accountBalance(open.id))}</b>],
              ["Credit limit", money(open.creditLimit)],
              [
                "Credit left",
                <StatusPill
                  key="c"
                  status={creditTone(open)}
                  label={naira(open.creditLimit - accountBalance(open.id))}
                />,
              ],
            ]}
          />
          <Sub>Charges</Sub>
          {accountLines(open.id).length ? (
            <Facts
              rows={accountLines(open.id).map(
                (r): Row => [
                  `${STAYS.find((s) => s.id === r.stayId)?.guest ?? r.stayId}: ${r.desc}`,
                  money(r.amount + r.tax),
                ],
              )}
            />
          ) : (
            <Quiet>Nothing charged to this account.</Quiet>
          )}
          <Sub>Paid</Sub>
          {accountReceipts(open.id).length ? (
            <Facts
              rows={accountReceipts(open.id).map(
                (r): Row => [
                  `${r.method}${r.ref ? `, ${r.ref}` : ""}`,
                  money(r.amount),
                ],
              )}
            />
          ) : (
            <Quiet>Nothing paid yet.</Quiet>
          )}
        </Drawer>
      )}
      {dialog === "new" && (
        <AccountDialog
          onClose={() => setDialog(null)}
          onSave={(x) =>
            done(
              addAccount(staffName, role, x),
              `Account opened for ${x.name.trim()}`,
            )
          }
        />
      )}
      {open && dialog === "pay" && (
        <ReceiveDialog
          owed={accountBalance(open.id)}
          onClose={() => setDialog(null)}
          onSave={(amount, method, ref) =>
            done(
              receiveOnAccount(staffName, role, open.id, amount, method, ref),
              `${naira(amount)} received from ${open.name}`,
            )
          }
        />
      )}
      {open && dialog === "move" && (
        <MoveDialog
          onClose={() => setDialog(null)}
          onSave={(stayId) =>
            done(
              moveToAccount(staffName, role, stayId, open.id),
              `Balance moved to ${open.name}`,
            )
          }
        />
      )}
    </div>
  );
}

/** A new company account: who it is, who gets the bill, and how much they may owe. */
function AccountDialog({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (x: { name: string; contact: string; creditLimit: number }) => void;
}) {
  const [f, setF] = useState({ name: "", contact: "", limit: "" });
  const input = (id: string, key: keyof typeof f, digits = false) => (
    <input
      id={id}
      inputMode={digits ? "numeric" : undefined}
      value={f[key]}
      onChange={(e) =>
        setF({
          ...f,
          [key]: digits ? e.target.value.replace(/\D/g, "") : e.target.value,
        })
      }
      className={controlClass}
      style={controlStyle()}
    />
  );
  return (
    <Dialog
      title="Open a company account"
      sub="The hotel can then bill this company after its guests leave."
      onClose={onClose}
      footer={
        <>
          <PlainButton onClick={onClose}>Cancel</PlainButton>
          <MainButton
            onClick={() =>
              onSave({
                name: f.name,
                contact: f.contact,
                creditLimit: Number(f.limit),
              })
            }
          >
            Open the account
          </MainButton>
        </>
      }
    >
      <Field label="Company" htmlFor="ca-name" required>
        {input("ca-name", "name")}
      </Field>
      <Field
        label="Who gets the bill"
        htmlFor="ca-contact"
        hint="A name and a phone number."
        required
      >
        {input("ca-contact", "contact")}
      </Field>
      <Field
        label="Credit limit (₦)"
        htmlFor="ca-limit"
        hint="The most they may owe before new bills are refused."
        required
      >
        {input("ca-limit", "limit", true)}
      </Field>
    </Dialog>
  );
}

function ReceiveDialog({
  owed,
  onClose,
  onSave,
}: {
  owed: number;
  onClose: () => void;
  onSave: (amount: number, method: string, ref: string) => void;
}) {
  const [amount, setAmount] = useState(String(owed)),
    [method, setMethod] = useState<"Transfer" | "Cheque" | "Card" | "Cash">(
      "Transfer",
    ),
    [ref, setRef] = useState("");
  return (
    <Dialog
      title="Receive payment"
      sub={`The account owes ${naira(owed)}.`}
      onClose={onClose}
      footer={
        <>
          <PlainButton onClick={onClose}>Cancel</PlainButton>
          <MainButton onClick={() => onSave(Number(amount), method, ref)}>
            Receive payment
          </MainButton>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Amount (₦)" htmlFor="cl-amount">
          <input
            id="cl-amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
            className={controlClass}
            style={controlStyle()}
          />
        </Field>
        <Segmented
          label="Paid by"
          options={["Transfer", "Cheque", "Card", "Cash"] as const}
          value={method}
          onChange={setMethod}
        />
        <Field
          label="Reference"
          htmlFor="cl-ref"
          hint="Transfer or cheque number"
        >
          <input
            id="cl-ref"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            className={controlClass}
            style={controlStyle()}
          />
        </Field>
      </div>
    </Dialog>
  );
}

function MoveDialog({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (stayId: string) => void;
}) {
  const owing = STAYS.filter((s) => balanceOf(s) > 0).sort((a, b) =>
    a.room.localeCompare(b.room),
  );
  const [stay, setStay] = useState(owing[0]?.id ?? "");
  return (
    <Dialog
      title="Move a guest's balance here"
      sub="Everything the guest still owes moves to the account. Do this before the guest checks out."
      onClose={onClose}
      footer={
        <>
          <PlainButton onClick={onClose}>Cancel</PlainButton>
          <MainButton disabled={!stay} onClick={() => onSave(stay)}>
            Move balance
          </MainButton>
        </>
      }
    >
      {owing.length ? (
        <Field label="Guest" htmlFor="cl-stay">
          <select
            id="cl-stay"
            value={stay}
            onChange={(e) => setStay(e.target.value)}
            className={controlClass}
            style={controlStyle()}
          >
            {owing.map((s) => (
              <option key={s.id} value={s.id}>
                Room {s.room}, {s.guest}: {naira(balanceOf(s))}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <Quiet>No guest in house owes anything.</Quiet>
      )}
    </Dialog>
  );
}

// ── Folios, refunds and write-offs.
type FolioChip = "due" | "over" | "settled" | "all";
const FOLIO_WORD: Record<FolioChip, string> = {
  due: "Balance due",
  over: "Overpaid",
  settled: "Settled",
  all: "All",
};
const folioChip = (s: Stay): Exclude<FolioChip, "all"> => {
  const b = balanceOf(s);
  return b > 0 ? "due" : b < 0 ? "over" : "settled";
};
const balancePill = (s: Stay) => {
  const b = balanceOf(s);
  return b > 0 ? (
    <StatusPill status="dirty" label={naira(b)} />
  ) : b < 0 ? (
    <StatusPill status="vip" label={`${naira(-b)} over`} />
  ) : (
    <StatusPill status="ready" label="Settled" />
  );
};
type FolioAction = null | "pay" | "refund" | "writeoff" | "account";

export function FinanceFolios({
  add,
  staffName,
  role,
}: {
  add: Add;
  staffName: string;
  role: string;
}) {
  const [, redraw] = useState(0);
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<FolioChip>("due");
  const [openId, setOpenId] = useState<string>();
  const [action, setAction] = useState<FolioAction>(null);
  const all = [...STAYS].sort((a, b) => a.room.localeCompare(b.room));
  const rows = all.filter(
    (s) =>
      (chip === "all" || folioChip(s) === chip) &&
      `${s.room} ${s.guest} ${s.folio}`
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const open = all.find((s) => s.id === openId);
  const done = (r: string | null | boolean, ok: string) => {
    if (typeof r === "string" && r !== "Asked") {
      add({ type: "error", title: r });
      return;
    }
    if (r === false) {
      add({ type: "error", title: "Enter an amount above zero" });
      return;
    }
    add({
      type: "success",
      title: r === "Asked" ? `${ok}: waiting for a manager` : ok,
    });
    setAction(null);
    redraw((n) => n + 1);
  };
  const lines = open ? (CHARGES[open.id] ?? []) : [];
  const bal = open ? balanceOf(open) : 0;
  return (
    <div>
      <PageHead
        title="Folios"
        sub="Every guest's bill. Payments go through at once; refunds and write-offs wait for a manager. A company's guest can have the balance moved to the city ledger."
      />
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search room, guest or folio"
        chips={(["due", "over", "settled", "all"] as FolioChip[]).map((id) => ({
          id,
          label: FOLIO_WORD[id],
          count:
            id === "all"
              ? all.length
              : all.filter((s) => folioChip(s) === id).length,
        }))}
        chip={chip}
        onChip={setChip}
      />
      <DataTable
        rows={rows}
        rowKey={(s) => s.id}
        rowLabel={(s) => `Room ${s.room}, ${s.guest}`}
        onRow={(s) => {
          setOpenId(s.id);
          setAction(null);
        }}
        empty={{
          title:
            chip === "due"
              ? "Every guest is paid up"
              : chip === "over"
                ? "Nobody has paid more than they owe"
                : "No folios",
          body: "Try another filter.",
        }}
        columns={[
          {
            label: "Guest",
            cell: (s) => (
              <span className="min-w-0">
                <b style={{ color: INK.primary }}>{s.guest}</b>
                <span
                  className="block text-[12px]"
                  style={{ color: INK.caption }}
                >
                  Room {s.room}
                </span>
              </span>
            ),
          },
          { label: "Folio", cell: (s) => s.folio, phoneHide: true },
          {
            label: "Charges",
            cell: (s) => money(chargesTotal(s.id)),
            align: "right",
            phoneHide: true,
          },
          {
            label: "Paid",
            cell: (s) => money(s.paid),
            align: "right",
            phoneHide: true,
          },
          { label: "Balance", cell: balancePill, align: "right" },
        ]}
      />
      {open && (
        <Drawer
          eyebrow={`${open.folio} · ${open.checkin} to ${open.checkout}`}
          title={`Room ${open.room}, ${open.guest}`}
          onClose={() => {
            setOpenId(undefined);
            setAction(null);
          }}
          footer={
            <div className="grid w-full grid-cols-2 gap-2">
              <MainButton disabled={bal <= 0} onClick={() => setAction("pay")}>
                Take payment
              </MainButton>
              <PlainButton
                disabled={bal <= 0}
                onClick={() => setAction("account")}
              >
                Move to an account
              </PlainButton>
              <PlainButton
                disabled={bal >= 0}
                onClick={() => setAction("refund")}
              >
                Refund
              </PlainButton>
              <PlainButton
                danger
                disabled={bal <= 0}
                onClick={() => setAction("writeoff")}
              >
                Write off
              </PlainButton>
            </div>
          }
        >
          <Facts
            rows={[
              ["Balance", balancePill(open)],
              ["Charges", money(chargesTotal(open.id))],
              ["Paid", money(open.paid)],
            ]}
          />
          <Sub>Charges</Sub>
          {lines.length ? (
            <Facts
              rows={lines.map(
                (r): Row => [
                  `${r.date}, ${r.desc}${r.movedTo ? ` (moved to ${accounts().find((a) => a.id === r.movedTo)?.name ?? r.movedTo})` : r.reversed ? " (voided)" : ""}`,
                  r.reversed || r.movedTo ? (
                    <span key="x" style={{ ...NUM, color: INK.caption }}>
                      {naira(r.amount + r.tax)}
                    </span>
                  ) : (
                    money(r.amount + r.tax, r.amount < 0 ? "ready" : undefined)
                  ),
                ],
              )}
            />
          ) : (
            <Quiet>No charges yet.</Quiet>
          )}
          <Sub>Payments</Sub>
          {paymentsFor(open.id).length ? (
            <Facts
              rows={paymentsFor(open.id).map(
                (p): Row => [
                  `${p.at}, ${p.method}${p.ref ? `, ${p.ref}` : ""}`,
                  money(p.amount, p.amount < 0 ? "vip" : undefined),
                ],
              )}
            />
          ) : (
            <Quiet>Nothing paid yet.</Quiet>
          )}
        </Drawer>
      )}
      {open && action && action !== "account" && (
        <AmountDialog
          title={
            action === "pay"
              ? "Take payment"
              : action === "refund"
                ? "Refund the guest"
                : "Write off part of the bill"
          }
          sub={
            action === "pay"
              ? `${open.guest} owes ${naira(Math.max(bal, 0))}.`
              : action === "refund"
                ? `Up to ${naira(Math.max(-bal, 0))}. A manager approves it.`
                : `Up to ${naira(Math.max(bal, 0))}. A manager approves it.`
          }
          start={
            action === "pay"
              ? Math.max(bal, 0)
              : action === "refund"
                ? Math.max(-bal, 0)
                : 0
          }
          needsReason={action !== "pay"}
          withMethod={action === "pay"}
          action={
            action === "pay"
              ? "Take payment"
              : action === "refund"
                ? "Ask to refund"
                : "Ask to write off"
          }
          onClose={() => setAction(null)}
          onSave={(amount, extra) => {
            if (action === "pay") {
              const taken = takePayment(open.id, amount, extra, staffName);
              done(taken, `${naira(amount)} taken from ${open.guest}`);
              if (taken) papersFor(["Receipt on payment", open.id]);
            } else if (action === "refund")
              done(
                refund(staffName, role, open.id, amount, extra),
                "Refund asked",
              );
            else
              done(
                writeOff(staffName, role, open.id, amount, extra),
                "Write-off asked",
              );
          }}
        />
      )}
      {open && action === "account" && (
        <AccountPickDialog
          onClose={() => setAction(null)}
          onSave={(id) =>
            done(
              moveToAccount(staffName, role, open.id, id),
              "Balance moved to the city ledger",
            )
          }
        />
      )}
    </div>
  );
}

function AmountDialog({
  title,
  sub,
  start,
  needsReason,
  withMethod,
  action,
  onClose,
  onSave,
}: {
  title: string;
  sub: string;
  start: number;
  needsReason: boolean;
  withMethod: boolean;
  action: string;
  onClose: () => void;
  onSave: (amount: number, extra: string) => void;
}) {
  const [amount, setAmount] = useState(start ? String(start) : ""),
    [method, setMethod] = useState<"Card" | "Cash" | "Transfer">("Card"),
    [reason, setReason] = useState("");
  return (
    <Dialog
      title={title}
      sub={sub}
      onClose={onClose}
      footer={
        <>
          <PlainButton onClick={onClose}>Cancel</PlainButton>
          <MainButton
            onClick={() =>
              onSave(Number(amount || NaN), withMethod ? method : reason)
            }
          >
            {action}
          </MainButton>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Amount (₦)" htmlFor="fn-amount">
          <input
            id="fn-amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
            className={controlClass}
            style={controlStyle()}
          />
        </Field>
        {withMethod && (
          <Segmented
            label="Paid by"
            options={["Card", "Cash", "Transfer"] as const}
            value={method}
            onChange={setMethod}
          />
        )}
        {needsReason && (
          <Field label="Reason" htmlFor="fn-reason">
            <input
              id="fn-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={controlClass}
              style={controlStyle()}
            />
          </Field>
        )}
      </div>
    </Dialog>
  );
}

function AccountPickDialog({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (accountId: string) => void;
}) {
  const [id, setId] = useState(accounts()[0]?.id ?? "");
  return (
    <Dialog
      title="Move to an account"
      sub="Everything the guest still owes goes to the company's account."
      onClose={onClose}
      footer={
        <>
          <PlainButton onClick={onClose}>Cancel</PlainButton>
          <MainButton onClick={() => onSave(id)}>Move balance</MainButton>
        </>
      }
    >
      <Field label="Company" htmlFor="fn-account">
        <select
          id="fn-account"
          value={id}
          onChange={(e) => setId(e.target.value)}
          className={controlClass}
          style={controlStyle()}
        >
          {accounts().map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}: owes {naira(accountBalance(a.id))} of{" "}
              {naira(a.creditLimit)}
            </option>
          ))}
        </select>
      </Field>
    </Dialog>
  );
}

type AskChip = "Waiting" | "Approved" | "Declined" | "All";
const ASK_TONE: Record<Approval["status"], Status> = {
  Waiting: "dirty",
  Approved: "ready",
  Declined: "vip",
} as Record<Approval["status"], Status>;
export function RefundsAndWriteOffs({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [, refresh] = useState(0);
  const [again, setAgain] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<AskChip>("Waiting");
  const [openId, setOpenId] = useState<string>();
  const all = approvalsOf(["Refund", "Write-off"]);
  const rows = all.filter(
    (a) =>
      (status === "All" || a.status === status) &&
      `${a.title} ${a.requestedBy}`
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const open = all.find((a) => a.id === openId);
  return (
    <div>
      <PageHead
        title="Refunds and write-offs"
        sub="Every refund and write-off asked for, and what the manager decided. Ask for one from a guest's folio."
      />
      {refundsToPay().length > 0 && (
        <div className="mb-5">
          <DetailCard title="Approved, still to pay back">
            <RefundsToPay staffName={staffName} role={role} add={add} onPaid={() => refresh((n) => n + 1)} />
          </DetailCard>
        </div>
      )}
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search guest or who asked"
        chip={status}
        onChip={setStatus}
        chips={(["Waiting", "Approved", "Declined", "All"] as AskChip[]).map(
          (id) => ({
            id,
            label: id,
            count:
              id === "All"
                ? all.length
                : all.filter((a) => a.status === id).length,
          }),
        )}
      />
      <DataTable
        rows={rows}
        rowKey={(a) => a.id}
        rowLabel={(a) => `${a.kind}, ${a.title}`}
        onRow={(a) => { setOpenId(a.id); setAgain(""); }}
        empty={{
          title:
            status === "Waiting"
              ? "Nothing waiting for a manager"
              : "No refunds or write-offs here",
          body: "Ask for one from a guest's folio.",
        }}
        columns={[
          {
            label: "Guest",
            cell: (a) => <b style={{ color: INK.primary }}>{a.title}</b>,
          },
          { label: "Kind", cell: (a) => a.kind },
          {
            label: "Amount",
            cell: (a) => <span style={NUM}>{a.detail}</span>,
            align: "right",
          },
          { label: "Asked by", cell: (a) => a.requestedBy, phoneHide: true },
          {
            label: "Status",
            cell: (a) => (
              <StatusPill
                status={ASK_TONE[a.status]}
                label={a.status}
              />
            ),
          },
        ]}
      />
      {open && (
        <Drawer
          eyebrow={`${open.kind} · ${open.id}`}
          title={open.title}
          onClose={() => setOpenId(undefined)}
        >
          <Facts
            rows={[
              ["Amount", open.detail],
              ["Reason", open.reason],
              ["Asked by", `${open.requestedBy}, ${open.at}`],
              [
                "Decision",
                open.status === "Waiting"
                  ? "Waiting for a manager"
                  : `${open.status} by ${open.decidedBy}${open.note ? `: ${open.note}` : ""}`,
              ],
            ]}
          />
          {open.status === "Declined" && (
            <div className="mt-5 space-y-3">
              <Field label="What changed since it was declined" htmlFor="rf-again">
                <input id="rf-again" value={again} onChange={(e) => setAgain(e.target.value)} className={controlClass} style={controlStyle()} />
              </Field>
              <MainButton full disabled={again.trim().length < 3} onClick={() => {
                const why = askAgain(open.id, staffName, again);
                if (why) { add({ type: "error", title: why }); return; }
                add({ type: "success", title: "Sent for approval again" });
                setAgain(""); setOpenId(undefined);
              }}>Ask again</MainButton>
            </div>
          )}
        </Drawer>
      )}
    </div>
  );
}

// Finance's books (PRD E2, F): invoices and receipts, credit notes and supplier bills. All three read the hotel's real
// records (mock/invoices.ts, mock/payables.ts), so a payment at the desk or a delivery at the store shows here at once.
import { useState } from "react";
import type { Toast } from "./constants";
import { INK, TONE, type Status } from "./tokens";
import { monthName, type MonthCount } from "./mock/guards";
import { Dialog, Field, Segmented, controlClass, controlStyle } from "./ui";
import { NUM, StatusPill } from "./suite/glass";
import { Figure, MainButton, PageHead, PlainButton } from "./suite/kit";
import {
  DataTable,
  Drawer,
  Facts,
  FilterBar,
  shortDate,
} from "./suite/layouts";
import {
  creditNotes,
  invoices,
  receipts,
  type CreditKind,
  type InvoiceStatus,
} from "./mock/invoices";
import {
  PAY_METHODS,
  bill,
  bills,
  enterGuardBill,
  guardMonthsToBill,
  payBill,
  type BillMethod,
  type BillStatus,
} from "./mock/payables";
import { openPaper } from "./suite/Paper";
import { item } from "./mock/stores";

type Add = (t: Omit<Toast, "id">) => void;
type Row = [string, React.ReactNode];
const naira = (n: number) => `₦${n.toLocaleString()}`;
const money = (n: number) => <span style={NUM}>{naira(n)}</span>;
const has = (q: string, ...xs: (string | undefined)[]) =>
  xs.join(" ").toLowerCase().includes(q.trim().toLowerCase());
const Sub = ({ children }: { children: React.ReactNode }) => (
  <h3
    className="m-0 mb-1 mt-5 text-[13px] font-bold"
    style={{ color: INK.primary }}
  >
    {children}
  </h3>
);

const INV_TONE: Record<InvoiceStatus, Status> = {
  Unpaid: "dirty",
  "Part paid": "checkedIn",
  Paid: "ready",
  Overpaid: "vip",
};
type InvChip = "open" | "paid" | "company" | "all";
const INV_WORD: Record<InvChip, string> = {
  open: "Owing",
  paid: "Paid",
  company: "Companies",
  all: "All",
};
const inChip = (c: InvChip, s: InvoiceStatus, kind: "Guest" | "Company") =>
  c === "all" ||
  (c === "company"
    ? kind === "Company"
    : c === "paid"
      ? s === "Paid" || s === "Overpaid"
      : s === "Unpaid" || s === "Part paid");

/** Invoices and receipts: one invoice per guest folio and per company account, and every amount received against them. */
export function InvoiceReceipts() {
  const [tab, setTab] = useState<"Invoices" | "Receipts">("Invoices");
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<InvChip>("open");
  const [openId, setOpenId] = useState<string>();
  const all = invoices(),
    rec = receipts();
  const rows = all.filter(
    (i) =>
      inChip(chip, i.status, i.kind) && has(q, i.id, i.billTo, i.guest, i.ref, i.detail),
  );
  const recRows = rec.filter((r) =>
    has(q, r.id, r.invoice, r.from, r.method, r.ref),
  );
  const open = all.find((i) => i.id === openId);
  const owing = all.filter((i) => i.balance > 0);
  return (
    <div>
      <PageHead
        title="Invoices and receipts"
        sub="Each guest's folio is their invoice, and each company account is one invoice. Receipts are the payments taken against them."
        actions={
          <Segmented
            label="Show"
            options={["Invoices", "Receipts"] as const}
            value={tab}
            onChange={(t) => {
              setTab(t);
              setQ("");
            }}
          />
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure
          label="Invoiced"
          value={naira(all.reduce((n, i) => n + i.total, 0))}
          note={`${all.length} invoices`}
          tone="checkedIn"
        />
        <Figure
          label="Received"
          value={naira(rec.reduce((n, r) => n + r.amount, 0))}
          note={`${rec.length} receipts`}
          tone="ready"
        />
        <Figure
          label="Still owed"
          value={naira(owing.reduce((n, i) => n + i.balance, 0))}
          note={`${owing.length} invoices`}
          tone="dirty"
        />
        <Figure
          label="Companies"
          value={naira(
            all
              .filter((i) => i.kind === "Company")
              .reduce((n, i) => n + i.balance, 0),
          )}
          note="On the city ledger"
          tone="group"
        />
      </div>
      {tab === "Invoices" ? (
        <>
          <FilterBar
            query={q}
            onQuery={setQ}
            placeholder="Search invoice, guest, company or folio"
            chip={chip}
            onChip={setChip}
            chips={(["open", "paid", "company", "all"] as InvChip[]).map(
              (id) => ({
                id,
                label: INV_WORD[id],
                count: all.filter((i) => inChip(id, i.status, i.kind)).length,
              }),
            )}
          />
          <DataTable
            rows={rows}
            rowKey={(i) => i.id}
            rowLabel={(i) => `${i.id}, ${i.billTo}`}
            onRow={(i) => setOpenId(i.id)}
            empty={{
              title: chip === "open" ? "Nothing owing" : "No invoices here",
              body: "Try another filter or search.",
            }}
            columns={[
              {
                label: "Bill to",
                cell: (i) => (
                  <span className="min-w-0">
                    <b style={{ color: INK.primary }}>{i.billTo}</b>
                    <span
                      className="block text-[12px]"
                      style={{ color: INK.caption }}
                    >
                      {i.kind === "Company" ? "Company account" : i.detail}
                    </span>
                  </span>
                ),
              },
              { label: "Invoice", cell: (i) => i.id, phoneHide: true },
              { label: "Total", cell: (i) => money(i.total), align: "right" },
              {
                label: "Balance",
                cell: (i) => money(Math.max(i.balance, 0)),
                align: "right",
                phoneHide: true,
              },
              {
                label: "Status",
                cell: (i) => (
                  <span className="flex flex-wrap gap-1">
                    <StatusPill status={INV_TONE[i.status]} label={i.status} />
                    {!i.inHouse && (
                      <StatusPill status="outOfOrder" label="Checked out" />
                    )}
                  </span>
                ),
              },
            ]}
          />
        </>
      ) : (
        <>
          <FilterBar
            query={q}
            onQuery={setQ}
            placeholder="Search receipt, invoice, payer or reference"
          />
          <DataTable
            rows={recRows}
            rowKey={(r) => r.id}
            rowLabel={(r) => `${r.id}, ${r.from}, ${naira(r.amount)}`}
            onRow={(r) => openPaper("receipt", r.id)}
            empty={{
              title: "No receipts",
              body: "Payments taken at the desk or on an account show here.",
            }}
            columns={[
              {
                label: "From",
                cell: (r) => <b style={{ color: INK.primary }}>{r.from}</b>,
              },
              { label: "Receipt", cell: (r) => r.id, phoneHide: true },
              { label: "Invoice", cell: (r) => r.invoice, phoneHide: true },
              {
                label: "Paid by",
                cell: (r) => `${r.method}${r.ref ? `, ${r.ref}` : ""}`,
              },
              { label: "Amount", cell: (r) => money(r.amount), align: "right" },
              { label: "Date", cell: (r) => r.at, phoneHide: true },
            ]}
          />
        </>
      )}
      {open && (
        <Drawer
          eyebrow={`${open.id} · ${open.kind === "Company" ? "Company account" : open.ref}`}
          title={open.billTo}
          onClose={() => setOpenId(undefined)}
          footer={
            <MainButton onClick={() => { setOpenId(undefined); openPaper("bill", open.booking ?? open.ref); }}>
              Print or email
            </MainButton>
          }
        >
          <Facts
            rows={[
              [
                "Status",
                <StatusPill
                  key="s"
                  status={INV_TONE[open.status]}
                  label={open.status}
                />,
              ],
              [open.kind === "Company" ? "Contact" : "Stay", open.detail],
              ["Before VAT", money(open.subtotal)],
              ["VAT", money(open.tax)],
              ...(open.discount
                ? [["Discount", money(-open.discount)] as Row]
                : []),
              ["Total", <b key="t">{money(open.total)}</b>],
              ["Paid", money(open.paid)],
              [
                "Balance",
                <b key="b">
                  {open.balance < 0
                    ? `${naira(-open.balance)} overpaid`
                    : naira(open.balance)}
                </b>,
              ],
            ]}
          />
          <Sub>Lines</Sub>
          <Facts
            rows={open.lines.map(
              (l): Row => [
                `${l.date}, ${l.guest ? `${l.guest}: ` : ""}${l.desc}`,
                money(l.amount + l.tax),
              ],
            )}
          />
          {(() => {
            const mine = rec.filter((r) => r.invoice === open.id);
            return mine.length ? (
              <>
                <Sub>Receipts</Sub>
                <Facts
                  rows={mine.map(
                    (r): Row => [
                      `${r.id}, ${r.at}, ${r.method}`,
                      money(r.amount),
                    ],
                  )}
                />
              </>
            ) : null;
          })()}
        </Drawer>
      )}
    </div>
  );
}

const CN_TONE: Record<CreditKind, Status> = {
  Void: "outOfOrder",
  "Write-off": "dirty",
  Refund: "vip",
};
type CnChip = "All" | CreditKind;

/** Credit notes: every amount taken off an invoice. Made by a void at the desk, or a refund or write-off a manager approved. */
export function CreditNotes() {
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<CnChip>("All");
  const [openId, setOpenId] = useState<string>();
  const all = creditNotes();
  const rows = all.filter(
    (c) =>
      (chip === "All" || c.kind === chip) &&
      has(q, c.id, c.invoice, c.guest, c.reason, c.by),
  );
  const open = all.find((c) => c.id === openId);
  const total = (k?: CreditKind) =>
    all.filter((c) => !k || c.kind === k).reduce((n, c) => n + c.amount, 0);
  return (
    <div>
      <PageHead
        title="Credit notes"
        sub="Every amount taken off an invoice. A credit note is made when the desk voids a charge, or when a manager approves a refund or a write-off."
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure
          label="Credited"
          value={naira(total())}
          note={`${all.length} credit notes`}
          tone="checkedIn"
        />
        <Figure
          label="Voids"
          value={naira(total("Void"))}
          note="Charges cancelled"
          tone="outOfOrder"
        />
        <Figure
          label="Write-offs"
          value={naira(total("Write-off"))}
          note="Approved by a manager"
          tone="dirty"
        />
        <Figure
          label="Refunds"
          value={naira(total("Refund"))}
          note="Money given back"
          tone="vip"
        />
      </div>
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search guest, invoice or reason"
        chip={chip}
        onChip={setChip}
        chips={(["All", "Void", "Write-off", "Refund"] as CnChip[]).map(
          (id) => ({
            id,
            label: id === "All" ? "All" : `${id}s`,
            count:
              id === "All"
                ? all.length
                : all.filter((c) => c.kind === id).length,
          }),
        )}
      />
      <DataTable
        rows={rows}
        rowKey={(c) => c.id}
        rowLabel={(c) => `${c.id}, ${c.kind}, ${c.guest}`}
        onRow={(c) => setOpenId(c.id)}
        empty={{
          title: "No credit notes",
          body: "Voids, approved refunds and approved write-offs show here.",
        }}
        columns={[
          {
            label: "Guest",
            cell: (c) => <b style={{ color: INK.primary }}>{c.guest}</b>,
          },
          {
            label: "Kind",
            cell: (c) => <StatusPill status={CN_TONE[c.kind]} label={c.kind} />,
          },
          { label: "Invoice", cell: (c) => c.invoice, phoneHide: true },
          {
            label: "Reason",
            cell: (c) => (
              <span className="line-clamp-1" style={{ color: INK.secondary }}>
                {c.reason}
              </span>
            ),
            phoneHide: true,
          },
          { label: "Amount", cell: (c) => money(c.amount), align: "right" },
        ]}
      />
      {open && (
        <Drawer
          eyebrow={`${open.id} · ${open.kind}`}
          title={open.guest}
          onClose={() => setOpenId(undefined)}
        >
          <Facts
            rows={[
              ["Amount", <b key="a">{money(open.amount)}</b>],
              ["Against invoice", open.invoice],
              ["Reason", open.reason],
              ["Date", open.at],
              ["By", open.by],
            ]}
          />
        </Drawer>
      )}
    </div>
  );
}

const BILL_TONE: Record<BillStatus, Status> = {
  Due: "checkedIn",
  Overdue: "vip",
  "Part paid": "dirty",
  Paid: "ready",
};
type BillChip = "open" | "Overdue" | "Paid" | "all";
const BILL_WORD: Record<BillChip, string> = {
  open: "To pay",
  Overdue: "Overdue",
  Paid: "Paid",
  all: "All",
};
const inBill = (c: BillChip, s: BillStatus) =>
  c === "all" || (c === "open" ? s !== "Paid" : s === c);

/** Accounts payable: a bill for every delivery the store house received, due by the supplier's terms. */
export function AccountsPayable({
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
  const [chip, setChip] = useState<BillChip>("open");
  const [openId, setOpenId] = useState<string>();
  const [paying, setPaying] = useState(false);
  const [entering, setEntering] = useState<MonthCount>();
  const all = bills();
  const rows = all.filter(
    (b) => inBill(chip, b.status) && has(q, b.id, b.po, b.supplier),
  );
  const open = openId ? bill(openId) : undefined;
  const owed = all.reduce((n, b) => n + b.owed, 0),
    late = all.filter((b) => b.status === "Overdue");
  const week = new Date();
  week.setDate(week.getDate() + 7);
  return (
    <div>
      <PageHead
        title="Accounts payable"
        sub="What the hotel owes its suppliers. A bill appears when the store house receives an order, and is due by the supplier's terms."
      />
      {guardMonthsToBill().map((m) => (
        <div
          key={m.month + m.company}
          className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border px-5 py-3.5"
          style={{ borderColor: TONE.info.line, backgroundColor: TONE.info.bg }}
        >
          <p className="m-0 min-w-[220px] flex-1 text-[14px]" style={{ color: INK.primary }}>
            <b className="block font-semibold">
              {m.company}, {monthName(m.month)}: {m.worked} shifts worked
            </b>
            Security confirmed the count. {m.agreed} were agreed and {m.missed} were missed, so check the company's bill against {m.worked}.
          </p>
          <PlainButton onClick={() => setEntering(m)}>Enter the company's bill</PlainButton>
        </div>
      ))}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure
          label="Owed to suppliers"
          value={naira(owed)}
          note={`${all.filter((b) => b.owed > 0).length} bills open`}
          tone="checkedIn"
        />
        <Figure
          label="Overdue"
          value={naira(late.reduce((n, b) => n + b.owed, 0))}
          note={late.length ? `${late.length} past their date` : "None late"}
          tone="vip"
        />
        <Figure
          label="Paid"
          value={naira(all.reduce((n, b) => n + b.paid, 0))}
          note="Since the books opened"
          tone="ready"
        />
      </div>
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search supplier, bill or order"
        chip={chip}
        onChip={setChip}
        chips={(["open", "Overdue", "Paid", "all"] as BillChip[]).map((id) => ({
          id,
          label: BILL_WORD[id],
          count: all.filter((b) => inBill(id, b.status)).length,
        }))}
      />
      <DataTable
        rows={rows}
        rowKey={(b) => b.id}
        rowLabel={(b) => `${b.id}, ${b.supplier}, ${naira(b.owed)} owed`}
        onRow={(b) => setOpenId(b.id)}
        empty={{
          title: chip === "open" ? "Nothing to pay" : "No bills here",
          body: "Bills appear when the store house receives a delivery.",
        }}
        columns={[
          {
            label: "Supplier",
            cell: (b) => (
              <span className="min-w-0">
                <b style={{ color: INK.primary }}>{b.supplier}</b>
                <span
                  className="block text-[12px]"
                  style={{ color: INK.caption }}
                >
                  {b.id} · {b.po}
                </span>
              </span>
            ),
          },
          {
            label: "Due",
            cell: (b) => <span style={NUM}>{shortDate(b.due)}</span>,
          },
          {
            label: "Total",
            cell: (b) => money(b.total),
            align: "right",
            phoneHide: true,
          },
          { label: "Owed", cell: (b) => money(b.owed), align: "right" },
          {
            label: "Status",
            cell: (b) => (
              <StatusPill status={BILL_TONE[b.status]} label={b.status} />
            ),
          },
        ]}
      />
      {open && (
        <Drawer
          eyebrow={`${open.id} · from ${open.po}`}
          title={open.supplier}
          onClose={() => {
            setOpenId(undefined);
            setPaying(false);
          }}
          footer={
            open.owed > 0 ? (
              <MainButton full onClick={() => setPaying(true)}>
                Pay this bill
              </MainButton>
            ) : undefined
          }
        >
          <Facts
            rows={[
              [
                "Status",
                <StatusPill
                  key="s"
                  status={BILL_TONE[open.status]}
                  label={open.status}
                />,
              ],
              ["Received", shortDate(open.receivedAt)],
              ["Terms", open.terms],
              ["Due", shortDate(open.due)],
              ["Total", money(open.total)],
              ["Paid", money(open.paid)],
              ["Owed", <b key="o">{money(open.owed)}</b>],
            ]}
          />
          <Sub>{open.guards ? "Shifts, confirmed by Security" : "Delivered"}</Sub>
          <Facts
            rows={
              open.guards
                ? [
                    ["Agreed", open.guards.agreed],
                    ["Worked", open.guards.worked],
                    ["Missed", open.guards.missed],
                    ["Confirmed by", open.guards.by],
                  ]
                : open.lines.map(
                    (l): Row => [
                      `${l.qty} × ${item(l.sku)?.name ?? l.sku}`,
                      money(l.qty * l.unitCost),
                    ],
                  )
            }
          />
          {open.payments.length > 0 && (
            <>
              <Sub>Payments</Sub>
              <Facts
                rows={open.payments.map(
                  (p): Row => [
                    `${shortDate(p.at)}, ${p.method}${p.ref ? `, ${p.ref}` : ""}, by ${p.by}`,
                    money(p.amount),
                  ],
                )}
              />
            </>
          )}
        </Drawer>
      )}
      {entering && (
        <GuardBillDialog
          count={entering}
          onClose={() => setEntering(undefined)}
          onSave={(total) => {
            const r = enterGuardBill(staffName, role, entering.month, entering.company, total);
            if (r) return r;
            add({ type: "success", title: `${entering.company}'s bill is entered`, body: `${naira(total)} for ${monthName(entering.month)}` });
            setEntering(undefined);
            return null;
          }}
        />
      )}
      {open && paying && (
        <PayBillDialog
          owed={open.owed}
          onClose={() => setPaying(false)}
          onSave={(amount, method, ref) => {
            const r = payBill(staffName, role, open.id, amount, method, ref);
            add(
              r
                ? { type: "error", title: r }
                : {
                    type: "success",
                    title: `${naira(amount)} paid to ${open.supplier}`,
                  },
            );
            if (!r) {
              setPaying(false);
              redraw((n) => n + 1);
            }
          }}
        />
      )}
    </div>
  );
}

function GuardBillDialog({
  count,
  onClose,
  onSave,
}: {
  count: MonthCount;
  onClose: () => void;
  onSave: (total: number) => string | null;
}) {
  const [total, setTotal] = useState(""),
    [err, setErr] = useState("");
  return (
    <Dialog
      title={`${count.company}, ${monthName(count.month)}`}
      sub={`Security confirmed ${count.worked} shifts worked. Enter the total on the company's bill. It is due in 30 days.`}
      onClose={onClose}
      footer={
        <>
          <PlainButton onClick={onClose}>Cancel</PlainButton>
          <MainButton onClick={() => setErr(onSave(Number(total)) ?? "")}>Enter the bill</MainButton>
        </>
      }
    >
      <Field label="Total on the bill (₦)" htmlFor="guard-bill">
        <input
          id="guard-bill"
          autoFocus
          inputMode="numeric"
          value={total}
          onChange={(e) => {
            setTotal(e.target.value.replace(/\D/g, ""));
            setErr("");
          }}
          className={controlClass}
          style={controlStyle()}
        />
      </Field>
      {Number(total) > 0 && count.worked > 0 && (
        <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>
          That is {naira(Math.round(Number(total) / count.worked))} for each shift worked.
        </p>
      )}
      {err && (
        <p role="alert" className="m-0 text-[13px] font-semibold" style={{ color: TONE.danger.ink }}>
          {err}
        </p>
      )}
    </Dialog>
  );
}

function PayBillDialog({
  owed,
  onClose,
  onSave,
}: {
  owed: number;
  onClose: () => void;
  onSave: (amount: number, method: BillMethod, ref: string) => void;
}) {
  const [amount, setAmount] = useState(String(owed)),
    [method, setMethod] = useState<BillMethod>("Transfer"),
    [ref, setRef] = useState("");
  return (
    <Dialog
      title="Pay supplier"
      sub={`${naira(owed)} is owed. Pay all of it or part.`}
      onClose={onClose}
      footer={
        <>
          <PlainButton onClick={onClose}>Cancel</PlainButton>
          <MainButton onClick={() => onSave(Number(amount), method, ref)}>
            Record payment
          </MainButton>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Amount (₦)" htmlFor="ap-amount">
          <input
            id="ap-amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
            className={controlClass}
            style={controlStyle()}
          />
        </Field>
        <Segmented
          label="Paid by"
          options={PAY_METHODS}
          value={method}
          onChange={setMethod}
        />
        {method !== "Cash" && (
          <Field
            label={method === "Cheque" ? "Cheque number" : "Transfer reference"}
            htmlFor="ap-ref"
          >
            <input
              id="ap-ref"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              className={controlClass}
              style={controlStyle()}
            />
          </Field>
        )}
      </div>
    </Dialog>
  );
}

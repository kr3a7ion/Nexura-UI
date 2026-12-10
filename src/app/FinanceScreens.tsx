// Finance screens on mock/finance.ts (PRD E2, B): the night audit, the day's payments and the city ledger.
import { useState } from "react";
import { CheckCircle, Circle } from "@phosphor-icons/react";
import type { Screen, Toast } from "./constants";
import { BORDER, TEXT, MUTED, ERROR, TEAL_INK, WARNING_INK, display } from "./constants";
import { BtnO, BtnP } from "./UIKit";
import { Dialog, Field, Segmented, SplitView, controlClass, controlStyle, useShortcuts } from "./ui";
import { CHARGES, STAYS, balanceOf, chargesTotal, paymentsFor, takePayment } from "./mock/frontOffice";
import { approvalsOf } from "./mock/approvals";
import { businessDay } from "./mock/day";
import {
  accountBalance, accountLines, accountReceipts, accounts, auditBlockers, closedDays, dayTotals, moveToAccount, paymentsToday,
  receiveOnAccount, refund, runNightAudit, writeOff, type DayTotals,
} from "./mock/finance";

type Add = (t: Omit<Toast, "id">) => void;
type Nav = (s: Screen, label: string, param?: string) => void;
const naira = (n: number) => `₦${n.toLocaleString()}`;
const dayLabel = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
const Head = ({ title, sub, actions }: { title: string; sub: string; actions?: React.ReactNode }) => <div className="mb-4 flex items-start justify-between gap-4"><div>
  <h1 className="text-2xl font-semibold" style={{ color: TEXT, fontFamily: display }}>{title}</h1><p className="mt-0.5 text-sm" style={{ color: MUTED }}>{sub}</p></div>{actions}</div>;
const Pair = ({ k, v, strong, color }: { k: string; v: React.ReactNode; strong?: boolean; color?: string }) =>
  <div className="flex justify-between gap-3 py-1.5 text-sm" style={{ borderTop: `1px solid ${BORDER}`, fontWeight: strong ? 600 : 400 }}><span style={{ color: strong ? TEXT : MUTED }}>{k}</span><span style={{ color: color ?? TEXT }}>{v}</span></div>;
const Box = ({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) =>
  <section className={`rounded-2xl border bg-white p-5 ${className}`} style={{ borderColor: BORDER }}><h2 className="mb-2 text-[15px] font-semibold" style={{ color: TEXT, fontFamily: display }}>{title}</h2>{children}</section>;

/** The day's totals, used by the audit, a closed day and the Finance home. */
export function Totals({ t }: { t: DayTotals }) {
  return <div className="grid gap-5 md:grid-cols-2">
    <div><h3 className="mb-1 text-sm font-semibold" style={{ color: TEXT }}>Revenue</h3>
      {Object.entries(t.revenue).sort().map(([k, v]) => <Pair key={k} k={k} v={naira(v)} />)}
      <Pair k="VAT 7.5%" v={naira(t.vat)} /><Pair k="Revenue with VAT" v={naira(sum(t.revenue) + t.vat)} strong /></div>
    <div><h3 className="mb-1 text-sm font-semibold" style={{ color: TEXT }}>Payments</h3>
      {Object.entries(t.payments).sort().map(([k, v]) => <Pair key={k} k={k} v={naira(v)} color={v < 0 ? ERROR : undefined} />)}
      {!Object.keys(t.payments).length && <Pair k="None yet" v="₦0" />}
      <Pair k="Taken today" v={naira(sum(t.payments))} strong />
      <Pair k="Restaurant charged to rooms" v={naira(t.roomCharges)} /><Pair k="Balances still due" v={naira(t.balancesDue)} color={t.balancesDue ? WARNING_INK : undefined} /></div>
  </div>;
}

export function NightAuditScreen({ add, nav, staffName, role }: { add: Add; nav: Nav; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const blockers = auditBlockers(), t = dayTotals(), past = closedDays().slice().reverse();
  const close = () => { const r = runNightAudit(staffName, role); setConfirm(false); if (typeof r === "string") add({ type: "error", title: r }); else add({ type: "success", title: `${dayLabel(r.date)} closed`, body: `The business day is now ${dayLabel(businessDay())}.` }); redraw(n => n + 1); };
  return <div>
    <Head title="Night audit" sub={`Closes ${dayLabel(businessDay())}. Everything on the list must be done first; then the day's totals are kept and the next day starts.`} />
    <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
      <Box title="Before closing">
        {[["Arrivals checked in or marked no-show", "arrival"], ["Guests due out checked out or extended", "due out"], ["Restaurant bills closed", "restaurant bill"], ["Approvals decided", "approval"]].map(([label, key]) => {
          const b = blockers.find(x => x.text.includes(key));
          return <div key={label} className="flex items-start gap-2.5 py-2 text-sm" style={{ borderTop: `1px solid ${BORDER}` }}>
            {b ? <Circle size={18} style={{ color: WARNING_INK }} className="mt-0.5 shrink-0" /> : <CheckCircle size={18} weight="fill" style={{ color: TEAL_INK }} className="mt-0.5 shrink-0" />}
            <span className="flex-1"><span style={{ color: TEXT }}>{label}</span>
              {b && <button onClick={() => nav(b.screen, b.label)} className="block text-left text-[13px] font-medium underline-offset-4 hover:underline" style={{ color: WARNING_INK }}>{b.text}. Open {b.label}</button>}</span>
          </div>; })}
        <div className="mt-4">{blockers.length ? <p className="text-[13px]" style={{ color: MUTED }}>The day can be closed once every item is ticked.</p>
          : <BtnP label="Close the day" onClick={() => setConfirm(true)} />}</div>
      </Box>
      <Box title={`Totals for ${dayLabel(businessDay())}`}><Totals t={t} /></Box>
    </div>
    {past.length > 0 && <div className="mt-5"><Box title="Closed days">
      {past.map(d => <details key={d.at.getTime()} className="py-2" style={{ borderTop: `1px solid ${BORDER}` }}>
        <summary className="cursor-pointer text-sm" style={{ color: TEXT }}>{dayLabel(d.date)}, closed by {d.closedBy}: revenue {naira(sum(d.totals.revenue) + d.totals.vat)}, payments {naira(sum(d.totals.payments))}</summary>
        <div className="mt-3"><Totals t={d.totals} /></div></details>)}
    </Box></div>}
    {confirm && <Dialog title="Close the day?" sub={`${dayLabel(businessDay())} will be locked with its totals, and ${dayLabel(new Date(businessDay().getTime() + 864e5))} starts. This cannot be undone.`} onClose={() => setConfirm(false)}
      footer={<><BtnO label="Cancel" onClick={() => setConfirm(false)} /><BtnP label="Close the day" onClick={close} /></>}><p className="text-sm" style={{ color: TEXT }}>Revenue with VAT {naira(sum(t.revenue) + t.vat)}; payments {naira(sum(t.payments))}.</p></Dialog>}
  </div>;
}

const SOURCES = ["All", "Front desk", "Restaurant", "City ledger"] as const;
export function PaymentsToday() {
  const [source, setSource] = useState<(typeof SOURCES)[number]>("All");
  const [method, setMethod] = useState("All");
  const all = paymentsToday(), methods = ["All", ...new Set(all.map(p => p.method))];
  const rows = all.map((p, i) => ({ ...p, key: String(i) })).filter(p => (source === "All" || p.source.startsWith(source)) && (method === "All" || p.method === method));
  return <div>
    <Head title="Payments" sub={`Every payment taken on ${dayLabel(businessDay())}, at the desk, the restaurant and on company accounts. The night audit starts a new list.`} />
    <SplitView rows={rows} rowKey={p => p.key} rowLabel={p => `${p.source}, ${naira(p.amount)}`} onSelect={() => {}} empty="No payments taken yet today."
      toolbar={<><Segmented label="From" options={SOURCES} value={source} onChange={setSource} />
        <select aria-label="Method" value={method} onChange={e => setMethod(e.target.value)} className={`${controlClass} h-10 max-w-[180px]`} style={controlStyle()}>{methods.map(m => <option key={m}>{m}</option>)}</select>
        <span className="ml-auto text-sm font-semibold" style={{ color: TEXT }}>{naira(rows.reduce((n, p) => n + p.amount, 0))}</span></>}
      columns={[{ label: "From", cell: p => p.source }, { label: "Method", cell: p => p.method }, { label: "Amount", cell: p => <span style={{ color: p.amount < 0 ? ERROR : TEXT }}>{naira(p.amount)}</span> }, { label: "Taken by", cell: p => p.by }]} />
  </div>;
}

export function CityLedger({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [selected, setSelected] = useState<string>();
  const [dialog, setDialog] = useState<null | "pay" | "move">(null);
  useShortcuts({ Escape: () => { setSelected(undefined); setDialog(null); } });
  const rows = accounts(), open = rows.find(a => a.id === selected);
  const done = (r: string | null, ok: string) => { if (r) { add({ type: "error", title: r }); return; } add({ type: "success", title: ok }); setDialog(null); redraw(n => n + 1); };
  return <div>
    <Head title="City ledger" sub="Companies the hotel bills later. A guest's balance moves to their company before they check out; the company pays the account." />
    <SplitView rows={rows} rowKey={a => a.id} rowLabel={a => a.name} selected={selected} onSelect={setSelected} empty="No company accounts."
      toolbar={<span className="text-[13px]" style={{ color: MUTED }}>{rows.length} accounts, {naira(rows.reduce((n, a) => n + accountBalance(a.id), 0))} owed</span>}
      columns={[{ label: "Company", cell: a => <b>{a.name}</b> }, { label: "Owes", cell: a => naira(accountBalance(a.id)) },
        { label: "Credit limit", cell: a => naira(a.creditLimit) }, { label: "Room left", cell: a => { const left = a.creditLimit - accountBalance(a.id); return <span style={{ color: left < a.creditLimit * 0.1 ? ERROR : TEXT }}>{naira(left)}</span>; } }]}
      detail={open && <div className="p-5">
        <h2 className="text-base font-semibold" style={{ color: TEXT, fontFamily: display }}>{open.name}</h2>
        <p className="mt-0.5 text-sm" style={{ color: MUTED }}>{open.contact}</p>
        <div className="mt-4"><Pair k="Owes" v={naira(accountBalance(open.id))} strong /><Pair k="Credit limit" v={naira(open.creditLimit)} /></div>
        <div className="mt-4 flex gap-2"><BtnP label="Receive payment" onClick={() => setDialog("pay")} /><BtnO label="Move a guest's balance here" onClick={() => setDialog("move")} /></div>
        <h3 className="mb-1 mt-5 text-sm font-semibold" style={{ color: TEXT }}>Charges</h3>
        {accountLines(open.id).map((r, i) => <Pair key={i} k={`${STAYS.find(s => s.id === r.stayId)?.guest ?? r.stayId}: ${r.desc}`} v={naira(r.amount + r.tax)} />)}
        {!accountLines(open.id).length && <p className="text-sm" style={{ color: MUTED }}>Nothing charged to this account.</p>}
        <h3 className="mb-1 mt-5 text-sm font-semibold" style={{ color: TEXT }}>Paid</h3>
        {accountReceipts(open.id).map((r, i) => <Pair key={i} k={`${r.method}${r.ref ? `, ${r.ref}` : ""}`} v={naira(r.amount)} />)}
        {!accountReceipts(open.id).length && <p className="text-sm" style={{ color: MUTED }}>Nothing paid yet.</p>}
      </div>} />
    {open && dialog === "pay" && <ReceiveDialog owed={accountBalance(open.id)} onClose={() => setDialog(null)} onSave={(amount, method, ref) => done(receiveOnAccount(staffName, role, open.id, amount, method, ref), `${naira(amount)} received from ${open.name}`)} />}
    {open && dialog === "move" && <MoveDialog onClose={() => setDialog(null)} onSave={stayId => done(moveToAccount(staffName, role, stayId, open.id), `Balance moved to ${open.name}`)} />}
  </div>;
}

function ReceiveDialog({ owed, onClose, onSave }: { owed: number; onClose: () => void; onSave: (amount: number, method: string, ref: string) => void }) {
  const [amount, setAmount] = useState(String(owed)), [method, setMethod] = useState<"Transfer" | "Cheque" | "Card" | "Cash">("Transfer"), [ref, setRef] = useState("");
  return <Dialog title="Receive payment" sub={`The account owes ${naira(owed)}.`} onClose={onClose} footer={<><BtnO label="Cancel" onClick={onClose} /><BtnP label="Receive payment" onClick={() => onSave(Number(amount), method, ref)} /></>}>
    <div className="space-y-4">
      <Field label="Amount (₦)" htmlFor="cl-amount"><input id="cl-amount" inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, ""))} className={controlClass} style={controlStyle()} /></Field>
      <Segmented label="Paid by" options={["Transfer", "Cheque", "Card", "Cash"] as const} value={method} onChange={setMethod} />
      <Field label="Reference" htmlFor="cl-ref" hint="Transfer or cheque number"><input id="cl-ref" value={ref} onChange={e => setRef(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
    </div>
  </Dialog>;
}

function MoveDialog({ onClose, onSave }: { onClose: () => void; onSave: (stayId: string) => void }) {
  const owing = STAYS.filter(s => balanceOf(s) > 0).sort((a, b) => a.room.localeCompare(b.room));
  const [stay, setStay] = useState(owing[0]?.id ?? "");
  return <Dialog title="Move a guest's balance here" sub="Everything the guest still owes moves to the account. Do this before the guest checks out." onClose={onClose}
    footer={<><BtnO label="Cancel" onClick={onClose} /><BtnP label="Move balance" onClick={() => onSave(stay)} /></>}>
    <Field label="Guest" htmlFor="cl-stay"><select id="cl-stay" value={stay} onChange={e => setStay(e.target.value)} className={controlClass} style={controlStyle()}>
      {owing.map(s => <option key={s.id} value={s.id}>Room {s.room}, {s.guest}: {naira(balanceOf(s))}</option>)}</select></Field>
  </Dialog>;
}

// ── F3: folios, refunds and write-offs.
const FOLIO_FILTERS = ["Balance due", "Overpaid", "All"] as const;
type FolioAction = null | "pay" | "refund" | "writeoff" | "account";

export function FinanceFolios({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [filter, setFilter] = useState<(typeof FOLIO_FILTERS)[number]>("Balance due");
  const [selected, setSelected] = useState<string>();
  const [action, setAction] = useState<FolioAction>(null);
  useShortcuts({ Escape: () => { setSelected(undefined); setAction(null); } });
  const rows = STAYS.filter(s => filter === "All" || (filter === "Balance due" ? balanceOf(s) > 0 : balanceOf(s) < 0)).sort((a, b) => a.room.localeCompare(b.room));
  const open = rows.find(s => s.id === selected);
  const done = (r: string | null | boolean, ok: string) => { if (typeof r === "string" && r !== "Asked") { add({ type: "error", title: r }); return; } if (r === false) { add({ type: "error", title: "That could not be done" }); return; }
    add({ type: "success", title: r === "Asked" ? `${ok}: waiting for a manager` : ok }); setAction(null); redraw(n => n + 1); };
  const lines = open ? (CHARGES[open.id] ?? []) : [];
  return <div>
    <Head title="Folios" sub="Every guest's bill. Payments go through at once; refunds and write-offs wait for a manager. A company's guest can have the balance moved to the city ledger." />
    <SplitView rows={rows} rowKey={s => s.id} rowLabel={s => `Room ${s.room}, ${s.guest}`} selected={selected} onSelect={k => { setSelected(k); setAction(null); }}
      empty={filter === "Overpaid" ? "Nobody has paid more than they owe." : filter === "Balance due" ? "Every guest is paid up." : "No guests in house."}
      toolbar={<><Segmented label="Show" options={FOLIO_FILTERS} value={filter} onChange={setFilter} /><span className="ml-auto text-[13px]" style={{ color: MUTED }}>{rows.length} folios</span></>}
      columns={[{ label: "Room", cell: s => <b>{s.room}</b> }, { label: "Guest", cell: s => s.guest }, { label: "Folio", cell: s => s.folio },
        { label: "Charges", cell: s => naira(chargesTotal(s.id)) }, { label: "Paid", cell: s => naira(s.paid) },
        { label: "Balance", cell: s => { const b = balanceOf(s); return <span style={{ color: b > 0 ? WARNING_INK : b < 0 ? ERROR : TEAL_INK, fontWeight: 600 }}>{b < 0 ? `${naira(-b)} over` : naira(b)}</span>; } }]}
      detail={open && <div className="p-5">
        <h2 className="text-base font-semibold" style={{ color: TEXT, fontFamily: display }}>Room {open.room}, {open.guest}</h2>
        <p className="mt-0.5 text-sm" style={{ color: MUTED }}>{open.folio}, {open.checkin} to {open.checkout}</p>
        <h3 className="mb-1 mt-4 text-sm font-semibold" style={{ color: TEXT }}>Charges</h3>
        {lines.map((r, i) => <Pair key={i} k={`${r.date}, ${r.desc}${r.movedTo ? ` (moved to ${accounts().find(a => a.id === r.movedTo)?.name ?? r.movedTo})` : r.reversed ? " (voided)" : ""}`} v={naira(r.amount + r.tax)} color={r.reversed || r.movedTo ? MUTED : r.amount < 0 ? TEAL_INK : undefined} />)}
        <h3 className="mb-1 mt-4 text-sm font-semibold" style={{ color: TEXT }}>Payments</h3>
        {paymentsFor(open.id).map((p, i) => <Pair key={i} k={`${p.at}, ${p.method}${p.ref ? `, ${p.ref}` : ""}`} v={naira(p.amount)} color={p.amount < 0 ? ERROR : undefined} />)}
        <Pair k="Balance" v={balanceOf(open) < 0 ? `${naira(-balanceOf(open))} overpaid` : naira(balanceOf(open))} strong />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <BtnP label="Take payment" onClick={() => setAction("pay")} /><BtnO label="Refund" onClick={() => setAction("refund")} />
          <BtnO label="Write off" onClick={() => setAction("writeoff")} /><BtnO label="Move to an account" onClick={() => setAction("account")} />
        </div>
      </div>} />
    {open && action && action !== "account" && <AmountDialog
      title={action === "pay" ? "Take payment" : action === "refund" ? "Refund the guest" : "Write off part of the bill"}
      sub={action === "pay" ? `${open.guest} owes ${naira(Math.max(balanceOf(open), 0))}.` : action === "refund" ? `Up to ${naira(Math.max(-balanceOf(open), 0))}. A manager approves it.` : `Up to ${naira(Math.max(balanceOf(open), 0))}. A manager approves it.`}
      start={action === "pay" ? Math.max(balanceOf(open), 0) : action === "refund" ? Math.max(-balanceOf(open), 0) : 0} needsReason={action !== "pay"} withMethod={action === "pay"}
      action={action === "pay" ? "Take payment" : action === "refund" ? "Ask to refund" : "Ask to write off"} onClose={() => setAction(null)}
      onSave={(amount, extra) => action === "pay" ? done(takePayment(open.id, amount, extra, staffName), `${naira(amount)} taken from ${open.guest}`)
        : action === "refund" ? done(refund(staffName, role, open.id, amount, extra), "Refund asked") : done(writeOff(staffName, role, open.id, amount, extra), "Write-off asked")} />}
    {open && action === "account" && <AccountPickDialog onClose={() => setAction(null)} onSave={id => done(moveToAccount(staffName, role, open.id, id), "Balance moved to the city ledger")} />}
  </div>;
}

function AmountDialog({ title, sub, start, needsReason, withMethod, action, onClose, onSave }: { title: string; sub: string; start: number; needsReason: boolean; withMethod: boolean; action: string; onClose: () => void; onSave: (amount: number, extra: string) => void }) {
  const [amount, setAmount] = useState(start ? String(start) : ""), [method, setMethod] = useState<"Card" | "Cash" | "Transfer">("Card"), [reason, setReason] = useState("");
  return <Dialog title={title} sub={sub} onClose={onClose} footer={<><BtnO label="Cancel" onClick={onClose} /><BtnP label={action} onClick={() => onSave(Number(amount || NaN), withMethod ? method : reason)} /></>}>
    <div className="space-y-4">
      <Field label="Amount (₦)" htmlFor="fn-amount"><input id="fn-amount" inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, ""))} className={controlClass} style={controlStyle()} /></Field>
      {withMethod && <Segmented label="Paid by" options={["Card", "Cash", "Transfer"] as const} value={method} onChange={setMethod} />}
      {needsReason && <Field label="Reason" htmlFor="fn-reason"><input id="fn-reason" value={reason} onChange={e => setReason(e.target.value)} className={controlClass} style={controlStyle()} /></Field>}
    </div>
  </Dialog>;
}

function AccountPickDialog({ onClose, onSave }: { onClose: () => void; onSave: (accountId: string) => void }) {
  const [id, setId] = useState(accounts()[0]?.id ?? "");
  return <Dialog title="Move to an account" sub="Everything the guest still owes goes to the company's account." onClose={onClose} footer={<><BtnO label="Cancel" onClick={onClose} /><BtnP label="Move balance" onClick={() => onSave(id)} /></>}>
    <Field label="Company" htmlFor="fn-account"><select id="fn-account" value={id} onChange={e => setId(e.target.value)} className={controlClass} style={controlStyle()}>
      {accounts().map(a => <option key={a.id} value={a.id}>{a.name}: owes {naira(accountBalance(a.id))} of {naira(a.creditLimit)}</option>)}</select></Field>
  </Dialog>;
}

const ASK_FILTERS = ["Waiting", "Approved", "Declined", "All"] as const;
export function RefundsAndWriteOffs() {
  const [status, setStatus] = useState<(typeof ASK_FILTERS)[number]>("All");
  const [selected, setSelected] = useState<string>();
  useShortcuts({ Escape: () => setSelected(undefined) });
  const rows = approvalsOf(["Refund", "Write-off"]).filter(a => status === "All" || a.status === status), open = rows.find(a => a.id === selected);
  return <div>
    <Head title="Refunds and write-offs" sub="Every refund and write-off asked for, and what the manager decided. Ask for one from a guest's folio." />
    <SplitView rows={rows} rowKey={a => a.id} rowLabel={a => `${a.kind}, ${a.title}`} selected={selected} onSelect={setSelected} empty="No refunds or write-offs asked for."
      toolbar={<Segmented label="Show" options={ASK_FILTERS} value={status} onChange={setStatus} />}
      columns={[{ label: "Kind", cell: a => a.kind }, { label: "Guest", cell: a => a.title }, { label: "Amount", cell: a => a.detail }, { label: "Asked by", cell: a => a.requestedBy },
        { label: "Status", cell: a => <span style={{ color: a.status === "Waiting" ? WARNING_INK : a.status === "Approved" ? TEAL_INK : ERROR, fontWeight: 500 }}>{a.status}</span> }]}
      detail={open && <div className="p-5"><h2 className="text-base font-semibold" style={{ color: TEXT, fontFamily: display }}>{open.kind}: {open.title}</h2>
        <Pair k="Amount" v={open.detail} /><Pair k="Reason" v={open.reason} /><Pair k="Asked by" v={`${open.requestedBy}, ${open.at}`} />
        <Pair k="Decision" v={open.status === "Waiting" ? "Waiting for a manager" : `${open.status} by ${open.decidedBy}${open.note ? `: ${open.note}` : ""}`} /></div>} />
  </div>;
}

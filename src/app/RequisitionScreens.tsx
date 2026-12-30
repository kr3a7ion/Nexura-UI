// Asking the store house for stock (PRD D1): departments ask from the account menu, their own Store requests screen,
// or a store's low rows; the store house works the requests on its Requests screen.
import { useState } from "react";
import { Plus } from "lucide-react";
import type { Toast } from "./constants";
import { INK, STATUS, SURFACE } from "./tokens";
import { Dialog, Field, controlClass, controlStyle, useShortcuts } from "./ui";
import { NUM, StatusPill } from "./suite/glass";
import { Figure, MainButton, PageHead, PlainButton } from "./suite/kit";
import { DataTable, DetailCard, Drawer, Facts, FilterBar, type Column } from "./suite/layouts";
import { LinesEditor } from "./StoreScreens";
import { fmtWhen } from "./mock/maintenance";
import { available, item, type Line, type StoreName } from "./mock/stores";
import { askForStock, issueRequisition, requisitions, storesICanAskFor, turnDownRequisition, type Requisition } from "./mock/requisitions";

type Add = (t: Omit<Toast, "id">) => void;
type Status = Requisition["status"];
type Chip = "All" | Status;
const CHIPS: Chip[] = ["Waiting", "Issued", "Turned down", "All"];
const TONE: Record<Status, "inspect" | "ready" | "vip"> = { Waiting: "inspect", Issued: "ready", "Turned down": "vip" };
const lineText = (l: Line) => `${l.qty} × ${item(l.sku)?.name ?? l.sku}`;
const summary = (r: Requisition) => r.lines.length === 1 ? lineText(r.lines[0]) : `${lineText(r.lines[0])} and ${r.lines.length - 1} more`;
const matches = (r: Requisition, q: string) => !q.trim() || `${r.id} ${r.store} ${r.askedBy} ${r.lines.map(lineText).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase());
const Pill = ({ r }: { r: Requisition }) => <StatusPill status={TONE[r.status]} label={r.status} />;
const columns = (withAsker: boolean): Column<Requisition>[] => [
  { label: "Request", cell: r => <span className="min-w-0"><b style={{ color: INK.primary }}>{r.id}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{fmtWhen(r.at)}</span></span> },
  { label: "Store", cell: r => r.store },
  ...(withAsker ? [{ label: "Asked by", cell: (r: Requisition) => r.askedBy, phoneHide: true }] : []),
  { label: "Items", cell: r => summary(r), phoneHide: true },
  { label: "Status", cell: r => <Pill r={r} /> },
];

/** A request's lines and what happened, in its drawer. */
function Detail({ r }: { r: Requisition }) {
  return <div className="space-y-4">
    <DetailCard title="Items">
      <Facts rows={r.lines.map(l => { const free = available("Store house", l.sku), short = r.status === "Waiting" && l.qty > free;
        return [lineText(l), r.status === "Waiting" ? <span style={{ ...NUM, color: short ? STATUS.vip.ink : INK.caption }}>{short ? `Only ${free} in the store house` : `${free} in the store house`}</span> : ""]; })} />
      {r.note && <p className="m-0 mt-3 text-[13px]" style={{ color: INK.secondary }}>{r.note}</p>}
    </DetailCard>
    <DetailCard title="Status">
      <Facts rows={[["Status", <Pill r={r} />], ["Asked", `${r.askedBy}, ${fmtWhen(r.at)}`],
        ...(r.decidedBy ? [[r.status, `${r.decidedBy}${r.decidedAt ? `, ${fmtWhen(r.decidedAt)}` : ""}`] as [string, React.ReactNode]] : []),
        ...(r.reason ? [["Reason", r.reason] as [string, React.ReactNode]] : [])]} />
    </DetailCard>
  </div>;
}

/** The store house's queue of requests from the departments. */
export function StoreRequests({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [chip, setChip] = useState<Chip>("Waiting");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string>();
  const [turningDown, setTurningDown] = useState(false);
  const [reason, setReason] = useState("");
  const all = requisitions();
  const rows = all.filter(r => (chip === "All" || r.status === chip) && matches(r, q));
  const open = all.find(r => r.id === openId);
  const close = () => { setOpenId(undefined); setTurningDown(false); setReason(""); };
  const done = (err: string | null, ok: string) => { if (err) { add({ type: "error", title: err }); return; } add({ type: "success", title: ok }); close(); redraw(n => n + 1); };
  const shortOf = (r: Requisition) => r.lines.some(l => l.qty > available("Store house", l.sku));
  const waiting = all.filter(r => r.status === "Waiting");
  return <div>
    <PageHead title="Requests" sub="What the departments ask the store house for. Issuing moves the stock from the store house into the department's store; turning a request down needs a reason. The person who asked is told either way." />
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure label="Waiting" value={String(waiting.length)} note={waiting.length ? `Oldest ${fmtWhen(waiting[waiting.length - 1].at)}` : "Nothing to issue"} tone="inspect" onClick={() => setChip("Waiting")} />
      <Figure label="Short in the store house" value={String(waiting.filter(shortOf).length)} note="Buy before issuing" tone={waiting.some(shortOf) ? "dirty" : "ready"} />
      <Figure label="Issued" value={String(all.filter(r => r.status === "Issued").length)} note="Into department stores" tone="ready" onClick={() => setChip("Issued")} />
    </div>
    <FilterBar query={q} onQuery={setQ} placeholder="Search requests, stores, people or items"
      chips={CHIPS.map(c => ({ id: c, label: c, count: c === "All" ? all.length : all.filter(r => r.status === c).length }))} chip={chip} onChip={setChip} />
    <DataTable rows={rows} rowKey={r => r.id} rowLabel={r => `${r.id}, ${r.store}, ${r.status}`} onRow={r => { setOpenId(r.id); setTurningDown(false); }}
      empty={{ title: chip === "Waiting" && !q ? "No requests are waiting" : "No requests match", body: chip === "Waiting" && !q ? "Departments ask from their own Store requests screen or a store's low rows." : "Try another search or status." }}
      columns={columns(true)} />
    {open && <Drawer eyebrow={`${open.store} · ${open.askedBy}`} title={open.id} onClose={close}
      footer={open.status === "Waiting" ? (turningDown ? <div className="flex w-full gap-2"><PlainButton onClick={() => setTurningDown(false)}>Back</PlainButton>
          <MainButton full onClick={() => done(turnDownRequisition(open.id, staffName, role, reason), `${open.id} turned down`)}>Turn down request</MainButton></div>
        : <div className="flex w-full gap-2"><PlainButton onClick={() => setTurningDown(true)}>Turn down</PlainButton>
          <MainButton full onClick={() => done(issueRequisition(open.id, staffName, role), `${open.id} issued to ${open.store}`)}>Issue stock</MainButton></div>) : undefined}>
      <Detail r={open} />
      {turningDown && <div className="mt-4"><Field label="Why it is turned down" htmlFor="rq-reason"><textarea id="rq-reason" rows={3} autoFocus value={reason} onChange={e => setReason(e.target.value)} className={`${controlClass} py-2`} style={{ ...controlStyle(), height: "auto" }} /></Field></div>}
    </Drawer>}
  </div>;
}

/** A department's own requests to the store house, with the way to ask for more. */
export function DepartmentStoreRequests({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [asking, setAsking] = useState(false);
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<Chip>("All");
  const [openId, setOpenId] = useState<string>();
  const stores = storesICanAskFor(staffName, role);
  useShortcuts({ n: () => stores.length > 0 && setAsking(true) });
  const all = requisitions({ stores });
  const rows = all.filter(r => (chip === "All" || r.status === chip) && matches(r, q));
  const open = all.find(r => r.id === openId);
  if (!stores.length) return <div><PageHead title="Store requests" sub="Your department has no store of its own to ask for. The store house sets up department stores." /></div>;
  return <div>
    <PageHead title="Store requests" sub={`What ${stores.join(", ")} asked the store house for, and what happened.`}
      actions={<MainButton onClick={() => setAsking(true)}><Plus size={16} />Ask the store house</MainButton>} />
    <FilterBar query={q} onQuery={setQ} placeholder="Search requests or items"
      chips={(["All", "Waiting", "Issued", "Turned down"] as Chip[]).map(c => ({ id: c, label: c, count: c === "All" ? all.length : all.filter(r => r.status === c).length }))} chip={chip} onChip={setChip} />
    <DataTable rows={rows} rowKey={r => r.id} rowLabel={r => `${r.id}, ${r.store}, ${r.status}`} onRow={r => setOpenId(r.id)}
      empty={{ title: all.length ? "No requests match" : "Nothing asked for yet", body: all.length ? "Try another search or status." : "Use Ask the store house when a store runs low." }}
      columns={columns(true)} />
    {open && <Drawer eyebrow={`${open.store} · ${open.askedBy}`} title={open.id} onClose={() => setOpenId(undefined)}><Detail r={open} /></Drawer>}
    {asking && <AskStoreHouseDialog add={add} staffName={staffName} role={role} onClose={() => { setAsking(false); redraw(n => n + 1); }} />}
  </div>;
}

/** Ask the store house for items for one of your department's stores. Opened from the account menu, Store requests or a store. */
export function AskStoreHouseDialog({ add, staffName, role, onClose, store, lines }: { add: Add; staffName: string; role: string; onClose: () => void; store?: StoreName; lines?: Line[] }) {
  const stores = storesICanAskFor(staffName, role);
  const [to, setTo] = useState<StoreName | undefined>(store ?? stores[0]);
  const [list, setList] = useState<Line[]>(lines ?? []);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const mine = requisitions({ askedBy: staffName }).slice(0, 5);
  const send = () => {
    if (!to) return;
    const r = askForStock(staffName, role, to, list, note);
    if (typeof r === "string") { setError(`${r}.`); return; }
    add({ type: "success", title: "Request sent to the store house", body: `${r.id}: ${r.lines.map(lineText).join(", ")}.` });
    onClose();
  };
  return <Dialog title="Ask the store house" sub="The store house issues the items into your store, or tells you why not." onClose={onClose} wide
    footer={stores.length ? <><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={send}>Send request</MainButton></> : <MainButton onClick={onClose}>Close</MainButton>}>
    {!stores.length ? <p className="text-sm" style={{ color: INK.caption }}>Your department has no store of its own to ask for.</p> : <div className="space-y-4">
      <Field label="For which store" htmlFor="ask-store"><select id="ask-store" value={to} onChange={e => setTo(e.target.value as StoreName)} className={controlClass} style={controlStyle()}>
        {stores.map(s => <option key={s}>{s}</option>)}</select></Field>
      <LinesEditor lines={list} setLines={l => { setList(l); setError(""); }} prefix="ask" store="Store house" qtyLabel="How many" addLabel="Add an item" />
      <Field label="Note (optional)" htmlFor="ask-note"><input id="ask-note" value={note} onChange={e => setNote(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
      {error && <p role="alert" className="text-sm font-medium" style={{ color: STATUS.vip.ink }}>{error}</p>}
      {mine.length > 0 && <div>
        <h3 className="mb-1 text-sm font-semibold" style={{ color: INK.primary }}>Your requests</h3>
        {mine.map(r => <div key={r.id} className="flex justify-between gap-3 py-1.5 text-[13px]" style={{ borderTop: `1px solid ${SURFACE.line}` }}>
          <span style={{ color: INK.primary }}>{r.id}, {r.store}: {summary(r)}</span><Pill r={r} /></div>)}
      </div>}
    </div>}
  </Dialog>;
}

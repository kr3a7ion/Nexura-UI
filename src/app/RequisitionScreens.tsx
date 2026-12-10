// Asking the store house for stock (PRD D1): departments ask from the account menu, their own Store requests screen,
// or a store's low rows; the store house works the requests on its Requests screen.
import { useRef, useState } from "react";
import type { Toast } from "./constants";
import { BORDER, TEXT, MUTED, ERROR, TEAL_INK, WARNING_INK, display } from "./constants";
import { PageHeader, BtnP, BtnO } from "./UIKit";
import { Dialog, Field, Segmented, SplitView, controlClass, controlStyle, useShortcuts } from "./ui";
import { LinesEditor } from "./StoreScreens";
import { fmtWhen } from "./mock/maintenance";
import { available, item, type Line, type StoreName } from "./mock/stores";
import { askForStock, issueRequisition, requisitions, storesICanAskFor, turnDownRequisition, type Requisition } from "./mock/requisitions";

type Add = (t: Omit<Toast, "id">) => void;
const STATUSES = ["Waiting", "Issued", "Turned down", "All"] as const;
const statusColor = (s: Requisition["status"]) => s === "Waiting" ? WARNING_INK : s === "Issued" ? TEAL_INK : ERROR;
const lineText = (l: Line) => `${l.qty} × ${item(l.sku)?.name ?? l.sku}`;
const summary = (r: Requisition) => r.lines.length === 1 ? lineText(r.lines[0]) : `${lineText(r.lines[0])} and ${r.lines.length - 1} more`;

function Search({ value, onChange, inputRef }: { value: string; onChange: (v: string) => void; inputRef: React.RefObject<HTMLInputElement | null> }) {
  return <input ref={inputRef} aria-label="Search requests" placeholder="Search requests  ( / )" value={value} onChange={e => onChange(e.target.value)} className={`${controlClass} h-10 max-w-[260px]`} style={controlStyle()} />;
}
const matches = (r: Requisition, q: string) => !q || `${r.id} ${r.store} ${r.askedBy} ${r.lines.map(lineText).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase());

function Detail({ r, children }: { r: Requisition; children?: React.ReactNode }) {
  return <div className="p-5">
    <div className="flex items-start justify-between gap-3">
      <div><h2 className="text-base font-semibold" style={{ color: TEXT, fontFamily: display }}>{r.id}</h2>
        <p className="mt-0.5 text-sm" style={{ color: MUTED }}>{r.store}, asked by {r.askedBy}, {fmtWhen(r.at)}</p></div>
      <span className="text-sm font-medium" style={{ color: statusColor(r.status) }}>{r.status}</span>
    </div>
    {r.note && <p className="mt-3 text-sm" style={{ color: TEXT }}>{r.note}</p>}
    <ul className="mt-4">{r.lines.map(l => { const free = available("Store house", l.sku), short = r.status === "Waiting" && l.qty > free;
      return <li key={l.sku} className="flex justify-between gap-3 py-2 text-sm" style={{ borderTop: `1px solid ${BORDER}` }}>
        <span style={{ color: TEXT }}>{lineText(l)}</span>
        {r.status === "Waiting" && <span style={{ color: short ? ERROR : MUTED }}>In the store house: {free}</span>}
      </li>; })}</ul>
    {r.decidedBy && <p className="mt-3 text-sm" style={{ color: MUTED }}>{r.status} by {r.decidedBy}{r.decidedAt ? `, ${fmtWhen(r.decidedAt)}` : ""}{r.reason ? `. ${r.reason}` : ""}</p>}
    {children}
  </div>;
}

/** The store house's queue of requests from the departments. */
export function StoreRequests({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("Waiting");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string>();
  const [turningDown, setTurningDown] = useState(false);
  const [reason, setReason] = useState("");
  const search = useRef<HTMLInputElement>(null);
  useShortcuts({ "/": () => search.current?.focus(), Escape: () => { setSelected(undefined); setTurningDown(false); } });
  const rows = requisitions(status === "All" ? {} : { status }).filter(r => matches(r, q));
  const open = rows.find(r => r.id === selected) ?? requisitions().find(r => r.id === selected);
  const done = (err: string | null, ok: string) => { if (err) { add({ type: "error", title: err }); return; } add({ type: "success", title: ok }); setTurningDown(false); setReason(""); redraw(n => n + 1); };

  return <div>
    <PageHeader title="Requests" sub="What the departments ask the store house for. Issuing moves the stock from the store house into the department's store; turning a request down needs a reason. The person who asked is told either way." />
    <SplitView rows={rows} rowKey={r => r.id} rowLabel={r => `${r.id}, ${r.store}, ${r.status}`} selected={selected} onSelect={k => { setSelected(k); setTurningDown(false); }}
      empty={status === "Waiting" ? "No requests are waiting." : "No requests match."}
      toolbar={<><Search value={q} onChange={setQ} inputRef={search} /><Segmented label="Show" options={STATUSES} value={status} onChange={setStatus} /><span className="ml-auto text-[13px]" style={{ color: MUTED }}>{rows.length} {rows.length === 1 ? "request" : "requests"}</span></>}
      columns={[
        { label: "Request", cell: r => <b>{r.id}</b> },
        { label: "Store", cell: r => r.store },
        { label: "Asked by", cell: r => r.askedBy },
        { label: "Items", cell: r => summary(r) },
        { label: "Status", cell: r => <span style={{ color: statusColor(r.status), fontWeight: 500 }}>{r.status}</span> },
      ]}
      detail={open && <Detail r={open}>
        {open.status === "Waiting" && (turningDown ? <div className="mt-5 space-y-3">
          <Field label="Why it is turned down" htmlFor="rq-reason"><textarea id="rq-reason" rows={3} value={reason} onChange={e => setReason(e.target.value)} className={`${controlClass} py-2`} style={{ ...controlStyle(), height: "auto" }} /></Field>
          <div className="flex gap-2"><BtnO label="Back" onClick={() => setTurningDown(false)} /><BtnP label="Turn down request" onClick={() => done(turnDownRequisition(open.id, staffName, role, reason), `${open.id} turned down`)} /></div>
        </div> : <div className="mt-5 flex gap-2">
          <BtnP label="Issue stock" onClick={() => done(issueRequisition(open.id, staffName, role), `${open.id} issued to ${open.store}`)} />
          <BtnO label="Turn down" onClick={() => setTurningDown(true)} />
        </div>)}
      </Detail>} />
  </div>;
}

/** A department's own requests to the store house, with the way to ask for more. */
export function DepartmentStoreRequests({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [asking, setAsking] = useState(false);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string>();
  const search = useRef<HTMLInputElement>(null);
  const stores = storesICanAskFor(staffName, role);
  useShortcuts({ "/": () => search.current?.focus(), n: () => stores.length && setAsking(true), Escape: () => setSelected(undefined) });
  const rows = requisitions({ stores }).filter(r => matches(r, q));
  const open = rows.find(r => r.id === selected);
  if (!stores.length) return <div><PageHeader title="Store requests" sub="Your department has no store of its own to ask for. The store house sets up department stores." /></div>;
  return <div>
    <PageHeader title="Store requests" sub={`What ${stores.join(", ")} asked the store house for, and what happened.`}
      actions={<BtnP label="Ask the store house" onClick={() => setAsking(true)} />} />
    <SplitView rows={rows} rowKey={r => r.id} rowLabel={r => `${r.id}, ${r.store}, ${r.status}`} selected={selected} onSelect={setSelected}
      empty="Nothing asked for yet. Use Ask the store house when a store runs low."
      toolbar={<><Search value={q} onChange={setQ} inputRef={search} /><span className="ml-auto text-[13px]" style={{ color: MUTED }}>{rows.length} {rows.length === 1 ? "request" : "requests"}</span></>}
      columns={[
        { label: "Request", cell: r => <b>{r.id}</b> },
        { label: "Store", cell: r => r.store },
        { label: "Items", cell: r => summary(r) },
        { label: "Asked by", cell: r => r.askedBy },
        { label: "Status", cell: r => <span style={{ color: statusColor(r.status), fontWeight: 500 }}>{r.status}</span> },
      ]}
      detail={open && <Detail r={open} />} />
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
    footer={stores.length ? <><BtnO label="Cancel" onClick={onClose} /><BtnP label="Send request" onClick={send} /></> : <BtnP label="Close" onClick={onClose} />}>
    {!stores.length ? <p className="text-sm" style={{ color: MUTED }}>Your department has no store of its own to ask for.</p> : <div className="space-y-4">
      <Field label="For which store" htmlFor="ask-store"><select id="ask-store" value={to} onChange={e => setTo(e.target.value as StoreName)} className={controlClass} style={controlStyle()}>
        {stores.map(s => <option key={s}>{s}</option>)}</select></Field>
      <LinesEditor lines={list} setLines={l => { setList(l); setError(""); }} prefix="ask" store="Store house" qtyLabel="How many" addLabel="Add an item" />
      <Field label="Note (optional)" htmlFor="ask-note"><input id="ask-note" value={note} onChange={e => setNote(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
      {error && <p role="alert" className="text-sm font-medium" style={{ color: ERROR }}>{error}</p>}
      {mine.length > 0 && <div>
        <h3 className="mb-1 text-sm font-semibold" style={{ color: TEXT }}>Your requests</h3>
        {mine.map(r => <div key={r.id} className="flex justify-between gap-3 py-1.5 text-[13px]" style={{ borderTop: `1px solid ${BORDER}` }}>
          <span style={{ color: TEXT }}>{r.id}, {r.store}: {summary(r)}</span><span style={{ color: statusColor(r.status), fontWeight: 500 }}>{r.status}</span></div>)}
      </div>}
    </div>}
  </Dialog>;
}

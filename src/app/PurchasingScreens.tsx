// Products, Suppliers and Purchase Orders on the one item list (PRD D5), as list-and-detail screens (PRD B2, B3).
import { approvalFor } from "./mock/approvals";
import { ApprovalPill, useApprovalsLive } from "./suite/ApprovalPill";
import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import type { Toast } from "./constants";
import { BORDER, TEXT, MUTED, ERROR, TEAL_INK, WARNING_INK, display } from "./constants";
import { PageHeader, BtnP, BtnO } from "./UIKit";
import { Dialog, Field, Segmented, SplitView, controlClass, controlStyle, useShortcuts } from "./ui";
import { fmtWhen } from "./mock/maintenance";
import { money } from "./mock/setup";
import { STORES, items, item, ledger, onHand, storeHouseStaff, type Item } from "./mock/stores";
import { addSupplier, purchaseOrders, raisePO, receivePO, suppliers, type POLine, type POStatus, type PurchaseOrder, type Supplier } from "./mock/purchasing";

type Add = (t: Omit<Toast, "id">) => void;
const naira = (n: number) => `₦${n.toLocaleString()}`;
const input = (id: string, label: string, value: string, set: (v: string) => void, extra: { hint?: string; numeric?: boolean } = {}) =>
  <Field label={label} htmlFor={id} hint={extra.hint}><input id={id} inputMode={extra.numeric ? "numeric" : undefined} value={value} onChange={e => set(extra.numeric ? e.target.value.replace(/[^\d.]/g, "") : e.target.value)} className={controlClass} style={controlStyle()} /></Field>;
function Search({ label, value, onChange, inputRef }: { label: string; value: string; onChange: (v: string) => void; inputRef: React.RefObject<HTMLInputElement | null> }) {
  return <input ref={inputRef} aria-label={label} placeholder={`${label}  ( / )`} value={value} onChange={e => onChange(e.target.value)} className={`${controlClass} h-10 max-w-[260px]`} style={controlStyle()} />;
}
const Panel = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) =>
  <div className="p-5"><h2 className="text-base font-semibold" style={{ color: TEXT, fontFamily: display }}>{title}</h2>{sub && <p className="mt-0.5 text-sm" style={{ color: MUTED }}>{sub}</p>}<div className="mt-4">{children}</div></div>;
const Pair = ({ k, v, color }: { k: string; v: React.ReactNode; color?: string }) =>
  <div className="flex justify-between gap-3 py-1.5 text-sm" style={{ borderTop: `1px solid ${BORDER}` }}><span style={{ color: MUTED }}>{k}</span><span style={{ color: color ?? TEXT }}>{v}</span></div>;
const total = (i: Item) => STORES.reduce((n, s) => n + onHand(s, i.sku), 0);

export function Products() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [selected, setSelected] = useState<string>();
  const search = useRef<HTMLInputElement>(null);
  useShortcuts({ "/": () => search.current?.focus(), Escape: () => setSelected(undefined) });
  const cats = ["All", ...new Set(items().map(i => i.cat))].sort((a, b) => a === "All" ? -1 : b === "All" ? 1 : a.localeCompare(b));
  const rows = items().filter(i => (cat === "All" || i.cat === cat) && (!q || `${i.name} ${i.sku}`.toLowerCase().includes(q.trim().toLowerCase())));
  const open = rows.find(i => i.sku === selected);
  return <div>
    <PageHeader title="Products" sub="Every item the hotel stocks, in every store. Items are added in each store's item setup; purchase orders and requests use this same list." />
    <SplitView rows={rows} rowKey={i => i.sku} rowLabel={i => i.name} selected={selected} onSelect={setSelected} empty="No items match."
      toolbar={<><Search label="Search items" value={q} onChange={setQ} inputRef={search} />
        <select aria-label="Category" value={cat} onChange={e => setCat(e.target.value)} className={`${controlClass} h-10 max-w-[200px]`} style={controlStyle()}>{cats.map(c => <option key={c}>{c}</option>)}</select>
        <span className="ml-auto text-[13px]" style={{ color: MUTED }}>{rows.length} items</span></>}
      columns={[
        { label: "Item", cell: i => <><b>{i.name}</b><span className="block text-[13px]" style={{ color: MUTED }}>{i.sku}</span></> },
        { label: "Category", cell: i => i.cat },
        { label: "Store house", cell: i => `${onHand("Store house", i.sku)} ${i.unit}` },
        { label: "All stores", cell: i => `${total(i)} ${i.unit}` },
        { label: "Average cost", cell: i => naira(i.avgCost) },
      ]}
      detail={open && <Panel title={open.name} sub={`${open.sku}, ${open.cat}${open.shelf ? `, ${open.shelf}` : ""}`}>
        <h3 className="mb-1 text-sm font-semibold" style={{ color: TEXT }}>Where it is</h3>
        {STORES.filter(s => onHand(s, open.sku) || open.min[s] != null).map(s => { const n = onHand(s, open.sku), min = open.min[s];
          return <Pair key={s} k={s} v={`${n} ${open.unit}${min != null ? `, reorder at ${min}` : ""}`} color={min != null && n <= min ? ERROR : undefined} />; })}
        <h3 className="mb-1 mt-5 text-sm font-semibold" style={{ color: TEXT }}>Last movements</h3>
        {ledger().filter(m => m.sku === open.sku).slice(0, 10).map(m => <div key={m.id} className="py-1.5 text-[13px]" style={{ borderTop: `1px solid ${BORDER}`, color: TEXT }}>
          {fmtWhen(m.at)}: {m.store}, {m.kind.toLowerCase()} {Math.abs(m.qty)}{m.supplier ? ` from ${m.supplier}` : ""}<span className="block" style={{ color: MUTED }}>{m.by}{m.reason ? `. ${m.reason}` : ""}</span></div>)}
      </Panel>} />
  </div>;
}

export function Suppliers({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: "", contact: "", phone: "", cat: "", terms: "" });
  const can = storeHouseStaff(staffName, role);
  const search = useRef<HTMLInputElement>(null);
  useShortcuts({ "/": () => search.current?.focus(), n: () => can && setAdding(true), Escape: () => setSelected(undefined) });
  const rows = suppliers().filter(s => !q || `${s.name} ${s.contact} ${s.cat}`.toLowerCase().includes(q.trim().toLowerCase()));
  const open = rows.find(s => s.id === selected);
  const save = () => { const r = addSupplier(staffName, role, f); if (typeof r === "string") { add({ type: "error", title: r }); return; } add({ type: "success", title: `${r.name} added` }); setAdding(false); setF({ name: "", contact: "", phone: "", cat: "", terms: "" }); redraw(n => n + 1); };
  return <div>
    <PageHeader title="Suppliers" sub="Who the store house buys from. Purchase orders and deliveries name a supplier from this list." actions={can && <BtnP label="Add supplier" icon={Plus} onClick={() => setAdding(true)} />} />
    <SplitView rows={rows} rowKey={s => s.id} rowLabel={s => s.name} selected={selected} onSelect={setSelected} empty="No suppliers match."
      toolbar={<><Search label="Search suppliers" value={q} onChange={setQ} inputRef={search} /><span className="ml-auto text-[13px]" style={{ color: MUTED }}>{rows.length} suppliers</span></>}
      columns={[{ label: "Supplier", cell: (s: Supplier) => <b>{s.name}</b> }, { label: "Contact", cell: s => s.contact }, { label: "Phone", cell: s => s.phone }, { label: "Supplies", cell: s => s.cat }, { label: "Terms", cell: s => s.terms }]}
      detail={open && <Panel title={open.name} sub={open.cat}>
        <Pair k="Contact" v={open.contact || "Not set"} /><Pair k="Phone" v={open.phone || "Not set"} /><Pair k="Terms" v={open.terms || "Not set"} />
        <h3 className="mb-1 mt-5 text-sm font-semibold" style={{ color: TEXT }}>Orders</h3>
        {purchaseOrders().filter(p => p.supplier === open.name).map(p => <Pair key={p.id} k={`${p.id}, ${fmtWhen(p.at)}`} v={`${naira(p.total)}, ${p.status.toLowerCase()}`} />)}
        {!purchaseOrders().some(p => p.supplier === open.name) && <p className="text-sm" style={{ color: MUTED }}>No orders yet.</p>}
      </Panel>} />
    {adding && <Dialog title="Add supplier" onClose={() => setAdding(false)} footer={<><BtnO label="Cancel" onClick={() => setAdding(false)} /><BtnP label="Add supplier" onClick={save} /></>}>
      <div className="space-y-4">{input("sp-name", "Company name", f.name, v => setF({ ...f, name: v }))}
        <div className="grid grid-cols-2 gap-4">{input("sp-contact", "Contact person", f.contact, v => setF({ ...f, contact: v }))}{input("sp-phone", "Phone", f.phone, v => setF({ ...f, phone: v }))}</div>
        <div className="grid grid-cols-2 gap-4">{input("sp-cat", "What they supply", f.cat, v => setF({ ...f, cat: v }))}{input("sp-terms", "Payment terms", f.terms, v => setF({ ...f, terms: v }), { hint: "For example Net 30" })}</div></div>
    </Dialog>}
  </div>;
}

const PO_STATUSES = ["All", "Waiting for approval", "Ordered", "Received", "Declined"] as const;
const poColor = (s: POStatus) => s === "Received" ? TEAL_INK : s === "Declined" ? ERROR : s === "Waiting for approval" ? WARNING_INK : TEXT;

export function PurchaseOrdersScreen({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  useApprovalsLive();
  const [, redraw] = useState(0);
  const [status, setStatus] = useState<(typeof PO_STATUSES)[number]>("All");
  const [selected, setSelected] = useState<string>();
  const [raising, setRaising] = useState(false);
  const can = storeHouseStaff(staffName, role);
  useShortcuts({ n: () => can && setRaising(true), Escape: () => setSelected(undefined) });
  const rows = purchaseOrders().filter(p => status === "All" || p.status === status);
  const open = rows.find(p => p.id === selected);
  const receiveIt = (p: PurchaseOrder) => { const r = receivePO(p.id, staffName, role); add(r ? { type: "error", title: r } : { type: "success", title: `${p.id} received into the store house` }); redraw(n => n + 1); };
  return <div>
    <PageHeader title="Purchase orders" sub={`What the store house buys. Orders over ${naira(money().supervisorLimit)} wait for a manager's approval. Receiving an order puts every line into the store house.`}
      actions={can && <BtnP label="New purchase order" icon={Plus} onClick={() => setRaising(true)} />} />
    <SplitView rows={rows} rowKey={p => p.id} rowLabel={p => `${p.id}, ${p.supplier}, ${p.status}`} selected={selected} onSelect={setSelected}
      empty={status === "All" ? "No purchase orders yet. Use New purchase order." : "No orders with this status."}
      toolbar={<><Segmented label="Show" options={PO_STATUSES} value={status} onChange={setStatus} /><span className="ml-auto text-[13px]" style={{ color: MUTED }}>{rows.length} orders</span></>}
      columns={[
        { label: "Order", cell: p => <b>{p.id}</b> }, { label: "Supplier", cell: p => p.supplier },
        { label: "Items", cell: p => p.lines.length }, { label: "Total", cell: p => naira(p.total) },
        { label: "Status", cell: p => { const a = approvalFor("Purchase", p.id); return a && a.status !== "Approved" ? <ApprovalPill approval={a} compact /> : <span style={{ color: poColor(p.status), fontWeight: 500 }}>{p.status}</span>; } },
      ]}
      detail={open && <Panel title={open.id} sub={`${open.supplier}, raised by ${open.raisedBy}, ${fmtWhen(open.at)}`}>
        {open.lines.map(l => <Pair key={l.sku} k={`${l.qty} × ${item(l.sku)?.name ?? l.sku}`} v={naira(l.qty * l.unitCost)} />)}
        <Pair k="Total" v={<b>{naira(open.total)}</b>} />
        {approvalFor("Purchase", open.id) && open.status !== "Received" ? <div className="mt-3"><ApprovalPill approval={approvalFor("Purchase", open.id)!} /></div>
          : <p className="mt-3 text-sm" style={{ color: poColor(open.status) }}>{open.status}{open.receivedBy ? ` by ${open.receivedBy}` : ""}</p>}
        {can && open.status === "Ordered" && <div className="mt-4"><BtnP label="Receive into the store house" onClick={() => receiveIt(open)} /></div>}
      </Panel>} />
    {raising && <RaisePODialog add={add} staffName={staffName} role={role} onClose={() => { setRaising(false); redraw(n => n + 1); }} />}
  </div>;
}

function RaisePODialog({ add, staffName, role, onClose }: { add: Add; staffName: string; role: string; onClose: () => void }) {
  const [supplier, setSupplier] = useState(suppliers()[0]?.name ?? "");
  const [lines, setLines] = useState<{ sku: string; qty: string; unitCost: string }[]>([{ sku: items()[0].sku, qty: "", unitCost: String(items()[0].avgCost || "") }]);
  const parsed: POLine[] = lines.map(l => ({ sku: l.sku, qty: Number(l.qty || NaN), unitCost: Number(l.unitCost || NaN) }));
  const sum = parsed.reduce((n, l) => n + (l.qty * l.unitCost || 0), 0), limit = money().supervisorLimit;
  const set = (i: number, patch: Partial<(typeof lines)[number]>) => setLines(lines.map((l, k) => k === i ? { ...l, ...patch } : l));
  const save = () => { const r = raisePO(staffName, role, supplier, parsed); if (typeof r === "string") { add({ type: "error", title: r }); return; }
    add({ type: "success", title: r.status === "Ordered" ? `${r.id} ordered from ${r.supplier}` : `${r.id} is waiting for a manager's approval` }); onClose(); };
  return <Dialog title="New purchase order" onClose={onClose} wide footer={<><BtnO label="Cancel" onClick={onClose} /><BtnP label="Raise order" onClick={save} /></>}>
    <div className="space-y-4">
      <Field label="Supplier" htmlFor="po-supplier"><select id="po-supplier" value={supplier} onChange={e => setSupplier(e.target.value)} className={controlClass} style={controlStyle()}>{suppliers().map(s => <option key={s.id}>{s.name}</option>)}</select></Field>
      {lines.map((l, i) => <div key={i} className="grid grid-cols-[1fr_100px_130px_auto] items-end gap-2">
        <Field label="Item" htmlFor={`po-item-${i}`}><select id={`po-item-${i}`} value={l.sku} onChange={e => set(i, { sku: e.target.value, unitCost: String(item(e.target.value)?.avgCost || "") })} className={controlClass} style={controlStyle()}>
          {items().map(it => <option key={it.sku} value={it.sku}>{it.cat}: {it.name}</option>)}</select></Field>
        {input(`po-qty-${i}`, "How many", l.qty, v => set(i, { qty: v }), { numeric: true })}
        {input(`po-cost-${i}`, "Each (₦)", l.unitCost, v => set(i, { unitCost: v }), { numeric: true })}
        <BtnO label={`Remove line ${i + 1}`} onClick={() => setLines(lines.filter((_, k) => k !== i))} />
      </div>)}
      <BtnO label="Add an item" icon={Plus} onClick={() => setLines([...lines, { sku: items()[0].sku, qty: "", unitCost: String(items()[0].avgCost || "") }])} />
      <p className="text-sm" style={{ color: sum > limit ? WARNING_INK : MUTED }}>Total {naira(sum)}.{sum > limit ? ` Over ${naira(limit)}, so it waits for a manager's approval.` : ""}</p>
    </div>
  </Dialog>;
}

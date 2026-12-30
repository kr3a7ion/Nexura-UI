// Stores: the maintenance store and the general store on one ledger (mock/stores.ts), and the materials pieces the work
// order uses: what a job holds from the store, and the list stated at completion and confirmed at verification.
import React, { useState } from "react";
import { Plus } from "lucide-react";
import type { Toast } from "./constants";
import { Field, Dialog, controlClass, controlStyle } from "./ui";
import { INK, STATUS, SURFACE } from "./tokens";
import { NUM, StatusPill } from "./suite/glass";
import { Figure, MainButton, PageHead, PlainButton } from "./suite/kit";
import { DataTable, DetailCard, Drawer, Facts, FilterBar } from "./suite/layouts";
import { Select } from "./WorkOrderScreens";
import { fmtWhen } from "./mock/maintenance";
import { staffAll } from "./mock/staff";
import { StoreItems } from "./SetupScreens";
import { AskStoreHouseDialog } from "./RequisitionScreens";
import { storesICanAskFor } from "./mock/requisitions";
import { suppliers } from "./mock/purchasing";

const OTHER = "__other";
/** A card with a line under its title saying what it holds. */
const Card = ({ title, sub, actions, children }: { title: string; sub: string; actions?: React.ReactNode; children: React.ReactNode }) =>
  <DetailCard title={title} actions={actions}><p className="m-0 mb-3 text-[12px]" style={{ color: INK.caption }}>{sub}</p>{children}</DetailCard>;
import { STORES, STORE_DEPT, canKeep, storeHouseStaff, keepersOf, setKeepers, items, item, onHand, held, available, ledger, takeForJob, returnFromJob, takenFor, openCount, startCount, recordCount, countDifferences, postCount, cancelCount, type StoreName, type Line, type Item, receiveInto, returnToStoreHouse, sendToDepartment, lowStock, adjustAs } from "./mock/stores";

type Add = (t: Omit<Toast, "id">) => void;
const naira = (n: number) => `₦${n.toLocaleString()}`;
const num = (id: string, label: string, value: string, set: (v: string) => void, hint?: string) =>
  <Field label={label} htmlFor={id} hint={hint}><input id={id} inputMode="decimal" value={value} onChange={e => set(e.target.value.replace(/[^\d.-]/g, ""))} className={controlClass} style={controlStyle()} /></Field>;
const itemOptions = (store: StoreName = "Maintenance store") => items().map(i => [i.sku, `${i.cat}: ${i.name} (${available(store, i.sku)} ${i.unit} free${i.shelf ? `, ${i.shelf}` : ""})`] as [string, string]);

// Maintenance sees only its own store. The Store House department sees every store it keeps (all of them for its staff),
// moves stock from the store house out to departments and back, names each department store's keepers and sets up items.
export function Stores(p: { add: Add; staffName: string; role: string; stores?: StoreName[]; initial?: StoreName }) {
  if (p.stores && !p.stores.length) return <div><PageHead title="Stores" sub="You don't keep a store. The store house names each department store's keepers." /></div>;
  return <StoreView {...p} />;
}
function StoreView({ add, staffName, role, stores = [...STORES], initial }: { add: Add; staffName: string; role: string; stores?: StoreName[]; initial?: StoreName }) {
  const [store, setStore] = useState<StoreName>(initial && stores.includes(initial) ? initial : stores[0]);
  const [sku, setSku] = useState<string>();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const open = sku ? item(sku) : undefined;
  const [dialog, setDialog] = useState<null | "receive" | "transfer" | "adjust">(null);
  const withItem = (kind: "receive" | "transfer" | "adjust") => items().length ? setDialog(kind) : add({ type: "error", title: "Add the first item to this store, then record its stock" });
  const [asking, setAsking] = useState<Line[] | null>(null);
  const [, redraw] = useState(0);
  // Receiving and moving stock is for supervisors and up; technicians take items for a job from the job itself.
  // The store house fills its own stores directly; everyone else asks it.
  const canAsk = store !== "Store house" && !storeHouseStaff(staffName, role) && storesICanAskFor(staffName, role).includes(store);
  const manager = canKeep(staffName, role, store), house = storeHouseStaff(staffName, role);
  const done = (ok: string, r: unknown) => { if (typeof r === "string") { add({ type: "error", title: r }); return; } add({ type: "success", title: ok }); setDialog(null); redraw(n => n + 1); };
  const kept = items().filter(i => onHand(store, i.sku) || i.min[store] != null);
  const isLow = (i: Item) => i.min[store] != null && available(store, i.sku) <= i.min[store]!;
  const cats = ["All", "Low", ...[...new Set(kept.map(i => i.cat))].sort()];
  const inCat = (i: Item, c: string) => c === "All" || (c === "Low" ? isLow(i) : i.cat === c);
  const rows = kept.filter(i => inCat(i, cat) && (!q.trim() || `${i.name} ${i.sku} ${i.shelf ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())));
  const count = openCount()?.store === store ? openCount() : undefined, diffs = countDifferences();
  const posted = () => { const r = postCount(staffName); if (typeof r === "string") { add({ type: "error", title: r }); return; }
    add({ type: "success", title: "Count posted", body: r.length ? `${r.length} item${r.length === 1 ? "" : "s"} adjusted: ${r.map(l => `${l.qty > 0 ? "+" : ""}${l.qty} ${item(l.sku)?.name}`).join(", ")}.` : "Every counted shelf matched the books." }); redraw(n => n + 1); };
  const pick = (s: StoreName) => { setStore(s); setSku(undefined); setCat("All"); };
  const mx = store === "Maintenance store";
  const stockValue = kept.reduce((n, i) => n + onHand(store, i.sku) * i.avgCost, 0);

  return <div>
    <PageHead title={stores.length > 1 ? "Stores" : store} sub="Laid out as the shelves are. A job takes items from the maintenance store; they leave the books only when a supervisor confirms them at verification."
      actions={(manager || canAsk) ? <div className="flex flex-wrap gap-2">
        {canAsk && !count && <PlainButton onClick={() => setAsking([])}>Ask the store house</PlainButton>}
        {manager && <>{count ? <><PlainButton onClick={() => { cancelCount(); redraw(n => n + 1); }}>Cancel the count</PlainButton><MainButton onClick={posted}>Post the count</MainButton></>
          : <><PlainButton onClick={() => { const r = startCount(store, staffName); if (typeof r === "string") add({ type: "error", title: r }); redraw(n => n + 1); }}>Start a stock count</PlainButton>
            {(store === "Store house" ? house : true) && <PlainButton onClick={() => withItem("transfer")}>{store === "Store house" ? "Send to a department" : "Return to the store house"}</PlainButton>}
            <PlainButton onClick={() => withItem("adjust")}>Adjust a count</PlainButton><MainButton onClick={() => withItem("receive")}>Receive stock</MainButton></>}</>}
      </div> : undefined} />
    {stores.length > 1 && <div className="mb-3"><FilterBar chips={stores.map(s => { const low = lowStock().filter(l => l.store === s).length; return { id: s, label: low ? `${s}, ${low} low` : s }; })} chip={store} onChip={pick} /></div>}
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure label="Items kept" value={String(kept.length)} note={STORE_DEPT[store]} tone="checkedIn" />
      <Figure label="At or under reorder" value={String(kept.filter(isLow).length)} note={kept.some(isLow) ? "Order or ask soon" : "All stocked"} tone={kept.some(isLow) ? "dirty" : "ready"} onClick={kept.some(isLow) ? () => setCat("Low") : undefined} />
      {mx && <Figure label="Held for jobs" value={String(kept.filter(i => held(i.sku)).length)} note="Leave the books at verification" tone="inspect" />}
      <Figure label="Stock value" value={naira(stockValue)} note="At average cost" tone="group" />
    </div>
    {count ? <DetailCard title={`Counting the ${store.toLowerCase()} (${count.id})`}>
      <p className="m-0 mb-3 text-[13px]" style={{ color: INK.caption }}>Enter what is on each shelf as you count it. Items held for jobs are off the shelf already. A shelf left blank is not changed.</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-[13px]">
        <thead><tr style={{ borderBottom: `1px solid ${SURFACE.line}` }}>{["Item", "Shelf", "On the books", "Counted on the shelf", "Difference"].map(h => <th key={h} className="px-3 py-2.5 text-left font-semibold" style={{ color: INK.caption }}>{h}</th>)}</tr></thead>
        <tbody>{kept.map(i => { const d = diffs.find(x => x.sku === i.sku); return <tr key={i.sku} style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
          <td className="px-3 py-2.5" style={{ color: INK.primary }}><b>{i.name}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{i.sku}</span></td>
          <td className="px-3 py-2.5" style={{ color: INK.secondary }}>{i.shelf ?? "Not set"}</td>
          <td className="px-3 py-2.5" style={{ ...NUM, color: INK.primary }}>{onHand(store, i.sku)} {i.unit}</td>
          <td className="px-3 py-2"><input aria-label={`${i.name} counted on the shelf`} inputMode="numeric" defaultValue={count.counted[i.sku]?.shelf ?? ""}
            onBlur={e => { if (e.target.value.trim() === "") return; const r = recordCount(i.sku, Number(e.target.value)); if (r) add({ type: "error", title: r }); redraw(n => n + 1); }} className={controlClass} style={{ ...controlStyle(), maxWidth: 110 }} /></td>
          <td className="px-3 py-2.5" style={NUM}>{d == null ? "" : d.diff ? <StatusPill status="vip" label={`${d.diff > 0 ? "+" : ""}${d.diff}`} /> : <StatusPill status="ready" label="Matches" />}</td>
        </tr>; })}</tbody>
      </table></div>
    </DetailCard> : <>
      <FilterBar query={q} onQuery={setQ} placeholder="Search items, codes or shelves"
        chips={cats.map(c => ({ id: c, label: c === "Low" ? "Low stock" : c, count: kept.filter(i => inCat(i, c)).length }))} chip={cat} onChip={setCat} />
      <DataTable rows={rows} rowKey={i => i.sku} rowLabel={i => i.name} onRow={i => setSku(i.sku)}
        empty={{ title: kept.length ? "No items match" : "Nothing kept here yet", body: kept.length ? "Try another search or category." : "Items are added in the store's item setup below." }}
        columns={[
          { label: "Item", cell: i => <span className="min-w-0"><b style={{ color: INK.primary }}>{i.name}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{i.sku} · {i.cat}</span></span> },
          { label: "Shelf", cell: i => i.shelf ?? "Not set", phoneHide: true },
          { label: "On the books", cell: i => <span style={NUM}>{onHand(store, i.sku)} {i.unit}</span>, align: "right" },
          ...(mx ? [{ label: "Held for jobs", cell: (i: Item) => <span style={{ ...NUM, color: held(i.sku) ? STATUS.inspect.ink : INK.caption }}>{held(i.sku) || "None"}</span>, align: "right" as const, phoneHide: true }] : []),
          { label: "Free", cell: i => isLow(i) ? <StatusPill status="dirty" label={`${available(store, i.sku)}, reorder`} /> : <span style={NUM}>{available(store, i.sku)}</span>, align: "right" },
          { label: "Reorder at", cell: i => <span style={NUM}>{i.min[store] ?? "Not set"}</span>, align: "right", phoneHide: true },
          { label: "Average cost", cell: i => <span style={NUM}>{naira(i.avgCost)}</span>, align: "right", phoneHide: true },
        ]} />
    </>}
    <div className="mt-4 space-y-4">
      {house && store !== "Store house" && <Keepers add={add} staffName={staffName} role={role} store={store} />}
      {house && <StoreItems key={store} add={add} store={store} />}
      <DetailCard title="Movements">
        <p className="m-0 mb-2 text-[12px]" style={{ color: INK.caption }}>Newest first. Each row carries the balance it left in the store.</p>
        {ledger(store).slice(0, 12).map(m => <div key={m.id} className="flex flex-wrap justify-between gap-2 border-t py-2 text-[13px] first:border-t-0" style={{ borderColor: SURFACE.line, color: INK.primary }}>
          <span>{fmtWhen(m.at)}: {m.kind.toLowerCase()} {Math.abs(m.qty)} × {item(m.sku)?.name}{m.job ? ` for ${m.job}` : ""}{m.supplier ? ` from ${m.supplier}` : ""}{m.reason ? `. ${m.reason}` : ""}</span>
          <span style={{ color: INK.caption }}>Left {m.balance}. {m.by}</span>
        </div>)}
        {!ledger(store).length && <p className="m-0 text-[13px]" style={{ color: INK.caption }}>Nothing has moved in this store yet.</p>}
      </DetailCard>
    </div>
    {open && <Drawer eyebrow={`${open.sku} · ${open.cat} · ${open.shelf ?? "no shelf set"}`} title={open.name} onClose={() => setSku(undefined)}
      footer={isLow(open) && canAsk ? <MainButton full onClick={() => { setAsking([{ sku: open.sku, qty: Math.max(1, open.min[store]! * 2 - available(store, open.sku)) }]); setSku(undefined); }}>Ask the store house for more</MainButton> : undefined}>
      <div className="space-y-4">
        <DetailCard title="Where it is">
          <Facts rows={STORES.filter(st => onHand(st, open.sku) || open.min[st] != null).map(st => { const n = onHand(st, open.sku), min = open.min[st];
            return [st === store ? `${st} (this store)` : st, <span style={{ ...NUM, color: min != null && n <= min ? STATUS.vip.ink : INK.primary }}>{n} {open.unit}{min != null ? `, reorder at ${min}` : ""}</span>]; })} />
        </DetailCard>
        <DetailCard title="Last movements here">
          {ledger(store).filter(m => m.sku === open.sku).slice(0, 10).map(m => <div key={m.id} className="border-t py-2 text-[13px] first:border-t-0" style={{ borderColor: SURFACE.line, color: INK.primary }}>
            {fmtWhen(m.at)}: {m.kind.toLowerCase()} {Math.abs(m.qty)}{m.supplier ? ` from ${m.supplier}` : ""}{m.job ? ` for ${m.job}` : ""}<span className="block text-[12px]" style={{ color: INK.caption }}>Left {m.balance}. {m.by}</span></div>)}
          {!ledger(store).some(m => m.sku === open.sku) && <p className="m-0 text-[13px]" style={{ color: INK.caption }}>Nothing has moved in this store yet.</p>}
        </DetailCard>
      </div>
    </Drawer>}

    {asking && <AskStoreHouseDialog add={add} staffName={staffName} role={role} store={store} lines={asking} onClose={() => { setAsking(null); redraw(n => n + 1); }} />}
    {dialog === "receive" && <MoveDialog title="Receive stock" store={store} onClose={() => setDialog(null)} cost
      supplier onSave={(sku, qty, extra) => done("Stock received", receiveInto(staffName, role, store, sku, qty, Number(extra.cost), extra.supplier, extra.note))} />}
    {dialog === "adjust" && <MoveDialog title="Adjust a count" store={store} onClose={() => setDialog(null)} signed
      onSave={(sku, qty, extra) => done("Count adjusted", adjustAs(staffName, role, store, sku, qty, extra.note))} />}
    {dialog === "transfer" && <MoveDialog title={store === "Store house" ? "Send stock to a department" : "Return stock to the store house"} store={store} onClose={() => setDialog(null)}
      to={store === "Store house" ? STORES.filter(s => s !== "Store house") : ["Store house"]}
      onSave={(sku, qty, extra) => done(`${qty} moved to ${extra.to}`, store === "Store house" ? sendToDepartment(staffName, role, extra.to as StoreName, sku, qty, extra.note) : returnToStoreHouse(staffName, role, store, sku, qty, extra.note))} />}
  </div>;
}

function MoveDialog({ title, store, onClose, onSave, cost, signed, to, supplier }: { title: string; store: StoreName; onClose: () => void; onSave: (sku: string, qty: number, extra: { cost: string; note: string; to: string; supplier: string }) => void; cost?: boolean; signed?: boolean; supplier?: boolean; to?: StoreName[] }) {
  const kept = items().filter(i => store in i.min || onHand(store, i.sku) > 0), first = kept[0] ?? items()[0];
  const [f, setF] = useState({ sku: first.sku, qty: "", cost: String(first.avgCost), note: "", to: to?.[0] ?? "", pick: suppliers()[0]?.name ?? OTHER, other: "" });
  const save = () => onSave(f.sku, Number(f.qty || NaN), { ...f, supplier: f.pick === OTHER ? f.other : f.pick });
  return <Dialog title={title} onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={save}>{title}</MainButton></>}>
    {to && to.length > 1 && <Select id="mv-to" label="To" value={f.to} onChange={v => setF({ ...f, to: v })} options={to.map(s => [s, `${s} (${STORE_DEPT[s]})`] as [string, string])} />}
    <Select id="mv-item" label="Item" value={f.sku} onChange={v => setF({ ...f, sku: v, cost: String(item(v)!.avgCost) })} options={itemOptions(store).filter(([sku]) => kept.some(i => i.sku === sku))} />
    <div className="grid grid-cols-2 gap-4">{num("mv-qty", signed ? "Add or take off (use - to take off)" : "How many", f.qty, v => setF({ ...f, qty: v }))}
      {cost && num("mv-cost", "Each (₦)", f.cost, v => setF({ ...f, cost: v }))}</div>
    {supplier && <div className="grid grid-cols-2 gap-4">
      <Select id="mv-supplier" label="Supplier" value={f.pick} onChange={v => setF({ ...f, pick: v })} options={[...suppliers().map(s => [s.name, s.name] as [string, string]), [OTHER, "Other supplier"]]} />
      {f.pick === OTHER && <Field label="Supplier name" htmlFor="mv-other"><input id="mv-other" value={f.other} onChange={e => setF({ ...f, other: e.target.value })} className={controlClass} style={controlStyle()} /></Field>}
    </div>}
    <Field label={signed ? "Why" : cost ? "Delivery note" : "Note"} htmlFor="mv-note">
      <input id="mv-note" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} className={controlClass} style={controlStyle()} /></Field>
  </Dialog>;
}

/** On the work order: what this job holds from the maintenance store, with take and return. */
export function MaterialsCard({ job, by, canTake, add, onChange }: { job: string; by: string; canTake: boolean; add: Add; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ sku: items()[0]?.sku ?? "", qty: "1" });
  const out = takenFor(job);
  const done = (r: string | null, ok: string) => { if (r) add({ type: "error", title: r }); else { add({ type: "success", title: ok }); setOpen(false); onChange(); } };
  return <Card title="Materials from the store" sub="Taken for this job and held. They leave the store's books when the job is verified."
    actions={canTake && items().length > 0 && <PlainButton onClick={() => setOpen(true)}><Plus size={15} />Take from the store</PlainButton>}>
    {out.length ? out.map(l => <div key={l.sku} className="flex items-center justify-between gap-2 py-2 text-sm" style={{ borderTop: `1px solid ${SURFACE.line}`, color: INK.primary }}>
      <span>{l.qty} × {item(l.sku)?.name}</span>
      {canTake && <PlainButton onClick={() => done(returnFromJob(job, l.sku, 1, by), "Returned to the store")}>{`Return 1 ${item(l.sku)?.name}`}</PlainButton>}
    </div>) : <p className="text-sm" style={{ color: INK.caption }}>Nothing taken from the store for this job.</p>}
    {open && <Dialog title="Take from the maintenance store" sub="Held for this job until it is verified." onClose={() => setOpen(false)}
      footer={<><PlainButton onClick={() => setOpen(false)}>Cancel</PlainButton><MainButton onClick={() => done(takeForJob(job, f.sku, Number(f.qty || NaN), by), "Taken for this job")}>Take it</MainButton></>}>
      <Select id="tk-item" label="Item" value={f.sku} onChange={v => setF({ ...f, sku: v })} options={itemOptions()} />
      {num("tk-qty", "How many", f.qty, v => setF({ ...f, qty: v }))}
    </Dialog>}
  </Card>;
}

/** The list of items used, in the completion and verification dialogs. */
export function LinesEditor({ lines, setLines, prefix, store, qtyLabel = "Used", addLabel = "Add an item used" }: { lines: Line[]; setLines: (l: Line[]) => void; prefix: string; store?: StoreName; qtyLabel?: string; addLabel?: string }) {
  const set = (i: number, l: Partial<Line>) => setLines(lines.map((x, k) => k === i ? { ...x, ...l } : x));
  return <div className="space-y-2">
    {lines.map((l, i) => <div key={i} className="grid grid-cols-[1fr_96px_auto] items-end gap-2">
      <Select id={`${prefix}-item-${i}`} label="Item" value={l.sku} onChange={v => set(i, { sku: v })} options={itemOptions(store)} />
      <Field label={qtyLabel} htmlFor={`${prefix}-qty-${i}`}><input id={`${prefix}-qty-${i}`} aria-label={`How many ${item(l.sku)?.name}${qtyLabel === "Used" ? " used" : ""}`} inputMode="decimal" value={l.qty || ""} onChange={e => set(i, { qty: Number(e.target.value.replace(/[^\d.]/g, "")) })} className={controlClass} style={controlStyle()} /></Field>
      <PlainButton onClick={() => setLines(lines.filter((_, k) => k !== i))}>{`Remove ${item(l.sku)?.name}`}</PlainButton>
    </div>)}
    <PlainButton disabled={!items().length} onClick={() => setLines([...lines, { sku: items()[0].sku, qty: 1 }])}><Plus size={15} />{addLabel}</PlainButton>
  </div>;
}

/** Who may enter receipts into a department's own store, besides its supervisors and managers and the store house. */
function Keepers({ add, staffName, role, store }: { add: Add; staffName: string; role: string; store: StoreName }) {
  const [, redraw] = useState(0);
  const [pick, setPick] = useState("");
  const dept = STORE_DEPT[store], names = keepersOf(store);
  const people = staffAll().filter(s => s.dept === dept && s.status !== "Left" && !names.includes(s.name)).map(s => s.name);
  const save = (next: string[], ok: string) => { const r = setKeepers(staffName, role, store, next); add(r ? { type: "error", title: r } : { type: "success", title: ok }); setPick(""); redraw(n => n + 1); };
  return <Card title={`Keepers of the ${store.toLowerCase()} store`} sub={`${dept}'s supervisors and managers keep it already. Name anyone else in ${dept} who may enter what the department gets itself.`}>
    <div className="flex flex-wrap items-center gap-2">
      {names.length ? names.map(n => <span key={n} className="flex items-center gap-1 rounded-full border px-3 py-1 text-sm" style={{ borderColor: SURFACE.line, color: INK.primary }}>{n}
        <button aria-label={`Remove ${n} as a keeper`} onClick={() => save(names.filter(x => x !== n), `${n} no longer keeps this store`)} className="ml-1 text-xs" style={{ color: STATUS.vip.ink }}>Remove</button></span>)
        : <span className="text-sm" style={{ color: INK.caption }}>Only {dept}'s supervisors and managers.</span>}
    </div>
    {people.length > 0 && <div className="mt-3 flex flex-wrap items-end gap-2"><div className="w-64"><Field label="Add a keeper" htmlFor="kp-add"><select id="kp-add" value={pick} onChange={e => setPick(e.target.value)} className={controlClass} style={controlStyle()}>
      <option value="">Choose a person</option>{people.map(n => <option key={n}>{n}</option>)}</select></Field></div>
      <MainButton onClick={() => pick ? save([...names, pick], `${pick} now keeps the ${store.toLowerCase()} store`) : add({ type: "error", title: "Choose a person first" })}>Add as keeper</MainButton></div>}
  </Card>;
}

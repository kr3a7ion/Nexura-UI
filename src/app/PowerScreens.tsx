// Maintenance: Power & Diesel. Mains and sets as they change (PlantScreens), then dips, two-signature deliveries, fuel issued, generator runs and the month's reconciliation.
import { useState } from "react";
import type { Toast } from "./constants";
import { fmtDate } from "./constants";
import { INK, SURFACE } from "./tokens";
import { PageHeader } from "./UIKit";
import { Field, Dialog, controlClass, controlStyle } from "./ui";
import { DataTable, DetailCard, MainButton, PlainButton } from "./suite/layouts";
import { Figure } from "./suite/kit";
import { NUM, StatusPill } from "./suite/glass";
import { Select } from "./WorkOrderScreens";
import { fmtWhen, now } from "./mock/maintenance";
import { tanks, gensets, money } from "./mock/setup";
import { asset } from "./mock/ppm";
import { staffAll } from "./mock/staff";
import {
  dips, deliveries, runs, reconciliations, levelOf, highBurnStreak, logDip, recordDelivery, issueFuel, recordRun, reconcile, saveReconciliation, costPerKwh,
  type RunReason, type Reconciliation,
} from "./mock/power";
import { PlantNow, UtilityMeters } from "./PlantScreens";

type Add = (t: Omit<Toast, "id">) => void;
type Kind = null | "dip" | "delivery" | "issue" | "run";
const n = (v: string) => (v.trim() === "" ? undefined : Number(v));
const num = (id: string, label: string, value: string, set: (v: string) => void, hint?: string) => (
  <Field label={label} htmlFor={id} hint={hint}><input id={id} inputMode="decimal" value={value} onChange={e => set(e.target.value.replace(/[^\d.]/g, ""))} className={controlClass} style={controlStyle()} /></Field>
);
const L = (v: number) => `${Math.round(v).toLocaleString()} L`;

export function PowerDiesel({ add, staffName }: { add: Add; staffName: string }) {
  const [dialog, setDialog] = useState<Kind>(null);
  const withTank = (kind: Kind) => tanks().length ? setDialog(kind) : add({ type: "error", title: "Add the fuel tanks in Maintenance setup first" });
  const [why, setWhy] = useState<Record<string, string>>({});
  const [, redraw] = useState(0);
  const t = now();
  const monthStart = new Date(t.getFullYear(), t.getMonth(), 1);
  const cost = costPerKwh(monthStart, t);
  const sets = gensets();
  const lastRun = runs()[0];
  const flaggedDeliveries = deliveries().filter(d => d.flagged && d.at >= monthStart).length;
  const done = (ok: string) => (refused: string | null) => { if (refused) add({ type: "error", title: refused }); else { add({ type: "success", title: ok }); setDialog(null); redraw(x => x + 1); } };
  const recs = tanks().map(tk => ({ tk, r: reconcile(tk.id, monthStart, t) }));

  return (
    <div>
      <PageHeader title="Power & Diesel" sub="Mains and generators as they change, where the diesel came from and went, and the utility meters. Deliveries need two signatures."
        actions={<div className="flex flex-wrap justify-end gap-2">
          <PlainButton onClick={() => withTank("dip")}>Log a dip</PlainButton><PlainButton onClick={() => withTank("issue")}>Issue fuel</PlainButton>
          <PlainButton onClick={() => setDialog("run")}>Log a generator run</PlainButton><MainButton onClick={() => withTank("delivery")}>Record a delivery</MainButton>
        </div>} />
      <PlantNow add={add} staffName={staffName} />
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tanks().slice(0, 2).map(tk => { const low = levelOf(tk.id) < tk.minimum;
          return <Figure key={tk.id} label={tk.name} value={L(levelOf(tk.id))} tone={low ? "vip" : "ready"} note={`${Math.round(levelOf(tk.id) / tk.capacity * 100)}% of ${tk.capacity.toLocaleString()} L${low ? ", below minimum" : ""}`} />; })}
        <Figure label="Diesel cost per kWh" value={cost.perKwh == null ? "No runs yet" : `₦${cost.perKwh}`} tone={cost.perKwh && cost.perKwh > cost.grid ? "dirty" : "ready"} note={`Grid: ₦${cost.grid}`} />
        <Figure label="Generator burn" value={lastRun?.deviationPct == null ? "Not measured" : `${lastRun.deviationPct > 0 ? "+" : ""}${lastRun.deviationPct}%`}
          tone={lastRun?.deviationPct && lastRun.deviationPct > (sets[0]?.highBurnPct ?? 10) ? "vip" : "outOfOrder"}
          note={sets[0] ? `${highBurnStreak(sets[0].assetId)} of 3 high runs, ${flaggedDeliveries} delivery flagged` : "No generator set up"} />
      </div>

      <div className="mb-5"><DetailCard title="This month's reconciliation">
        <p className="m-0 mb-3 text-[13px]" style={{ color: INK.secondary }}>Opening dip + received − issued should equal the closing dip. Off by more than {money().fuelTolerancePct}% of what moved, it must be explained before it is saved.</p>
        <ul className="m-0 list-none space-y-3 p-0">{recs.map(({ tk, r }) => typeof r === "string"
          ? <li key={tk.id} className="rounded-xl border px-4 py-3 text-[13px]" style={{ borderColor: SURFACE.line }}><b className="font-semibold" style={{ color: INK.primary }}>{tk.name}</b><span className="block" style={{ color: INK.secondary }}>{r}</span></li>
          : <RecRow key={tk.id} name={tk.name} r={r} why={why[tk.id] ?? ""} setWhy={v => setWhy({ ...why, [tk.id]: v })}
              onSave={() => done(`${tk.name} reconciliation saved`)(saveReconciliation(r, staffName, why[tk.id]))} />)}</ul>
        {reconciliations().length > 0 && <div className="mt-4">{reconciliations().map(s => (
          <p key={s.id} className="m-0 py-1 text-[13px]" style={{ color: INK.secondary }}>{s.id}: {tanks().find(x => x.id === s.tankId)?.name}, {fmtDate(s.from)} to {fmtDate(s.to)}, {s.varianceL > 0 ? "+" : ""}{L(s.varianceL)} ({s.variancePct}%), saved by {s.savedBy}{s.explanation ? `. ${s.explanation}` : ""}</p>))}</div>}
      </DetailCard></div>

      <h2 className="mb-3 mt-6 text-[15px] font-bold" style={{ color: INK.primary }}>Deliveries</h2>
      <DataTable rows={deliveries()} rowKey={d => d.id} rowLabel={d => `${d.id}, ${d.vendor}`}
        empty={{ title: "No deliveries yet", body: "Each delivery is recorded with a dip before and after, signed by two people." }}
        columns={[
          { label: "Delivery", cell: d => <span className="block"><b className="font-semibold">{d.id}, {d.vendor}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{fmtWhen(d.at)} · waybill {d.waybill}</span></span> },
          { label: "Invoiced", align: "right", cell: d => <span style={NUM}>{L(d.invoicedL)}</span> },
          { label: "Received", align: "right", cell: d => <span style={NUM}>{L(d.receivedL)}</span> },
          { label: "Check", cell: d => <StatusPill status={d.flagged ? "vip" : "ready"} label={d.flagged ? `${d.varianceL > 0 ? "Over" : "Short"} ${Math.abs(d.varianceL)} L (${d.variancePct}%)` : "Within tolerance"} /> },
          { label: "Signed by", phoneHide: true, cell: d => <span>{d.receivedBy}<span className="block text-[12px]" style={{ color: INK.caption }}>witness {d.witnessedBy}</span></span> },
        ]} />
      <p className="m-0 mt-2 text-[12px]" style={{ color: INK.caption }}>Received is what the dips say, not what the invoice says.</p>

      <h2 className="mb-3 mt-6 text-[15px] font-bold" style={{ color: INK.primary }}>Generator runs</h2>
      <DataTable rows={runs()} rowKey={r => r.id} rowLabel={r => `${asset(r.assetId)?.name}, ${r.runHours} hours`}
        empty={{ title: "No runs logged", body: "Log each run with the hour meter, so planned services come due by themselves." }}
        columns={[
          { label: "Run", cell: r => <span className="block"><b className="font-semibold">{asset(r.assetId)?.name}, {r.runHours} h</b><span className="block text-[12px]" style={{ color: INK.caption }}>{fmtWhen(r.at)}, {r.reason.toLowerCase()} · {r.by}</span></span> },
          { label: "Meter", phoneHide: true, cell: r => <span style={NUM}>{r.hoursStart.toLocaleString()} to {r.hoursEnd.toLocaleString()} h{r.kwh ? `, ${r.kwh.toLocaleString()} kWh` : ""}</span> },
          { label: "Burn", cell: r => r.deviationPct == null ? <span style={{ color: INK.caption }}>Not measured</span>
            : <StatusPill status={r.deviationPct > (sets.find(g => g.assetId === r.assetId)?.highBurnPct ?? 10) ? "vip" : "ready"} label={`${r.actualLph} L/h, ${r.deviationPct > 0 ? "+" : ""}${r.deviationPct}%`} /> },
          { label: "Job", cell: r => r.raisedJob ?? <span style={{ color: INK.caption }}>None</span> },
        ]} />
      <p className="m-0 mt-2 text-[12px]" style={{ color: INK.caption }}>Three runs in a row burning more than expected raise a job before the set fails in a power cut.</p>

      <h2 className="mb-3 mt-6 text-[15px] font-bold" style={{ color: INK.primary }}>Recent dips</h2>
      <DataTable rows={dips().slice().reverse().slice(0, 6)} rowKey={d => d.id} rowLabel={d => `${tanks().find(x => x.id === d.tankId)?.name}, ${L(d.litres)}`}
        empty={{ title: "No dips yet", body: "Dip each tank daily; the month's reconciliation reads from them." }}
        columns={[
          { label: "Tank", cell: d => <span>{tanks().find(x => x.id === d.tankId)?.name}{d.mm != null ? <span className="block text-[12px]" style={{ color: INK.caption }}>{d.mm} mm</span> : null}</span> },
          { label: "Level", align: "right", cell: d => <span style={NUM}>{L(d.litres)}</span> },
          { label: "When", cell: d => <span style={NUM}>{fmtWhen(d.at)}</span> },
          { label: "By", phoneHide: true, cell: d => d.by },
        ]} />

      {dialog === "dip" && <DipDialog onClose={() => setDialog(null)} onSave={(id, v, unit) => {
        const r = logDip(id, unit === "mm" ? { mm: n(v) } : { litres: n(v) }, staffName);
        if (typeof r === "string") add({ type: "error", title: r }); else done(`Dip saved: ${L(r.litres)}${r.belowMinimum ? ", below minimum" : ""}`)(null);
      }} />}
      {dialog === "delivery" && <DeliveryDialog me={staffName} onClose={() => setDialog(null)} onSave={d => { const r = recordDelivery(d, staffName); done(typeof r === "string" ? "" : `${r.id} saved: received ${L(r.receivedL)}${r.flagged ? `, ${r.variancePct}% off the invoice` : ""}`)(typeof r === "string" ? r : null); }} />}
      {dialog === "issue" && <IssueDialog onClose={() => setDialog(null)} onSave={i => { const r = issueFuel(i, staffName); done(`${L(i.litres)} issued`)(typeof r === "string" ? r : null); }} />}
      {dialog === "run" && <RunDialog onClose={() => setDialog(null)} onSave={x => { const r = recordRun(x, staffName); done(typeof r === "string" ? "" : `Run saved${r.deviationPct != null ? `: ${r.actualLph} L/h, ${r.deviationPct > 0 ? "+" : ""}${r.deviationPct}%` : ""}${r.raisedJob ? `. ${r.raisedJob} raised` : ""}`)(typeof r === "string" ? r : null); }} />}
      <div className="mt-6"><UtilityMeters add={add} staffName={staffName} /></div>
    </div>
  );
}

function RecRow({ name, r, why, setWhy, onSave }: { name: string; r: Reconciliation; why: string; setWhy: (v: string) => void; onSave: () => void }) {
  const cells: [string, string][] = [["Opening", L(r.openingL)], ["In", L(r.deliveriesL)], ["Out", L(r.issuesL)], ["Should be", L(r.computedL)], ["Dipped", L(r.dippedL)]];
  return <li className="rounded-xl border px-4 py-3" style={{ borderColor: r.flagged ? INK.primary : SURFACE.line }}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <b className="text-[14px] font-semibold" style={{ color: INK.primary }}>{name}</b>
      <StatusPill status={r.flagged ? "vip" : "ready"} label={`Difference ${r.varianceL > 0 ? "+" : ""}${L(r.varianceL)} (${r.variancePct}%)`} />
    </div>
    <dl className="m-0 mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-5">{cells.map(([k, v]) => <div key={k}><dt className="text-[12px]" style={{ color: INK.caption }}>{k}</dt><dd className="m-0 text-[13px] font-medium" style={{ color: INK.primary, ...NUM }}>{v}</dd></div>)}</dl>
    {r.flagged && <div className="mt-3"><Field label={`Where did ${L(Math.abs(r.varianceL))} go?`} htmlFor={`rc-${r.tankId}`} hint="A leak, an issue nobody wrote down, a wrong dip, theft. Saved with the month and sent to the managers.">
      <input id={`rc-${r.tankId}`} value={why} onChange={e => setWhy(e.target.value)} className={controlClass} style={controlStyle()} />
    </Field></div>}
    <div className="mt-3 flex justify-end"><PlainButton onClick={onSave}>Save {name} reconciliation</PlainButton></div>
  </li>;
}

function DipDialog({ onClose, onSave }: { onClose: () => void; onSave: (tankId: string, v: string, unit: "mm" | "L") => void }) {
  const [tk, setTk] = useState(tanks()[0].id); const [v, setV] = useState(""); const [unit, setUnit] = useState<"mm" | "L">(tanks()[0].chart ? "mm" : "L");
  const hasChart = !!tanks().find(x => x.id === tk)?.chart;
  return <Dialog title="Log a dip" onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave(tk, v, hasChart ? unit : "L")}>Save dip</MainButton></>}>
    <Select id="dp-tank" label="Tank" value={tk} onChange={x => { setTk(x); setUnit(tanks().find(t => t.id === x)?.chart ? "mm" : "L"); }} options={tanks().map(t => [t.id, t.name] as [string, string])} />
    {hasChart && <Select id="dp-unit" label="Reading in" value={unit} onChange={x => setUnit(x as "mm" | "L")} options={[["mm", "Millimetres on the dip stick"], ["L", "Litres"]]} />}
    {num("dp-value", hasChart && unit === "mm" ? "Dip (mm)" : "Level (litres)", v, setV, hasChart && unit === "mm" ? "Turned into litres through the tank's chart." : undefined)}
  </Dialog>;
}

function DeliveryDialog({ me, onClose, onSave }: { me: string; onClose: () => void; onSave: (d: { tankId: string; vendor: string; waybill: string; invoicedL: number; dipBeforeL: number; dipAfterL: number; unitPrice: number; witnessedBy: string }) => void }) {
  const witnesses = staffAll().filter(s => s.status !== "Left" && s.name !== me).map(s => s.name);
  const [f, setF] = useState({ tankId: tanks()[0].id, vendor: "", waybill: "", invoicedL: "", dipBeforeL: String(Math.round(levelOf(tanks()[0].id))), dipAfterL: "", unitPrice: "", witnessedBy: "" });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return <Dialog title="Record a delivery" sub="Dip before and after the discharge. The person receiving it cannot also witness it." wide onClose={onClose}
    footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ tankId: f.tankId, vendor: f.vendor.trim(), waybill: f.waybill.trim(), invoicedL: Number(f.invoicedL), dipBeforeL: Number(f.dipBeforeL), dipAfterL: Number(f.dipAfterL), unitPrice: Number(f.unitPrice) || 0, witnessedBy: f.witnessedBy })}>Save delivery</MainButton></>}>
    <div className="grid gap-4 sm:grid-cols-2">
      <Select id="fd-tank" label="Into tank" value={f.tankId} onChange={v => setF({ ...f, tankId: v, dipBeforeL: String(Math.round(levelOf(v))) })} options={tanks().map(t => [t.id, t.name] as [string, string])} />
      <Select id="fd-witness" label="Witnessed by" value={f.witnessedBy} onChange={set("witnessedBy")} options={[["", "Choose a second person"], ...witnesses.map(w => [w, w] as [string, string])]} />
      <Field label="Supplier" htmlFor="fd-vendor"><input id="fd-vendor" value={f.vendor} onChange={e => set("vendor")(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
      <Field label="Waybill number" htmlFor="fd-waybill"><input id="fd-waybill" value={f.waybill} onChange={e => set("waybill")(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
    </div>
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {num("fd-inv", "Invoiced (L)", f.invoicedL, set("invoicedL"))}{num("fd-before", "Dip before (L)", f.dipBeforeL, set("dipBeforeL"))}
      {num("fd-after", "Dip after (L)", f.dipAfterL, set("dipAfterL"))}{num("fd-price", "Price per litre (₦)", f.unitPrice, set("unitPrice"))}
    </div>
  </Dialog>;
}

function IssueDialog({ onClose, onSave }: { onClose: () => void; onSave: (i: { tankId: string; litres: number; toAssetId?: string; toTankId?: string }) => void }) {
  const [from, setFrom] = useState(tanks()[0].id); const [to, setTo] = useState(""); const [l, setL] = useState("");
  const targets: [string, string][] = [["", "Choose where it went"], ...tanks().filter(t => t.id !== from).map(t => [`tank:${t.id}`, t.name] as [string, string]), ...gensets().map(g => [`set:${g.assetId}`, asset(g.assetId)?.name ?? g.assetId] as [string, string])];
  return <Dialog title="Issue fuel" sub="Fuel pumped out of a tank into a generator or another tank." onClose={onClose}
    footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ tankId: from, litres: Number(l), toTankId: to.startsWith("tank:") ? to.slice(5) : undefined, toAssetId: to.startsWith("set:") ? to.slice(4) : undefined })}>Save issue</MainButton></>}>
    <Select id="fi-from" label="From tank" value={from} onChange={setFrom} options={tanks().map(t => [t.id, `${t.name} (${L(levelOf(t.id))})`] as [string, string])} />
    <Select id="fi-to" label="Into" value={to} onChange={setTo} options={targets} />
    {num("fi-litres", "Litres", l, setL)}
  </Dialog>;
}

function RunDialog({ onClose, onSave }: { onClose: () => void; onSave: (r: { assetId: string; reason: RunReason; hoursStart: number; hoursEnd: number; avgLoadKw?: number; fuelStartL?: number; fuelEndL?: number; topupL?: number; kwh?: number }) => void }) {
  const first = gensets()[0]?.assetId ?? "";
  const meter = (id: string) => String(asset(id)?.meter?.value ?? "");
  const [f, setF] = useState({ assetId: first, reason: "Power cut", hoursStart: meter(first), hoursEnd: "", load: "", fuelStart: "", fuelEnd: "", topup: "", kwh: "" });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return <Dialog title="Log a generator run" sub="The hour meter at the end becomes the set's meter, so its planned service comes due by itself." wide onClose={onClose}
    footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ assetId: f.assetId, reason: f.reason as RunReason, hoursStart: Number(f.hoursStart), hoursEnd: Number(f.hoursEnd),
      avgLoadKw: n(f.load), fuelStartL: n(f.fuelStart), fuelEndL: n(f.fuelEnd), topupL: n(f.topup), kwh: n(f.kwh) })}>Save run</MainButton></>}>
    <div className="grid gap-4 sm:grid-cols-2">
      <Select id="gr-set" label="Generator" value={f.assetId} onChange={v => setF({ ...f, assetId: v, hoursStart: meter(v) })} options={gensets().map(g => [g.assetId, asset(g.assetId)?.name ?? g.assetId] as [string, string])} />
      <Select id="gr-reason" label="Why it ran" value={f.reason} onChange={set("reason")} options={["Power cut", "Weekly test", "Load test", "Maintenance"]} />
    </div>
    <div className="grid gap-4 sm:grid-cols-3">{num("gr-h0", "Hour meter at start", f.hoursStart, set("hoursStart"))}{num("gr-h1", "Hour meter at end", f.hoursEnd, set("hoursEnd"))}{num("gr-load", "Average load (kW)", f.load, set("load"), "From the panel or a clamp reading.")}</div>
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{num("gr-f0", "Day tank at start (L)", f.fuelStart, set("fuelStart"))}{num("gr-f1", "Day tank at end (L)", f.fuelEnd, set("fuelEnd"))}{num("gr-top", "Topped up (L)", f.topup, set("topup"))}{num("gr-kwh", "kWh generated", f.kwh, set("kwh"))}</div>
  </Dialog>;
}

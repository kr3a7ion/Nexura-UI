// MX-03 Asset Register and MX-04 Planned Work (List layout, PRD F1), read from mock/ppm.ts.
// The rules stay in mock/ppm.ts: meter readings never go backwards, a schedule raises its job when it comes due,
// and compliance is judged on jobs done or late in the last 90 days.
import { useState } from "react";
import { CalendarClock, ClipboardList, Download, Gauge, Plus, Wrench } from "lucide-react";
import type { Toast } from "./constants";
import { fmtDate } from "./constants";
import { INK, SURFACE, type Status } from "./tokens";
import { PageHeader } from "./UIKit";
import { Field, Dialog, controlClass, controlStyle, downloadCsv } from "./ui";
import { DataTable, DetailCard, Drawer, Facts, FilterBar, MainButton, PlainButton } from "./suite/layouts";
import { Figure } from "./suite/kit";
import { NUM, StatusPill } from "./suite/glass";
import { Select } from "./WorkOrderScreens";
import { addWorkOrder, PRIORITIES, WO_CATEGORIES, priorityLabel, type WOPriority, type WorkOrder } from "./mock/maintenance";
import {
  addAsset, CRITICALITY,
  assets, asset, assetJobs, logMeter, schedules, checklists, addChecklist, addSchedule, raiseNow, openJobFor, scheduleState, everyLabel,
  compliance, CALENDAR_UNITS, type Asset, type Schedule, type Unit, type ChecklistItem,
} from "./mock/ppm";
import { parseDay } from "./mock/roster";
import { DateInput } from "./DateInput";

type Add = (t: Omit<Toast, "id">) => void;
type Nav = (s: string, label: string, param?: string) => void;
type PlanState = ReturnType<typeof scheduleState>;

/** How each service state and asset status reads as a pill: red when late or offline, amber when due or degraded. */
export const PLAN_TONE: Record<PlanState, Status> = { Overdue: "vip", "Due now": "dirty", "Due soon": "dirty", "On schedule": "ready" };
export const ASSET_TONE: Record<Asset["status"], Status> = { Operational: "ready", Degraded: "dirty", Offline: "vip" };
const URGENCY: PlanState[] = ["Overdue", "Due now", "Due soon", "On schedule"];
const day = (k?: string) => (k ? fmtDate(parseDay(k)) : "Not set");
const dueText = (s: Schedule) => (s.nextMeter != null ? `At ${s.nextMeter.toLocaleString()} ${s.unit}` : day(s.nextDue));
const naira = (n: number) => `₦${n.toLocaleString()}`;
const repeats = (w: WorkOrder) => w.timeline.filter(e => e.event === "Sent back" || e.event === "Reopened").length;
const Sub = ({ children }: { children: React.ReactNode }) => <div className="text-[12px]" style={{ color: INK.caption }}>{children}</div>;

// ── Asset register ──────────────────────────────────────────────────────────
type AssetChip = "all" | "overdue" | "due" | "attention";

export function AssetRegister({ add, nav, staffName }: { add: Add; nav?: Nav; staffName: string }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState<AssetChip>("all");
  const [adding, setAdding] = useState(false);
  const [, redraw] = useState(0);
  const list = assets();
  const plansFor = (id: string) => schedules().filter(s => s.assetId === id);
  /** The most urgent state among an asset's schedules, or undefined when it has none. */
  const worst = (id: string) => plansFor(id).map(scheduleState).sort((a, b) => URGENCY.indexOf(a) - URGENCY.indexOf(b))[0];
  const inChip = (a: Asset, c: AssetChip) =>
    c === "all" ? true
    : c === "overdue" ? worst(a.id) === "Overdue"
    : c === "due" ? worst(a.id) === "Due now" || worst(a.id) === "Due soon"
    : a.status !== "Operational";
  const q = query.trim().toLowerCase();
  const shown = list.filter(a => inChip(a, chip) && (!q || `${a.id} ${a.name} ${a.cat} ${a.location}`.toLowerCase().includes(q)));
  const count = (c: AssetChip) => list.filter(a => inChip(a, c)).length;
  const open = openId ? asset(openId) : undefined;

  const raise = (id: string) => {
    const a = asset(id)!;
    const w = addWorkOrder({ title: `Fault on ${a.name}`, location: a.location, cat: a.cat, priority: "P3", reportedBy: staffName, desc: `Raised from the asset register for ${a.id}.`, asset: a.id });
    add({ type: "success", title: `Work order ${w.id} raised`, body: a.name });
    nav?.("work-order-detail", w.id, w.id);
  };
  const startReading = (a: Asset) => { setReading(a.id); setValue(String(a.meter!.value)); };
  const saveReading = () => {
    const refused = logMeter(reading!, Number(value));
    if (refused) { add({ type: "error", title: refused }); return; }
    add({ type: "success", title: "Reading saved", body: "Any service it brings due is raised on the next check." });
    setReading(null); setValue(""); redraw(n => n + 1);
  };
  const exportCsv = () => {
    downloadCsv("asset-register.csv", [["ID", "Name", "Category", "Location", "Criticality", "Status", "Next service"], ...list.map(a => [a.id, a.name, a.cat, a.location, a.criticality, a.status, plansFor(a.id).map(dueText).join("; ")])]);
    add({ type: "success", title: "Asset register exported" });
  };

  return (
    <div>
      <PageHeader title="Asset Register" sub="Everything Maintenance looks after, its planned service and its job history."
        actions={<><PlainButton onClick={exportCsv}><Download size={15} />Export</PlainButton><MainButton onClick={() => setAdding(true)}><Plus size={15} />Add an asset</MainButton></>} />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Figure label="Assets" value={String(list.length)} tone="checkedIn" note="On the register" />
        <Figure label="Service overdue" value={String(count("overdue"))} tone={count("overdue") ? "vip" : "ready"} note="Past its date" />
        <Figure label="Service due" value={String(count("due"))} tone={count("due") ? "dirty" : "ready"} note="Raised or due" />
        <Figure label="Degraded or offline" value={String(count("attention"))} tone={count("attention") ? "dirty" : "ready"} note="Needs attention" />
      </div>
      <FilterBar query={query} onQuery={setQuery} placeholder="Search assets, IDs or places" chip={chip} onChip={setChip}
        chips={[
          { id: "all", label: "All", count: count("all") },
          { id: "overdue", label: "Service overdue", count: count("overdue") },
          { id: "due", label: "Service due", count: count("due") },
          { id: "attention", label: "Degraded or offline", count: count("attention") },
        ]} />
      <DataTable rows={shown} rowKey={a => a.id} rowLabel={a => `Open ${a.name}`} onRow={a => setOpenId(a.id)}
        empty={list.length ? { title: "No assets match", body: "Clear the search or pick another chip." }
          : { title: "No assets yet", body: "Add each machine Maintenance looks after, then plan its service.", action: <MainButton onClick={() => setAdding(true)}>Add an asset</MainButton> }}
        columns={[
          { label: "Asset", cell: a => <><div className="font-semibold" style={{ color: INK.primary }}>{a.name}</div><Sub>{a.id}, {a.cat}</Sub></> },
          { label: "Location", cell: a => a.location },
          { label: "Criticality", cell: a => a.criticality === "Critical" ? <StatusPill status="vip" label="Critical" /> : a.criticality },
          { label: "Meter", phoneHide: true, cell: a => <span style={NUM}>{a.meter ? `${a.meter.value.toLocaleString()} ${a.meter.unit}` : "None"}</span> },
          { label: "Next service", cell: a => plansFor(a.id).length
            ? <div className="flex flex-col items-start gap-1"><span style={NUM}>{plansFor(a.id).map(dueText).join(", ")}</span><StatusPill status={PLAN_TONE[worst(a.id)!]} label={worst(a.id)} /></div>
            : <span style={{ color: INK.caption }}>No plan</span> },
          { label: "Status", cell: a => <StatusPill status={ASSET_TONE[a.status]} label={a.status} /> },
        ]} />

      {adding && <AssetDialog onClose={() => setAdding(false)} onSave={x => {
        const refused = addAsset(x);
        add(refused ? { type: "error", title: refused } : { type: "success", title: `${x.name.trim()} is on the register` });
        if (!refused) setAdding(false);
      }} />}
      {open && !reading && (
        <Drawer eyebrow={`${open.id} · ${open.cat}`} title={open.name} onClose={() => setOpenId(null)}
          footer={<>
            <MainButton full onClick={() => raise(open.id)}><Wrench size={15} />Raise a job</MainButton>
            {open.meter && <PlainButton onClick={() => startReading(open)}><Gauge size={14} />Log reading</PlainButton>}
          </>}>
          <div className="mb-3 flex flex-wrap gap-1.5">
            <StatusPill status={ASSET_TONE[open.status]} label={open.status} />
            {open.criticality === "Critical" && <StatusPill status="vip" label="Critical" />}
          </div>
          <Facts rows={[
            ["Location", open.location], ["Supplier", open.supplier], ["Bought", open.purchased],
            ["Cost", <span style={NUM}>{naira(open.cost)}</span>], ["Warranty to", open.warranty],
            ...(open.meter ? [["Meter", <span style={NUM}>{`${open.meter.value.toLocaleString()} ${open.meter.unit}`}</span>] as [string, React.ReactNode]] : []),
          ]} />
          <h3 className="mb-2 mt-5 text-[14px] font-semibold" style={{ color: INK.primary }}>Planned service</h3>
          {plansFor(open.id).length ? <ul className="m-0 list-none space-y-2 p-0">{plansFor(open.id).map(s => (
            <li key={s.id} className="rounded-xl border p-3" style={{ borderColor: SURFACE.line }}>
              <div className="flex items-start justify-between gap-2"><span className="text-[13px] font-semibold" style={{ color: INK.primary }}>{s.name}</span><StatusPill status={PLAN_TONE[scheduleState(s)]} label={scheduleState(s)} /></div>
              <Sub>{everyLabel(s)}. Next: <span style={NUM}>{dueText(s)}</span></Sub>
            </li>))}</ul>
            : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>No schedule yet. Add one under Planned Work.</p>}
          <h3 className="mb-1 mt-5 text-[14px] font-semibold" style={{ color: INK.primary }}>Job history</h3>
          <p className="m-0 mb-2 text-[12px]" style={{ color: INK.caption }}>Repeat faults on one asset are a maintenance problem, and show here.</p>
          {assetJobs(open.id).length ? <ul className="m-0 list-none space-y-2 p-0">{assetJobs(open.id).map(w => (
            <li key={w.id}><button type="button" onClick={() => nav?.("work-order-detail", w.id, w.id)} className="w-full rounded-xl border p-3 text-left" style={{ borderColor: SURFACE.line }}>
              <div className="text-[13px] font-semibold" style={{ color: INK.primary }}>{w.id}: {w.title}</div>
              <Sub>{fmtDate(w.reportedAt)} · {w.status}{repeats(w) ? `, sent back or reopened ${repeats(w)} time${repeats(w) === 1 ? "" : "s"}` : ""}</Sub>
            </button></li>))}</ul>
            : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>No jobs yet.</p>}
        </Drawer>
      )}
      {reading && (
        <Dialog title={`Log reading: ${asset(reading)!.name}`} sub="A reading never goes backwards. A meter-based service comes due when the reading passes its figure." onClose={() => setReading(null)}
          footer={<><PlainButton onClick={() => setReading(null)}>Cancel</PlainButton><MainButton onClick={saveReading}>Save reading</MainButton></>}>
          <Field label={`Reading (${asset(reading)!.meter!.unit})`} htmlFor="as-meter" required>
            <input id="as-meter" inputMode="numeric" value={value} onChange={e => setValue(e.target.value.replace(/[^\d.]/g, ""))} className={controlClass} style={controlStyle()} />
          </Field>
        </Dialog>
      )}
    </div>
  );
}

// ── Planned work ────────────────────────────────────────────────────────────
type PlanChip = "all" | "late" | "due" | "fine";

export function PlannedWork({ add, nav }: { add: Add; nav?: Nav }) {
  const [dialog, setDialog] = useState<null | "schedule" | "checklist">(null);
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState<PlanChip>("all");
  const [, redraw] = useState(0);
  const c = compliance();
  const list = schedules();
  const inChip = (s: Schedule, k: PlanChip) => {
    const st = scheduleState(s);
    return k === "all" ? true : k === "late" ? st === "Overdue" : k === "due" ? st === "Due now" || st === "Due soon" : st === "On schedule";
  };
  const q = query.trim().toLowerCase();
  const shown = list.filter(s => inChip(s, chip) && (!q || `${s.id} ${s.name} ${asset(s.assetId)?.name ?? ""}`.toLowerCase().includes(q)));
  const count = (k: PlanChip) => list.filter(s => inChip(s, k)).length;
  const raise = (id: string) => {
    const r = raiseNow(id);
    if (typeof r === "string") { add({ type: "error", title: r }); return; }
    add({ type: "success", title: `${r.id} raised`, body: "Assign it from Work Orders." }); redraw(n => n + 1);
  };
  const done = (msg: string) => { add({ type: "success", title: msg }); setDialog(null); redraw(n => n + 1); };
  const fail = (t: string) => add({ type: "error", title: t });

  return (
    <div>
      <PageHeader title="Planned Work" sub="Servicing that happens because a schedule said so, not because something broke."
        actions={<><PlainButton onClick={() => setDialog("checklist")}><Plus size={15} />New checklist</PlainButton><MainButton onClick={() => assets().length ? setDialog("schedule") : fail("Add the machine to the Asset Register first")}><Plus size={15} />New schedule</MainButton></>} />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Figure label="Compliance, 90 days" value={c.pct == null ? "Not yet" : `${c.pct}%`} tone={c.pct == null || c.pct >= 90 ? "ready" : c.pct >= 75 ? "dirty" : "vip"}
          note={c.pct == null ? "Nothing judged yet" : `${c.onTime} on time of ${c.judged}`} />
        <Figure label="Raised" value={String(c.raised)} tone="checkedIn" note="Planned jobs in 90 days" />
        <Figure label="Late" value={String(c.late + c.overdue)} tone={c.late + c.overdue ? "vip" : "ready"} note={`${c.late} done late, ${c.overdue} open past due`} />
        <Figure label="Open" value={String(c.open)} tone={c.open ? "dirty" : "ready"} note="Raised, not yet done" />
      </div>
      <FilterBar query={query} onQuery={setQuery} placeholder="Search schedules or assets" chip={chip} onChip={setChip}
        chips={[
          { id: "all", label: "All", count: count("all") },
          { id: "late", label: "Overdue", count: count("late") },
          { id: "due", label: "Due", count: count("due") },
          { id: "fine", label: "On schedule", count: count("fine") },
        ]} />
      <DataTable rows={shown} rowKey={s => s.id} rowLabel={s => s.name}
        empty={{ title: "No schedules match", body: "Clear the search, or add a schedule." }}
        columns={[
          { label: "Schedule", cell: s => <><div className="font-semibold" style={{ color: INK.primary }}>{s.name}</div><Sub>{asset(s.assetId)?.name}, {priorityLabel(s.priority)}</Sub></> },
          { label: "Every", cell: s => <>{everyLabel(s)}{s.leadDays ? <Sub>Raised {s.leadDays} days early</Sub> : null}</> },
          { label: "Next due", cell: s => <span style={NUM}>{dueText(s)}</span> },
          { label: "Checklist", phoneHide: true, cell: s => checklists().find(x => x.id === s.checklist)?.name ?? <span style={{ color: INK.caption }}>None</span> },
          { label: "State", cell: s => <StatusPill status={PLAN_TONE[scheduleState(s)]} label={scheduleState(s)} /> },
          { label: "Job", align: "right", cell: s => {
            const job = openJobFor(s);
            return job
              ? <PlainButton className="whitespace-nowrap" onClick={() => nav?.("work-order-detail", job.id, job.id)}>{job.id}, {job.status.toLowerCase()}</PlainButton>
              : <PlainButton className="whitespace-nowrap" aria-label={`Raise ${s.name} now`} onClick={() => raise(s.id)}><CalendarClock size={14} />Raise now</PlainButton>;
          } },
        ]} />
      <h2 className="mb-3 mt-8 text-[16px] font-semibold" style={{ color: INK.primary }}>Checklists</h2>
      <div className="grid gap-4 xl:grid-cols-2">
        {checklists().map(cl => (
          <DetailCard key={cl.id} title={cl.name} icon={<ClipboardList size={16} />}>
            <p className="m-0 mb-3 text-[12px]" style={{ color: INK.caption }}>{cl.items.length} steps. The technician fills this in on the job; critical steps must be recorded before it can be completed.</p>
            <ol className="m-0 list-none space-y-1.5 p-0">{cl.items.map((i, n) => (
              <li key={i.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]" style={{ color: INK.primary }}>
                <span>{n + 1}. {i.task}{i.expected ? <span style={{ color: INK.caption }}> (expect {i.expected})</span> : null}</span>
                {i.critical && <StatusPill status="vip" label="Critical" />}{i.reading && <StatusPill status="checkedIn" label="Reading" />}
              </li>))}</ol>
          </DetailCard>
        ))}
      </div>
      {dialog === "schedule" && <ScheduleDialog onClose={() => setDialog(null)} onDone={done} onError={fail} />}
      {dialog === "checklist" && <ChecklistDialog onClose={() => setDialog(null)} onDone={done} onError={fail} />}
    </div>
  );
}

function AssetDialog({ onClose, onSave }: { onClose: () => void; onSave: (x: Omit<Asset, "id" | "status">) => void }) {
  const [f, setF] = useState({ name: "", cat: WO_CATEGORIES[0], location: "", criticality: "Medium" as Asset["criticality"], supplier: "", purchased: "", warranty: "", cost: "", unit: "", meter: "" });
  const set = (k: keyof typeof f) => (v: string) => setF(p => ({ ...p, [k]: v }));
  const text = (id: string, k: keyof typeof f, digits = false) => <input id={id} inputMode={digits ? "numeric" : undefined} value={f[k]} onChange={e => set(k)(digits ? e.target.value.replace(/\D/g, "") : e.target.value)} className={controlClass} style={controlStyle()} />;
  const day = (id: string, k: "purchased" | "warranty") => <DateInput id={id} value={f[k]} onChange={e => set(k)(e.target.value)} className={controlClass} style={controlStyle()} />;
  const shown = (v: string) => v ? fmtDate(parseDay(v)) : "";
  const save = () => onSave({ name: f.name, cat: f.cat, location: f.location, criticality: f.criticality, supplier: f.supplier, purchased: shown(f.purchased), warranty: shown(f.warranty), cost: Number(f.cost) || 0,
    meter: f.unit ? { value: Number(f.meter || NaN), unit: f.unit as "hours" | "km" } : undefined });
  return (
    <Dialog title="Add an asset" sub="A machine or system Maintenance looks after." wide onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={save}>Add to the register</MainButton></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="as-name" required>{text("as-name", "name")}</Field>
        <Field label="Where it is" htmlFor="as-place" required>{text("as-place", "location")}</Field>
        <Select id="as-cat" label="Trade" value={f.cat} onChange={set("cat")} options={WO_CATEGORIES.map(c => [c, c] as [string, string])} />
        <Select id="as-crit" label="If it stops, how bad is it" value={f.criticality} onChange={set("criticality")} options={CRITICALITY.map(c => [c, c] as [string, string])} />
        <Field label="Supplier" htmlFor="as-supplier">{text("as-supplier", "supplier")}</Field>
        <Field label="Cost (₦)" htmlFor="as-cost">{text("as-cost", "cost", true)}</Field>
        <Field label="Bought on" htmlFor="as-bought">{day("as-bought", "purchased")}</Field>
        <Field label="Warranty until" htmlFor="as-warranty">{day("as-warranty", "warranty")}</Field>
        <Select id="as-unit" label="Meter" value={f.unit} onChange={set("unit")} options={[["", "No meter"], ["hours", "Hours run"], ["km", "Kilometres"]]} />
        {f.unit && <Field label="It reads now" htmlFor="as-meter" required>{text("as-meter", "meter", true)}</Field>}
      </div>
    </Dialog>
  );
}

function ScheduleDialog({ onClose, onDone, onError }: { onClose: () => void; onDone: (m: string) => void; onError: (m: string) => void }) {
  const [f, setF] = useState({ name: "", assetId: assets()[0]?.id ?? "", every: "1", unit: "month" as Unit, leadDays: "7", priority: "P4" as WOPriority, checklist: "", estMins: "60", first: "" });
  const set = (k: keyof typeof f) => (v: string) => setF(p => ({ ...p, [k]: v }));
  const meterUnit = asset(f.assetId)?.meter?.unit;
  const save = () => {
    const refused = addSchedule({ name: f.name, assetId: f.assetId, every: Number(f.every), unit: f.unit, leadDays: Number(f.leadDays) || 0, priority: f.priority,
      checklist: f.checklist || undefined, estMins: Number(f.estMins) || 0, nextDue: f.first || undefined });
    if (refused) onError(refused); else onDone(`Schedule "${f.name.trim()}" added`);
  };
  return (
    <Dialog title="New maintenance schedule" wide onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={save}>Add schedule</MainButton></>}>
      <Field label="What is this job called" htmlFor="ps-name" required><input id="ps-name" value={f.name} onChange={e => set("name")(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
      <Select id="ps-asset" label="Applies to" value={f.assetId} onChange={set("assetId")} options={assets().map(a => [a.id, `${a.name} (${a.id})`] as [string, string])} />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Every" htmlFor="ps-every" required><input id="ps-every" inputMode="numeric" value={f.every} onChange={e => set("every")(e.target.value.replace(/\D/g, ""))} className={controlClass} style={controlStyle()} /></Field>
        <Select id="ps-unit" label="Unit" value={f.unit} onChange={set("unit")} options={[...CALENDAR_UNITS.map(u => [u, `${u}s`] as [string, string]), ...(meterUnit ? [[meterUnit, `${meterUnit} on the meter`] as [string, string]] : [])]} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Raise the job this early" htmlFor="ps-lead" hint="Days of warning before the due date."><input id="ps-lead" inputMode="numeric" value={f.leadDays} onChange={e => set("leadDays")(e.target.value.replace(/\D/g, ""))} className={controlClass} style={controlStyle()} /></Field>
        <Select id="ps-pri" label="Priority" value={f.priority} onChange={set("priority")} options={(Object.keys(PRIORITIES) as WOPriority[]).map(p => [p, priorityLabel(p)] as [string, string])} />
      </div>
      <Select id="ps-check" label="Checklist to attach" value={f.checklist} onChange={set("checklist")} options={[["", "None"], ...checklists().map(c => [c.id, c.name] as [string, string])]} />
      {CALENDAR_UNITS.includes(f.unit) && <Field label="First one due on" htmlFor="ps-first" hint="Leave blank to count one interval from today.">
        <DateInput id="ps-first" value={f.first} onChange={e => set("first")(e.target.value)} className={controlClass} style={controlStyle()} /></Field>}
    </Dialog>
  );
}

function ChecklistDialog({ onClose, onDone, onError }: { onClose: () => void; onDone: (m: string) => void; onError: (m: string) => void }) {
  const [name, setName] = useState("");
  const [items, setItems] = useState<Omit<ChecklistItem, "id">[]>([{ task: "", critical: false, reading: false }]);
  const upd = (i: number, p: Partial<Omit<ChecklistItem, "id">>) => setItems(list => list.map((x, n) => n === i ? { ...x, ...p } : x));
  const save = () => { const refused = addChecklist(name, items); if (refused) onError(refused); else onDone(`Checklist "${name.trim()}" added`); };
  return (
    <Dialog title="New checklist" wide onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><PlainButton onClick={() => setItems([...items, { task: "", critical: false, reading: false }])}>Add a step</PlainButton><MainButton onClick={save}>Save checklist</MainButton></>}>
      <Field label="Checklist name" htmlFor="cl-name" required><input id="cl-name" value={name} onChange={e => setName(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
      {items.map((it, i) => (
        <div key={i} className="p-3 space-y-2" style={{ border: `1px solid ${SURFACE.line}`, borderRadius: 10 }}>
          <Field label={`Step ${i + 1}`} htmlFor={`cl-task-${i}`}><input id={`cl-task-${i}`} value={it.task} onChange={e => upd(i, { task: e.target.value })} className={controlClass} style={controlStyle()} /></Field>
          <Field label="Expected value" htmlFor={`cl-exp-${i}`} hint="Optional, for example 12.6 V or more."><input id={`cl-exp-${i}`} value={it.expected ?? ""} onChange={e => upd(i, { expected: e.target.value || undefined })} className={controlClass} style={controlStyle()} /></Field>
          <div className="flex gap-5 text-sm" style={{ color: INK.primary }}>
            <label className="flex items-center gap-2"><input type="checkbox" className="w-4 h-4" checked={!!it.critical} onChange={e => upd(i, { critical: e.target.checked })} />Critical: must be recorded</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="w-4 h-4" checked={!!it.reading} onChange={e => upd(i, { reading: e.target.checked })} />Needs a reading</label>
          </div>
        </div>
      ))}
    </Dialog>
  );
}

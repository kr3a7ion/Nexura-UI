// MX Setup (Settings layout, PRD F6): the people, shifts, targets, plant, store and money Maintenance runs on.
// Sections sit in a side list; each section saves on its own, because each changes a different set of rules.
import React, { useState } from "react";
import { Plus } from "lucide-react";
import type { Toast } from "./constants";
import { display } from "./constants";
import { BRAND_COLOR, CARD_SHADOW, INK, SURFACE } from "./tokens";
import { PageHeader } from "./UIKit";
import { Field, Dialog, controlClass, controlStyle } from "./ui";
import { DataTable, Facts, MainButton, PlainButton } from "./suite/layouts";
import { NUM } from "./suite/glass";
import { Select } from "./WorkOrderScreens";
import { PRIORITIES, HOLD_REASONS, WO_CATEGORIES, setTarget, addTrade, addHoldReason, removeHoldReason, slaRules, saveRule, removeRule, workOrders, GUEST_ROOMS, type WOPriority, type SlaRule } from "./mock/maintenance";
import { canSetAuthority, staffList, teams, teamMembers, patterns, setPerson, addTeam, addPattern, ROLES, type StaffRole } from "./mock/roster";
import { money, setMoney, gensets, saveGenset, tanks, addTank, parseChart, supplies, addSupply, isIncomer, type GensetProfile, type TankKind, type SupplyKind } from "./mock/setup";
import { asset, assets } from "./mock/ppm";
import { canChangeSetup, logSetting } from "./mock/settingsLog";
import { items, addItem, editItem, removeItem, onHand, type Item, type ItemInput, type StoreName } from "./mock/stores";

type Add = (t: Omit<Toast, "id">) => void;
const TABS = ["People and teams", "Shifts", "Targets", "Power and diesel", "Store", "Money"] as const;
type Tab = typeof TABS[number];
const input = (id: string, value: string, set: (v: string) => void, numeric = false) =>
  <input id={id} inputMode={numeric ? "decimal" : undefined} value={value} onChange={e => set(numeric ? e.target.value.replace(/[^\d.]/g, "") : e.target.value)} className={controlClass} style={controlStyle()} />;
/** One Settings-layout section: a white card with a title, a line under it, and an optional footer for its save or add button. */
const Section = ({ title, sub, footer, children }: { title: string; sub?: string; footer?: React.ReactNode; children: React.ReactNode }) => (
  <section aria-label={title} className="min-w-0 rounded-2xl border bg-white p-5" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
    <h2 className="m-0 text-[15px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{title}</h2>
    {sub && <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.secondary }}>{sub}</p>}
    <div className="mt-3">{children}</div>
    {footer && <div className="mt-4 flex flex-wrap justify-end gap-2 border-t pt-4" style={{ borderColor: SURFACE.line }}>{footer}</div>}
  </section>
);
const Empty = ({ children }: { children: React.ReactNode }) => <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{children}</p>;

export function MaintenanceSetup({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const may = canChangeSetup(role);
  // Money (approval limits, labour rate) is not shown to supervisors, who read the rest.
  const tabs = may || canSetAuthority(staffName, role) ? TABS : TABS.filter(t => t !== "People and teams" && t !== "Money");
  const [tab, setTab] = useState<Tab>(tabs[0]);
  const [dialog, openDialog] = useState<null | { kind: "person"; name: string } | { kind: "team" | "shift" | "tank" | "supply" } | { kind: "genset"; assetId: string } | { kind: "rule"; rule?: SlaRule }>(null);
  // Reading only: no row or button opens a form.
  const setDialog: typeof openDialog = d => { if (may) openDialog(d); };
  const [, redraw] = useState(0);
  const result = (ok: string) => (refused: string | null) => {
    if (refused) { add({ type: "error", title: refused }); return false; }
    logSetting({ by: staffName, area: "Maintenance setup", what: "Maintenance setup", before: "", after: ok });
    add({ type: "success", title: ok }); setDialog(null); redraw(n => n + 1); return true;
  };
  return (
    <div>
      <PageHeader title="Maintenance Setup" sub="The people, shifts, targets and plant the department runs on. Changes shape future work; a job keeps the deadlines it was raised with." />
      <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="Setup sections">
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0 lg:sticky lg:top-4 lg:block lg:space-y-0.5">
            {tabs.map(t => <li key={t}><button type="button" aria-current={tab === t ? "page" : undefined} onClick={() => setTab(t)}
              className="block w-full rounded-[10px] px-3 py-2 text-left text-[13px] font-medium"
              style={tab === t ? { backgroundColor: SURFACE.card, color: BRAND_COLOR.solid, boxShadow: CARD_SHADOW } : { color: INK.secondary }}>{t}</button></li>)}
          </ul>
        </nav>
        <fieldset disabled={!may} className="m-0 min-w-0 space-y-4 border-0 p-0">

      {tab === "People and teams" && <div className="space-y-4">
        <Section title="People" sub="Their records come from HR. Here you set each person's trade, team and role, which decide what they can be given and who a late job goes to. Pick a person to change them.">
          <DataTable rows={staffList()} rowKey={s => s.name} rowLabel={s => `Edit ${s.name}`} onRow={s => setDialog({ kind: "person", name: s.name })}
            empty={{ title: "Nobody yet", body: "People come from HR." }}
            columns={[
              { label: "Name", cell: s => <span className="font-semibold">{s.name}</span> },
              { label: "Trade", cell: s => s.trade },
              { label: "Team", cell: s => s.team ?? <span style={{ color: INK.caption }}>No team</span> },
              { label: "Role", cell: s => s.role },
            ]} />
        </Section>
        <Section title="Teams" sub="A job can go to a team. Late jobs go to its lead, then its supervisor." footer={<PlainButton onClick={() => setDialog({ kind: "team" })}><Plus size={15} />Add a team</PlainButton>}>
          <Facts rows={teams().map(t => [t.name, `Lead ${t.lead}, supervisor ${t.supervisor}. ${teamMembers(t.name).length} people.`] as [string, React.ReactNode])} />
        </Section>
      </div>}

      {tab === "Shifts" && <Section title="Shift patterns" sub="Used to plan the roster. Any number, any names and times." footer={<PlainButton onClick={() => setDialog({ kind: "shift" })}><Plus size={15} />Add a shift</PlainButton>}>
        <Facts rows={patterns().map(p => [p.name, <span style={NUM}>{`${p.start} to ${p.end}${p.end < p.start ? " (next day)" : ""}`}</span>] as [string, React.ReactNode])} />
      </Section>}

      {tab === "Targets" && <Targets onSaved={result("Targets saved")} onRule={rule => setDialog({ kind: "rule", rule })} />}

      {tab === "Power and diesel" && <div className="space-y-4">
        <Section title="Generators" sub="Each set's rating, expected burn and log limits. The diesel book and the generator log are judged against these. Pick a set to change it.">
          <DataTable rows={gensets()} rowKey={g => g.assetId} rowLabel={g => `Edit ${asset(g.assetId)?.name}`} onRow={g => setDialog({ kind: "genset", assetId: g.assetId })}
            empty={{ title: "No generators", body: "Add a generator to the asset register first." }}
            columns={[
              { label: "Generator", cell: g => <span className="font-semibold">{asset(g.assetId)?.name}</span> },
              { label: "Rating", cell: g => <span style={NUM}>{g.kva} kVA</span> },
              { label: "Burn at 25 / 50 / 75 / 100%", cell: g => <span style={NUM}>{[g.burnAt[25], g.burnAt[50], g.burnAt[75], g.burnAt[100]].join(" / ")} L/h</span> },
              { label: "Service every", cell: g => <span style={NUM}>{g.serviceHours} hours</span> },
              { label: "Log limits", phoneHide: true, cell: g => <span style={{ color: INK.secondary }}>Coolant {g.coolantMin}–{g.coolantMax} °C, oil ≥ {g.oilMin} bar, battery ≥ {g.batteryMin} V</span> },
            ]} />
        </Section>
        <Section title="Diesel tanks" sub="A tank with a dip chart reads millimetres; without one, litres." footer={<PlainButton onClick={() => setDialog({ kind: "tank" })}><Plus size={15} />Add a tank</PlainButton>}>
          <Facts rows={tanks().map(t => [`${t.name} (${t.kind.toLowerCase()})`, `${t.capacity.toLocaleString()} L, order below ${t.minimum.toLocaleString()} L${t.chart?.length ? `, dip chart of ${t.chart.length} points` : ", read in litres"}`] as [string, React.ReactNode])} />
        </Section>
        <Section title="Supplies you clamp" sub="Only incomers count toward the building total; feeders are for finding faults." footer={<PlainButton onClick={() => setDialog({ kind: "supply" })}><Plus size={15} />Add a supply</PlainButton>}>
          <Facts rows={supplies().map(s => [`${s.name} (${s.kind.toLowerCase()})`, `${s.phases === 3 ? "Three" : "Single"} phase, ${s.volts} V, power factor ${s.pf}${s.breakerAmps ? `, ${s.breakerAmps} A breaker` : ""}${isIncomer(s) ? "" : ", not in the total"}`] as [string, React.ReactNode])} />
        </Section>
      </div>}

      {tab === "Store" && <StoreItems add={add} />}
      {tab === "Money" && <MoneyCard onSaved={result("Approval limits and labour rate saved")} />}
        </fieldset>
      </div>

      {dialog?.kind === "person" && <PersonDialog name={dialog.name} onClose={() => setDialog(null)} onSave={(p) => result(`${dialog.name} updated`)(setPerson(dialog.name, p))} />}
      {dialog?.kind === "rule" && <RuleDialog rule={dialog.rule} onClose={() => setDialog(null)}
        onSave={r => result(dialog.rule ? "Rule saved. Jobs already raised keep their deadlines" : "Rule added. It applies to jobs raised from now")(saveRule(r, staffName, dialog.rule?.id))}
        onRemove={() => { const n = removeRule(dialog.rule!.id); result(`Rule removed.${n ? ` ${n} open job${n === 1 ? "" : "s"} keep${n === 1 ? "s" : ""} the deadlines it gave.` : ""}`)(null); }} />}
      {dialog?.kind === "team" && <TeamDialog onClose={() => setDialog(null)} onSave={t => result(`Team "${t.name.trim()}" added`)(addTeam(t))} />}
      {dialog?.kind === "shift" && <ShiftDialog onClose={() => setDialog(null)} onSave={p => result(`Shift "${p.name.trim()}" added`)(addPattern(p))} />}
      {dialog?.kind === "genset" && <GensetDialog g={gensets().find(x => x.assetId === dialog.assetId)!} onClose={() => setDialog(null)} onSave={g => result("Generator saved")(saveGenset(g))} />}
      {dialog?.kind === "tank" && <TankDialog onClose={() => setDialog(null)} onSave={(t, chart) => { const c = parseChart(chart); if (typeof c === "string") { add({ type: "error", title: c }); return; } result(`Tank "${t.name.trim()}" added`)(addTank({ ...t, chart: c.length ? c : undefined })); }} />}
      {dialog?.kind === "supply" && <SupplyDialog onClose={() => setDialog(null)} onSave={s => result(`Supply "${s.name.trim()}" added`)(addSupply(s))} />}
    </div>
  );
}

const mins = (m?: number) => m == null ? "" : m % 60 ? `${m} min` : `${m / 60} h`;
function Targets({ onSaved, onRule }: { onSaved: (r: string | null) => boolean; onRule: (r?: SlaRule) => void }) {
  const P = Object.keys(PRIORITIES) as WOPriority[];
  const [t, setT] = useState(() => Object.fromEntries(P.map(p => [p, { r: String(PRIORITIES[p].respondMin), f: String(PRIORITIES[p].resolveMin) }])) as Record<WOPriority, { r: string; f: string }>);
  const [trade, setTrade] = useState(""); const [reason, setReason] = useState("");
  const [, redraw] = useState(0);
  const save = () => { for (const p of P) { const r = setTarget(p, Number(t[p].r), Number(t[p].f)); if (r) { onSaved(r); return; } } onSaved(null); };
  return <div className="space-y-4">
    <Section title="Response and resolve targets" sub="Minutes from when a job is raised. A change applies to jobs raised after it." footer={<MainButton onClick={save}>Save targets</MainButton>}>
      {P.map(p => <div key={p} className="grid items-center gap-x-4 gap-y-2 border-t py-3 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_160px_160px]" style={{ borderColor: SURFACE.line }}>
        <span className="text-[14px] font-semibold" style={{ color: INK.primary }}>{p} · {PRIORITIES[p].name}</span>
        <Field label="Respond within (min)" htmlFor={`tg-${p}-r`}><input id={`tg-${p}-r`} inputMode="numeric" value={t[p].r} onChange={e => setT({ ...t, [p]: { ...t[p], r: e.target.value.replace(/\D/g, "") } })} className={controlClass} style={controlStyle()} /></Field>
        <Field label="Resolve within (min)" htmlFor={`tg-${p}-f`}><input id={`tg-${p}-f`} inputMode="numeric" value={t[p].f} onChange={e => setT({ ...t, [p]: { ...t[p], f: e.target.value.replace(/\D/g, "") } })} className={controlClass} style={controlStyle()} /></Field>
      </div>)}
    </Section>
    <Section title="Deadline rules" sub="A priority narrowed to a trade, a place, or both. Blanks take the priority's target. A missed deadline still goes to the team lead and supervisor as usual. The most specific rule wins: trade and place, then place, then trade."
      footer={<PlainButton onClick={() => onRule()}><Plus size={15} />Add a rule</PlainButton>}>
      {slaRules().length ? <DataTable rows={slaRules()} rowKey={r => r.id} rowLabel={r => `Edit the ${r.priority} rule`} onRow={r => onRule(r)}
        empty={{ title: "No rules", body: "Every job takes its priority's targets." }}
        columns={[
          { label: "Rule", cell: r => <><b>{r.priority}{r.trade ? `, ${r.trade}` : ""}{r.place ? `, ${r.place}` : ""}</b>{r.note && <span className="block text-[12px]" style={{ color: INK.caption }}>{r.note}</span>}</> },
          { label: "Respond within", cell: r => <span style={{ color: r.respondMin ? INK.primary : INK.caption }}>{r.respondMin ? mins(r.respondMin) : `${mins(PRIORITIES[r.priority].respondMin)} (priority)`}</span> },
          { label: "Resolve within", cell: r => <span style={{ color: r.resolveMin ? INK.primary : INK.caption }}>{r.resolveMin ? mins(r.resolveMin) : `${mins(PRIORITIES[r.priority].resolveMin)} (priority)`}</span> },
          { label: "A breach also tells", cell: r => <span style={{ color: r.escalateTo ? INK.primary : INK.caption }}>{r.escalateTo ?? "Nobody extra"}</span> },
        ]} /> : <Empty>No rules. Every job takes its priority's targets.</Empty>}
    </Section>
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Trades" sub="Used for people and job categories.">
        <p className="m-0 mb-3 text-[13px]" style={{ color: INK.primary }}>{WO_CATEGORIES.join(", ")}</p>
        <div className="flex flex-wrap items-end gap-2"><div className="min-w-[180px] flex-1"><Field label="New trade" htmlFor="st-trade">{input("st-trade", trade, setTrade)}</Field></div>
          <PlainButton onClick={() => { if (onSaved(addTrade(trade))) setTrade(""); }}>Add trade</PlainButton></div>
      </Section>
      <Section title="Hold reasons" sub="What a job can be waiting for. Removing one leaves jobs already on hold as they are.">
        {HOLD_REASONS.map(h => <div key={h} className="flex items-center justify-between gap-3 border-t py-1.5 text-[13px] first:border-t-0" style={{ color: INK.primary, borderColor: SURFACE.line }}>{h}
          <PlainButton danger aria-label={`Remove ${h}`} onClick={() => { onSaved(removeHoldReason(h)); redraw(n => n + 1); }}>Remove</PlainButton></div>)}
        <div className="mt-3 flex flex-wrap items-end gap-2"><div className="min-w-[180px] flex-1"><Field label="New hold reason" htmlFor="st-hold">{input("st-hold", reason, setReason)}</Field></div>
          <PlainButton onClick={() => { if (onSaved(addHoldReason(reason))) setReason(""); }}>Add hold reason</PlainButton></div>
      </Section>
    </div>
  </div>;
}

function MoneyCard({ onSaved }: { onSaved: (r: string | null) => boolean }) {
  const m = money();
  const [f, setF] = useState({ fuelTolerancePct: String(m.fuelTolerancePct), gridTariff: String(m.gridTariff), supervisorLimit: String(m.supervisorLimit), labourRate: String(m.labourRate) });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return <Section title="Tolerances, tariff and limits" sub="Who may spend what, and when a figure is far enough off to be explained." footer={<MainButton onClick={() => onSaved(setMoney({ fuelTolerancePct: Number(f.fuelTolerancePct), gridTariff: Number(f.gridTariff), supervisorLimit: Number(f.supervisorLimit), labourRate: Number(f.labourRate) }))}>Save settings</MainButton>}>
    <div className="grid sm:grid-cols-2 gap-4">
      <Field label="Fuel variance tolerance (%)" htmlFor="st-fuel" hint="A delivery or a month's diesel off by more than this is flagged and must be explained.">{input("st-fuel", f.fuelTolerancePct, set("fuelTolerancePct"), true)}</Field>
      <Field label="Grid tariff (₦ per kWh)" htmlFor="st-tariff" hint="What generated power is compared against.">{input("st-tariff", f.gridTariff, set("gridTariff"), true)}</Field>
      <Field label="Supervisor's approval limit (₦)" htmlFor="st-limit" hint="Requisitions and purchases above this go to the approvals queue.">{input("st-limit", f.supervisorLimit, set("supervisorLimit"), true)}</Field>
      <Field label="Labour rate (₦ per hour)" htmlFor="st-labour" hint="Used to cost a job's labour hours.">{input("st-labour", f.labourRate, set("labourRate"), true)}</Field>
    </div>
  </Section>;
}

function PersonDialog({ name, onClose, onSave }: { name: string; onClose: () => void; onSave: (p: { trade: string; team?: string; role: StaffRole }) => void }) {
  const s = staffList().find(x => x.name === name)!;
  const [trade, setTrade] = useState(s.trade); const [team, setTeam] = useState(s.team ?? ""); const [role, setRole] = useState<string>(s.role);
  return <Dialog title={`Edit ${name}`} onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ trade, team: team || undefined, role: role as StaffRole })}>Save person</MainButton></>}>
    <Select id="sp-trade" label="Trade" value={trade} onChange={setTrade} options={[...new Set([...WO_CATEGORIES, trade])]} />
    <Select id="sp-team" label="Team" value={team} onChange={setTeam} options={[["", "No team"], ...teams().map(t => [t.name, t.name] as [string, string])]} />
    <Select id="sp-role" label="Maintenance role" value={role} onChange={setRole} options={ROLES} />
  </Dialog>;
}

function TeamDialog({ onClose, onSave }: { onClose: () => void; onSave: (t: { name: string; trade: string; lead: string; supervisor: string }) => void }) {
  const people = staffList().map(s => s.name);
  const [f, setF] = useState({ name: "", trade: WO_CATEGORIES[0], lead: people[0], supervisor: people[0] });
  return <Dialog title="Add a team" onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave(f)}>Add team</MainButton></>}>
    <Field label="Team name" htmlFor="tm-name" required>{input("tm-name", f.name, v => setF({ ...f, name: v }))}</Field>
    <Select id="tm-trade" label="Trade" value={f.trade} onChange={v => setF({ ...f, trade: v })} options={WO_CATEGORIES} />
    <Select id="tm-lead" label="Team lead" value={f.lead} onChange={v => setF({ ...f, lead: v })} options={people} />
    <Select id="tm-sup" label="Supervisor" value={f.supervisor} onChange={v => setF({ ...f, supervisor: v })} options={people} />
  </Dialog>;
}

function ShiftDialog({ onClose, onSave }: { onClose: () => void; onSave: (p: { name: string; start: string; end: string }) => void }) {
  const [f, setF] = useState({ name: "", start: "07:00", end: "15:00" });
  return <Dialog title="Add a shift" sub="Times are 24-hour. A shift may run past midnight." onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave(f)}>Add shift</MainButton></>}>
    <Field label="Name" htmlFor="sh-name" required>{input("sh-name", f.name, v => setF({ ...f, name: v }))}</Field>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Starts" htmlFor="sh-start">{input("sh-start", f.start, v => setF({ ...f, start: v }))}</Field>
      <Field label="Ends" htmlFor="sh-end">{input("sh-end", f.end, v => setF({ ...f, end: v }))}</Field>
    </div>
  </Dialog>;
}

function GensetDialog({ g, onClose, onSave }: { g: GensetProfile; onClose: () => void; onSave: (g: GensetProfile) => void }) {
  const flat = { kva: g.kva, b25: g.burnAt[25], b50: g.burnAt[50], b75: g.burnAt[75], b100: g.burnAt[100], serviceHours: g.serviceHours, highBurnPct: g.highBurnPct,
    coolantMin: g.coolantMin, coolantMax: g.coolantMax, oilMin: g.oilMin, batteryMin: g.batteryMin, nominalVolts: g.nominalVolts, nominalHz: g.nominalHz };
  const [f, setF] = useState(Object.fromEntries(Object.entries(flat).map(([k, v]) => [k, String(v)])) as Record<keyof typeof flat, string>);
  const n = (k: keyof typeof flat) => Number(f[k]);
  const field = (k: keyof typeof flat, label: string) => <Field label={label} htmlFor={`gs-${k}`}>{input(`gs-${k}`, f[k], v => setF({ ...f, [k]: v }), true)}</Field>;
  return <Dialog title={`Edit ${asset(g.assetId)?.name}`} wide onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ ...g,
    kva: n("kva"), burnAt: { 25: n("b25"), 50: n("b50"), 75: n("b75"), 100: n("b100") }, serviceHours: n("serviceHours"), highBurnPct: n("highBurnPct"),
    coolantMin: n("coolantMin"), coolantMax: n("coolantMax"), oilMin: n("oilMin"), batteryMin: n("batteryMin"), nominalVolts: n("nominalVolts"), nominalHz: n("nominalHz") })}>Save generator</MainButton></>}>
    <div className="grid gap-4 sm:grid-cols-3">{field("kva", "Rating (kVA)")}{field("serviceHours", "Service every (hours)")}{field("highBurnPct", "High burn above (%)")}</div>
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{field("b25", "L/h at 25%")}{field("b50", "L/h at 50%")}{field("b75", "L/h at 75%")}{field("b100", "L/h at 100%")}</div>
    <div className="grid gap-4 sm:grid-cols-3">{field("coolantMin", "Coolant min (°C)")}{field("coolantMax", "Coolant max (°C)")}{field("oilMin", "Oil pressure min (bar)")}</div>
    <div className="grid gap-4 sm:grid-cols-3">{field("batteryMin", "Battery min (V)")}{field("nominalVolts", "Nominal volts")}{field("nominalHz", "Nominal hertz")}</div>
  </Dialog>;
}

function TankDialog({ onClose, onSave }: { onClose: () => void; onSave: (t: { name: string; kind: TankKind; capacity: number; minimum: number }, chart: string) => void }) {
  const [f, setF] = useState({ name: "", kind: "Bulk", capacity: "", minimum: "", chart: "" });
  return <Dialog title="Add a tank" onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ name: f.name, kind: f.kind as TankKind, capacity: Number(f.capacity), minimum: Number(f.minimum) }, f.chart)}>Add tank</MainButton></>}>
    <Field label="Name" htmlFor="tk-name" required hint="Bulk tank, day tank, the drum by the pump house.">{input("tk-name", f.name, v => setF({ ...f, name: v }))}</Field>
    <Select id="tk-kind" label="Kind" value={f.kind} onChange={v => setF({ ...f, kind: v })} options={["Bulk", "Day tank", "Drum"]} />
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Capacity (litres)" htmlFor="tk-cap" required>{input("tk-cap", f.capacity, v => setF({ ...f, capacity: v }), true)}</Field>
      <Field label="Minimum (litres)" htmlFor="tk-min" hint="Below this, order.">{input("tk-min", f.minimum, v => setF({ ...f, minimum: v }), true)}</Field>
    </div>
    <Field label="Dip chart" htmlFor="tk-chart" hint="Optional. One line per point: millimetres = litres, from the tank maker's chart. A horizontal tank is not linear.">
      <textarea id="tk-chart" rows={4} value={f.chart} onChange={e => setF({ ...f, chart: e.target.value })} className={`${controlClass} h-auto resize-none py-2.5`} style={controlStyle()} />
    </Field>
  </Dialog>;
}

function SupplyDialog({ onClose, onSave }: { onClose: () => void; onSave: (s: { name: string; kind: SupplyKind; gensetAssetId?: string; phases: 1 | 3; volts: number; pf: number; ctRatio: number; breakerAmps?: number }) => void }) {
  const sets = assets().filter(a => a.cat === "Power");
  const [f, setF] = useState({ name: "", kind: "Feeder", genset: sets[0]?.id ?? "", phases: "3", volts: "415", pf: "0.8", ct: "1", breaker: "" });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return <Dialog title="Add a supply" sub="Something you clamp on the round." onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ name: f.name, kind: f.kind as SupplyKind,
    gensetAssetId: f.kind === "Generator" ? f.genset : undefined, phases: f.phases === "1" ? 1 : 3, volts: Number(f.volts), pf: Number(f.pf), ctRatio: Number(f.ct), breakerAmps: f.breaker ? Number(f.breaker) : undefined })}>Add supply</MainButton></>}>
    <Field label="Name" htmlFor="ps-name" required hint="What somebody would call it standing in front of it.">{input("ps-name", f.name, set("name"))}</Field>
    <div className="grid gap-4 sm:grid-cols-2">
      <Select id="ps-kind" label="Kind" value={f.kind} onChange={set("kind")} options={[["Utility", "Utility incomer"], ["Generator", "Generator output"], ["Feeder", "Feeder (not in the total)"]]} />
      <Select id="ps-phases" label="Phases" value={f.phases} onChange={set("phases")} options={[["3", "Three phase"], ["1", "Single phase"]]} />
    </div>
    {f.kind === "Generator" && <Select id="ps-genset" label="Which generator" value={f.genset} onChange={set("genset")} options={sets.map(a => [a.id, a.name] as [string, string])} />}
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      <Field label="Volts" htmlFor="ps-volts">{input("ps-volts", f.volts, set("volts"), true)}</Field>
      <Field label="Power factor" htmlFor="ps-pf">{input("ps-pf", f.pf, set("pf"), true)}</Field>
      <Field label="CT ratio" htmlFor="ps-ct" hint="1 on the cable">{input("ps-ct", f.ct, set("ct"), true)}</Field>
      <Field label="Breaker (A)" htmlFor="ps-brk">{input("ps-brk", f.breaker, set("breaker"), true)}</Field>
    </div>
  </Dialog>;
}

function RuleDialog({ rule, onClose, onSave, onRemove }: { rule?: SlaRule; onClose: () => void; onSave: (r: Parameters<typeof saveRule>[0]) => void; onRemove: () => void }) {
  const [f, setF] = useState({ priority: rule?.priority ?? "P2", trade: rule?.trade ?? "", place: rule?.place ?? "", respond: rule?.respondMin?.toString() ?? "", resolve: rule?.resolveMin?.toString() ?? "", escalateTo: rule?.escalateTo ?? "", note: rule?.note ?? "" });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  // Places a job can name: where the plant is and where jobs have been raised, plus every guest room at once.
  const places = [...new Set([GUEST_ROOMS, ...assets().map(a => a.location), ...workOrders().filter(w => !w.room).map(w => w.location), ...(rule?.place ? [rule.place] : [])])];
  const p = PRIORITIES[f.priority as WOPriority], n = (v: string) => (v.trim() === "" ? undefined : Number(v));
  return <Dialog title={rule ? "Edit deadline rule" : "Add a deadline rule"} sub="Applies to jobs raised from now. Jobs already raised keep their deadlines." wide onClose={onClose}
    footer={<>{rule && <PlainButton onClick={onRemove}>Remove rule</PlainButton>}<PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ priority: f.priority as WOPriority, trade: f.trade, place: f.place, respondMin: n(f.respond), resolveMin: n(f.resolve), escalateTo: (f.escalateTo || undefined) as StaffRole | undefined, note: f.note })}>{rule ? "Save rule" : "Add rule"}</MainButton></>}>
    <div className="grid sm:grid-cols-3 gap-4">
      <Select id="sr-priority" label="Priority" value={f.priority} onChange={set("priority")} options={(Object.keys(PRIORITIES) as WOPriority[]).map(k => [k, `${k} · ${PRIORITIES[k].name}`] as [string, string])} />
      <Select id="sr-trade" label="Trade" value={f.trade} onChange={set("trade")} options={[["", "Any trade"], ...WO_CATEGORIES.map(t => [t, t] as [string, string])]} />
      <Select id="sr-place" label="Place" value={f.place} onChange={set("place")} options={[["", "Anywhere"], ...places.map(x => [x, x] as [string, string])]} />
    </div>
    <div className="grid sm:grid-cols-3 gap-4">
      <Field label="Respond (minutes)" htmlFor="sr-respond" hint={`Blank takes ${p.respondMin}.`}>{input("sr-respond", f.respond, set("respond"), true)}</Field>
      <Field label="Resolve (minutes)" htmlFor="sr-resolve" hint={`Blank takes ${p.resolveMin}.`}>{input("sr-resolve", f.resolve, set("resolve"), true)}</Field>
      <Select id="sr-escalate" label="A breach also tells" value={f.escalateTo} onChange={set("escalateTo")} options={[["", "Nobody extra"], ...ROLES.map(r => [r, r] as [string, string])]} />
    </div>
    <Field label="Why this rule" htmlFor="sr-note" hint="Shown with the rule, so the next person knows why it is there.">{input("sr-note", f.note, set("note"))}</Field>
  </Dialog>;
}

/** The items a store keeps, grouped as the shelves are. Removing an item that has history retires it.
 *  Used by Maintenance Setup (the maintenance store) and by the store house for every store. */
export function StoreItems({ add, store = "Maintenance store" }: { add: Add; store?: StoreName }) {
  const [editing, setEditing] = useState<null | { item?: Item }>(null);
  const [, redraw] = useState(0);
  const done = (ok: string, r: unknown) => { if (typeof r === "string") { add({ type: "error", title: r }); return; } add({ type: "success", title: ok }); setEditing(null); redraw(n => n + 1); };
  const list = items().filter(i => store in i.min || onHand(store, i.sku) > 0);
  const cats = [...new Set(list.map(i => i.cat))].sort();
  return <Section title={`${store} items`} sub="What the store keeps, by category. The shelf is optional. Pick an item to change or remove it. An item with stock or held for a job cannot be removed; one that has moved before is retired so its history keeps its name."
    footer={<PlainButton onClick={() => setEditing({})}><Plus size={15} />Add an item</PlainButton>}>
    {cats.length ? <div className="space-y-4">{cats.map(cat => <div key={cat}>
      <h3 className="m-0 mb-2 text-[13px] font-semibold" style={{ color: INK.primary }}>{cat}</h3>
      <DataTable rows={list.filter(i => i.cat === cat)} rowKey={i => i.sku} rowLabel={i => `Edit ${i.name}`} onRow={i => setEditing({ item: i })}
        empty={{ title: "No items", body: "Add one below." }}
        columns={[
          { label: "Item", cell: i => <span className="font-semibold">{i.name}</span> },
          { label: "Shelf", cell: i => i.shelf ?? <span style={{ color: INK.caption }}>Not set</span> },
          { label: "Unit", cell: i => i.unit },
          { label: "Reorder at", cell: i => <span style={NUM}>{i.min[store] ?? "Not set"}</span> },
        ]} />
    </div>)}</div> : <Empty>Nothing in this store yet.</Empty>}
    {editing && <ItemDialog item={editing.item} store={store} cats={cats} onClose={() => setEditing(null)}
      onRemove={editing.item ? () => done(`${editing.item!.name} removed`, removeItem(editing.item!.sku)) : undefined}
      onSave={x => done(editing.item ? `${x.name.trim()} saved` : `${x.name.trim()} added to the store`, editing.item ? editItem(editing.item.sku, x) : addItem(x))} />}
  </Section>;
}

function ItemDialog({ item, store, cats, onClose, onSave, onRemove }: { item?: Item; store: StoreName; cats: string[]; onClose: () => void; onSave: (x: ItemInput) => void; onRemove?: () => void }) {
  const [f, setF] = useState({ name: item?.name ?? "", cat: item?.cat ?? "", shelf: item?.shelf ?? "", unit: item?.unit ?? "pcs", min: item?.min[store]?.toString() ?? "" });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return <Dialog title={item ? `Edit ${item.name}` : "Add an item to the store"} onClose={onClose}
    footer={<>{onRemove && <PlainButton danger className="mr-auto" onClick={onRemove}>Remove item</PlainButton>}<PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ name: f.name, cat: f.cat, shelf: f.shelf, unit: f.unit, min: f.min.trim() === "" ? undefined : Number(f.min), store })}>{item ? "Save item" : "Add item"}</MainButton></>}>
    <Field label="Name" htmlFor="it-name">{input("it-name", f.name, set("name"))}</Field>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Category" htmlFor="it-cat" hint="Pick one or type a new one."><input id="it-cat" list="it-cats" value={f.cat} onChange={e => set("cat")(e.target.value)} className={controlClass} style={controlStyle()} /><datalist id="it-cats">{cats.map(c => <option key={c} value={c} />)}</datalist></Field>
      <Field label="Shelf (optional)" htmlFor="it-shelf" hint="For example Rack A, shelf 2.">{input("it-shelf", f.shelf, set("shelf"))}</Field>
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Unit" htmlFor="it-unit" hint="pcs, m, kg, tube">{input("it-unit", f.unit, set("unit"))}</Field>
      <Field label="Reorder at" htmlFor="it-min" hint="Warn when this many or fewer are free.">{input("it-min", f.min, set("min"), true)}</Field>
    </div>
  </Dialog>;
}

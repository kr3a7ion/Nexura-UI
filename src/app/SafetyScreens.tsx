// Maintenance: Safety. Incidents: anyone reports (here, or from the account menu on any screen); only managers and
// Maintenance leads read. Permits to Work stays its own screen; utility meters are on Power & Diesel.
// List layout (PRD F1): one month at a time, chips by how serious, and each incident in a drawer.
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Toast } from "./constants";
import { INK, SURFACE, type Status } from "./tokens";
import { PageHeader } from "./UIKit";
import { Field, Dialog, controlClass, controlStyle } from "./ui";
import { DataTable, DetailCard, Drawer, Facts, FilterBar, MainButton, PlainButton } from "./suite/layouts";
import { NUM, StatusPill } from "./suite/glass";
import { Select } from "./WorkOrderScreens";
import { fmtWhen, now } from "./mock/maintenance";
import { INCIDENT_TYPES, SEVERITIES, reportIncident, incidentsIn, canReadIncidents, type Incident } from "./mock/safety";

type Add = (t: Omit<Toast, "id">) => void;
const SEV_TONE: Record<Incident["severity"], Status> = { Minor: "outOfOrder", Moderate: "dirty", Major: "dirty", Critical: "vip" };
const text = (id: string, value: string, set: (v: string) => void, numeric = false) =>
  <input id={id} inputMode={numeric ? "decimal" : undefined} value={value} onChange={e => set(numeric ? e.target.value.replace(/[^\d.]/g, "") : e.target.value)} className={controlClass} style={controlStyle()} />;
const localNow = () => { const d = now(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export function Safety({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [month, setMonth] = useState(() => { const d = now(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [dialog, setDialog] = useState<null | "incident">(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState<string>("All");
  const [, redraw] = useState(0);
  const done = (ok: string, r: unknown) => { if (typeof r === "string") { add({ type: "error", title: r }); return; } add({ type: "success", title: ok }); setDialog(null); redraw(n => n + 1); };
  const reader = canReadIncidents(staffName, role), list = incidentsIn(month.getFullYear(), month.getMonth());
  const shift = (n: number) => { setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1)); setOpenId(null); };
  const q = query.trim().toLowerCase();
  const rows = list.filter(i => (chip === "All" || i.severity === chip) && (!q || [i.type, i.place ?? "", i.description, i.reportedBy, i.id].some(v => v.toLowerCase().includes(q))));
  const open = list.find(i => i.id === openId);
  const monthName = month.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const report = <MainButton onClick={() => setDialog("incident")}><Plus size={15} />Report an incident</MainButton>;

  return <div>
    <PageHeader title="Safety" sub="Incidents and near misses. Permits to Work has its own screen; utility meters are on Power & Diesel." actions={report} />
    {reader ? <>
      <FilterBar query={query} onQuery={setQuery} placeholder="Search what, where or who"
        chips={["All", ...SEVERITIES].map(c => ({ id: c, label: c, count: c === "All" ? list.length : list.filter(i => i.severity === c).length }))} chip={chip} onChip={setChip}>
        <span className="ml-auto flex items-center gap-1.5">
          <PlainButton aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={15} /></PlainButton>
          <span className="min-w-[120px] text-center text-[13px] font-semibold" style={{ color: INK.primary }}>{monthName}</span>
          <PlainButton aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={15} /></PlainButton>
        </span>
      </FilterBar>
      <DataTable rows={rows} rowKey={i => i.id} rowLabel={i => `${i.type}, ${i.severity}, ${fmtWhen(i.occurredAt)}`} onRow={i => setOpenId(i.id)}
        empty={{ title: list.length ? "Nothing matches" : `No incidents in ${monthName}`, body: list.length ? "Clear the search or choose All." : "Incidents and near misses reported for this month appear here, by when they happened.", action: list.length ? undefined : <PlainButton onClick={() => setDialog("incident")}><Plus size={15} />Report an incident</PlainButton> }}
        columns={[
          { label: "When", cell: i => <span style={NUM}>{fmtWhen(i.occurredAt)}</span> },
          { label: "What", cell: i => <span className="block"><b className="font-semibold">{i.type}</b>{i.place && <span className="block text-[12px]" style={{ color: INK.caption }}>{i.place}</span>}</span> },
          { label: "How serious", cell: i => <StatusPill status={SEV_TONE[i.severity]} label={i.severity} /> },
          { label: "What happened", phoneHide: true, cell: i => <span className="line-clamp-2 text-[13px]">{i.description}</span> },
          { label: "Reported by", phoneHide: true, cell: i => <span>{i.reportedBy}<span className="block text-[12px]" style={{ color: INK.caption }}>{i.id}</span></span> },
        ]} />
      <p className="m-0 mt-3 text-[12px]" style={{ color: INK.caption }}>Strictly this month, by when it happened. Injury records are staff data: only managers and Maintenance leads see this list.</p>
    </> : <DetailCard title="Incident records">
      <p className="m-0 text-[13px]" style={{ color: INK.primary }}>Only managers and Maintenance leads read incident records, because they hold staff injury details. You can report an incident or a near miss from here or from the top bar on any screen. A near miss reported today is the injury that does not happen next month.</p>
    </DetailCard>}

    {open && <Drawer eyebrow={`${open.id} · ${open.severity}`} title={open.type} onClose={() => setOpenId(null)}>
      <Facts rows={[["When", fmtWhen(open.occurredAt)], ["Where", open.place || "Not given"], ["Reported by", open.reportedBy]]} />
      <h3 className="mb-2 mt-5 text-[13px] font-semibold" style={{ color: INK.primary }}>What happened</h3>
      <p className="m-0 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.primary }}>{open.description}</p>
      <h3 className="mb-2 mt-5 text-[13px] font-semibold" style={{ color: INK.primary }}>Done at once</h3>
      <p className="m-0 text-[13px]" style={{ color: open.immediateAction ? INK.primary : INK.caption }}>{open.immediateAction ?? "Nothing recorded"}</p>
    </Drawer>}
    {dialog === "incident" && <IncidentDialog onClose={() => setDialog(null)} onSave={i => done(`Incident reported. ${reader ? "" : "The managers and Maintenance leads have it."}`.trim(), reportIncident(i, staffName))} />}
  </div>;
}

/** Used here and from the account menu, so anyone on any screen can report. */
export function IncidentDialog({ onClose, onSave }: { onClose: () => void; onSave: (i: Parameters<typeof reportIncident>[0]) => void }) {
  const [f, setF] = useState({ when: localNow(), type: "Near miss", place: "", description: "", severity: "Minor", action: "" });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return <Dialog title="Report an incident" sub="An injury, a near miss, damage, a fire or a spill. Only managers and Maintenance leads read incident records." wide onClose={onClose}
    footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ occurredAt: new Date(f.when), type: f.type as Incident["type"], place: f.place, description: f.description, severity: f.severity as Incident["severity"], immediateAction: f.action })}>Report incident</MainButton></>}>
    <div className="grid sm:grid-cols-3 gap-4">
      <Select id="inc-type" label="What" value={f.type} onChange={set("type")} options={[...INCIDENT_TYPES]} />
      <Select id="inc-severity" label="How serious" value={f.severity} onChange={set("severity")} options={[...SEVERITIES]} />
      <Field label="When it happened" htmlFor="inc-when"><input id="inc-when" type="datetime-local" value={f.when} onChange={e => set("when")(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
    </div>
    <Field label="Where" htmlFor="inc-place">{text("inc-place", f.place, set("place"))}</Field>
    <Field label="What happened" htmlFor="inc-desc" required><textarea id="inc-desc" rows={3} value={f.description} onChange={e => set("description")(e.target.value)} className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} /></Field>
    <Field label="What was done at once" htmlFor="inc-action" hint="First aid, the area closed off, the spill cleaned.">{text("inc-action", f.action, set("action"))}</Field>
  </Dialog>;
}

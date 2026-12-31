// Fault reports: anyone outside Maintenance reports what is wrong; Maintenance decides if it is a job and how urgent.
import React, { useState } from "react";
import { Plus, Wrench } from "lucide-react";
import type { Role, Toast } from "./constants";
import { BRAND_COLOR, INK, SURFACE, TONE, type Status } from "./tokens";
import { PageHeader } from "./UIKit";
import { Field, Dialog, controlClass, controlStyle } from "./ui";
import { DataTable, Drawer, Facts, FilterBar, MainButton, PlainButton } from "./suite/layouts";
import { StatusPill } from "./suite/glass";
import { ROOMS } from "./mock/property";
import { faultReports, reportsBy, reportFault, makeJob, turnDown, fmtWhen, WO_CATEGORIES, PRIORITIES, priorityLabel, type FaultReport, type WOPriority } from "./mock/maintenance";

type Add = (t: Omit<Toast, "id">) => void;
type Nav = (s: string, label: string, param?: string) => void;
const TRIAGERS: Role[] = ["MX", "MGT"];
const STATUS_TONE: Record<FaultReport["status"], Status> = { New: "group", "Made into a job": "ready", "Turned down": "outOfOrder" };
const Check = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) => (
  <label className="flex items-center gap-2.5 text-sm" style={{ color: INK.primary }}>
    <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="h-4 w-4" style={{ accentColor: BRAND_COLOR.solid }} />{children}
  </label>
);

// Shared by Housekeeping (My Tasks, the board), Front Office and this screen. The reporter never picks a priority.
export function ReportFaultDialog({ onClose, onReported, reportedBy, dept, room }: { onClose: () => void; onReported: (r: FaultReport) => void; reportedBy: string; dept: string; room?: string }) {
  const [f, setF] = useState({ title: "", where: "Room", room: room ?? "", place: "", desc: "", guestCannotUse: false, danger: false });
  const [tried, setTried] = useState(false);
  const set = <K extends keyof typeof f>(k: K) => (v: typeof f[K]) => setF(p => ({ ...p, [k]: v }));
  const location = f.where === "Room" ? (f.room ? `Room ${f.room}` : "") : f.place.trim();
  const save = () => {
    setTried(true); if (!f.title.trim() || !location) return;
    onReported(reportFault({ title: f.title.trim(), location, room: f.where === "Room" ? f.room : undefined, desc: f.desc.trim() || f.title.trim(), reportedBy, dept, guestCannotUse: f.where === "Room" && f.guestCannotUse, danger: f.danger }));
  };
  return (
    <Dialog title="Report a fault" sub="Say what is wrong and where. Maintenance decides how urgent it is and tells you." onClose={onClose}
      footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={save}>Send report</MainButton></>}>
      <Field label="What is wrong" htmlFor="rf-title" required error={tried && !f.title.trim() ? "Write a short title, for example \"Tap dripping\"." : undefined}>
        <input id="rf-title" value={f.title} onChange={e => set("title")(e.target.value)} className={controlClass} style={controlStyle(tried && !f.title.trim())} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Where" htmlFor="rf-where">
          <select id="rf-where" value={f.where} onChange={e => set("where")(e.target.value)} className={controlClass} style={controlStyle()}>{["Room", "Somewhere else"].map(o => <option key={o}>{o}</option>)}</select>
        </Field>
        {f.where === "Room" ? (
          <Field label="Room" htmlFor="rf-room" required error={tried && !f.room ? "Choose the room." : undefined}>
            <select id="rf-room" value={f.room} onChange={e => set("room")(e.target.value)} className={controlClass} style={controlStyle(tried && !f.room)}>
              <option value="">Choose…</option>{ROOMS.map(r => <option key={r.id} value={r.id}>{r.id} · {r.type}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Place" htmlFor="rf-place" required error={tried && !f.place.trim() ? "Say where, for example \"Lobby\"." : undefined}>
            <input id="rf-place" value={f.place} onChange={e => set("place")(e.target.value)} className={controlClass} style={controlStyle(tried && !f.place.trim())} />
          </Field>
        )}
      </div>
      <Field label="Details" htmlFor="rf-desc" hint="What you saw, since when, and anything you already tried.">
        <textarea id="rf-desc" rows={3} value={f.desc} onChange={e => set("desc")(e.target.value)} className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} />
      </Field>
      <div className="space-y-2">
        {f.where === "Room" && <Check checked={f.guestCannotUse} onChange={set("guestCannotUse")}>The guest cannot use the room like this</Check>}
        <Check checked={f.danger} onChange={set("danger")}>It is a danger to people (water near power, sparks, gas, smoke)</Check>
      </div>
    </Dialog>
  );
}

export function FaultReports({ add, nav, role, staffName, dept, inMaintenance }: { add: Add; nav?: Nav; role: Role; staffName: string; dept: string; /** Opened from Maintenance's own menu. */ inMaintenance: boolean }) {
  const [, refresh] = useState(0);
  const [showNew, setShowNew] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "job" | "down">("view");
  const [j, setJ] = useState({ priority: "P3" as WOPriority, cat: "General", outOfOrder: false });
  const [reason, setReason] = useState("");
  const [query, setQuery] = useState("");
  // Turning a report into a job is Maintenance's work, so it is offered only on Maintenance's own screen.
  const decides = TRIAGERS.includes(role), triager = decides && inMaintenance;
  const list = decides ? faultReports() : reportsBy(staffName);
  const firstChip = triager ? "To decide" : "Waiting";
  const [chip, setChip] = useState<string>(firstChip);
  const CHIPS: [string, (r: FaultReport) => boolean][] = [
    [firstChip, r => r.status === "New"], ["Made into a job", r => r.status === "Made into a job"], ["Turned down", r => r.status === "Turned down"], ["All", () => true],
  ];
  const inChip = CHIPS.find(([c]) => c === chip)?.[1] ?? (() => true);
  const q = query.trim().toLowerCase();
  const rows = list.filter(r => inChip(r) && (!q || [r.title, r.location, r.id, r.reportedBy, r.dept].some(v => v.toLowerCase().includes(q))));
  const open = list.find(r => r.id === openId);
  const close = () => { setOpenId(null); setMode("view"); setReason(""); refresh(n => n + 1); };
  const startJob = (r: FaultReport) => { setOpenId(r.id); setMode("job"); setJ({ priority: r.danger ? "P1" : r.guestCannotUse ? "P2" : "P3", cat: "General", outOfOrder: r.guestCannotUse }); };
  const flags = (r: FaultReport) => <>{r.danger && <StatusPill status="vip" label="Danger to people" />}{r.guestCannotUse && <StatusPill status="dirty" label="Guest can't use the room" />}</>;

  return (
    <div>
      <PageHeader title="Fault reports" sub={triager ? "Faults other departments reported. Make each one a job, or turn it down with a reason." : decides ? "Every fault reported, and what Maintenance decided. To decide one, open Fault Reports under Maintenance." : "Faults you reported, and what Maintenance decided."}
        actions={<MainButton onClick={() => setShowNew(true)}><Plus size={15} />Report a fault</MainButton>} />
      <FilterBar query={query} onQuery={setQuery} placeholder="Search fault, place or person"
        chips={CHIPS.map(([c, f]) => ({ id: c, label: c, count: list.filter(f).length }))} chip={chip} onChip={setChip} />
      <DataTable rows={rows} rowKey={r => r.id} rowLabel={r => `${r.title}, ${r.location}, ${r.status}`} onRow={r => { setOpenId(r.id); setMode("view"); }}
        empty={{ title: list.length === 0 ? "No fault reports yet" : chip === firstChip && !q ? (triager ? "Nothing to decide" : "Nothing waiting") : "Nothing matches",
          body: triager ? "When someone reports a fault it appears here for Maintenance to decide." : "Report a fault and Maintenance tells you here what they decided.",
          action: <PlainButton onClick={() => setShowNew(true)}><Plus size={15} />Report a fault</PlainButton> }}
        columns={[
          { label: "Fault", cell: r => <span className="block min-w-0"><b className="font-semibold">{r.title}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{r.id} · {r.desc !== r.title ? r.desc : r.location}</span>
            {(r.danger || r.guestCannotUse) && <span className="mt-1 flex flex-wrap gap-1.5">{flags(r)}</span>}</span> },
          { label: "Where", cell: r => r.location },
          { label: "Reported", cell: r => <span>{r.reportedBy}<span className="block text-[12px]" style={{ color: INK.caption }}>{r.dept} · {fmtWhen(r.at)}</span></span> },
          { label: "Status", cell: r => <StatusPill status={STATUS_TONE[r.status]} label={r.status === "New" ? (triager ? "To decide" : "Waiting") : r.jobId ? `Job ${r.jobId}` : r.status} /> },
          ...(triager ? [{ label: "", width: "150px", cell: (r: FaultReport) => r.status === "New" ? <span className="flex justify-end" onClick={e => e.stopPropagation()}><PlainButton className="whitespace-nowrap" onClick={() => startJob(r)}><Wrench size={14} />Make a job</PlainButton></span> : null }] : []),
        ]} />

      {showNew && <ReportFaultDialog reportedBy={staffName} dept={dept} onClose={() => setShowNew(false)}
        onReported={r => { setShowNew(false); add({ type: "success", title: `${r.id} sent to Maintenance`, body: "You will be told when they decide." }); refresh(n => n + 1); }} />}

      {open && mode === "view" && (
        <Drawer eyebrow={`${open.id} · ${open.status === "New" ? (triager ? "To decide" : "Waiting for Maintenance") : open.status}`} title={open.title} onClose={close}
          footer={triager && open.status === "New" ? <><MainButton full onClick={() => startJob(open)}>Make a job</MainButton><PlainButton danger onClick={() => setMode("down")}>Turn down</PlainButton></>
            : open.jobId ? <PlainButton full onClick={() => nav?.("work-order-detail", "Work Order", open.jobId)}>Open {open.jobId}</PlainButton> : undefined}>
          {(open.danger || open.guestCannotUse) && <div className="mb-4 flex flex-wrap gap-1.5">{flags(open)}</div>}
          <Facts rows={[["Where", open.location], ["Reported by", `${open.reportedBy}, ${open.dept}`], ["When", fmtWhen(open.at)],
            ...(open.status === "Made into a job" ? [["Job", `${open.jobId}, by ${open.decidedBy}`] as [string, string]] : []),
            ...(open.status === "Turned down" ? [["Turned down by", open.decidedBy ?? ""] as [string, string]] : [])]} />
          <p className="m-0 mt-4 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.primary }}>{open.desc}</p>
          {open.status === "Turned down" && <p className="m-0 mt-3 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.neutral.bg, color: INK.secondary }}>Why: {open.reason}</p>}
        </Drawer>
      )}
      {open && mode === "job" && (
        <Drawer eyebrow={`${open.id} · ${open.location}`} title="Make a job" onClose={close}
          footer={<><MainButton full onClick={() => {
            const w = makeJob(open.id, { ...j, by: staffName });
            if (!w) { add({ type: "error", title: "This report has already been decided" }); close(); return; }
            add({ type: "success", title: `${w.id} raised from ${open.id}`, body: `${open.reportedBy} has been told.` }); close();
          }}>Make the job</MainButton><PlainButton onClick={() => setMode("view")}>Back</PlainButton></>}>
          <div className="space-y-4">
            <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{open.title}. {open.desc !== open.title ? open.desc : ""}</p>
            <Field label="Priority" htmlFor="fr-pri" hint={open.danger ? "Danger to people: set to the top priority." : open.guestCannotUse ? "The guest can't use the room: set high." : undefined}>
              <select id="fr-pri" value={j.priority} onChange={e => setJ(p => ({ ...p, priority: e.target.value as WOPriority }))} className={controlClass} style={controlStyle()}>{(Object.keys(PRIORITIES) as WOPriority[]).map(o => <option key={o} value={o}>{priorityLabel(o)}</option>)}</select></Field>
            <Field label="Category" htmlFor="fr-cat"><select id="fr-cat" value={j.cat} onChange={e => setJ(p => ({ ...p, cat: e.target.value }))} className={controlClass} style={controlStyle()}>{WO_CATEGORIES.map(o => <option key={o}>{o}</option>)}</select></Field>
            {open.room && <Check checked={j.outOfOrder} onChange={v => setJ(p => ({ ...p, outOfOrder: v }))}>Take room {open.room} out of order until it is fixed</Check>}
          </div>
        </Drawer>
      )}
      {open && mode === "down" && (
        <Drawer eyebrow={`${open.id} · ${open.location}`} title="Turn down this report" onClose={close}
          footer={<><PlainButton danger full disabled={!reason.trim()} onClick={() => {
            if (!turnDown(open.id, reason, staffName)) { add({ type: "error", title: reason.trim() ? "This report has already been decided" : "Say why" }); if (reason.trim()) close(); return; }
            add({ type: "info", title: `${open.id} turned down`, body: `${open.reportedBy} has been told why.` }); close();
          }}>Turn down</PlainButton><PlainButton onClick={() => setMode("view")}>Back</PlainButton></>}>
          <Field label="Why" htmlFor="fr-why" required hint={`${open.reportedBy} sees this.`}>
            <textarea id="fr-why" rows={3} value={reason} onChange={e => setReason(e.target.value)} className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} />
          </Field>
        </Drawer>
      )}
    </div>
  );
}

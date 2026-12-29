// Maintenance: permits to work. Asked for by whoever does the work, issued by someone else, closed only with every lock restored.
// List layout (PRD F1): chips by state, a table, and the permit in a drawer with its precautions and isolation points.
import { useState } from "react";
import { Plus } from "lucide-react";
import type { Toast } from "./constants";
import { INK, SURFACE, type Status } from "./tokens";
import { PageHeader } from "./UIKit";
import { Field, Dialog, controlClass, controlStyle } from "./ui";
import { DataTable, Drawer, Facts, FilterBar, MainButton, PlainButton } from "./suite/layouts";
import { NUM, StatusPill } from "./suite/glass";
import { Select } from "./WorkOrderScreens";
import { workOrders, isOpen, now, fmtWhen } from "./mock/maintenance";
import {
  permits, permit, requestPermit, issuePermit, isolatePoint, closePermit, lockedPoints, isExpired, PERMIT_TYPES, PRECAUTIONS,
  type Permit, type PermitType,
} from "./mock/permits";

type Add = (t: Omit<Toast, "id">) => void;
type Nav = (s: string, label: string, param?: string) => void;
type State = "Requested" | "Issued" | "Closed" | "Expired";
const stateOf = (p: Permit): State => isExpired(p) ? "Expired" : p.status;
const TONE_OF: Record<State, Status> = { Requested: "dirty", Issued: "ready", Closed: "outOfOrder", Expired: "vip" };
const WORD: Record<State, string> = { Requested: "Waiting to be issued", Issued: "Live", Closed: "Closed", Expired: "Past its end time" };
const CHIPS: [string, (p: Permit) => boolean][] = [
  ["Open", p => p.status !== "Closed"], ["Waiting to be issued", p => stateOf(p) === "Requested"], ["Live", p => stateOf(p) === "Issued"],
  ["Past its end time", isExpired], ["Locks on", p => lockedPoints(p).length > 0], ["Closed", p => p.status === "Closed"], ["All", () => true],
];

export function Permits({ add, nav, staffName, woId }: { add: Add; nav?: Nav; staffName: string; woId?: string }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState("Open");
  const [, redraw] = useState(0);
  const list = permits();
  const q = query.trim().toLowerCase();
  const inChip = CHIPS.find(([c]) => c === chip)?.[1] ?? (() => true);
  const rows = list.filter(p => inChip(p) && (!q || [p.id, PERMIT_TYPES[p.type], p.woId ?? "", p.requestedBy, p.issuedBy ?? ""].some(v => v.toLowerCase().includes(q))));
  const done = (title: string, refused: string | null) => { if (refused) add({ type: "error", title: refused }); else { add({ type: "success", title }); redraw(n => n + 1); } };
  const sel = openId ? permit(openId) : undefined;
  const locks = (p: Permit) => p.points.length ? (lockedPoints(p).length ? `${lockedPoints(p).length} locked` : `${p.points.length} point${p.points.length === 1 ? "" : "s"}, none locked`) : "None";

  return (
    <div>
      <PageHeader title="Permits to Work" sub="Whoever asks for a permit never issues it, and no permit closes while a lock is still on."
        actions={<MainButton onClick={() => setAsking(true)}><Plus size={15} />Request a permit</MainButton>} />
      <FilterBar query={query} onQuery={setQuery} placeholder="Search permit, job or person"
        chips={CHIPS.map(([c, f]) => ({ id: c, label: c, count: list.filter(f).length }))} chip={chip} onChip={setChip} />
      <DataTable rows={rows} rowKey={p => p.id} rowLabel={p => `${p.id}, ${PERMIT_TYPES[p.type]}, ${WORD[stateOf(p)]}`} onRow={p => setOpenId(p.id)}
        empty={{ title: list.length ? "Nothing matches" : "No permits yet", body: list.length ? "Clear the search or choose All." : "Hot work, electrical isolation, work at height and confined spaces need a permit before anyone starts.",
          action: <PlainButton onClick={() => setAsking(true)}><Plus size={15} />Request a permit</PlainButton> }}
        columns={[
          { label: "Permit", cell: p => <span className="block"><b className="font-semibold">{p.id}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{PERMIT_TYPES[p.type]}</span></span> },
          { label: "Job", cell: p => p.woId ?? <span style={{ color: INK.caption }}>None</span> },
          { label: "Valid", cell: p => <span style={NUM}>{fmtWhen(p.validFrom)}<span className="block text-[12px]" style={{ color: isExpired(p) ? INK.primary : INK.caption, fontWeight: isExpired(p) ? 600 : 400 }}>to {fmtWhen(p.validTo)}</span></span> },
          { label: "People", phoneHide: true, cell: p => <span>{p.requestedBy}<span className="block text-[12px]" style={{ color: INK.caption }}>{p.issuedBy ? `issued by ${p.issuedBy}` : "not issued yet"}</span></span> },
          { label: "Locks", cell: p => lockedPoints(p).length ? <StatusPill status="vip" label={locks(p)} /> : <span className="text-[13px]" style={{ color: INK.caption }}>{locks(p)}</span> },
          { label: "Status", cell: p => <StatusPill status={TONE_OF[stateOf(p)]} label={WORD[stateOf(p)]} /> },
        ]} />

      {sel && (
        <Drawer eyebrow={`${sel.id} · ${WORD[stateOf(sel)]}`} title={PERMIT_TYPES[sel.type]} onClose={() => setOpenId(null)}
          footer={<>
            {sel.status === "Requested" && (sel.requestedBy === staffName
              ? <p className="m-0 w-full text-[13px]" style={{ color: INK.secondary }}>You asked for this permit, so someone else must issue it.</p>
              : <MainButton full onClick={() => done(`${sel.id} issued`, issuePermit(sel.id, staffName))}>Issue the permit</MainButton>)}
            {sel.status === "Issued" && <MainButton full disabled={lockedPoints(sel).length > 0} onClick={() => done(`${sel.id} closed`, closePermit(sel.id, staffName))}>Close the permit</MainButton>}
            {sel.woId && <PlainButton onClick={() => nav?.("work-order-detail", sel.woId!, sel.woId)}>Open {sel.woId}</PlainButton>}
          </>}>
          <Facts rows={[["Job", sel.woId ?? "Not linked to a job"], ["Requested by", sel.requestedBy],
            ["Issued by", sel.issuedBy ?? (sel.requestedBy === staffName ? "Someone else must issue it" : "Not yet")],
            ["Valid", <span style={NUM}>{fmtWhen(sel.validFrom)} to {fmtWhen(sel.validTo)}</span>],
            ...(sel.closedBy ? [["Closed", `${sel.closedBy}, ${fmtWhen(sel.closedAt!)}`] as [string, string]] : [])]} />
          {sel.status === "Issued" && lockedPoints(sel).length > 0 && <p className="m-0 mt-3 text-[13px]" style={{ color: INK.secondary }}>Restore every locked point before closing the permit.</p>}
          {sel.precautions.length > 0 && <>
            <h3 className="mb-2 mt-5 text-[13px] font-semibold" style={{ color: INK.primary }}>Precautions</h3>
            <ul className="m-0 list-disc space-y-1 pl-5">{sel.precautions.map(c => <li key={c} className="text-[13px]" style={{ color: INK.primary }}>{c}</li>)}</ul>
          </>}
          {sel.points.length > 0 && <>
            <h3 className="mb-2 mt-5 text-[13px] font-semibold" style={{ color: INK.primary }}>Isolation points</h3>
            <ul className="m-0 list-none space-y-2 p-0">{sel.points.map(i => {
              const state = i.restoredAt ? "Restored" : i.isolatedAt ? "Locked out" : "Not isolated";
              return (
                <li key={i.id} className="rounded-xl border px-3 py-2.5" style={{ borderColor: SURFACE.line }}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0 text-[13px]" style={{ color: INK.primary }}>{i.desc}{i.lockTag ? `, tag ${i.lockTag}` : ""}</span>
                    <StatusPill status={i.restoredAt ? "ready" : i.isolatedAt ? "vip" : "outOfOrder"} label={state} />
                  </div>
                  {(i.isolatedAt || i.restoredAt) && <p className="m-0 mt-1 text-[12px]" style={{ color: INK.caption }}>{i.isolatedAt ? `Isolated by ${i.isolatedBy}, ${fmtWhen(i.isolatedAt)}` : ""}{i.restoredAt ? `. Restored by ${i.restoredBy}, ${fmtWhen(i.restoredAt)}` : ""}</p>}
                  {sel.status === "Issued" && !i.restoredAt && <div className="mt-2"><PlainButton onClick={() => done(i.isolatedAt ? "Isolation restored" : "Point isolated and locked", isolatePoint(sel.id, i.id, staffName, i.isolatedAt ? "restore" : "isolate"))}>
                    {i.isolatedAt ? "Restore it" : "Isolate and lock"}</PlainButton></div>}
                </li>
              );
            })}</ul>
          </>}
        </Drawer>
      )}
      {asking && <RequestPermitDialog by={staffName} woId={woId} onClose={() => setAsking(false)}
        onDone={p => { add({ type: "success", title: `${p.id} requested`, body: "The supervisor has been told. Do not start until it is issued." }); setAsking(false); setOpenId(p.id); }}
        onError={t => add({ type: "error", title: t })} />}
    </div>
  );
}

// Shared with the work order screen, so a permit can be asked for from the job itself.
export function RequestPermitDialog({ by, woId, onClose, onDone, onError }: { by: string; woId?: string; onClose: () => void; onDone: (p: Permit) => void; onError: (t: string) => void }) {
  const [type, setType] = useState<PermitType>("electrical");
  const [job, setJob] = useState(woId ?? "");
  const [hours, setHours] = useState("4");
  const [checks, setChecks] = useState<string[]>(PRECAUTIONS.electrical);
  const [extra, setExtra] = useState("");
  const [points, setPoints] = useState([{ desc: "", lockTag: "" }]);
  const pickType = (t: string) => { setType(t as PermitType); setChecks(PRECAUTIONS[t as PermitType]); };
  const save = () => {
    const start = now();
    const r = requestPermit({ type, woId: job || undefined, validFrom: start, validTo: new Date(start.getTime() + Number(hours) * 3600000),
      precautions: [...checks, ...extra.split("\n")], points }, by);
    if (typeof r === "string") onError(r); else onDone(r);
  };
  return (
    <Dialog title="Request a permit" sub="It starts now. Nobody begins the work until someone else issues it." wide onClose={onClose}
      footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><PlainButton onClick={() => setPoints([...points, { desc: "", lockTag: "" }])}>Add an isolation point</PlainButton><MainButton onClick={save}>Request permit</MainButton></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select id="pt-type" label="Type of work" value={type} onChange={pickType} options={(Object.keys(PERMIT_TYPES) as PermitType[]).map(t => [t, PERMIT_TYPES[t]] as [string, string])} />
        <Select id="pt-hours" label="Valid for" value={hours} onChange={setHours} options={["2", "4", "8", "12"].map(h => [h, `${h} hours`] as [string, string])} />
      </div>
      <Select id="pt-job" label="For job" value={job} onChange={setJob} options={[["", "Not linked to a job"], ...workOrders().filter(isOpen).map(w => [w.id, `${w.id}: ${w.title}`] as [string, string])]} />
      <Field label="Precautions" hint="The standard ones for this type. Untick any that do not apply; add your own below.">
        <div className="space-y-1.5">{PRECAUTIONS[type].map(c => (
          <label key={c} className="flex items-center gap-2.5 text-sm" style={{ color: INK.primary }}>
            <input type="checkbox" className="w-4 h-4" checked={checks.includes(c)} onChange={e => setChecks(e.target.checked ? [...checks, c] : checks.filter(x => x !== c))} />{c}
          </label>))}</div>
      </Field>
      <Field label="Other precautions" htmlFor="pt-extra" hint="One per line."><textarea id="pt-extra" rows={2} value={extra} onChange={e => setExtra(e.target.value)} className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} /></Field>
      {points.map((p, i) => (
        <div key={i} className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2"><Field label={`Isolation point ${i + 1}`} htmlFor={`pt-pt-${i}`} required={type === "electrical" && i === 0}>
            <input id={`pt-pt-${i}`} value={p.desc} placeholder="For example sub-board 2, breaker 4" onChange={e => setPoints(points.map((x, n) => n === i ? { ...x, desc: e.target.value } : x))} className={controlClass} style={controlStyle()} /></Field></div>
          <Field label="Lock tag" htmlFor={`pt-tag-${i}`}><input id={`pt-tag-${i}`} value={p.lockTag} onChange={e => setPoints(points.map((x, n) => n === i ? { ...x, lockTag: e.target.value } : x))} className={controlClass} style={controlStyle()} /></Field>
        </div>
      ))}
    </Dialog>
  );
}

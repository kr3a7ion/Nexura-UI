// Maintenance: the work order list and one work order, read from mock/maintenance.ts.
import React, { useState } from "react";
import { Plus, Download, Search, AlertCircle, Activity, AlertTriangle, CheckCircle2, Wrench, PauseCircle } from "lucide-react";
import type { Toast } from "./constants";
import { BORDER, TEXT, MUTED, SUBTLE, ERROR, PRIMARY, TEAL_INK, ORANGE_INK, WARNING_INK, display, fmtDate } from "./constants";
import { StatCard, PageHeader, BtnP, BtnO, EmptyState, Badge } from "./UIKit";
import { UI, Card, Field, Row, Dialog, controlClass, controlStyle, downloadCsv, DragArea } from "./ui";
import { ROOMS } from "./mock/property";
import { asset as assetOf, schedule, sheetFor, recordChecklist, everyLabel, type CheckResult } from "./mock/ppm";
import {
  workOrders, workOrder, addWorkOrder, updateWorkOrder, moveWorkOrder, canMove, isOpen, isOverdue, isLateToRespond, respondDue, resolveDue, ageOf, fmtWhen, now,
  assignable, assignee, WO_CATEGORIES, PRIORITIES, HOLD_REASONS, priorityLabel, type WorkOrder, type WOPriority, type WOStatus,
  slaRule, describeRule, recordPurchase, type Move, woBoardDrop, woColumn, woStage, type WOColumn,
} from "./mock/maintenance";
import { BoardCard, BoardColumn, BoardProgress, ElapsedBadge, fmtSpan, useTicker, BoardGrid } from "./suite/board";
import { HandshakeChip } from "./suite/handshake";
import { originOfJob } from "./mock/handshake";
import { MainButton, PageHead, PlainButton } from "./suite/kit";
import { Initials, NUM, StatusPill } from "./suite/glass";
import { BRAND_COLOR, INK, STATUS, SURFACE, type Status } from "./tokens";
import { takenFor, claimFor, item as itemOf, type Line } from "./mock/stores";
import { MaterialsCard, LinesEditor } from "./StoreScreens";
import { finishWorkOrder } from "./mock/hotel";
import { roomState } from "./mock/rooms";
import { teams, staff, parseDay, canVerify } from "./mock/roster";
import { permitsFor, isExpired, PERMIT_TYPES } from "./mock/permits";
import { money } from "./mock/setup";
import { RequestPermitDialog } from "./PermitScreens";
const teamOf = (name: string) => staff(name)?.team;

// A person in today, a team, or an outside vendor. Team values carry a prefix so one select holds both.
const assignOptions = (): [string, string][] => [...assignable().map(n => [n, n] as [string, string]), ...teams().map(t => [`team:${t.name}`, `${t.name} team`] as [string, string])];
const target = (v: string) => v.startsWith("team:") ? { team: v.slice(5) } : { tech: v };
const targetLabel = (v: string) => v.startsWith("team:") ? `the ${v.slice(5)} team` : v;

type Add = (t: Omit<Toast, "id">) => void;
type Nav = (s: string, label: string, param?: string) => void;

export const WO_STATUS_C: Record<WOStatus | "Overdue", { bg: string; text: string }> = {
  Raised: { bg: "#EEF2FF", text: "#4338CA" }, Assigned: { bg: "#EFF4FF", text: TEAL_INK }, Accepted: { bg: "#EFF4FF", text: TEAL_INK },
  "In progress": { bg: "#FEF3C7", text: "#92400E" }, "On hold": { bg: "#F5F3FF", text: "#5B21B6" },
  Completed: { bg: "#E0F2FE", text: "#075985" }, Verified: { bg: "#ECFDF5", text: "#047857" },
  Closed: { bg: "#DCFCE7", text: "#166534" }, Cancelled: { bg: "#F1F5F9", text: "#475569" }, Overdue: { bg: "#FEE2E2", text: "#991B1B" },
};
export const WO_PRI_C: Record<WOPriority, { bg: string; text: string }> = {
  P1: { bg: "#FEE2E2", text: "#991B1B" }, P2: { bg: "#FFEDD5", text: "#9A3412" }, P3: { bg: "#FEF9C3", text: "#854D0E" }, P4: { bg: "#F1F5F9", text: "#475569" },
};
const statusLabel = (w: WorkOrder) => w.status === "Completed" ? "Ready to verify" : w.status === "Verified" ? "Verified, ready to close"
  : w.status === "On hold" ? `On hold: ${(w.holdReason ?? "").replace("Waiting for ", "")}` : w.status;
const StatusBadge = ({ w }: { w: WorkOrder }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
    <Badge label={statusLabel(w)} colors={WO_STATUS_C[w.status]} />
    {isOverdue(w) && <Badge label={isLateToRespond(w) ? "Not accepted in time" : "Overdue"} colors={WO_STATUS_C.Overdue} />}
  </span>
);
const PriBadge = ({ p }: { p: WOPriority }) => <Badge label={priorityLabel(p)} colors={WO_PRI_C[p]} />;
// What the job is racing now: being accepted, then being done.
const deadline = (w: WorkOrder) => w.acceptedAt ? { label: "Fix by", at: resolveDue(w) } : { label: "Accept by", at: respondDue(w) };
export const Select = ({ label, value, onChange, options, id }: { label: string; value: string; onChange: (v: string) => void; options: (string | [string, string])[]; id: string }) => (
  <Field label={label} htmlFor={id}>
    <select id={id} value={value} onChange={e => onChange(e.target.value)} className={controlClass} style={controlStyle()}>
      {options.map(o => Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>)}
    </select>
  </Field>
);

// ── New work order (also used from the detail screen's follow-up) ───────────
export function NewWorkOrderDialog({ onClose, onCreated, reportedBy, room }: { onClose: () => void; onCreated: (w: WorkOrder) => void; reportedBy: string; room?: string }) {
  const [f, setF] = useState({ title: "", where: "Room", room: room ?? "", place: "", cat: "General", priority: "P3" as WOPriority, outOfOrder: false, guestImpact: false, desc: "" });
  const [tried, setTried] = useState(false);
  const set = (k: keyof typeof f) => (v: string | boolean) => setF(p => ({ ...p, [k]: v }));
  const location = f.where === "Room" ? (f.room ? `Room ${f.room}` : "") : f.place.trim();
  const ok = f.title.trim() && location;
  const save = () => {
    setTried(true); if (!ok) return;
    onCreated(addWorkOrder({ title: f.title.trim(), location, room: f.where === "Room" ? f.room : undefined, cat: f.cat, priority: f.priority,
      reportedBy, desc: f.desc.trim() || f.title.trim(), outOfOrder: f.where === "Room" && f.outOfOrder, guestImpact: f.guestImpact }));
  };
  return (
    <Dialog title="New work order" sub="Say what is wrong and where. It goes straight onto the Maintenance list." onClose={onClose}
      footer={<><BtnO label="Cancel" onClick={onClose} /><BtnP label="Create work order" onClick={save} /></>}>
      <Field label="What is wrong" htmlFor="wo-title" required error={tried && !f.title.trim() ? "Write a short title, for example \"Tap dripping\"." : undefined}>
        <input id="wo-title" value={f.title} onChange={e => set("title")(e.target.value)} className={controlClass} style={controlStyle(tried && !f.title.trim())} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Select id="wo-where" label="Where" value={f.where} onChange={set("where")} options={["Room", "Somewhere else"]} />
        {f.where === "Room" ? (
          <Field label="Room" htmlFor="wo-room" required error={tried && !f.room ? "Choose the room." : undefined}>
            <select id="wo-room" value={f.room} onChange={e => set("room")(e.target.value)} className={controlClass} style={controlStyle(tried && !f.room)}>
              <option value="">Choose…</option>
              {ROOMS.map(r => <option key={r.id} value={r.id}>{r.id} · {r.type}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Place" htmlFor="wo-place" required error={tried && !f.place.trim() ? "Say where, for example \"Lobby\"." : undefined}>
            <input id="wo-place" value={f.place} onChange={e => set("place")(e.target.value)} className={controlClass} style={controlStyle(tried && !f.place.trim())} />
          </Field>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Select id="wo-cat" label="Category" value={f.cat} onChange={set("cat")} options={WO_CATEGORIES} />
        <Select id="wo-pri" label="Priority" value={f.priority} onChange={set("priority")} options={(Object.keys(PRIORITIES) as WOPriority[]).map(p => [p, priorityLabel(p)] as [string, string])} />
      </div>
      <div className="space-y-2">
        {f.where === "Room" && (
          <label className="flex items-center gap-2.5 text-sm" style={{ color: TEXT }}>
            <input type="checkbox" checked={f.outOfOrder} onChange={e => set("outOfOrder")(e.target.checked)} className="w-4 h-4" />
            Take the room out of order until it is fixed
          </label>
        )}
        <label className="flex items-center gap-2.5 text-sm" style={{ color: TEXT }}>
          <input type="checkbox" checked={f.guestImpact} onChange={e => set("guestImpact")(e.target.checked)} className="w-4 h-4" />
          A guest is affected
        </label>
      </div>
      <Field label="Details" htmlFor="wo-desc" hint="What is broken, since when, and anything unsafe.">
        <textarea id="wo-desc" rows={3} value={f.desc} onChange={e => set("desc")(e.target.value)} className="w-full px-3.5 py-2.5 text-sm outline-none resize-none"
          style={{ border: "1px solid #CBD5E1", borderRadius: UI.radius.control, color: TEXT }} />
      </Field>
    </Dialog>
  );
}

// ── Work Orders list ─────────────────────────────────────────────────────────
const FILTERS = ["Open", "Overdue", "On hold", "To sign off", "Closed", "All"] as const;
type Filter = typeof FILTERS[number];

export function WorkOrders({ add, nav, staffName }: { add: Add; nav?: Nav; staffName: string }) {
  const [, refresh] = useState(0);
  const [filter, setFilter] = useState<Filter>("Open");
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkTech, setBulkTech] = useState<string | null>(null);
  const [view, setView] = useState<"Board" | "List">("Board");

  const all = workOrders();
  const count = (fl: Filter) => all.filter(w => matches(w, fl)).length;
  function matches(w: WorkOrder, fl: Filter) {
    if (fl === "Open") return isOpen(w);
    if (fl === "Overdue") return isOverdue(w);
    if (fl === "On hold") return w.status === "On hold";
    if (fl === "To sign off") return w.status === "Completed" || w.status === "Verified";
    if (fl === "Closed") return w.status === "Closed" || w.status === "Cancelled";
    return true;
  }
  const visible = all.filter(w => matches(w, filter) &&
    (!search || `${w.id} ${w.title} ${w.location} ${assignee(w) ?? ""}`.toLowerCase().includes(search.toLowerCase())));
  const toggle = (id: string) => setSelected(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);

  const assignSelected = () => {
    if (!bulkTech) return;
    const done = selected.filter(id => !moveWorkOrder(id, "Assigned", { by: staffName, ...target(bulkTech) })).length;
    add({ type: done ? "success" : "warning", title: `${done} work order${done === 1 ? "" : "s"} assigned to ${targetLabel(bulkTech)}`, body: done < selected.length ? `${selected.length - done} could not be assigned in their current state.` : undefined });
    setSelected([]); setBulkTech(null); refresh(n => n + 1);
  };
  const exportList = () => {
    downloadCsv("work-orders.csv", [["ID", "Title", "Location", "Category", "Priority", "Status", "Assigned to", "Reported", "Reported by", "Accept by", "Fix by"],
      ...visible.map(w => [w.id, w.title, w.location, w.cat, w.priority, statusLabel(w) + (isOverdue(w) ? " (overdue)" : ""), assignee(w) ?? "Nobody yet", fmtWhen(w.reportedAt), w.reportedBy, fmtWhen(respondDue(w)), fmtWhen(resolveDue(w))])]);
    add({ type: "success", title: `${visible.length} work orders saved as work-orders.csv` });
  };

  return (
    <div>
      <PageHead title="Work orders" sub="Everything that needs fixing, from report to sign-off. Drag a job you are given to Being fixed to accept it."
        actions={<><PlainButton onClick={exportList} className="inline-flex items-center gap-1.5"><Download size={15} strokeWidth={1.75} />Export</PlainButton><MainButton onClick={() => setShowNew(true)} className="inline-flex items-center gap-1.5"><Plus size={16} strokeWidth={2} />New work order</MainButton></>} />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard label="Not started" value={String(all.filter(w => w.status === "Raised" || w.status === "Assigned").length)} sub={`${all.filter(w => w.status === "Raised").length} still need someone`} icon={AlertCircle} accent={PRIMARY} />
        <StatCard label="Being fixed" value={String(all.filter(w => w.status === "Accepted" || w.status === "In progress").length)} sub={`${count("On hold")} on hold, clock stopped`} icon={Activity} accent={ORANGE_INK} />
        <StatCard label="Overdue" value={String(count("Overdue"))} sub={`${all.filter(isLateToRespond).length} not accepted in time`} icon={AlertTriangle} accent={ERROR} />
        <StatCard label="To sign off" value={String(count("To sign off"))} sub="Completed, someone else verifies" icon={CheckCircle2} accent={TEAL_INK} />
      </div>

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="relative w-full sm:w-72">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: SUBTLE }} />
          <input aria-label="Search work orders" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search ID, place or technician"
            className={controlClass} style={{ ...controlStyle(), paddingLeft: 34 }} />
        </div>
        <div className="flex rounded-full border bg-white p-0.5" role="group" aria-label="View" style={{ borderColor: SURFACE.line }}>
          {(["Board", "List"] as const).map(v => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className="h-8 rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-150"
            style={view === v ? { backgroundImage: BRAND_COLOR.gradient, color: "white" } : { color: INK.secondary }}>{v}</button>)}
        </div>
        {view === "List" && <div className="flex gap-2 flex-wrap" role="tablist" aria-label="Show">
          {FILTERS.map(fl => (
            <button key={fl} role="tab" aria-selected={filter === fl} onClick={() => setFilter(fl)}
              className="px-3 text-sm font-medium whitespace-nowrap" style={{ height: 36, borderRadius: 10, border: `1px solid ${filter === fl ? UI.focus : "#CBD5E1"}`,
                backgroundColor: filter === fl ? UI.selectedBg : "white", color: filter === fl ? TEAL_INK : TEXT }}>
              {fl} <span style={{ color: fl === "Overdue" && count(fl) ? ERROR : SUBTLE }}>{count(fl)}</span>
            </button>
          ))}
        </div>}
        {view === "List" && selected.length > 0 && <div className="ml-auto"><BtnP label={`Assign ${selected.length} selected`} onClick={() => setBulkTech(assignable()[0])} /></div>}
      </div>

      {view === "Board" ? <WorkBoard orders={all.filter(w => !search || `${w.id} ${w.title} ${w.location} ${assignee(w) ?? ""}`.toLowerCase().includes(search.toLowerCase()))}
        add={add} staffName={staffName} open={id => nav?.("work-order-detail", id, id)} refresh={() => refresh(n => n + 1)} /> :
      <div className="bg-white overflow-x-auto" style={{ border: `1px solid ${BORDER}`, borderRadius: UI.radius.card }}>
        <table className="w-full">
          <thead>
            <tr style={{ backgroundColor: UI.surface, borderBottom: `1px solid ${BORDER}` }}>
              <th className="pl-4 pr-1 py-3 w-8"><input aria-label="Select all shown" type="checkbox" className="w-4 h-4"
                checked={visible.length > 0 && visible.every(w => selected.includes(w.id))}
                onChange={() => setSelected(visible.every(w => selected.includes(w.id)) ? [] : visible.map(w => w.id))} /></th>
              {["Work order", "Priority", "Status", "Assigned to", "Reported", "Deadline"].map(h => (
                <th key={h} className="px-3 py-3 text-left text-sm font-medium whitespace-nowrap" style={{ color: MUTED }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map(w => (
              <tr key={w.id} className="cursor-pointer hover:bg-slate-50" style={{ borderTop: `1px solid #F1F5F9` }}
                onClick={() => nav?.("work-order-detail", w.id, w.id)}>
                <td className="pl-4 pr-1 py-3" onClick={e => e.stopPropagation()}>
                  <input aria-label={`Select ${w.id}`} type="checkbox" className="w-4 h-4" checked={selected.includes(w.id)} onChange={() => toggle(w.id)} />
                </td>
                <td className="px-3 py-3 min-w-[240px]">
                  <div className="text-sm font-medium" style={{ color: TEXT }}>{w.title}</div>
                  <div className="text-sm" style={{ color: MUTED }}>
                    {w.id} · {w.location}
                    {w.outOfOrder && w.status !== "Closed" && w.status !== "Cancelled" ? <span style={{ color: ERROR }}> · Room out of order</span> : null}
                    {w.guestImpact && isOpen(w) ? <span style={{ color: ORANGE_INK }}> · Guest affected</span> : null}
                  </div>
                </td>
                <td className="px-3 py-3 whitespace-nowrap"><PriBadge p={w.priority} /></td>
                <td className="px-3 py-3"><StatusBadge w={w} /></td>
                <td className="px-3 py-3 text-sm whitespace-nowrap" style={{ color: assignee(w) ? TEXT : WARNING_INK }}>{assignee(w) ?? "Nobody yet"}</td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <div className="text-sm" style={{ color: TEXT }}>{fmtWhen(w.reportedAt)}</div>
                  <div className="text-sm" style={{ color: MUTED }}>{w.reportedBy}</div>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  {isOpen(w) ? <>
                    <div className="text-sm" style={{ color: isOverdue(w) ? ERROR : TEXT }}>{deadline(w).label} {fmtWhen(deadline(w).at)}</div>
                    <div className="text-sm" style={{ color: MUTED }}>{w.status === "On hold" ? "Clock stopped" : `Open ${ageOf(w)}`}</div>
                  </> : <div className="text-sm" style={{ color: MUTED }}>{statusLabel(w)}</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <EmptyState icon={filter === "On hold" ? PauseCircle : Wrench} message={filter === "Overdue" ? "Nothing is overdue." : "No work orders here."} cta="New work order" onCta={() => setShowNew(true)} />}
      </div>}

      {bulkTech !== null && (
        <Dialog title={`Assign ${selected.length} work order${selected.length === 1 ? "" : "s"}`} onClose={() => setBulkTech(null)}
          footer={<><BtnO label="Cancel" onClick={() => setBulkTech(null)} /><BtnP label="Assign" onClick={assignSelected} /></>}>
          <Select id="bulk-tech" label="Person in today, or a team" value={bulkTech} onChange={setBulkTech} options={assignOptions()} />
          <p className="text-sm" style={{ color: MUTED }}>Closed and cancelled orders in the selection are left as they are.</p>
        </Dialog>
      )}
      {showNew && <NewWorkOrderDialog reportedBy={staffName} onClose={() => setShowNew(false)}
        onCreated={w => { setShowNew(false); add({ type: "success", title: `Work order ${w.id} created`, body: w.outOfOrder ? `Room ${w.room} is now out of order.` : w.location }); refresh(n => n + 1); }} />}
    </div>
  );
}

// ── The work board (design guide Screen 3) ─────────────────────────────────────────────────────────
// The same jobs as the list, in four columns. Dropping an assigned job on "Being fixed" accepts it for the person
// dropping it; every other step needs a note, a name or a check, so the drop opens the job with what to do there.
const WO_COLS: { id: WOColumn; title: string; hint: string }[] = [
  { id: "todo", title: "To do", hint: "Nothing waiting" }, { id: "doing", title: "Being fixed", hint: "Nobody is on a job" },
  { id: "check", title: "To sign off", hint: "Nothing to verify" }, { id: "done", title: "Closed", hint: "Nothing closed yet" },
];
const PRI_TONE: Record<WOPriority, Status> = { P1: "vip", P2: "dirty", P3: "checkedIn", P4: "outOfOrder" };
const PRI_BAR: Record<WOPriority, string> = { P1: STATUS.vip.ink, P2: STATUS.dirty.ink, P3: STATUS.checkedIn.ink, P4: STATUS.outOfOrder.ink };
/** Closed jobs shown on the board; the List view has every one. */
const CLOSED_SHOWN = 6;
const initialsOf = (name: string) => name.split(" ").filter(Boolean).map(w => w[0]).join("").slice(0, 2).toUpperCase();

function WorkBoard({ orders, add, staffName, open, refresh }: { orders: WorkOrder[]; add: Add; staffName: string; open: (id: string) => void; refresh: () => void }) {
  useTicker();
  const drop = (id: string, col: string) => {
    const before = workOrder(id) && woColumn(workOrder(id)!);
    const r = woBoardDrop(id, col as WOColumn, staffName);
    if (r === null) { if (before !== col) { add({ type: "success", title: `${id} accepted. It is yours now.` }); refresh(); } return; }
    if (typeof r === "string") { add({ type: "warning", title: r }); return; }
    add({ type: "info", title: r.open }); open(id);
  };
  // Most urgent first: overdue, then priority, then the oldest report.
  const order = (a: WorkOrder, b: WorkOrder) => Number(isOverdue(b)) - Number(isOverdue(a)) || a.priority.localeCompare(b.priority) || a.reportedAt.getTime() - b.reportedAt.getTime();
  return (
    <DragArea onDrop={drop}>
      <BoardGrid tabs={WO_COLS.map(col => ({ id: col.id, title: col.title, count: orders.filter(w => woColumn(w) === col.id).length }))} className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {WO_COLS.map(col => {
          const all = orders.filter(w => woColumn(w) === col.id);
          const jobs = col.id === "done" ? [...all].sort((a, b) => (b.completedAt ?? b.reportedAt).getTime() - (a.completedAt ?? a.reportedAt).getTime()).slice(0, CLOSED_SHOWN) : [...all].sort(order);
          return (
            <BoardColumn key={col.id} id={col.id} title={col.title} tone={col.id} count={all.length} hint={col.hint}>
              {jobs.map(w => {
                const sheet = sheetFor(w), late = isOverdue(w), who = assignee(w);
                const bar = sheet ? { done: w.checklist?.length ?? 0, total: sheet.items.length, label: "Checklist" } : { ...woStage(w), label: statusLabel(w) };
                return (
                  <BoardCard key={w.id} id={w.id} label={`${w.id}, ${w.title}, ${statusLabel(w)}`} drag={col.id !== "done"} urgency={isOpen(w) ? (late ? STATUS.vip.ink : PRI_BAR[w.priority]) : undefined}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="whitespace-nowrap text-[12px] font-semibold" style={{ color: INK.caption, ...NUM }}>{w.id}</span>
                      <StatusPill status={PRI_TONE[w.priority]} label={priorityLabel(w.priority)} />
                    </div>
                    <div className="space-y-1.5">
                      <button type="button" onPointerDown={e => e.stopPropagation()} onClick={() => open(w.id)} className="block text-left text-[16px] font-bold leading-snug hover:underline" style={{ color: INK.primary, fontFamily: display }}>{w.title}</button>
                      <p className="m-0 text-[12px]" style={{ color: INK.secondary }}>
                        {w.location}{w.outOfOrder && isOpen(w) ? " · room out of order" : ""}{w.guestImpact && isOpen(w) ? " · guest affected" : ""}
                      </p>
                      <div className="flex items-center gap-1.5 text-[13px]">
                        {who ? <><Initials text={initialsOf(who)} size={24} /><span className="font-semibold" style={{ color: INK.primary }}>{who}</span></> : <span className="font-semibold" style={{ color: STATUS.dirty.ink }}>Nobody yet</span>}
                      </div>
                      {isOpen(w) && <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]" style={{ color: late ? STATUS.vip.ink : INK.secondary, fontWeight: late ? 600 : 400 }}>
                        <span>{late ? `${isLateToRespond(w) ? "Not accepted in time" : "Overdue"} · ` : ""}{w.status === "On hold" ? "Clock stopped" : `${deadline(w).label} ${fmtWhen(deadline(w).at)}`}</span>
                        {w.status !== "On hold" && <ElapsedBadge strong={late} color={late ? STATUS.vip.ink : INK.caption}
                          text={late ? `-${fmtSpan(now().getTime() - deadline(w).at.getTime())} overdue` : `${fmtSpan(deadline(w).at.getTime() - now().getTime())} left`} />}
                      </div>}
                      {originOfJob(w) && <HandshakeChip origin={originOfJob(w)!} />}
                    </div>
                    <BoardProgress done={bar.done} total={bar.total} tone={col.id} label={bar.label} />
                  </BoardCard>
                );
              })}
              {col.id === "done" && all.length > CLOSED_SHOWN && <p className="col-span-full m-0 px-1 text-center text-[12px]" style={{ color: INK.secondary }}>{all.length - CLOSED_SHOWN} older closed jobs are in the List view.</p>}
            </BoardColumn>
          );
        })}
      </BoardGrid>
    </DragArea>
  );
}

// ── One work order ───────────────────────────────────────────────────────────
// Raised → assigned → accepted → in progress ⇄ on hold → completed → verified by someone else → closed.
// Every button calls moveWorkOrder(), which refuses a move the job's status does not allow and says why.
type DialogKind = null | "assign" | "hold" | "complete" | "verify" | "sendback" | "reopen" | "cancel" | "part" | "follow" | "permit";

export function WorkOrderDetail({ add, nav, id, staffName }: { add: Add; nav?: Nav; id?: string; staffName: string }) {
  const [, refresh] = useState(0);
  const w = workOrder(id ?? "") ?? workOrders().find(isOpen) ?? workOrders()[0];
  const [note, setNote] = useState("");
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [tech, setTech] = useState(w.tech && assignable().includes(w.tech) ? w.tech : w.team ? `team:${w.team}` : assignable()[0]);
  const [holdReason, setHoldReason] = useState(HOLD_REASONS[0]);
  const [text, setText] = useState("");
  const [part, setPart] = useState({ item: "", qty: "1", unit: "", supplier: "", receipt: "" });
  const [lines, setLines] = useState<Line[]>([]);          // items used: stated at completion, confirmed at verification
  const [noneUsed, setNoneUsed] = useState(false);
  const [why, setWhy] = useState("");
  const me = staffName;
  const done = () => { setDialog(null); setText(""); refresh(n => n + 1); };
  const asset = assetOf(w.asset);
  const plan = schedule(w.ppm);
  const partTotal = w.parts.reduce((s, p) => s + p.qty * p.unit, 0);
  // shortcut: one current labour rate re-costs old jobs too; FacilityFlow versions rates by date, do that with the backend.
  const labour = w.labourHours * money().labourRate;
  const ended = w.status === "Closed" || w.status === "Cancelled";

  // One place that runs a move and reports the outcome.
  const go = (to: WOStatus, m: Omit<Move, "by">, ok: string, body?: string) => {
    const refused = to === "Closed" || to === "Cancelled" ? finishWorkOrder(w.id, to, me, m.note ?? "").refused : moveWorkOrder(w.id, to, { by: me, ...m });
    if (refused) { add({ type: "error", title: refused }); return false; }
    add({ type: "success", title: ok, body }); done(); return true;
  };
  const roomNote = w.room && w.outOfOrder ? `Room ${w.room} goes to Housekeeping to be cleaned before it is sold.` : undefined;
  const canAccept = w.tech ? w.tech === me || w.tech === "External vendor" : !!w.team && (teams().find(t => t.name === w.team)?.lead === me || teamOf(me) === w.team);

  // The main button for each status; the rest sit beside it.
  const primary = (() => {
    switch (w.status) {
      case "Raised": return <BtnP label="Assign" onClick={() => setDialog("assign")} />;
      case "Assigned": return canAccept ? <BtnP label="Accept the job" onClick={() => go("Accepted", {}, `${w.id} accepted`, "The response clock has stopped.")} /> : null;
      case "Accepted": return <BtnP label="Start work" onClick={() => go("In progress", {}, `${w.id}: work started`)} />;
      case "In progress": return <BtnP label="Mark as completed" onClick={() => { setLines(takenFor(w.id).map(l => ({ ...l }))); setNoneUsed(false); setDialog("complete"); }} />;
      case "On hold": return <BtnP label="Resume work" onClick={() => go("In progress", {}, `${w.id} resumed`, "The clock is running again.")} />;
      case "Completed": return w.completedBy === me || !canVerify(me) ? null : <BtnP label="Verify the work" onClick={() => { setLines((claimFor(w.id) ?? []).map(l => ({ ...l }))); setWhy(""); setDialog("verify"); }} />;
      case "Verified": return <BtnP label="Close work order" onClick={() => go("Closed", {}, `${w.id} closed`, roomNote ? `Room ${w.room} is on the Housekeeping board to be cleaned.` : `${w.reportedBy} has been told.`)} />;
      default: return null;
    }
  })();
  const waitingNote = w.status === "Assigned" && !canAccept ? `Waiting for ${assignee(w)} to accept.`
    : w.status === "Completed" && w.completedBy === me ? "You completed this job, so someone else must verify it."
    : w.status === "Completed" && !canVerify(me) ? "Waiting for a Maintenance supervisor to verify it and confirm the materials." : null;

  return (
    <div>
      <PageHeader title={`${w.title}`} sub={`${w.id} · ${w.location} · raised ${fmtWhen(w.reportedAt)} by ${w.reportedBy}`}
        actions={<div className="flex flex-wrap items-center gap-2">
          <BtnO label="All work orders" onClick={() => nav?.("work-orders", "Work Orders")} />
          {canMove(w, "Cancelled") && <BtnO label="Cancel order" onClick={() => setDialog("cancel")} />}
          {canMove(w, "Assigned") && w.status !== "Raised" && <BtnO label={w.status === "Verified" ? "Not right, reopen" : "Reassign"} onClick={() => setDialog(w.status === "Verified" ? "reopen" : "assign")} />}
          {canMove(w, "On hold") && <BtnO label="Put on hold" onClick={() => setDialog("hold")} />}
          {w.status === "Completed" && <BtnO label="Not done, send back" onClick={() => setDialog("sendback")} />}
          {primary}
        </div>} />
      {waitingNote && <p role="status" className="-mt-3 mb-5 text-sm" style={{ color: MUTED }}>{waitingNote}</p>}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <Card title="What is wrong">
            <p className="text-sm leading-relaxed" style={{ color: TEXT }}>{w.desc}</p>
            {w.resolution && (
              <div className="mt-4 px-4 py-3" style={{ backgroundColor: "#F0FDF4", borderRadius: UI.radius.control }}>
                <p className="text-sm font-medium" style={{ color: "#166534" }}>What was done</p>
                <p className="text-sm mt-0.5" style={{ color: TEXT }}>{w.resolution}</p>
              </div>
            )}
          </Card>

          {sheetFor(w) && <ChecklistCard w={w} by={me} canRecord={!ended && ["Accepted", "In progress", "On hold"].includes(w.status)}
            onSaved={(failed, refused) => { if (refused) add({ type: "error", title: refused }); else { add({ type: failed ? "warning" : "success", title: "Checklist saved", body: failed ? `${failed} step${failed === 1 ? "" : "s"} failed. Consider raising a follow-up job.` : undefined }); refresh(n => n + 1); } }}
            onFollowUp={() => setDialog("follow")} />}
          <MaterialsCard job={w.id} by={me} add={add} canTake={["Accepted", "In progress", "On hold"].includes(w.status)} onChange={() => refresh(n => n + 1)} />
          <Card title="Parts and labour" sub="Store items appear here once issued at verification; purchases once recorded, or approved when over the limit." actions={!ended && <BtnO label="Record a purchase" icon={Plus} onClick={() => setDialog("part")} />}>
            {w.parts.length ? (
              <table className="w-full mb-3">
                <thead><tr>{["Part", "Qty", "Each", "Total"].map((h, i) => <th key={h} className={`py-2 text-sm font-medium ${i ? "text-right" : "text-left"}`} style={{ color: MUTED }}>{h}</th>)}</tr></thead>
                <tbody>{w.parts.map((p, i) => (
                  <tr key={i} style={{ borderTop: `1px solid #F1F5F9` }}>
                    <td className="py-2.5 text-sm" style={{ color: TEXT }}>{p.item}<span className="block text-xs" style={{ color: SUBTLE }}>{p.ref}</span></td>
                    <td className="py-2.5 text-sm text-right" style={{ color: TEXT }}>{p.qty}</td>
                    <td className="py-2.5 text-sm text-right whitespace-nowrap" style={{ color: MUTED }}>₦{p.unit.toLocaleString()}</td>
                    <td className="py-2.5 text-sm text-right whitespace-nowrap" style={{ color: TEXT }}>₦{(p.qty * p.unit).toLocaleString()}</td>
                  </tr>))}</tbody>
              </table>
            ) : <p className="text-sm mb-3" style={{ color: MUTED }}>No parts used yet.</p>}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3" style={{ borderTop: `1px solid ${BORDER}` }}>
              <label className="flex items-center gap-2 text-sm" style={{ color: MUTED }}>Labour hours
                <input aria-label="Labour hours" type="number" step="0.5" min="0" disabled={ended} value={w.labourHours}
                  onChange={e => { updateWorkOrder(w.id, { labourHours: Math.max(0, Number(e.target.value) || 0) }); refresh(n => n + 1); }}
                  className="w-20 px-2 text-sm outline-none" style={{ ...controlStyle(), height: 36 }} />
              </label>
              <span className="text-sm" style={{ color: MUTED }}>Labour at ₦{money().labourRate.toLocaleString()} an hour: <span style={{ color: TEXT }}>₦{labour.toLocaleString()}</span></span>
              <span className="ml-auto text-sm font-semibold" style={{ color: TEXT }}>Total ₦{(partTotal + labour).toLocaleString()}</span>
            </div>
          </Card>

          <Card title="History">
            <ol className="space-y-4">
              {w.timeline.map((t, i) => (
                <li key={i} className="flex gap-3">
                  <span className="w-2 h-2 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: i === w.timeline.length - 1 ? UI.focus : "#CBD5E1" }} />
                  <div>
                    <p className="text-sm" style={{ color: TEXT }}><span className="font-medium">{t.event}</span> <span style={{ color: MUTED }}>· {t.by} · {fmtWhen(t.at)}</span></p>
                    <p className="text-sm" style={{ color: MUTED }}>{t.note}</p>
                  </div>
                </li>
              ))}
            </ol>
            {!ended && (
              <div className="mt-5 pt-4 flex gap-3 items-end" style={{ borderTop: `1px solid ${BORDER}` }}>
                <div className="flex-1"><Field label="Add an update" htmlFor="wo-note">
                  <input id="wo-note" value={note} onChange={e => setNote(e.target.value)} placeholder="For example: waiting for parts from stores" className={controlClass} style={controlStyle()} />
                </Field></div>
                <BtnP label="Post update" onClick={() => { if (!note.trim()) return; updateWorkOrder(w.id, {}, { event: "Update", by: me, note: note.trim() }); setNote(""); refresh(n => n + 1); }} />
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5 xl:sticky xl:top-4">
          <Card title="Details">
            <Row label="Status" value={<StatusBadge w={w} />} />
            <Row label="Priority" value={<PriBadge p={w.priority} />} />
            <Row label="Category" value={w.cat} />
            <Row label="Assigned to" value={assignee(w) ?? "Nobody yet"} />
            <Row label="Accept by" value={w.acceptedAt ? `Accepted ${fmtWhen(w.acceptedAt)}` : <span style={{ color: isLateToRespond(w) ? ERROR : TEXT }}>{fmtWhen(respondDue(w))}</span>} />
            <Row label="Fix by" value={w.completedBy ? `Completed by ${w.completedBy}` : <span style={{ color: isOverdue(w) && !isLateToRespond(w) ? ERROR : TEXT }}>{fmtWhen(resolveDue(w))}</span>} />
            <Row label="Deadlines from" value={slaRule(w.rule) ? `Rule: ${describeRule(slaRule(w.rule)!)}${slaRule(w.rule)!.removed ? " (since removed)" : ""}` : `${w.priority} targets`} />
            {(w.heldMs > 0 || w.heldSince) && <Row label="Time on hold" value={`${Math.round((w.heldMs + (w.heldSince ? now().getTime() - w.heldSince.getTime() : 0)) / 60000)} min, added to both deadlines`} />}
            {w.verifiedBy && <Row label="Verified by" value={w.verifiedBy} />}
            <Row label="Open for" value={isOpen(w) ? ageOf(w) : "No longer open"} />
            {w.room && <Row label="Room now" value={roomState(w.room) === "Out of order" ? <span style={{ color: ERROR }}>Out of order</span> : roomState(w.room)} />}
            <label className="flex items-center gap-2.5 text-sm pt-3" style={{ color: TEXT }}>
              <input type="checkbox" className="w-4 h-4" disabled={ended} checked={w.guestImpact}
                onChange={e => { updateWorkOrder(w.id, { guestImpact: e.target.checked }, { event: e.target.checked ? "Marked as affecting a guest" : "No longer affecting a guest", by: me, note: "" }); refresh(n => n + 1); }} />
              A guest is affected
            </label>
          </Card>
          {asset && (
            <Card title="Equipment">
              <Row label="Asset" value={`${asset.id} · ${asset.name}`} />
              <Row label="Location" value={asset.location} />
              {plan && <Row label="Planned work" value={`${plan.name}, ${everyLabel(plan).toLowerCase()}`} />}
              {w.dueAt && <Row label="Due" value={fmtDate(parseDay(w.dueAt))} />}
            </Card>
          )}
          <Card title="Permits to work" sub="Hot work, an isolation or work at height needs one, issued by someone else, before work starts.">
            {permitsFor(w.id).map(p => <Row key={p.id} label={`${p.id}, ${PERMIT_TYPES[p.type].toLowerCase()}`} value={isExpired(p) ? "Past its end time" : p.status} />)}
            {!ended && <div className="mt-2"><BtnO label="Request a permit" onClick={() => setDialog("permit")} /></div>}
          </Card>
          <Card title="Stop it happening again" sub="Raise a follow-up check for the same place.">
            <BtnO label="Raise a follow-up" onClick={() => setDialog("follow")} />
          </Card>
        </div>
      </div>

      {(dialog === "assign" || dialog === "reopen") && (
        <Dialog title={dialog === "reopen" ? "Reopen work order" : assignee(w) ? "Reassign" : "Assign"} onClose={() => setDialog(null)}
          sub={dialog === "reopen" ? "It goes back to the technician, who must accept it again." : `${priorityLabel(w.priority)}: someone must accept it by ${fmtWhen(respondDue(w))}.`}
          footer={<><BtnO label="Cancel" onClick={() => setDialog(null)} /><BtnP label={dialog === "reopen" ? "Reopen" : "Assign"} onClick={() => go("Assigned", { ...target(tech), note: text }, `${w.id} ${dialog === "reopen" ? "reopened" : "assigned"} to ${targetLabel(tech)}`)} /></>}>
          <Select id="as-tech" label="Person in today, or a team" value={tech} onChange={setTech} options={assignOptions()} />
          <p className="text-sm" style={{ color: MUTED }}>Someone missing? They are not marked present on today's roster.</p>
          {dialog === "reopen" && <Field label="What is still wrong" htmlFor="wo-why" required><input id="wo-why" value={text} onChange={e => setText(e.target.value)} className={controlClass} style={controlStyle(!text.trim())} /></Field>}
        </Dialog>
      )}
      {dialog === "hold" && (
        <Dialog title="Put on hold" sub="The clock stops while the job waits. The time held is added to both deadlines." onClose={() => setDialog(null)}
          footer={<><BtnO label="Cancel" onClick={() => setDialog(null)} /><BtnP label="Put on hold" onClick={() => go("On hold", { holdReason, note: text }, `${w.id} on hold`, holdReason)} /></>}>
          <Select id="wo-hold" label="Waiting for" value={holdReason} onChange={setHoldReason} options={HOLD_REASONS} />
          <Field label="Details" htmlFor="wo-hold-note" hint="For example the part and when it is expected."><input id="wo-hold-note" value={text} onChange={e => setText(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
        </Dialog>
      )}
      {(dialog === "complete" || dialog === "sendback" || dialog === "cancel") && (
        <Dialog title={dialog === "complete" ? "Mark as completed" : dialog === "sendback" ? "Send back to the technician" : "Cancel work order"} danger={dialog === "cancel"} onClose={() => setDialog(null)}
          sub={dialog === "complete" ? "Say what was done. Someone else verifies it before the order closes." : dialog === "cancel" ? roomNote : "Say what is still wrong. It goes back to work in progress."}
          footer={<><BtnO label="Back" onClick={() => setDialog(null)} /><BtnP label={dialog === "complete" ? "Mark as completed" : dialog === "sendback" ? "Send back" : "Cancel work order"} onClick={() => {
            if (dialog === "complete") {
              // Taken from the store but nothing listed: ask before it all goes back on the shelf.
              if (!lines.length && takenFor(w.id).length && !noneUsed) { add({ type: "warning", title: "You took items from the store for this job", body: "List what you used, or tick that none of it was used so it goes back to the store." }); return; }
              go("Completed", { note: text, used: lines }, `${w.id} completed`, lines.length ? "Its materials wait for the verifier to confirm them." : "It now waits for someone else to verify it.");
            }
            else if (dialog === "sendback") go("In progress", { note: text }, `${w.id} sent back`, `${w.tech} has been told.`);
            else go("Cancelled", { note: text }, `${w.id} cancelled`, roomNote ? `Room ${w.room} is on the Housekeeping board to be cleaned.` : undefined);
          }} /></>}>
          <Field label={dialog === "complete" ? "What was done" : dialog === "sendback" ? "What is still wrong" : "Why cancel it"} htmlFor="wo-text" required error={!text.trim() ? "Needed before the order moves on." : undefined}>
            <textarea id="wo-text" rows={3} value={text} onChange={e => setText(e.target.value)} className="w-full px-3.5 py-2.5 text-sm outline-none resize-none"
              style={{ border: `1px solid ${text.trim() ? "#CBD5E1" : ERROR}`, borderRadius: UI.radius.control, color: TEXT }} />
          </Field>
          {dialog === "complete" && <div>
            <p className="mb-2 text-sm font-medium" style={{ color: TEXT }}>What you used from the maintenance store</p>
            <p className="mb-2 text-sm" style={{ color: MUTED }}>Anything taken and not listed goes back on the shelf. The verifier confirms this list before it leaves the store.</p>
            <LinesEditor lines={lines} setLines={setLines} prefix="cu" />
            {!lines.length && takenFor(w.id).length > 0 && <label className="mt-3 flex items-start gap-2 text-sm" style={{ color: WARNING_INK }}>
              <input type="checkbox" checked={noneUsed} onChange={e => setNoneUsed(e.target.checked)} className="mt-0.5" />
              You took {takenFor(w.id).map(l => `${l.qty} × ${itemOf(l.sku)?.name}`).join(", ")} for this job. None of it was used: it all goes back to the store.</label>}
          </div>}
        </Dialog>
      )}
      {dialog === "verify" && (
        <Dialog title="Verify the work" sub="Check the job, then confirm the materials used. They leave the maintenance store and go on this job's cost when you verify." wide onClose={() => setDialog(null)}
          footer={<><BtnO label="Back" onClick={() => setDialog(null)} /><BtnP label={lines.length ? "Verify and issue the materials" : "Verify the work"} onClick={() => go("Verified", { confirmed: lines, materialsReason: why }, `${w.id} verified`, lines.length ? "The materials are issued from the store onto the job." : "It can be closed now.")} /></>}>
          <p className="text-sm" style={{ color: TEXT }}>{w.completedBy} said: {w.resolution}</p>
          <p className="text-sm font-medium" style={{ color: TEXT }}>Materials used{claimFor(w.id)?.length ? "" : ": none claimed"}</p>
          <LinesEditor lines={lines} setLines={setLines} prefix="vf" />
          <Field label="Why you changed the list" htmlFor="vf-why" hint="Needed only if your list differs from what was claimed."><input id="vf-why" value={why} onChange={e => setWhy(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
        </Dialog>
      )}
      {dialog === "part" && (
        <Dialog title="Record a purchase" sub={`Bought outside the store for this job. Up to ₦${money().supervisorLimit.toLocaleString()} it goes straight onto the job's cost; above that it waits for approval.`} onClose={() => setDialog(null)}
          footer={<><BtnO label="Cancel" onClick={() => setDialog(null)} /><BtnP label="Record purchase" onClick={() => {
            const r = recordPurchase(w.id, { item: part.item, qty: Number(part.qty), unit: Number(part.unit), supplier: part.supplier, receipt: part.receipt }, me);
            if (r !== "Added" && r !== "Waiting for approval") { add({ type: "error", title: r }); return; }
            add({ type: r === "Added" ? "success" : "info", title: r === "Added" ? "Purchase added to the job" : "Purchase sent for approval", body: r === "Added" ? undefined : "It lands on the job's cost once someone else approves it." });
            setPart({ item: "", qty: "1", unit: "", supplier: "", receipt: "" }); done();
          }} /></>}>
          <Field label="What was bought" htmlFor="pt-item" required><input id="pt-item" value={part.item} onChange={e => setPart(p => ({ ...p, item: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="How many" htmlFor="pt-qty"><input id="pt-qty" type="number" min="1" value={part.qty} onChange={e => setPart(p => ({ ...p, qty: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
            <Field label="Each (₦)" htmlFor="pt-unit"><input id="pt-unit" type="number" min="0" value={part.unit} onChange={e => setPart(p => ({ ...p, unit: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Supplier" htmlFor="pt-supplier" required><input id="pt-supplier" value={part.supplier} onChange={e => setPart(p => ({ ...p, supplier: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
            <Field label="Receipt number" htmlFor="pt-receipt"><input id="pt-receipt" value={part.receipt} onChange={e => setPart(p => ({ ...p, receipt: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
          </div>
        </Dialog>
      )}
      {dialog === "permit" && <RequestPermitDialog by={me} woId={w.id} onClose={() => setDialog(null)}
        onDone={p => { add({ type: "success", title: `${p.id} requested`, body: "The supervisor has been told. Do not start until it is issued." }); done(); }}
        onError={t => add({ type: "error", title: t })} />}
      {dialog === "follow" && (
        <NewWorkOrderDialog reportedBy={me} onClose={() => setDialog(null)}
          onCreated={f => { add({ type: "success", title: `Follow-up ${f.id} raised` }); setDialog(null); nav?.("work-order-detail", f.id, f.id); }} />
      )}
    </div>
  );
}


// A planned job's checklist. The whole sheet saves at once; critical steps must be recorded before the job can be completed.
function ChecklistCard({ w, by, canRecord, onSaved, onFollowUp }: { w: WorkOrder; by: string; canRecord: boolean; onSaved: (failed: number, refused: string | null) => void; onFollowUp: () => void }) {
  const sheet = sheetFor(w)!;
  const [rows, setRows] = useState<Record<string, Omit<CheckResult, "by">>>(() => Object.fromEntries((w.checklist ?? []).map(r => [r.item, r])));
  const set = (item: string, p: Partial<Omit<CheckResult, "by">>) => setRows(r => ({ ...r, [item]: { ...(r[item] ?? { item, result: "Pass" as const }), ...p } }));
  const done = sheet.items.filter(i => w.checklist?.some(r => r.item === i.id)).length;
  const failedCrit = sheet.items.filter(i => i.critical && w.checklist?.some(r => r.item === i.id && r.result === "Fail"));
  const RESULT_C = { Pass: "#166534", Fail: "#991B1B", "N/A": MUTED } as const;
  return (
    <Card title={`Checklist: ${sheet.name}`} sub={`${done} of ${sheet.items.length} recorded.${canRecord ? " Steps marked critical must be recorded before the job is completed." : ""}`}
      footer={canRecord ? <BtnP label="Save checklist" onClick={() => { const r = recordChecklist(w, Object.values(rows), by); onSaved(r.failed, r.refused); }} /> : undefined}>
      {failedCrit.length > 0 && <div className="mb-3 p-3 text-sm flex items-center justify-between gap-3" style={{ backgroundColor: "#FEF2F2", borderRadius: 10, color: "#991B1B" }}>
        <span>A critical step failed: {failedCrit.map(i => i.task).join("; ")}.</span>{canRecord || !["Cancelled"].includes(w.status) ? <BtnO label="Raise a follow-up" onClick={onFollowUp} /> : null}</div>}
      {sheet.items.map((i, n) => {
        const r = rows[i.id];
        return (
          <div key={i.id} className="py-3" style={{ borderTop: `1px solid ${BORDER}` }}>
            <div className="text-sm font-semibold" style={{ color: TEXT }}>{n + 1}. {i.task}{i.critical ? <span className="ml-2"><Badge label="Critical" colors={{ bg: "#FEE2E2", text: "#991B1B" }} /></span> : null}</div>
            {i.expected && <div className="text-sm" style={{ color: MUTED }}>Expect {i.expected}</div>}
            {canRecord ? (
              <div className="flex flex-wrap items-end gap-2 mt-2">
                <div role="group" aria-label={`Result for step ${n + 1}`} className="flex gap-1.5">
                  {(["Pass", "Fail", "N/A"] as const).map(v => (
                    <button key={v} type="button" aria-pressed={r?.result === v} onClick={() => set(i.id, { result: v })} className="px-3 text-sm font-medium"
                      style={{ height: 36, borderRadius: 10, border: `1px solid ${r?.result === v ? UI.focus : "#CBD5E1"}`, backgroundColor: r?.result === v ? UI.selectedBg : "white", color: r?.result === v ? TEAL_INK : TEXT }}>{v}</button>))}
                </div>
                {i.reading && <input aria-label={`Reading for step ${n + 1}`} placeholder="Reading" value={r?.value ?? ""} onChange={e => set(i.id, { value: e.target.value })} className={controlClass} style={{ ...controlStyle(), width: 140 }} />}
                <input aria-label={`Note for step ${n + 1}`} placeholder="Note" value={r?.note ?? ""} onChange={e => set(i.id, { note: e.target.value })} className={controlClass} style={{ ...controlStyle(), flex: 1, minWidth: 160 }} />
              </div>
            ) : (() => { const x = w.checklist?.find(c => c.item === i.id); return (
              <div className="text-sm mt-1" style={{ color: x ? RESULT_C[x.result] : MUTED }}>{x ? `${x.result}${x.value ? `: ${x.value}` : ""}${x.note ? `. ${x.note}` : ""} (${x.by})` : "Not recorded"}</div>); })()}
          </div>
        );
      })}
    </Card>
  );
}

// Maintenance: the work order list and one work order, read from mock/maintenance.ts.
import React, { useState } from "react";
import { Plus, Download, Wrench, ClipboardCheck, FileText, History, Cog, ShieldCheck, Repeat } from "lucide-react";
import type { Toast } from "./constants";
import { display, fmtDate } from "./constants";
import { PageHeader } from "./UIKit";
import { UI, Field, Dialog, controlClass, controlStyle, downloadCsv, DragArea } from "./ui";
import { DataTable, DetailCard, Facts, FilterBar } from "./suite/layouts";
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
import { Figure, MainButton, PageHead, PlainButton } from "./suite/kit";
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

/** How each work order status and priority reads as a pill. Red is reserved for overdue and P1. */
export const WO_STATUS_TONE: Record<WOStatus | "Overdue", Status> = {
  Raised: "group", Assigned: "checkedIn", Accepted: "checkedIn", "In progress": "dirty", "On hold": "inspect",
  Completed: "inspect", Verified: "ready", Closed: "ready", Cancelled: "outOfOrder", Overdue: "vip",
};
export const WO_PRI_TONE: Record<WOPriority, Status> = { P1: "vip", P2: "dirty", P3: "checkedIn", P4: "outOfOrder" };
/** The same tones as background and text colours, for screens not yet on StatusPill (Maintenance home, Dashboard). */
const colours = (t: Status) => ({ bg: STATUS[t].pill, text: STATUS[t].ink });
export const WO_STATUS_C = Object.fromEntries(Object.entries(WO_STATUS_TONE).map(([k, t]) => [k, colours(t)])) as Record<WOStatus | "Overdue", { bg: string; text: string }>;
export const WO_PRI_C = Object.fromEntries(Object.entries(WO_PRI_TONE).map(([k, t]) => [k, colours(t)])) as Record<WOPriority, { bg: string; text: string }>;
const statusLabel = (w: WorkOrder) => w.status === "Completed" ? "Ready to verify" : w.status === "Verified" ? "Verified, ready to close"
  : w.status === "On hold" ? `On hold: ${(w.holdReason ?? "").replace("Waiting for ", "")}` : w.status;
const StatusBadge = ({ w }: { w: WorkOrder }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
    <StatusPill status={WO_STATUS_TONE[w.status]} label={statusLabel(w)} />
    {isOverdue(w) && <StatusPill status="vip" label={isLateToRespond(w) ? "Not accepted in time" : "Overdue"} />}
  </span>
);
const PriBadge = ({ p }: { p: WOPriority }) => <StatusPill status={WO_PRI_TONE[p]} label={priorityLabel(p)} />;
/** A Detail-layout card with an optional line under the title and a footer, for the work order page. */
const Section = ({ title, sub, icon, actions, footer, children }: { title: string; sub?: string; icon?: React.ReactNode; actions?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode }) => (
  <DetailCard title={title} icon={icon} actions={actions}>
    {sub && <p className="-mt-1 mb-3 text-[12px]" style={{ color: INK.caption }}>{sub}</p>}
    {children}
    {footer && <div className="mt-4 flex flex-wrap justify-end gap-2 border-t pt-4" style={{ borderColor: SURFACE.line }}>{footer}</div>}
  </DetailCard>
);
const Sub = ({ children, tone }: { children: React.ReactNode; tone?: string }) => <div className="text-[12px]" style={{ color: tone ?? INK.caption }}>{children}</div>;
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
      footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={save}>Create work order</MainButton></>}>
      <Field label="What is wrong" htmlFor="wo-title" required error={tried && !f.title.trim() ? "Write a short title, for example \"Tap dripping\"." : undefined}>
        <input id="wo-title" value={f.title} onChange={e => set("title")(e.target.value)} className={controlClass} style={controlStyle(tried && !f.title.trim())} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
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
      <div className="grid gap-4 sm:grid-cols-2">
        <Select id="wo-cat" label="Category" value={f.cat} onChange={set("cat")} options={WO_CATEGORIES} />
        <Select id="wo-pri" label="Priority" value={f.priority} onChange={set("priority")} options={(Object.keys(PRIORITIES) as WOPriority[]).map(p => [p, priorityLabel(p)] as [string, string])} />
      </div>
      <div className="space-y-2">
        {f.where === "Room" && (
          <label className="flex items-center gap-2.5 text-sm" style={{ color: INK.primary }}>
            <input type="checkbox" checked={f.outOfOrder} onChange={e => set("outOfOrder")(e.target.checked)} className="w-4 h-4" />
            Take the room out of order until it is fixed
          </label>
        )}
        <label className="flex items-center gap-2.5 text-sm" style={{ color: INK.primary }}>
          <input type="checkbox" checked={f.guestImpact} onChange={e => set("guestImpact")(e.target.checked)} className="w-4 h-4" />
          A guest is affected
        </label>
      </div>
      <Field label="Details" htmlFor="wo-desc" hint="What is broken, since when, and anything unsafe.">
        <textarea id="wo-desc" rows={3} value={f.desc} onChange={e => set("desc")(e.target.value)} className={`${controlClass} h-auto resize-none py-2.5`} style={controlStyle()} />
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

      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Figure label="Not started" value={String(all.filter(w => w.status === "Raised" || w.status === "Assigned").length)} tone={all.some(w => w.status === "Raised") ? "dirty" : "ready"} note={`${all.filter(w => w.status === "Raised").length} still need someone`} />
        <Figure label="Being fixed" value={String(all.filter(w => w.status === "Accepted" || w.status === "In progress").length)} tone="checkedIn" note={`${count("On hold")} on hold, clock stopped`} />
        <Figure label="Overdue" value={String(count("Overdue"))} tone={count("Overdue") ? "vip" : "ready"} note={`${all.filter(isLateToRespond).length} not accepted in time`} />
        <Figure label="To sign off" value={String(count("To sign off"))} tone="inspect" note="Someone else verifies" />
      </div>

      <FilterBar query={search} onQuery={setSearch} placeholder="Search ID, place or technician"
        chips={view === "List" ? FILTERS.map(fl => ({ id: fl, label: fl, count: count(fl) })) : undefined} chip={filter} onChip={setFilter}>
        <div className="flex rounded-full border bg-white p-0.5" role="group" aria-label="View" style={{ borderColor: SURFACE.line }}>
          {(["Board", "List"] as const).map(v => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className="h-8 rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-150"
            style={view === v ? { backgroundImage: BRAND_COLOR.gradient, color: "white" } : { color: INK.secondary }}>{v}</button>)}
        </div>
        {view === "List" && selected.length > 0 && <MainButton className="ml-auto" onClick={() => setBulkTech(assignable()[0])}>Assign {selected.length} selected</MainButton>}
      </FilterBar>

      {view === "Board" ? <WorkBoard orders={all.filter(w => !search || `${w.id} ${w.title} ${w.location} ${assignee(w) ?? ""}`.toLowerCase().includes(search.toLowerCase()))}
        add={add} staffName={staffName} open={id => nav?.("work-order-detail", id, id)} refresh={() => refresh(n => n + 1)} /> : <>
        {visible.length > 0 && <label className="mb-2 hidden items-center gap-2 text-[13px] sm:inline-flex" style={{ color: INK.secondary }}>
          <input type="checkbox" className="h-4 w-4" checked={visible.every(w => selected.includes(w.id))}
            onChange={() => setSelected(visible.every(w => selected.includes(w.id)) ? [] : visible.map(w => w.id))} />Select all shown</label>}
        <DataTable rows={visible} rowKey={w => w.id} rowLabel={w => `Open ${w.id}, ${w.title}`} onRow={w => nav?.("work-order-detail", w.id, w.id)}
          empty={{ title: filter === "Overdue" ? "Nothing is overdue" : "No work orders here", body: "Try another chip, or clear the search.", action: <MainButton onClick={() => setShowNew(true)}><Plus size={15} />New work order</MainButton> }}
          columns={[
            // Bulk assigning is desk work, so the tick box is left off the phone cards (a tick box cannot sit inside a tappable card).
            { label: "Select", width: "64px", phoneHide: true, cell: w => <span onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
              <input aria-label={`Select ${w.id}`} type="checkbox" className="h-4 w-4" checked={selected.includes(w.id)} onChange={() => toggle(w.id)} /></span> },
            { label: "Work order", cell: w => <><span className="block font-semibold" style={{ color: INK.primary }}>{w.title}</span>
              <Sub>{w.id} · {w.location}
                {w.outOfOrder && w.status !== "Closed" && w.status !== "Cancelled" ? <span style={{ color: STATUS.vip.ink }}> · Room out of order</span> : null}
                {w.guestImpact && isOpen(w) ? <span style={{ color: STATUS.dirty.ink }}> · Guest affected</span> : null}</Sub></> },
            { label: "Priority", cell: w => <PriBadge p={w.priority} /> },
            { label: "Status", cell: w => <StatusBadge w={w} /> },
            { label: "Assigned to", cell: w => <span className="whitespace-nowrap" style={{ color: assignee(w) ? INK.primary : STATUS.dirty.ink }}>{assignee(w) ?? "Nobody yet"}</span> },
            { label: "Reported", phoneHide: true, cell: w => <><span className="whitespace-nowrap" style={NUM}>{fmtWhen(w.reportedAt)}</span><Sub>{w.reportedBy}</Sub></> },
            { label: "Deadline", cell: w => isOpen(w) ? <>
              <span className="whitespace-nowrap" style={{ color: isOverdue(w) ? STATUS.vip.ink : INK.primary, ...NUM }}>{deadline(w).label} {fmtWhen(deadline(w).at)}</span>
              <Sub>{w.status === "On hold" ? "Clock stopped" : `Open ${ageOf(w)}`}</Sub>
            </> : <Sub>{statusLabel(w)}</Sub> },
          ]} />
      </>}

      {bulkTech !== null && (
        <Dialog title={`Assign ${selected.length} work order${selected.length === 1 ? "" : "s"}`} onClose={() => setBulkTech(null)}
          footer={<><PlainButton onClick={() => setBulkTech(null)}>Cancel</PlainButton><MainButton onClick={assignSelected}>Assign</MainButton></>}>
          <Select id="bulk-tech" label="Person in today, or a team" value={bulkTech} onChange={setBulkTech} options={assignOptions()} />
          <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Closed and cancelled orders in the selection are left as they are.</p>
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
      case "Raised": return <MainButton onClick={() => setDialog("assign")}>Assign</MainButton>;
      case "Assigned": return canAccept ? <MainButton onClick={() => go("Accepted", {}, `${w.id} accepted`, "The response clock has stopped.")}>Accept the job</MainButton> : null;
      case "Accepted": return <MainButton onClick={() => go("In progress", {}, `${w.id}: work started`)}>Start work</MainButton>;
      case "In progress": return <MainButton onClick={() => { setLines(takenFor(w.id).map(l => ({ ...l }))); setNoneUsed(false); setDialog("complete"); }}>Mark as completed</MainButton>;
      case "On hold": return <MainButton onClick={() => go("In progress", {}, `${w.id} resumed`, "The clock is running again.")}>Resume work</MainButton>;
      case "Completed": return w.completedBy === me || !canVerify(me) ? null : <MainButton onClick={() => { setLines((claimFor(w.id) ?? []).map(l => ({ ...l }))); setWhy(""); setDialog("verify"); }}>Verify the work</MainButton>;
      case "Verified": return <MainButton onClick={() => go("Closed", {}, `${w.id} closed`, roomNote ? `Room ${w.room} is on the Housekeeping board to be cleaned.` : `${w.reportedBy} has been told.`)}>Close work order</MainButton>;
      default: return null;
    }
  })();
  const waitingNote = w.status === "Assigned" && !canAccept ? `Waiting for ${assignee(w)} to accept.`
    : w.status === "Completed" && w.completedBy === me ? "You completed this job, so someone else must verify it."
    : w.status === "Completed" && !canVerify(me) ? "Waiting for a Maintenance supervisor or a manager to verify it and confirm the materials." : null;

  return (
    <div>
      <PageHeader title={`${w.title}`} sub={`${w.id} · ${w.location} · raised ${fmtWhen(w.reportedAt)} by ${w.reportedBy}`}
        actions={<div className="flex flex-wrap items-center gap-2">
          <PlainButton onClick={() => nav?.("work-orders", "Work Orders")}>All work orders</PlainButton>
          {canMove(w, "Cancelled") && <PlainButton onClick={() => setDialog("cancel")}>Cancel order</PlainButton>}
          {canMove(w, "Assigned") && w.status !== "Raised" && <PlainButton onClick={() => setDialog(w.status === "Verified" ? "reopen" : "assign")}>{w.status === "Verified" ? "Not right, reopen" : "Reassign"}</PlainButton>}
          {canMove(w, "On hold") && <PlainButton onClick={() => setDialog("hold")}>Put on hold</PlainButton>}
          {w.status === "Completed" && <PlainButton onClick={() => setDialog("sendback")}>Not done, send back</PlainButton>}
          {primary}
        </div>} />
      {waitingNote && <p role="status" className="-mt-3 mb-5 text-[13px]" style={{ color: INK.secondary }}>{waitingNote}</p>}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <Section title="What is wrong" icon={<FileText size={16} />}>
            <p className="m-0 text-[14px] leading-relaxed" style={{ color: INK.primary }}>{w.desc}</p>
            {originOfJob(w) && <div className="mt-3"><HandshakeChip origin={originOfJob(w)!} /></div>}
            {w.resolution && (
              <div className="mt-4 rounded-xl px-4 py-3" style={{ backgroundColor: STATUS.ready.pill }}>
                <p className="m-0 text-[13px] font-semibold" style={{ color: STATUS.ready.ink }}>What was done</p>
                <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.primary }}>{w.resolution}</p>
              </div>
            )}
          </Section>

          {sheetFor(w) && <ChecklistCard w={w} by={me} canRecord={!ended && ["Accepted", "In progress", "On hold"].includes(w.status)}
            onSaved={(failed, refused) => { if (refused) add({ type: "error", title: refused }); else { add({ type: failed ? "warning" : "success", title: "Checklist saved", body: failed ? `${failed} step${failed === 1 ? "" : "s"} failed. Consider raising a follow-up job.` : undefined }); refresh(n => n + 1); } }}
            onFollowUp={() => setDialog("follow")} />}
          <MaterialsCard job={w.id} by={me} add={add} canTake={["Accepted", "In progress", "On hold"].includes(w.status)} onChange={() => refresh(n => n + 1)} />
          <Section title="Parts and labour" icon={<Wrench size={16} />} sub="Store items appear here once issued at verification; purchases once recorded, or approved when over the limit." actions={!ended && <PlainButton onClick={() => setDialog("part")}><Plus size={15} />Record a purchase</PlainButton>}>
            {w.parts.length ? (
              <ul className="m-0 mb-3 list-none p-0">{w.parts.map((p, i) => (
                <li key={i} className="flex items-start justify-between gap-3 border-t py-2.5 text-[13px] first:border-t-0" style={{ borderColor: SURFACE.line }}>
                  <span className="min-w-0" style={{ color: INK.primary }}>{p.item}<Sub>{p.ref}</Sub></span>
                  <span className="whitespace-nowrap text-right" style={NUM}><span style={{ color: INK.secondary }}>{p.qty} × ₦{p.unit.toLocaleString()}</span>
                    <span className="block font-semibold" style={{ color: INK.primary }}>₦{(p.qty * p.unit).toLocaleString()}</span></span>
                </li>))}</ul>
            ) : <p className="m-0 mb-3 text-[13px]" style={{ color: INK.secondary }}>No parts used yet.</p>}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-3" style={{ borderColor: SURFACE.line }}>
              <label className="flex items-center gap-2 text-[13px]" style={{ color: INK.secondary }}>Labour hours
                <input aria-label="Labour hours" type="number" step="0.5" min="0" disabled={ended} value={w.labourHours}
                  onChange={e => { updateWorkOrder(w.id, { labourHours: Math.max(0, Number(e.target.value) || 0) }); refresh(n => n + 1); }}
                  className="w-20 px-2 text-sm outline-none" style={{ ...controlStyle(), height: 36 }} />
              </label>
              <span className="text-[13px]" style={{ color: INK.secondary, ...NUM }}>Labour at ₦{money().labourRate.toLocaleString()} an hour: <span style={{ color: INK.primary }}>₦{labour.toLocaleString()}</span></span>
              <span className="ml-auto text-[14px] font-semibold" style={{ color: INK.primary, ...NUM }}>Total ₦{(partTotal + labour).toLocaleString()}</span>
            </div>
          </Section>

          <Section title="History" icon={<History size={16} />}>
            <ol className="m-0 list-none space-y-4 p-0">
              {w.timeline.map((t, i) => (
                <li key={i} className="flex gap-3">
                  <span aria-hidden="true" className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: i === w.timeline.length - 1 ? BRAND_COLOR.solid : SURFACE.line }} />
                  <div className="min-w-0">
                    <p className="m-0 text-[13px]" style={{ color: INK.primary }}><span className="font-semibold">{t.event}</span> <span style={{ color: INK.caption }}>· {t.by} · {fmtWhen(t.at)}</span></p>
                    {t.note && <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{t.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
            {!ended && (
              <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end" style={{ borderColor: SURFACE.line }}>
                <div className="flex-1"><Field label="Add an update" htmlFor="wo-note">
                  <input id="wo-note" value={note} onChange={e => setNote(e.target.value)} placeholder="For example: waiting for parts from stores" className={controlClass} style={controlStyle()} />
                </Field></div>
                <MainButton onClick={() => { if (!note.trim()) return; updateWorkOrder(w.id, {}, { event: "Update", by: me, note: note.trim() }); setNote(""); refresh(n => n + 1); }}>Post update</MainButton>
              </div>
            )}
          </Section>
        </div>

        <div className="space-y-5 xl:sticky xl:top-4">
          <Section title="Details" icon={<ClipboardCheck size={16} />}>
            <Facts rows={[
              ["Status", <StatusBadge w={w} />],
              ["Priority", <PriBadge p={w.priority} />],
              ["Category", w.cat],
              ["Assigned to", assignee(w) ?? <span style={{ color: STATUS.dirty.ink }}>Nobody yet</span>],
              ["Accept by", w.acceptedAt ? `Accepted ${fmtWhen(w.acceptedAt)}` : <span style={{ color: isLateToRespond(w) ? STATUS.vip.ink : INK.primary, ...NUM }}>{fmtWhen(respondDue(w))}</span>],
              ["Fix by", w.completedBy ? `Completed by ${w.completedBy}` : <span style={{ color: isOverdue(w) && !isLateToRespond(w) ? STATUS.vip.ink : INK.primary, ...NUM }}>{fmtWhen(resolveDue(w))}</span>],
              ["Deadlines from", slaRule(w.rule) ? `Rule: ${describeRule(slaRule(w.rule)!)}${slaRule(w.rule)!.removed ? " (since removed)" : ""}` : `${w.priority} targets`],
              ...((w.heldMs > 0 || w.heldSince) ? [["Time on hold", `${Math.round((w.heldMs + (w.heldSince ? now().getTime() - w.heldSince.getTime() : 0)) / 60000)} min, added to both deadlines`] as [string, React.ReactNode]] : []),
              ...(w.verifiedBy ? [["Verified by", w.verifiedBy] as [string, React.ReactNode]] : []),
              ["Open for", isOpen(w) ? ageOf(w) : "No longer open"],
              ...(w.room ? [["Room now", roomState(w.room) === "Out of order" ? <StatusPill status="outOfOrder" label="Out of order" /> : roomState(w.room)] as [string, React.ReactNode]] : []),
            ]} />
            <label className="flex items-center gap-2.5 pt-3 text-[13px]" style={{ color: INK.primary }}>
              <input type="checkbox" className="h-4 w-4" disabled={ended} checked={w.guestImpact}
                onChange={e => { updateWorkOrder(w.id, { guestImpact: e.target.checked }, { event: e.target.checked ? "Marked as affecting a guest" : "No longer affecting a guest", by: me, note: "" }); refresh(n => n + 1); }} />
              A guest is affected
            </label>
          </Section>
          {asset && (
            <Section title="Equipment" icon={<Cog size={16} />}>
              <Facts rows={[
                ["Asset", `${asset.id} · ${asset.name}`],
                ["Location", asset.location],
                ...(plan ? [["Planned work", `${plan.name}, ${everyLabel(plan).toLowerCase()}`] as [string, React.ReactNode]] : []),
                ...(w.dueAt ? [["Due", fmtDate(parseDay(w.dueAt))] as [string, React.ReactNode]] : []),
              ]} />
            </Section>
          )}
          <Section title="Permits to work" icon={<ShieldCheck size={16} />} sub="Hot work, an isolation or work at height needs one, issued by someone else, before work starts."
            footer={!ended ? <PlainButton onClick={() => setDialog("permit")}>Request a permit</PlainButton> : undefined}>
            {permitsFor(w.id).length
              ? <Facts rows={permitsFor(w.id).map(p => [`${p.id}, ${PERMIT_TYPES[p.type].toLowerCase()}`, isExpired(p) ? <StatusPill status="vip" label="Past its end time" /> : p.status] as [string, React.ReactNode])} />
              : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>None for this job.</p>}
          </Section>
          <Section title="Stop it happening again" icon={<Repeat size={16} />} sub="Raise a follow-up check for the same place.">
            <PlainButton onClick={() => setDialog("follow")}>Raise a follow-up</PlainButton>
          </Section>
        </div>
      </div>

      {(dialog === "assign" || dialog === "reopen") && (
        <Dialog title={dialog === "reopen" ? "Reopen work order" : assignee(w) ? "Reassign" : "Assign"} onClose={() => setDialog(null)}
          sub={dialog === "reopen" ? "It goes back to the technician, who must accept it again." : `${priorityLabel(w.priority)}: someone must accept it by ${fmtWhen(respondDue(w))}. Only technicians clocked in with HR are listed.`}
          footer={<><PlainButton onClick={() => setDialog(null)}>Cancel</PlainButton><MainButton onClick={() => go("Assigned", { ...target(tech), note: text }, `${w.id} ${dialog === "reopen" ? "reopened" : "assigned"} to ${targetLabel(tech)}`)}>{dialog === "reopen" ? "Reopen" : "Assign"}</MainButton></>}>
          <Select id="as-tech" label="Person in today, or a team" value={tech} onChange={setTech} options={assignOptions()} />
          <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Someone missing? They are not marked present on today's roster.</p>
          {dialog === "reopen" && <Field label="What is still wrong" htmlFor="wo-why" required><input id="wo-why" value={text} onChange={e => setText(e.target.value)} className={controlClass} style={controlStyle(!text.trim())} /></Field>}
        </Dialog>
      )}
      {dialog === "hold" && (
        <Dialog title="Put on hold" sub="The clock stops while the job waits. The time held is added to both deadlines." onClose={() => setDialog(null)}
          footer={<><PlainButton onClick={() => setDialog(null)}>Cancel</PlainButton><MainButton onClick={() => go("On hold", { holdReason, note: text }, `${w.id} on hold`, holdReason)}>Put on hold</MainButton></>}>
          <Select id="wo-hold" label="Waiting for" value={holdReason} onChange={setHoldReason} options={HOLD_REASONS} />
          <Field label="Details" htmlFor="wo-hold-note" hint="For example the part and when it is expected."><input id="wo-hold-note" value={text} onChange={e => setText(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
        </Dialog>
      )}
      {(dialog === "complete" || dialog === "sendback" || dialog === "cancel") && (
        <Dialog title={dialog === "complete" ? "Mark as completed" : dialog === "sendback" ? "Send back to the technician" : "Cancel work order"} danger={dialog === "cancel"} onClose={() => setDialog(null)}
          sub={dialog === "complete" ? "Say what was done. Someone else verifies it before the order closes." : dialog === "cancel" ? roomNote : "Say what is still wrong. It goes back to work in progress."}
          footer={<><PlainButton onClick={() => setDialog(null)}>Back</PlainButton><MainButton onClick={() => {
            if (dialog === "complete") {
              // Taken from the store but nothing listed: ask before it all goes back on the shelf.
              if (!lines.length && takenFor(w.id).length && !noneUsed) { add({ type: "warning", title: "You took items from the store for this job", body: "List what you used, or tick that none of it was used so it goes back to the store." }); return; }
              go("Completed", { note: text, used: lines }, `${w.id} completed`, lines.length ? "Its materials wait for the verifier to confirm them." : "It now waits for someone else to verify it.");
            }
            else if (dialog === "sendback") go("In progress", { note: text }, `${w.id} sent back`, `${w.tech} has been told.`);
            else go("Cancelled", { note: text }, `${w.id} cancelled`, roomNote ? `Room ${w.room} is on the Housekeeping board to be cleaned.` : undefined);
          }}>{dialog === "complete" ? "Mark as completed" : dialog === "sendback" ? "Send back" : "Cancel work order"}</MainButton></>}>
          <Field label={dialog === "complete" ? "What was done" : dialog === "sendback" ? "What is still wrong" : "Why cancel it"} htmlFor="wo-text" required error={!text.trim() ? "Needed before the order moves on." : undefined}>
            <textarea id="wo-text" rows={3} value={text} onChange={e => setText(e.target.value)} className={`${controlClass} h-auto resize-none py-2.5`} style={controlStyle(!text.trim())} />
          </Field>
          {dialog === "complete" && <div>
            <p className="m-0 mb-2 text-[13px] font-semibold" style={{ color: INK.primary }}>What you used from the maintenance store</p>
            <p className="m-0 mb-2 text-[13px]" style={{ color: INK.secondary }}>Anything taken and not listed goes back on the shelf. The verifier confirms this list before it leaves the store.</p>
            <LinesEditor lines={lines} setLines={setLines} prefix="cu" />
            {!lines.length && takenFor(w.id).length > 0 && <label className="mt-3 flex items-start gap-2 text-[13px]" style={{ color: STATUS.dirty.ink }}>
              <input type="checkbox" checked={noneUsed} onChange={e => setNoneUsed(e.target.checked)} className="mt-0.5" />
              You took {takenFor(w.id).map(l => `${l.qty} × ${itemOf(l.sku)?.name}`).join(", ")} for this job. None of it was used: it all goes back to the store.</label>}
          </div>}
        </Dialog>
      )}
      {dialog === "verify" && (
        <Dialog title="Verify the work" sub="Check the job, then confirm the materials used. They leave the maintenance store and go on this job's cost when you verify." wide onClose={() => setDialog(null)}
          footer={<><PlainButton onClick={() => setDialog(null)}>Back</PlainButton><MainButton onClick={() => go("Verified", { confirmed: lines, materialsReason: why }, `${w.id} verified`, lines.length ? "The materials are issued from the store onto the job." : "It can be closed now.")}>{lines.length ? "Verify and issue the materials" : "Verify the work"}</MainButton></>}>
          <p className="m-0 text-[13px]" style={{ color: INK.primary }}>{w.completedBy} said: {w.resolution}</p>
          <p className="m-0 text-[13px] font-semibold" style={{ color: INK.primary }}>Materials used{claimFor(w.id)?.length ? "" : ": none claimed"}</p>
          <LinesEditor lines={lines} setLines={setLines} prefix="vf" />
          <Field label="Why you changed the list" htmlFor="vf-why" hint="Needed only if your list differs from what was claimed."><input id="vf-why" value={why} onChange={e => setWhy(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
        </Dialog>
      )}
      {dialog === "part" && (
        <Dialog title="Record a purchase" sub={`Bought outside the store for this job. Up to ₦${money().supervisorLimit.toLocaleString()} it goes straight onto the job's cost; above that it waits for approval.`} onClose={() => setDialog(null)}
          footer={<><PlainButton onClick={() => setDialog(null)}>Cancel</PlainButton><MainButton onClick={() => {
            const r = recordPurchase(w.id, { item: part.item, qty: Number(part.qty), unit: Number(part.unit), supplier: part.supplier, receipt: part.receipt }, me);
            if (r !== "Added" && r !== "Waiting for approval") { add({ type: "error", title: r }); return; }
            add({ type: r === "Added" ? "success" : "info", title: r === "Added" ? "Purchase added to the job" : "Purchase sent for approval", body: r === "Added" ? undefined : "It lands on the job's cost once someone else approves it." });
            setPart({ item: "", qty: "1", unit: "", supplier: "", receipt: "" }); done();
          }}>Record purchase</MainButton></>}>
          <Field label="What was bought" htmlFor="pt-item" required><input id="pt-item" value={part.item} onChange={e => setPart(p => ({ ...p, item: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="How many" htmlFor="pt-qty"><input id="pt-qty" type="number" min="1" value={part.qty} onChange={e => setPart(p => ({ ...p, qty: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
            <Field label="Each (₦)" htmlFor="pt-unit"><input id="pt-unit" type="number" min="0" value={part.unit} onChange={e => setPart(p => ({ ...p, unit: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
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
  const RESULT_C = { Pass: STATUS.ready.ink, Fail: STATUS.vip.ink, "N/A": INK.secondary } as const;
  return (
    <Section title={`Checklist: ${sheet.name}`} icon={<ClipboardCheck size={16} />} sub={`${done} of ${sheet.items.length} recorded.${canRecord ? " Steps marked critical must be recorded before the job is completed." : ""}`}
      footer={canRecord ? <MainButton onClick={() => { const r = recordChecklist(w, Object.values(rows), by); onSaved(r.failed, r.refused); }}>Save checklist</MainButton> : undefined}>
      {failedCrit.length > 0 && <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl p-3 text-[13px]" style={{ backgroundColor: STATUS.vip.pill, color: STATUS.vip.ink }}>
        <span>A critical step failed: {failedCrit.map(i => i.task).join("; ")}.</span>{canRecord || !["Cancelled"].includes(w.status) ? <PlainButton onClick={onFollowUp}>Raise a follow-up</PlainButton> : null}</div>}
      {sheet.items.map((i, n) => {
        const r = rows[i.id];
        return (
          <div key={i.id} className="border-t py-3" style={{ borderColor: SURFACE.line }}>
            <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold" style={{ color: INK.primary }}>{n + 1}. {i.task}{i.critical ? <StatusPill status="vip" label="Critical" /> : null}</div>
            {i.expected && <Sub>Expect {i.expected}</Sub>}
            {canRecord ? (
              <div className="flex flex-wrap items-end gap-2 mt-2">
                <div role="group" aria-label={`Result for step ${n + 1}`} className="flex gap-1.5">
                  {(["Pass", "Fail", "N/A"] as const).map(v => (
                    <button key={v} type="button" aria-pressed={r?.result === v} onClick={() => set(i.id, { result: v })} className="px-3 text-sm font-medium"
                      style={{ height: 36, borderRadius: 10, border: `1px solid ${r?.result === v ? BRAND_COLOR.solid : SURFACE.line}`, backgroundColor: r?.result === v ? UI.selectedBg : SURFACE.card, color: r?.result === v ? BRAND_COLOR.solid : INK.primary }}>{v}</button>))}
                </div>
                {i.reading && <input aria-label={`Reading for step ${n + 1}`} placeholder="Reading" value={r?.value ?? ""} onChange={e => set(i.id, { value: e.target.value })} className={controlClass} style={{ ...controlStyle(), width: 140 }} />}
                <input aria-label={`Note for step ${n + 1}`} placeholder="Note" value={r?.note ?? ""} onChange={e => set(i.id, { note: e.target.value })} className={controlClass} style={{ ...controlStyle(), flex: 1, minWidth: 160 }} />
              </div>
            ) : (() => { const x = w.checklist?.find(c => c.item === i.id); return (
              <div className="mt-1 text-[13px]" style={{ color: x ? RESULT_C[x.result] : INK.secondary }}>{x ? `${x.result}${x.value ? `: ${x.value}` : ""}${x.note ? `. ${x.note}` : ""} (${x.by})` : "Not recorded"}</div>); })()}
          </div>
        );
      })}
    </Section>
  );
}

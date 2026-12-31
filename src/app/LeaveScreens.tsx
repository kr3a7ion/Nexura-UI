// HR: Leave Management on the shared leave data. Approved leave marks department rosters; departments ask, HR decides.
import React, { useState } from "react";
import { Plus } from "lucide-react";
import type { Toast } from "./constants";
import { INK } from "./tokens";
import { Field, Dialog, controlClass, controlStyle, useShortcuts } from "./ui";
import { NUM, StatusPill } from "./suite/glass";
import { Figure, MainButton, PageHead, PlainButton } from "./suite/kit";
import { DataTable, DetailCard, Drawer, Facts, FilterBar } from "./suite/layouts";
import { Select } from "./WorkOrderScreens";
import { DateInput } from "./DateInput";
import { leaves, leave, decideLeave, recordLeave, cancelLeave, usedDays, days, fmt, LEAVE_TYPES, ENTITLEMENT, type LeaveType, type LeaveStatus } from "./mock/leave";
import { hotelStaff, staffRecord } from "./mock/staff";
import { dayKey } from "./mock/roster";
import { now } from "./mock/maintenance";

type Add = (t: Omit<Toast, "id">) => void;
type Chip = "All" | LeaveStatus;
const TONE_OF: Record<LeaveStatus, "inspect" | "ready" | "vip" | "outOfOrder"> = { Requested: "inspect", Approved: "ready", Declined: "vip", Cancelled: "outOfOrder" };
const CHIPS: Chip[] = ["All", "Requested", "Approved", "Declined", "Cancelled"];

export function LeaveManagement({ add, staffName }: { add: Add; staffName: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | "record" | "decline">(null);
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<Chip>("All");
  const [, redraw] = useState(0);
  useShortcuts({ n: () => setDialog("record") });
  const list = leaves();
  const today = dayKey(now());
  const off = list.filter(l => l.status === "Approved" && l.from <= today && l.to >= today);
  const rows = list.filter(l => (chip === "All" || l.status === chip) && (!q.trim() || `${l.staff} ${l.type} ${staffRecord(l.staff)?.dept ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())));
  const sel = open ? leave(open) : undefined;
  const done = (title: string, refused: string | null) => { if (refused) add({ type: "error", title: refused }); else { add({ type: "success", title }); setDialog(null); setNote(""); redraw(n => n + 1); } };
  const waiting = list.filter(l => l.status === "Requested").length;

  return (
    <div>
      <PageHead title="Leave" sub="Departments ask for time off for their people; HR decides. Approved leave marks the person absent on their department's roster, so they cannot be given work."
        actions={<MainButton onClick={() => setDialog("record")}><Plus size={16} />Record leave</MainButton>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Waiting for a decision" value={String(waiting)} note="Asked for by departments" tone="inspect" onClick={waiting ? () => setChip("Requested") : undefined} />
        <Figure label="Off today" value={String(off.length)} note={off.map(l => l.staff.split(" ")[0]).join(", ") || "Nobody"} tone="outOfOrder" />
        <Figure label="Approved" value={String(list.filter(l => l.status === "Approved").length)} note="This year" tone="ready" onClick={() => setChip("Approved")} />
      </div>
      <FilterBar query={q} onQuery={setQ} placeholder="Search people, departments or kinds of leave"
        chips={CHIPS.map(c => ({ id: c, label: c === "Requested" ? "Waiting" : c, count: c === "All" ? list.length : list.filter(l => l.status === c).length }))} chip={chip} onChip={setChip} />
      <DataTable rows={rows} rowKey={l => l.id} rowLabel={l => `${l.staff}, ${l.type} leave, ${l.status}`} onRow={l => setOpen(l.id)}
        empty={{ title: list.length ? "No leave matches" : "No leave yet", body: list.length ? "Try another search or status." : "Record leave, or departments ask from their roster." }}
        columns={[
          { label: "Person", cell: l => <span className="min-w-0"><b style={{ color: INK.primary }}>{l.staff}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{staffRecord(l.staff)?.dept}</span></span> },
          { label: "Leave", cell: l => `${l.type}, ${days(l)} day${days(l) === 1 ? "" : "s"}` },
          { label: "Dates", cell: l => <span style={NUM}>{fmt(l.from)} to {fmt(l.to)}</span>, phoneHide: true },
          { label: "Asked by", cell: l => `${l.requestedBy} (${l.source})`, phoneHide: true },
          { label: "Status", cell: l => <StatusPill status={TONE_OF[l.status]} label={l.status === "Requested" ? "Waiting" : l.status} /> },
        ]} />
      {sel && !dialog && <Drawer eyebrow={`${sel.id} · asked by ${sel.requestedBy} (${sel.source})`} title={`${sel.staff}: ${sel.type.toLowerCase()} leave`} onClose={() => setOpen(null)}
        footer={(sel.status === "Requested" || sel.status === "Approved") ? <div className="flex w-full flex-wrap gap-2">
          {sel.status === "Requested" && <><PlainButton onClick={() => setDialog("decline")}>Decline</PlainButton><MainButton onClick={() => done(`Leave approved for ${sel.staff}`, decideLeave(sel.id, true, staffName))}>Approve</MainButton></>}
          <PlainButton danger onClick={() => done(`Leave cancelled for ${sel.staff}`, cancelLeave(sel.id, staffName))}>Cancel leave</PlainButton>
        </div> : undefined}>
        <div className="space-y-4">
          <DetailCard title="The request">
            <Facts rows={[["Status", <StatusPill status={TONE_OF[sel.status]} label={sel.status === "Requested" ? "Waiting" : sel.status} />], ["Dates", `${fmt(sel.from)} to ${fmt(sel.to)}`], ["Days", String(days(sel))], ["Why", sel.reason],
              ...(sel.decidedBy ? [[sel.status === "Declined" ? "Declined by" : "Decided by", sel.decidedBy] as [string, React.ReactNode]] : []),
              ...(sel.decision ? [["Reason given", sel.decision] as [string, React.ReactNode]] : [])]} />
          </DetailCard>
          <DetailCard title="Days used this year">
            <Facts rows={(["Annual", "Sick", "Casual"] as LeaveType[]).concat(sel.type).filter((t, i, a) => a.indexOf(t) === i).map(t => [t, <span style={NUM}>{usedDays(sel.staff, t)} of {ENTITLEMENT[t]}</span>])} />
          </DetailCard>
        </div>
      </Drawer>}
      {dialog === "decline" && sel && (
        <Dialog title={`Decline ${sel.staff}'s leave`} sub="The reason goes to whoever asked and to the person." onClose={() => setDialog(null)}
          footer={<><PlainButton onClick={() => setDialog(null)}>Cancel</PlainButton><MainButton onClick={() => done(`Leave declined for ${sel.staff}`, decideLeave(sel.id, false, staffName, note))}>Decline leave</MainButton></>}>
          <Field label="Reason" htmlFor="lv-why" required><textarea id="lv-why" rows={3} value={note} onChange={e => setNote(e.target.value)} className="w-full px-3.5 py-2.5 text-sm outline-none resize-none" style={controlStyle()} /></Field>
        </Dialog>
      )}
      {dialog === "record" && <LeaveDialog title="Record leave" sub="For leave HR already knows about (a sick note, a call in). It is approved at once and marks the roster." people={hotelStaff().filter(s => s.status !== "Left").map(s => s.name)}
        onClose={() => setDialog(null)} onSave={r => { const l = recordLeave(r, staffName); done(typeof l === "string" ? "" : `Leave recorded for ${l.staff}`, typeof l === "string" ? l : null); }} />}
    </div>
  );
}

/** Shared with the roster: a department asks HR for time off for one of its people. */
export function LeaveDialog({ title, sub, people, onClose, onSave }: { title: string; sub: string; people: string[]; onClose: () => void;
  onSave: (r: { staff: string; type: LeaveType; from: string; to: string; reason: string }) => void }) {
  const [f, setF] = useState({ staff: people[0] ?? "", type: "Annual", from: "", to: "", reason: "" });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return (
    <Dialog title={title} sub={sub} onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ ...f, type: f.type as LeaveType })}>{title}</MainButton></>}>
      <Select id="lv-staff" label="Who" value={f.staff} onChange={set("staff")} options={people} />
      <Select id="lv-type" label="Kind of leave" value={f.type} onChange={set("type")} options={[...LEAVE_TYPES]} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First day" htmlFor="lv-from" required><DateInput id="lv-from" value={f.from} onChange={e => set("from")(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
        <Field label="Last day" htmlFor="lv-to" required><DateInput id="lv-to" value={f.to} onChange={e => set("to")(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
      </div>
      <Field label="Why" htmlFor="lv-reason" required><input id="lv-reason" value={f.reason} onChange={e => set("reason")(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
    </Dialog>
  );
}


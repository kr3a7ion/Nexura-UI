// Guest requests: what guests asked the desk for, or sent from the Guest Portal, who delivers it and whether it is done
// (mock/guestRequests.ts). The desk also gives each guest their portal link from here.
import { useState } from "react";
import { Link2, Minus, Plus } from "lucide-react";
import { GuestLinkDialog } from "./suite/GuestLinkDialog";
import type { Role, Toast } from "./constants";
import { INK, STATUS, type Status } from "./tokens";
import { Dialog, Field, controlClass, controlStyle } from "./ui";
import { DataTable, Drawer, Facts, FilterBar, MainButton, PlainButton } from "./suite/layouts";
import { PageHead } from "./suite/kit";
import { NUM, StatusPill } from "./suite/glass";
import { useTicker } from "./suite/board";
import { STAYS } from "./mock/frontOffice";
import { fmtWhen, now } from "./mock/maintenance";
import { withVat, vatLabel } from "./mock/tax";
import {
  REQUEST_KINDS, addGuestRequest, dropRequest, finishRequest, guestRequests, isLateRequest, isOpenRequest, laundryPrices, nextTime, requestDue, requestRoom,
  requestTotal, startRequest, type GuestRequest, type RequestKind,
} from "./mock/guestRequests";

type Add = (t: Omit<Toast, "id">) => void;
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const TONE: Record<GuestRequest["status"], Status> = { Open: "dirty", Started: "checkedIn", Done: "ready", "Not done": "outOfOrder" };
const pill = (r: GuestRequest) => isLateRequest(r) ? <StatusPill status="vip" label={r.status === "Started" ? "Started, late" : "Late"} /> : <StatusPill status={TONE[r.status]} label={r.status} />;
const wanted = (r: GuestRequest) => r.due ? fmtWhen(r.due) : "As soon as possible";

/** How long the guest has waited since they asked. */
const waited = (r: GuestRequest) => { const m = Math.max(0, Math.round((now().getTime() - r.at.getTime()) / 60_000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

type Chip = "open" | "late" | "closed" | "all";
export function GuestRequests({ add, staffName, role }: { add: Add; staffName: string; role: Role }) {
  useTicker();
  const [, redraw] = useState(0);
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<Chip>("open");
  const [openId, setOpenId] = useState<string>();
  const [asking, setAsking] = useState(false);
  const [linking, setLinking] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [reason, setReason] = useState("");
  // Housekeeping staff see their own work; the desk and managers see every request.
  const mine = guestRequests().filter(r => role !== "HK" || r.dept === "Housekeeping");
  const inChip = (r: GuestRequest, c: Chip) => c === "all" || (c === "open" ? isOpenRequest(r) : c === "late" ? isLateRequest(r) : !isOpenRequest(r));
  const rows = mine.filter(r => inChip(r, chip) && `${r.guest} ${requestRoom(r)} ${r.kind} ${r.note}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => Number(isOpenRequest(b)) - Number(isOpenRequest(a)) || requestDue(a).getTime() - requestDue(b).getTime());
  const open = mine.find(r => r.id === openId);
  const close = () => { setOpenId(undefined); setDropping(false); setReason(""); };
  const act = (r: string | null, ok: string) => { add(r ? { type: "error", title: r } : { type: "success", title: ok }); if (!r) { redraw(n => n + 1); setDropping(false); setReason(""); } return !r; };
  const total = open ? requestTotal(open) : 0;
  return <div>
    <PageHead title="Guest requests" sub="What guests asked for, who brings it and by when. Faults go to Maintenance, meals to room service."
      actions={<>{(role === "FD" || role === "MGT") && <PlainButton onClick={() => setLinking(true)}><Link2 size={16} aria-hidden="true" />Guest portal link</PlainButton>}
        <MainButton onClick={() => setAsking(true)}><Plus size={16} />New request</MainButton></>} />
    <FilterBar query={q} onQuery={setQ} placeholder="Search guest, room or request" chip={chip} onChip={setChip}
      chips={([["open", "To do"], ["late", "Late"], ["closed", "Closed"], ["all", "All"]] as [Chip, string][]).map(([id, label]) => ({ id, label, count: mine.filter(r => inChip(r, id)).length }))} />
    <DataTable rows={rows} rowKey={r => r.id} rowLabel={r => `${r.kind}, room ${requestRoom(r)}`} onRow={r => setOpenId(r.id)}
      empty={{ title: chip === "late" ? "Nothing is late" : "No requests", body: "When a guest asks for something, log it here so the right team is told." }}
      columns={[
        { label: "Request", cell: r => <span className="block"><b style={{ color: INK.primary }}>{r.kind}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{r.note || r.laundry.map(l => `${l.qty} × ${l.item}`).join(", ") || "No note"}</span></span> },
        { label: "Guest", cell: r => <span className="block">Room {requestRoom(r)}<span className="block text-[12px]" style={{ color: INK.caption }}>{r.guest}</span></span> },
        { label: "Who has it", cell: r => <span className="block">{r.handledBy ?? "Nobody yet"}<span className="block text-[12px]" style={{ color: INK.caption }}>{r.dept}</span></span> },
        { label: "Wanted", cell: r => <span style={NUM}>{wanted(r)}</span> },
        { label: "Waiting", cell: r => isOpenRequest(r) ? <span style={{ color: isLateRequest(r) ? STATUS.vip.ink : INK.primary, fontWeight: 600, ...NUM }}>{waited(r)}</span> : <span style={{ color: INK.caption }}>Closed</span> },
        { label: "Status", cell: pill },
      ]} />
    {linking && <GuestLinkDialog add={add} staffName={staffName} role={role} onClose={() => setLinking(false)} />}
    {asking && <GuestRequestDialog add={add} staffName={staffName} onClose={() => { setAsking(false); redraw(n => n + 1); }} />}
    {open && <Drawer eyebrow={`${open.id} · ${open.dept}`} title={`${open.kind}, room ${requestRoom(open)}`} onClose={close}
      footer={!isOpenRequest(open) ? undefined : dropping
        ? <><PlainButton onClick={() => setDropping(false)}>Back</PlainButton><PlainButton danger full onClick={() => act(dropRequest(staffName, role, open.id, reason), "Closed as not done")}>Close as not done</PlainButton></>
        : <><MainButton full onClick={() => act(finishRequest(staffName, role, open.id), total ? `Done. ${naira(withVat(total))} added to the bill` : "Done")}>Mark done</MainButton>
          {open.status === "Open" && <PlainButton onClick={() => act(startRequest(staffName, role, open.id), "Started")}>Start</PlainButton>}
          <PlainButton onClick={() => setDropping(true)}>Can't do it</PlainButton></>}>
      <div className="mb-3">{pill(open)}</div>
      <Facts rows={[
        ["Guest", open.guest], ["Wanted", wanted(open)], ["Asked", `${fmtWhen(open.at)}, logged by ${open.by}`], ["Note", open.note || "None"],
        ...open.laundry.map((l): [string, React.ReactNode] => [`${l.qty} × ${l.item}`, naira(l.qty * l.price)]),
        ...(total ? [[`Total with ${vatLabel()}`, <b key="t" style={NUM}>{naira(withVat(total))}</b>] as [string, React.ReactNode]] : []),
        ...(open.handledBy ? [[open.status === "Started" ? "Started by" : "Closed by", `${open.handledBy}${open.closedAt ? `, ${fmtWhen(open.closedAt)}` : ""}`] as [string, React.ReactNode]] : []),
        ...(open.reason ? [["Why not", open.reason] as [string, React.ReactNode]] : []),
      ]} />
      {dropping && <div className="mt-5"><Field label="Why it can't be done" htmlFor="gr-why" required hint="Tell the guest too."><input id="gr-why" value={reason} onChange={e => setReason(e.target.value)} className={controlClass} style={controlStyle()} /></Field></div>}
    </Drawer>}
  </div>;
}

/** Log a request, for the guest already on screen or one picked by room. */
export function GuestRequestDialog({ stayId, add, staffName, onClose }: { stayId?: string; add: Add; staffName: string; onClose: () => void }) {
  const stays = [...STAYS].sort((a, b) => a.room.localeCompare(b.room, undefined, { numeric: true }));
  const [f, setF] = useState({ stay: stayId ?? "", kind: "Towels or toiletries" as RequestKind, note: "", time: "" });
  const [qty, setQty] = useState<Record<string, number>>({});
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(p => ({ ...p, [k]: e.target.value }));
  const prices = laundryPrices(), laundry = prices.map(p => ({ ...p, qty: qty[p.item] ?? 0 })), total = requestTotal({ laundry });
  const guest = STAYS.find(s => s.id === stayId), dept = REQUEST_KINDS[f.kind], step = (item: string, by: number) => setQty(p => ({ ...p, [item]: Math.max(0, (p[item] ?? 0) + by) }));
  const save = () => {
    const r = addGuestRequest(staffName, { stayId: f.stay, kind: f.kind, note: f.note, time: f.time, laundry });
    if (typeof r === "string") return add({ type: "error", title: r });
    add({ type: "success", title: `${dept} has been told`, body: `${r.kind}, room ${r.room}` }); onClose();
  };
  return <Dialog title="Guest request" sub={guest ? `${guest.guest}, room ${guest.room}` : "Log what the guest asked for."} onClose={onClose}
    footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={save}>Send to {dept}</MainButton></>}>
    {!guest && <Field label="Guest" htmlFor="gr-stay" required><select id="gr-stay" value={f.stay} onChange={set("stay")} className={controlClass} style={controlStyle()}>
      <option value="">Choose a room</option>{stays.map(s => <option key={s.id} value={s.id}>{s.room}, {s.guest}</option>)}</select></Field>}
    <Field label="What they need" htmlFor="gr-kind" required><select id="gr-kind" value={f.kind} onChange={set("kind")} className={controlClass} style={controlStyle()}>
      {Object.keys(REQUEST_KINDS).map(k => <option key={k}>{k}</option>)}</select></Field>
    {f.kind === "Laundry" && (prices.length ? <div>
      <ul className="m-0 list-none space-y-2 p-0">{laundry.map(l => <li key={l.item} className="flex items-center justify-between gap-3 text-sm" style={{ color: INK.primary }}>
        <span>{l.item}<span style={{ color: INK.caption, ...NUM }}>, {naira(l.price)}</span></span>
        <span className="flex items-center gap-2"><PlainButton aria-label={`One less ${l.item}`} disabled={!l.qty} onClick={() => step(l.item, -1)}><Minus size={14} /></PlainButton><b className="w-5 text-center" style={NUM}>{l.qty}</b><PlainButton aria-label={`One more ${l.item}`} onClick={() => step(l.item, 1)}><Plus size={14} /></PlainButton></span>
      </li>)}</ul>
      <p className="m-0 mt-3 text-[13px]" style={{ color: INK.secondary }}>{total ? `${naira(withVat(total))} with ${vatLabel()} goes on the bill when it is done.` : "Add each piece."}</p>
    </div> : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>There are no laundry prices yet. Add them in Housekeeping Setup first.</p>)}
    <Field label={f.kind === "Wake-up call" ? "Call at" : "Wanted at"} htmlFor="gr-time" required={f.kind === "Wake-up call"} hint={f.time ? fmtWhen(nextTime(f.time)) : f.kind === "Wake-up call" ? undefined : "Leave blank for as soon as possible."}>
      <input id="gr-time" type="time" value={f.time} onChange={set("time")} className={controlClass} style={controlStyle()} /></Field>
    <Field label="Note" htmlFor="gr-note" required={f.kind === "Something else"}><input id="gr-note" value={f.note} onChange={set("note")} className={controlClass} style={controlStyle()} /></Field>
  </Dialog>;
}

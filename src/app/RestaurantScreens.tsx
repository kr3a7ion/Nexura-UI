// Restaurant & POS screens on mock/restaurant.ts (PRD E1, B): the till (floor, menu, bill) and the kitchen board.
import { useMemo, useRef, useState } from "react";
import { Minus, Plus, ForkKnife, Bed } from "@phosphor-icons/react";
import type { Toast } from "./constants";
import { BORDER, TEXT, MUTED, ERROR, TEAL, TEAL_INK, WARNING_INK, display } from "./constants";
import { BtnO, BtnP } from "./UIKit";
import { Dialog, DragArea, DragCard, DropZone, Field, Segmented, controlClass, controlStyle, useShortcuts } from "./ui";
import { STAYS } from "./mock/frontOffice";
import { now } from "./mock/maintenance";
import { available } from "./mock/stores";
import {
  addLine, chargeToRoom, compBill, compLine, kitchenTickets, menu, menuItem, moveTicket, openOrder, openOrders, order, orderOnTable, orderTotals,
  payOrder, sendToKitchen, setLineQty, tables, voidLine, waitingApproval, where, type Order, type OrderLine, type PayMethod, type Ticket,
} from "./mock/restaurant";

type Add = (t: Omit<Toast, "id">) => void;
const naira = (n: number) => `₦${n.toLocaleString()}`;
// Ages run on the hotel clock (the business date), like every other record.
const mins = (d: Date) => Math.max(0, Math.round((now().getTime() - d.getTime()) / 60000));
const age = (d: Date) => { const m = mins(d); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const lineLabel = (l: OrderLine) => `${l.qty} × ${menuItem(l.itemId)?.name}`;
const stateColor = (l: OrderLine) => l.pending?.status === "Waiting" ? WARNING_INK : l.state === "Voided" || l.state === "Comped" ? MUTED : l.state === "Ready" ? TEAL_INK : TEXT;
const stateText = (l: OrderLine) => l.pending?.status === "Waiting" ? `${l.pending.kind} waiting for approval` : l.state === "Sent" ? (l.startedAt ? "Cooking" : "With the kitchen") : l.state;

/** The floor: every table as a tile placed as the room is laid out, and room service. Shared by the till and the home. */
export function Floor({ selected, onPick }: { selected?: string; onPick: (id: string) => void }) {
  const roomBills = openOrders().filter(o => o.room);
  return <div>
    <div className="grid grid-cols-4 gap-2">
      {tables().map(t => { const o = orderOnTable(t.id), on = selected === t.id;
        return <button key={t.id} onClick={() => onPick(t.id)} aria-pressed={on} aria-label={`Table ${t.id}, ${t.seats} seats, ${o ? `bill open ${naira(orderTotals(o.id).total)}` : "free"}`}
          className="flex h-[84px] min-w-0 flex-col justify-between rounded-xl border p-2 text-left"
          style={{ gridColumn: (t.x + 1) / 2, gridRow: (t.y + 1) / 2, borderColor: on ? TEAL : o ? "#FDBA74" : BORDER, backgroundColor: on ? "#F0FDFA" : o ? "#FFF7ED" : "white", boxShadow: on ? `0 0 0 1px ${TEAL}` : undefined }}>
          <span><b className="block text-sm" style={{ color: TEXT }}>{t.id}</b><span className="block text-[12px]" style={{ color: MUTED }}>{t.seats} seats</span></span>
          <span className="truncate text-[12px] font-medium" style={{ color: o ? WARNING_INK : MUTED }}>{o ? naira(orderTotals(o.id).total) : "Free"}</span>
        </button>; })}
    </div>
    <button onClick={() => onPick("room")} aria-pressed={selected === "room"} className="mt-3 flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm"
      style={{ borderColor: selected === "room" ? TEAL : BORDER, backgroundColor: selected === "room" ? "#F0FDFA" : "white", color: TEXT }}>
      <span className="flex items-center gap-2"><Bed size={16} />Room service</span><span style={{ color: roomBills.length ? WARNING_INK : MUTED }}>{roomBills.length ? `${roomBills.length} open` : "None open"}</span>
    </button>
  </div>;
}

type Pending = null | { kind: "void" | "comp"; n: number } | { kind: "compBill" } | { kind: "pay" } | { kind: "room" };

export function PosTerminal({ add, staffName, initialTable }: { add: Add; staffName: string; role: string; initialTable?: string }) {
  const [, redraw] = useState(0);
  const refresh = () => redraw(n => n + 1);
  const [place, setPlace] = useState<string | undefined>(initialTable);
  const [roomOrder, setRoomOrder] = useState<string>();
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [covers, setCovers] = useState("2");
  const [room, setRoom] = useState("");
  const [dialog, setDialog] = useState<Pending>(null);
  const search = useRef<HTMLInputElement>(null);
  const current: Order | undefined = place === "room" ? (roomOrder ? order(roomOrder) : undefined) : place ? orderOnTable(place) : undefined;
  const live = current?.status === "Open" ? current : undefined;
  const say = (r: string | null, ok?: string) => { if (r) add({ type: "error", title: r }); else if (ok) add({ type: "success", title: ok }); refresh(); return !r; };
  const open = () => {
    const o = place === "room" ? openOrder(staffName, { room: room.trim() }) : place ? openOrder(staffName, { table: place, covers: Number(covers) }) : "Choose a table first";
    if (typeof o === "string") { add({ type: "error", title: o }); return; }
    if (place === "room") setRoomOrder(o.id);
    refresh();
  };
  useShortcuts({ "/": () => search.current?.focus(), n: () => !live && place && open(), Escape: () => setDialog(null) });
  const cats = useMemo(() => ["All", ...new Set(menu().map(m => m.cat))], []);
  const items = menu().filter(m => (cat === "All" || m.cat === cat) && (!q || m.name.toLowerCase().includes(q.trim().toLowerCase())));
  const totals = live ? orderTotals(live.id) : undefined;

  return <div className="flex h-[calc(100vh-190px)] min-h-[560px] gap-4">
    {/* Floor */}
    <section aria-label="Floor" className="w-[340px] shrink-0 overflow-auto rounded-2xl border bg-white p-4" style={{ borderColor: BORDER }}>
      <h2 className="mb-3 text-[15px] font-semibold" style={{ color: TEXT, fontFamily: display }}>Floor</h2>
      <Floor selected={place} onPick={id => { setPlace(id); setRoomOrder(undefined); setDialog(null); }} />
      {place === "room" && <div className="mt-3 space-y-1">{openOrders().filter(o => o.room).map(o =>
        <button key={o.id} onClick={() => setRoomOrder(o.id)} className="flex w-full justify-between rounded-lg px-3 py-2 text-sm" style={{ backgroundColor: roomOrder === o.id ? "#F0FDFA" : undefined, color: TEXT }}>
          <span>Room {o.room}</span><span style={{ color: MUTED }}>{naira(orderTotals(o.id).total)}</span></button>)}</div>}
    </section>

    {/* Menu */}
    <section aria-label="Menu" className="flex min-w-0 flex-1 flex-col rounded-2xl border bg-white" style={{ borderColor: BORDER }}>
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3" style={{ borderColor: BORDER }}>
        <input ref={search} aria-label="Search the menu" placeholder="Search the menu  ( / )" value={q} onChange={e => setQ(e.target.value)} className={`${controlClass} h-10 max-w-[220px]`} style={controlStyle()} />
        <Segmented label="Category" options={cats} value={cat} onChange={setCat} />
      </div>
      <div className="grid flex-1 auto-rows-min grid-cols-2 gap-3 overflow-auto p-4 xl:grid-cols-3">
        {items.map(m => { const out = m.stock ? available(m.stock.store, m.stock.sku) < m.stock.qty : false, off = !m.available || out;
          return <button key={m.id} disabled={off || !live} onClick={() => live && say(addLine(live.id, m.id, 1, staffName))}
            className="flex min-h-[88px] flex-col justify-between gap-2 rounded-xl border p-3 text-left disabled:cursor-not-allowed" style={{ borderColor: BORDER, opacity: off ? 0.5 : 1, backgroundColor: off ? "#F8FAFC" : "white" }}>
            <span className="text-sm font-semibold leading-snug" style={{ color: TEXT }}>{m.name}</span>
            <span className="flex items-end justify-between gap-2 text-[13px]"><span style={{ color: MUTED }}>{off ? (!m.available ? "Not available" : "Out of stock") : ""}</span>
              <span className="whitespace-nowrap" style={{ color: off ? MUTED : TEXT, fontWeight: 600 }}>{naira(m.price)}</span></span>
          </button>; })}
        {!items.length && <p className="col-span-full text-sm" style={{ color: MUTED }}>Nothing on the menu matches.</p>}
      </div>
      {!live && <p className="border-t px-4 py-2.5 text-[13px]" style={{ borderColor: BORDER, color: MUTED }}>Open a bill to add items.</p>}
    </section>

    {/* Bill */}
    <section aria-label="Bill" className="flex w-[380px] shrink-0 flex-col rounded-2xl border bg-white" style={{ borderColor: BORDER }}>
      {!place ? <Empty text="Choose a table on the floor, or room service." /> : !live ? <div className="p-5">
        <h2 className="text-[15px] font-semibold" style={{ color: TEXT, fontFamily: display }}>{place === "room" ? "New room service bill" : `Table ${place}`}</h2>
        <p className="mt-1 text-sm" style={{ color: MUTED }}>{place === "room" ? "For a guest staying in the hotel." : "No bill open on this table."}</p>
        <div className="mt-4 space-y-3">
          {place === "room" ? <Field label="Room" htmlFor="pos-room"><select id="pos-room" value={room} onChange={e => setRoom(e.target.value)} className={controlClass} style={controlStyle()}>
              <option value="">Choose a room</option>{[...new Set(STAYS.map(s => s.room))].sort().map(r => <option key={r}>{r}</option>)}</select></Field>
            : <Field label="Guests" htmlFor="pos-covers"><input id="pos-covers" inputMode="numeric" value={covers} onChange={e => setCovers(e.target.value.replace(/\D/g, ""))} className={controlClass} style={controlStyle()} /></Field>}
          <BtnP label="Open bill" onClick={open} />
        </div>
      </div> : <>
        <header className="border-b px-5 py-4" style={{ borderColor: BORDER }}>
          <div className="flex items-baseline justify-between"><h2 className="text-[15px] font-semibold" style={{ color: TEXT, fontFamily: display }}>{live.table ? `Table ${live.table}` : `Room ${live.room}`}</h2>
            <span className="text-[13px]" style={{ color: MUTED }}>{live.id}</span></div>
          <p className="text-[13px]" style={{ color: MUTED }}>{live.table ? `${live.covers} guests, ` : ""}opened {age(live.at)} ago by {live.openedBy}</p>
        </header>
        <ul className="flex-1 overflow-auto px-5">
          {!live.lines.length && <li className="py-4 text-sm" style={{ color: MUTED }}>Tap items on the menu to add them.</li>}
          {live.lines.map(l => { const struck = l.state === "Voided" || l.state === "Comped";
            return <li key={l.n} className="py-2.5" style={{ borderTop: `1px solid ${BORDER}` }}>
              <div className="flex items-baseline justify-between gap-2 text-sm"><span style={{ color: TEXT, textDecoration: struck ? "line-through" : undefined }}>{lineLabel(l)}</span>
                <span style={{ color: struck ? MUTED : TEXT }}>{naira(l.qty * (menuItem(l.itemId)?.price ?? 0))}</span></div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium" style={{ color: stateColor(l) }}>{stateText(l)}</span>
                {l.state === "New" ? <span className="flex items-center gap-1">
                  <IconBtn label={`One fewer ${menuItem(l.itemId)?.name}`} onClick={() => say(setLineQty(live.id, l.n, l.qty - 1, staffName))}><Minus size={13} /></IconBtn>
                  <IconBtn label={`One more ${menuItem(l.itemId)?.name}`} onClick={() => say(setLineQty(live.id, l.n, l.qty + 1, staffName))}><Plus size={13} /></IconBtn>
                </span> : !struck && l.pending?.status !== "Waiting" && <span className="flex gap-3 text-[12px] font-medium">
                  <button onClick={() => setDialog({ kind: "void", n: l.n })} style={{ color: ERROR }}>Void</button>
                  <button onClick={() => setDialog({ kind: "comp", n: l.n })} style={{ color: TEAL_INK }}>Give free</button></span>}
              </div>
            </li>; })}
        </ul>
        <footer className="border-t px-5 py-4" style={{ borderColor: BORDER }}>
          {live.compBill && <p className="mb-2 text-[13px]" style={{ color: live.compBill.done ? TEAL_INK : WARNING_INK }}>{live.compBill.done ? "Whole bill given free" : live.compBill.approval.status === "Waiting" ? "Whole bill free: waiting for approval" : "Free bill declined"}</p>}
          <Sum k="Subtotal" v={naira(totals!.subtotal)} /><Sum k="VAT 7.5%" v={naira(totals!.vat)} /><Sum k="Total" v={naira(totals!.total)} strong />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <BtnO label="Send to kitchen" onClick={() => say(sendToKitchen(live.id, staffName), "Sent to the kitchen")} />
            <BtnO label="Give whole bill free" onClick={() => setDialog({ kind: "compBill" })} />
            <BtnO label="Charge to room" onClick={() => setDialog({ kind: "room" })} />
            <BtnP label="Take payment" onClick={() => setDialog({ kind: "pay" })} />
          </div>
          {waitingApproval(live) && <p className="mt-2 text-[12px]" style={{ color: WARNING_INK }}>Waiting for a manager. The bill closes once they decide.</p>}
        </footer>
      </>}
    </section>

    {live && dialog && (dialog.kind === "void" || dialog.kind === "comp" || dialog.kind === "compBill") && <ReasonDialog
      title={dialog.kind === "void" ? "Void item" : dialog.kind === "comp" ? "Give item free" : "Give whole bill free"}
      sub={dialog.kind === "void" ? "Up to ₦5,000 goes through now; above that a manager approves it." : "A manager approves every free item."}
      action={dialog.kind === "void" ? "Void item" : "Ask to give free"} onClose={() => setDialog(null)}
      onSave={reason => { const r = dialog.kind === "void" ? voidLine(live.id, dialog.n, staffName, reason) : dialog.kind === "comp" ? compLine(live.id, dialog.n, staffName, reason) : compBill(live.id, staffName, reason);
        const ok = r === "Voided" || r === "Asked"; if (ok) setDialog(null); say(ok ? null : r, r === "Voided" ? "Item voided" : "Sent to a manager for approval"); }} />}
    {live && dialog?.kind === "pay" && <PayDialog total={totals!.total} onClose={() => setDialog(null)} onPay={method => { if (say(payOrder(live.id, method, staffName), `${naira(totals!.total)} paid by ${method.toLowerCase()}`)) setDialog(null); }} />}
    {live && dialog?.kind === "room" && <RoomChargeDialog total={totals!.total} onClose={() => setDialog(null)}
      onCharge={(r, guest) => { if (say(chargeToRoom(live.id, r, guest, staffName), `Charged to room ${r}`)) setDialog(null); }} />}
  </div>;
}

const Empty = ({ text }: { text: string }) => <div className="flex flex-1 items-center justify-center p-6 text-center text-sm" style={{ color: MUTED }}><span><ForkKnife size={22} className="mx-auto mb-2" />{text}</span></div>;
const Sum = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => <div className="flex justify-between py-0.5 text-sm" style={{ color: strong ? TEXT : MUTED, fontWeight: strong ? 600 : 400 }}><span>{k}</span><span>{v}</span></div>;
const IconBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) =>
  <button aria-label={label} onClick={onClick} className="flex h-8 w-8 items-center justify-center rounded-lg border" style={{ borderColor: BORDER, color: TEXT }}>{children}</button>;

function ReasonDialog({ title, sub, action, onClose, onSave }: { title: string; sub: string; action: string; onClose: () => void; onSave: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return <Dialog title={title} sub={sub} onClose={onClose} footer={<><BtnO label="Cancel" onClick={onClose} /><BtnP label={action} onClick={() => onSave(reason)} /></>}>
    <Field label="Reason" htmlFor="pos-reason"><input id="pos-reason" autoFocus value={reason} onChange={e => setReason(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
  </Dialog>;
}

function PayDialog({ total, onClose, onPay }: { total: number; onClose: () => void; onPay: (m: PayMethod) => void }) {
  const [method, setMethod] = useState<PayMethod>("Card");
  return <Dialog title="Take payment" sub={`${naira(total)} including VAT.`} onClose={onClose} footer={<><BtnO label="Cancel" onClick={onClose} /><BtnP label={`Take ${naira(total)}`} onClick={() => onPay(method)} /></>}>
    <Segmented label="Paid by" options={["Card", "Cash", "Transfer"] as const} value={method} onChange={setMethod} />
  </Dialog>;
}

function RoomChargeDialog({ total, onClose, onCharge }: { total: number; onClose: () => void; onCharge: (room: string, guest: string) => void }) {
  const [room, setRoom] = useState("");
  const [guest, setGuest] = useState("");
  return <Dialog title="Charge to room" sub={`${naira(total)} goes on the guest's bill. Ask the guest for their name and type it as they say it.`} onClose={onClose}
    footer={<><BtnO label="Cancel" onClick={onClose} /><BtnP label="Charge to room" onClick={() => onCharge(room, guest)} /></>}>
    <div className="space-y-4">
      <Field label="Room" htmlFor="rc-room"><select id="rc-room" value={room} onChange={e => setRoom(e.target.value)} className={controlClass} style={controlStyle()}>
        <option value="">Choose a room</option>{[...new Set(STAYS.map(s => s.room))].sort().map(r => <option key={r}>{r}</option>)}</select></Field>
      <Field label="Guest's name" htmlFor="rc-guest" hint="Must match the name on the booking."><input id="rc-guest" value={guest} onChange={e => setGuest(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
    </div>
  </Dialog>;
}

const COLUMNS = [["New", "Sent, not started"], ["Cooking", "Being made"], ["Ready", "Waiting to be served"]] as const;
const columnOf = (t: Ticket) => t.line.state === "Ready" ? "Ready" : t.line.startedAt ? "Cooking" : "New";

/** The kitchen's board: drag a ticket to the next column, or use its button. */
export function KitchenBoard({ add, staffName }: { add: Add; staffName: string }) {
  const [, redraw] = useState(0);
  const move = (id: string, to: "New" | "Cooking" | "Ready" | "Served") => { const [orderId, n] = id.split(":"); const r = moveTicket(orderId, Number(n), to, staffName); if (r) add({ type: "error", title: r }); redraw(x => x + 1); };
  const tickets = kitchenTickets();
  return <div>
    <div className="mb-4 flex items-baseline justify-between"><div>
      <h1 className="text-2xl font-semibold" style={{ color: TEXT, fontFamily: display }}>Kitchen</h1>
      <p className="text-sm" style={{ color: MUTED }}>Drag a ticket to the next column, or use its button. Ready tickets tell the restaurant.</p></div>
      <span className="text-sm" style={{ color: MUTED }}>{tickets.length} tickets</span></div>
    <DragArea onDrop={(id, to) => move(id, to as "New" | "Cooking" | "Ready")}>
      <div className="grid grid-cols-3 gap-4">
        {COLUMNS.map(([col, hint]) => { const here = tickets.filter(t => columnOf(t) === col);
          return <DropZone key={col} id={col} className="min-h-[420px] rounded-2xl border bg-white p-3" style={{ borderColor: BORDER }}>
            <h2 className="flex items-baseline justify-between px-1 pb-2 text-[15px] font-semibold" style={{ color: TEXT, fontFamily: display }}>{col}<span className="text-[12px] font-normal" style={{ color: MUTED }}>{here.length}, {hint.toLowerCase()}</span></h2>
            <div className="space-y-2">
              {here.map(t => { const id = `${t.orderId}:${t.line.n}`, late = mins(t.at) > 20 && col !== "Ready";
                return <DragCard key={id} id={id} label={`${lineLabel(t.line)} for ${t.where}, ${col}`} className="rounded-xl border bg-white p-3" style={{ borderColor: late ? "#FCA5A5" : BORDER }}>
                  <div className="flex items-baseline justify-between"><b className="text-sm" style={{ color: TEXT }}>{lineLabel(t.line)}</b><span className="text-[12px]" style={{ color: late ? ERROR : MUTED }}>{age(t.at)}</span></div>
                  <p className="text-[13px]" style={{ color: MUTED }}>{t.where[0].toUpperCase() + t.where.slice(1)}{t.line.note ? `. ${t.line.note}` : ""}</p>
                  <div className="mt-2 flex justify-end" onPointerDown={e => e.stopPropagation()}>
                    {col === "New" && <BtnO label="Start" onClick={() => move(id, "Cooking")} />}
                    {col === "Cooking" && <BtnO label="Ready" onClick={() => move(id, "Ready")} />}
                    {col === "Ready" && <BtnP label="Served" onClick={() => move(id, "Served")} />}
                  </div>
                </DragCard>; })}
              {!here.length && <p className="px-1 text-[13px]" style={{ color: MUTED }}>Nothing here.</p>}
            </div>
          </DropZone>; })}
      </div>
    </DragArea>
  </div>;
}

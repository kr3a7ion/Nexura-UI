// Restaurant & POS screens on mock/restaurant.ts (PRD E1, B): the till (floor, menu, bill) and the kitchen board.
import { useMemo, useRef, useState } from "react";
import { Bed, Clock, Minus, Plus, UtensilsCrossed } from "lucide-react";
import type { Screen, Toast } from "./constants";
import { BORDER, TEXT, MUTED, TEAL, TEAL_INK, WARNING_INK, display } from "./constants";
import { BRAND_COLOR, CARD_SHADOW, INK, STATUS, SURFACE, TONE, type BoardTone, type Status } from "./tokens";
import { BtnO, BtnP } from "./UIKit";
import { Dialog, DragArea, DragCard, DropZone, Field, Segmented, SplitView, controlClass, controlStyle, useShortcuts } from "./ui";
import { NUM, StatusPill } from "./suite/glass";
import { MainButton, PageHead, PlainButton } from "./suite/kit";
import { ApprovalPill, useApprovalsLive } from "./suite/ApprovalPill";
import { BoardCard, BoardColumn, ElapsedBadge, fmtSpan, useTicker, BoardGrid } from "./suite/board";
import { STAYS } from "./mock/frontOffice";
import { now } from "./mock/maintenance";
import { LATE_MINUTES, MOOD_WORD, billMood, floorCards, kitchenLine, restaurantToday, type BillMood } from "./mock/restaurant-posHome";
import { available } from "./mock/stores";
import { planInRoom } from "./mock/guestServices";
import { originOfOutOfStock } from "./mock/handshake";
import { HandshakeChip } from "./suite/handshake";
import {
  addLine, chargeToRoom, eightySixed, outOfStock, closedOrders, compBill, compLine, kitchenTickets, menu, menuItem, moveTicket, openOrder, openOrders, order, orderOnTable, orderTotals,
  payOrder, sendToKitchen, setLineQty, setMenuItem, voidLine, waitingApproval, where, type Order, type OrderLine, type PayMethod, type Ticket,
} from "./mock/restaurant";

type Add = (t: Omit<Toast, "id">) => void;
const naira = (n: number) => `₦${n.toLocaleString()}`;
/** A small tile's amount: ₦950, ₦9.5k, ₦14k. The full figure is in the tile's label. */
const shortNaira = (n: number) => n < 1000 ? `₦${n}` : n < 10000 ? `₦${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : `₦${Math.round(n / 1000)}k`;
// Ages run on the hotel clock (the business date), like every other record.
const mins = (d: Date) => Math.max(0, Math.round((now().getTime() - d.getTime()) / 60000));
const age = (d: Date) => { const m = mins(d); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const lineLabel = (l: OrderLine) => `${l.qty} × ${menuItem(l.itemId)?.name}`;
const stateColor = (l: OrderLine) => l.state === "Voided" || l.state === "Comped" ? INK.caption : l.state === "Ready" ? STATUS.ready.ink : INK.secondary;
const stateText = (l: OrderLine) => l.state === "Sent" ? (l.startedAt ? "Cooking" : "With the kitchen") : l.state === "New" ? "Not sent yet" : l.state;

/** Each live table state in the guide's status colours (see the Restaurant home). */
const MOOD_TONE: Record<BillMood, Status> = { approval: "vip", ready: "ready", kitchen: "dirty", seated: "checkedIn" };

/** The till's floor: every table as a small tile placed as the room is laid out, coloured by how its bill stands,
 *  then room service. */
export function Floor({ selected, onPick }: { selected?: string; onPick: (id: string) => void }) {
  const roomBills = openOrders().filter(o => o.room);
  return <div>
    <div className="grid grid-cols-4 gap-2">
      {floorCards().map(t => { const on = selected === t.id, free = t.mood === "free", tone = t.mood === "free" ? null : STATUS[MOOD_TONE[t.mood]];
        return <button key={t.id} type="button" onClick={() => onPick(t.id)} aria-pressed={on}
          aria-label={`Table ${t.id}, ${t.seats} seats, ${free ? "free" : `${MOOD_WORD[t.mood]}, ${naira(t.total)}`}`}
          className={`relative flex h-[72px] min-w-0 flex-col justify-between overflow-hidden rounded-xl p-2.5 text-left transition-transform duration-150 hover:-translate-y-px motion-reduce:transition-none ${free ? "border-2 border-dashed" : "border"}`}
          style={{ gridColumn: (t.col + 1) / 2, gridRow: (t.row + 1) / 2, borderColor: on ? BRAND_COLOR.solid : free ? "#D5DBEC" : SURFACE.line, backgroundColor: free ? SURFACE.subtle : SURFACE.card, boxShadow: on ? `0 0 0 2px ${BRAND_COLOR.solid}` : undefined }}>
          {tone && <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ backgroundImage: tone.bar }} />}
          <b className="text-[13px]" style={{ color: INK.primary, fontFamily: display }}>{t.id}</b>
          <span className="truncate text-[11px] font-semibold" style={{ color: tone ? tone.ink : INK.caption, ...NUM }}>{free ? `${t.seats} seats` : shortNaira(t.total)}</span>
        </button>; })}
    </div>
    <button type="button" onClick={() => onPick("room")} aria-pressed={selected === "room"} className="mt-3 flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm"
      style={{ borderColor: selected === "room" ? BRAND_COLOR.solid : SURFACE.line, boxShadow: selected === "room" ? `0 0 0 1px ${BRAND_COLOR.solid}` : undefined, color: INK.primary }}>
      <span className="flex items-center gap-2"><Bed size={16} />Room service</span>
      <span className="text-[12px] font-semibold" style={{ color: roomBills.length ? STATUS.dirty.ink : INK.caption }}>{roomBills.length ? `${roomBills.length} open` : "None open"}</span>
    </button>
  </div>;
}

type Pending = null | { kind: "void" | "comp"; n: number } | { kind: "compBill" } | { kind: "pay" } | { kind: "room" };

export function PosTerminal({ add, staffName, initialTable }: { add: Add; staffName: string; role: string; initialTable?: string }) {
  useApprovalsLive();
  const [, redraw] = useState(0);
  const refresh = () => redraw(n => n + 1);
  const fromBill = initialTable?.startsWith("ORD-") ? order(initialTable) : undefined;
  const [place, setPlace] = useState<string | undefined>(fromBill ? (fromBill.table ?? "room") : initialTable);
  const [roomOrder, setRoomOrder] = useState<string | undefined>(fromBill?.room ? fromBill.id : undefined);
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

  const panel = "min-w-0 rounded-2xl border bg-white", panelStyle = { borderColor: SURFACE.line, boxShadow: CARD_SHADOW };
  const addItem = (itemId: string) => { if (live) say(addLine(live.id, itemId, 1, staffName)); };
  const dragged = (id: string) => { const m = menuItem(id.slice(5));
    return m ? <div className="w-[180px] rounded-xl border bg-white p-3" style={{ borderColor: BRAND_COLOR.solid }}>
      <span className="block text-sm font-semibold" style={{ color: INK.primary }}>{m.name}</span>
      <span className="block text-sm font-bold" style={{ color: INK.primary, ...NUM }}>{naira(m.price)}</span>
    </div> : null; };
  return <DragArea overlay={dragged} onDrop={(id, to) => { if (to === "bill" && id.startsWith("menu:")) addItem(id.slice(5)); }}>
  <div className="flex flex-col gap-4 xl:h-[calc(100vh-190px)] xl:min-h-[560px] xl:flex-row">
    {/* Floor */}
    <section aria-label="Floor" className={`${panel} shrink-0 overflow-auto p-4 xl:w-[300px]`} style={panelStyle}>
      <h2 className="m-0 mb-3 text-[15px] font-semibold" style={{ color: INK.primary, fontFamily: display }}>Floor</h2>
      <Floor selected={place} onPick={id => { setPlace(id); setRoomOrder(undefined); setDialog(null); }} />
      {place === "room" && <div className="mt-3 space-y-1">{openOrders().filter(o => o.room).map(o =>
        <button key={o.id} type="button" onClick={() => setRoomOrder(o.id)} className="flex w-full justify-between rounded-lg px-3 py-2 text-sm" style={{ backgroundColor: roomOrder === o.id ? STATUS.checkedIn.pill : undefined, color: INK.primary }}>
          <span>Room {o.room}</span><span style={{ color: INK.caption, ...NUM }}>{naira(orderTotals(o.id).total)}</span></button>)}</div>}
    </section>

    {/* Menu */}
    <section aria-label="Menu" className={`${panel} flex flex-1 flex-col`} style={panelStyle}>
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3" style={{ borderColor: SURFACE.line }}>
        <input ref={search} aria-label="Search the menu" placeholder="Search the menu  ( / )" value={q} onChange={e => setQ(e.target.value)} className={`${controlClass} h-10 max-w-[220px]`} style={controlStyle()} />
        <Segmented label="Category" options={cats} value={cat} onChange={setCat} />
      </div>
      {eightySixed().length > 0 && <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5 text-[13px]" style={{ borderColor: SURFACE.line, backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>
        <b className="font-semibold">86'd now:</b>
        {eightySixed().map(o => <span key={o.item.id} className="inline-flex flex-wrap items-center gap-1.5">{o.item.name}, no {o.ingredient.toLowerCase()} <HandshakeChip origin={originOfOutOfStock(o)} /></span>)}
      </div>}
      <div className="grid flex-1 auto-rows-min grid-cols-2 gap-3 overflow-auto p-4 xl:grid-cols-3">
        {items.map(m => { const out = outOfStock(m), off = !m.available || !!out;
          const card = <>
            <span className="text-[11px] font-bold uppercase tracking-[0.05em]" style={{ color: INK.caption }}>{m.cat}</span>
            <span className="text-sm font-semibold leading-snug" style={{ color: INK.primary }}>{m.name}</span>
            <span className="mt-auto flex items-center justify-between gap-2 pt-1">
              <span className="whitespace-nowrap text-sm font-bold" style={{ color: off ? INK.caption : INK.primary, ...NUM }}>{off ? (!m.available ? "Not available" : "86'd, out of stock") : naira(m.price)}</span>
              {!off && live && <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full text-white" style={{ backgroundImage: BRAND_COLOR.gradient }}><Plus size={14} /></span>}
            </span>
          </>;
          const cls = "flex h-full min-h-[112px] w-full flex-col gap-1 rounded-2xl border p-4 text-left";
          return off || !live
            ? <div key={m.id} aria-disabled="true" title={out ? `No ${out.ingredient.toLowerCase()} left in the ${out.store} store` : undefined} className={cls} style={{ borderColor: SURFACE.line, backgroundColor: off ? SURFACE.subtle : SURFACE.card, opacity: off ? 0.6 : 1 }}>{card}</div>
            : <DragCard key={m.id} id={`menu:${m.id}`} label={`${m.name}, ${naira(m.price)}. Drag onto the bill or press to add`} className="rounded-2xl">
                <button type="button" onClick={() => addItem(m.id)} className={`${cls} transition-transform duration-150 hover:-translate-y-px motion-reduce:transition-none`} style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.card }}>{card}</button>
              </DragCard>; })}
        {!items.length && <p className="col-span-full m-0 text-sm" style={{ color: INK.caption }}>Nothing on the menu matches.</p>}
      </div>
      <p className="m-0 border-t px-4 py-2.5 text-[13px]" style={{ borderColor: SURFACE.line, color: INK.caption }}>{live ? "Press a dish to add it, or drag it onto the bill." : "Open a bill to add items."}</p>
    </section>

    {/* Bill */}
    <DropZone id="bill" className={`${panel} flex shrink-0 flex-col xl:w-[380px]`} style={panelStyle}>
    <section aria-label="Bill" className="flex min-h-0 flex-1 flex-col">
      {!place ? <Empty text="Choose a table on the floor, or room service." /> : !live ? <div className="p-5">
        <h2 className="m-0 text-[15px] font-semibold" style={{ color: INK.primary, fontFamily: display }}>{place === "room" ? "New room service bill" : `Table ${place}`}</h2>
        <p className="m-0 mt-1 text-sm" style={{ color: INK.caption }}>{place === "room" ? "For a guest staying in the hotel." : "No bill open on this table."}</p>
        <div className="mt-4 space-y-3">
          {place === "room" ? <Field label="Room" htmlFor="pos-room"><select id="pos-room" value={room} onChange={e => setRoom(e.target.value)} className={controlClass} style={controlStyle()}>
              <option value="">Choose a room</option>{[...new Set(STAYS.map(s => s.room))].sort().map(r => { const p = planInRoom(r); return <option key={r} value={r}>{r}{p && p.plan !== "Room only" ? ` · ${p.plan}` : ""}{p?.diet ? ` · ${p.diet}` : ""}</option>; })}</select></Field>
            : <Field label="Guests" htmlFor="pos-covers"><input id="pos-covers" inputMode="numeric" value={covers} onChange={e => setCovers(e.target.value.replace(/\D/g, ""))} className={controlClass} style={controlStyle()} /></Field>}
          <MainButton onClick={open}>Open bill</MainButton>
        </div>
      </div> : <>
        <header className="border-b px-5 py-4" style={{ borderColor: SURFACE.line }}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-[17px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{live.table ? `Table ${live.table}` : `Room ${live.room}`}</h2>
            <StatusPill status={MOOD_TONE[billMood(live)]} label={MOOD_WORD[billMood(live)]} />
          </div>
          <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.caption }}>{live.id} · {live.table ? `${live.covers} guests · ` : ""}opened {age(live.at)} ago by {live.openedBy}</p>
          {live.room && <PlanTags room={live.room} />}
        </header>
        <ul className="m-0 flex-1 list-none overflow-auto px-5 py-1">
          {!live.lines.length && <li className="my-3 rounded-xl border-2 border-dashed px-3 py-6 text-center text-sm" style={{ borderColor: "#D5DBEC", color: INK.caption }}>Drop dishes here, or press them on the menu.</li>}
          {live.lines.map(l => { const struck = l.state === "Voided" || l.state === "Comped";
            return <li key={l.n} className="py-2.5" style={{ borderTop: `1px solid ${SURFACE.line}` }}>
              <div className="flex items-baseline justify-between gap-2 text-sm"><span style={{ color: struck ? INK.caption : INK.primary, textDecoration: struck ? "line-through" : undefined }}>{lineLabel(l)}</span>
                <span className="font-semibold" style={{ color: struck ? INK.caption : INK.primary, ...NUM }}>{naira(l.qty * l.price)}</span></div>
              <div className="mt-1 flex items-center justify-between gap-2">
                {l.pending && l.pending.status !== "Approved" ? <ApprovalPill approval={l.pending} compact={l.pending.status === "Waiting"} />
                  : <span className="text-[12px] font-semibold" style={{ color: stateColor(l) }}>{stateText(l)}</span>}
                {l.state === "New" ? <span className="flex items-center gap-1">
                  <IconBtn label={`One fewer ${menuItem(l.itemId)?.name}`} onClick={() => say(setLineQty(live.id, l.n, l.qty - 1, staffName))}><Minus size={13} /></IconBtn>
                  <span className="w-6 text-center text-sm font-semibold" style={{ color: INK.primary, ...NUM }}>{l.qty}</span>
                  <IconBtn label={`One more ${menuItem(l.itemId)?.name}`} onClick={() => say(setLineQty(live.id, l.n, l.qty + 1, staffName))}><Plus size={13} /></IconBtn>
                </span> : !struck && l.pending?.status !== "Waiting" && <span className="flex gap-3 text-[12px] font-semibold">
                  <button type="button" onClick={() => setDialog({ kind: "void", n: l.n })} style={{ color: STATUS.vip.ink }}>Void</button>
                  <button type="button" onClick={() => setDialog({ kind: "comp", n: l.n })} style={{ color: BRAND_COLOR.solid }}>Give free</button></span>}
              </div>
            </li>; })}
        </ul>
        <footer className="border-t px-5 py-4" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.subtle }}>
          {live.compBill && (live.compBill.done ? <p className="m-0 mb-2 text-[13px] font-semibold" style={{ color: STATUS.ready.ink }}>Whole bill given free</p>
            : <div className="mb-2"><ApprovalPill approval={live.compBill.approval} /></div>)}
          <Sum k="Subtotal" v={naira(totals!.subtotal)} /><Sum k="VAT 7.5%" v={naira(totals!.vat)} />
          <div className="mt-1.5 flex items-baseline justify-between border-t pt-2" style={{ borderColor: SURFACE.line }}>
            <span className="text-sm font-semibold" style={{ color: INK.primary }}>Total</span>
            <span className="text-[24px] font-bold" style={{ color: INK.primary, fontFamily: display, ...NUM }}>{naira(totals!.total)}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <PlainButton onClick={() => say(sendToKitchen(live.id, staffName), "Sent to the kitchen")}>Send to kitchen</PlainButton>
            <PlainButton onClick={() => setDialog({ kind: "compBill" })}>Give whole bill free</PlainButton>
            <PlainButton onClick={() => setDialog({ kind: "room" })}>Charge to room</PlainButton>
            <MainButton className="!h-9" onClick={() => setDialog({ kind: "pay" })}>Take payment</MainButton>
          </div>
          {waitingApproval(live) && <p className="m-0 mt-2 text-[12px] font-semibold" style={{ color: STATUS.dirty.ink }}>Waiting for a manager. The bill closes once they decide.</p>}
        </footer>
      </>}
    </section>
    </DropZone>
  </div>
    {live && dialog && (dialog.kind === "void" || dialog.kind === "comp" || dialog.kind === "compBill") && <ReasonDialog
      title={dialog.kind === "void" ? "Void item" : dialog.kind === "comp" ? "Give item free" : "Give whole bill free"}
      sub={dialog.kind === "void" ? "Up to ₦5,000 goes through now; above that a manager approves it." : "A manager approves every free item."}
      action={dialog.kind === "void" ? "Void item" : "Ask to give free"} onClose={() => setDialog(null)}
      onSave={reason => { const r = dialog.kind === "void" ? voidLine(live.id, dialog.n, staffName, reason) : dialog.kind === "comp" ? compLine(live.id, dialog.n, staffName, reason) : compBill(live.id, staffName, reason);
        const ok = r === "Voided" || r === "Asked"; if (ok) setDialog(null); say(ok ? null : r, r === "Voided" ? "Item voided" : "Sent to a manager for approval"); }} />}
    {live && dialog?.kind === "pay" && <PayDialog total={totals!.total} onClose={() => setDialog(null)} onPay={method => { if (say(payOrder(live.id, method, staffName), `${naira(totals!.total)} paid by ${method.toLowerCase()}`)) setDialog(null); }} />}
    {live && dialog?.kind === "room" && <RoomChargeDialog total={totals!.total} onClose={() => setDialog(null)}
      onCharge={(r, guest) => { if (say(chargeToRoom(live.id, r, guest, staffName), `Charged to room ${r}`)) setDialog(null); }} />}
  </DragArea>;
}

const Empty = ({ text }: { text: string }) => <div className="flex flex-1 items-center justify-center p-6 text-center text-sm" style={{ color: INK.caption }}><span><UtensilsCrossed size={22} className="mx-auto mb-2" />{text}</span></div>;
const Sum = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between py-0.5 text-sm" style={{ color: INK.secondary }}><span>{k}</span><span style={NUM}>{v}</span></div>;
const IconBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) =>
  <button type="button" aria-label={label} onClick={onClick} className="flex h-8 w-8 items-center justify-center rounded-lg border bg-white" style={{ borderColor: SURFACE.line, color: INK.primary }}>{children}</button>;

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
        <option value="">Choose a room</option>{[...new Set(STAYS.map(s => s.room))].sort().map(r => { const p = planInRoom(r); return <option key={r} value={r}>{r}{p && p.plan !== "Room only" ? ` · ${p.plan}` : ""}{p?.diet ? ` · ${p.diet}` : ""}</option>; })}</select></Field>
      <Field label="Guest's name" htmlFor="rc-guest" hint="Must match the name on the booking."><input id="rc-guest" value={guest} onChange={e => setGuest(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
    </div>
  </Dialog>;
}

type Column = "New" | "Cooking" | "Ready";
const COLUMNS: { col: Column; title: string; tone: BoardTone; hint: string }[] = [
  { col: "New", title: "Waiting", tone: "todo", hint: "No new tickets" },
  { col: "Cooking", title: "Cooking", tone: "doing", hint: "Nothing on the stove" },
  { col: "Ready", title: "Ready to serve", tone: "done", hint: "Nothing waiting at the pass" },
];
/** Where a ticket goes, short enough for a pill: "Table T02" or "Room 202". */
const placeOf = (orderId: string) => { const o = order(orderId); return o?.table ? `Table ${o.table}` : `Room ${o?.room ?? ""}`; };
const columnOf = (t: Ticket): Column => t.line.state === "Ready" ? "Ready" : t.line.startedAt ? "Cooking" : "New";

/** The kitchen's board (design guide Screen 3): drag a ticket to the next column, or use its button. A drop is only a
 *  shortcut for the button; moveTicket decides, and dropping a ticket on its own column does nothing. */
export function KitchenBoard({ add, staffName }: { add: Add; staffName: string }) {
  useTicker();
  const [, redraw] = useState(0);
  const move = (id: string, to: Column | "Served") => {
    const [orderId, n] = id.split(":");
    const r = moveTicket(orderId, Number(n), to, staffName);
    if (r) add({ type: "error", title: r });
    else if (to === "Served") add({ type: "success", title: "Served" });
    redraw(x => x + 1);
  };
  const tickets = kitchenTickets();
  const line = kitchenLine();
  const drop = (id: string, to: string) => { const t = tickets.find(x => `${x.orderId}:${x.line.n}` === id); if (t && columnOf(t) !== to) move(id, to as Column); };
  return <div>
    <PageHead title="Kitchen" sub={`Drag a ticket to the next column, or use its button. Ready tickets tell the restaurant. A ticket gets a red edge after ${LATE_MINUTES} minutes.`}
      actions={<span className="flex flex-wrap gap-2">
        <StatusPill status={line.late ? "dirty" : "ready"} label={line.late ? `${line.late} late` : "Nothing late"} />
        {line.oldest !== null && <StatusPill status="checkedIn" label={`Oldest ${age(new Date(now().getTime() - line.oldest * 60000))}`} />}
      </span>} />
    <DragArea onDrop={drop}>
      <BoardGrid tabs={COLUMNS.map(({ col, title }) => ({ id: col, title, count: tickets.filter(t => columnOf(t) === col).length }))} className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {COLUMNS.map(({ col, title, tone, hint }) => { const here = tickets.filter(t => columnOf(t) === col).sort((a, b) => a.at.getTime() - b.at.getTime());
          return <BoardColumn key={col} id={col} title={title} tone={tone} count={here.length} hint={hint}>
            {here.map(t => { const id = `${t.orderId}:${t.line.n}`, late = mins(t.at) > LATE_MINUTES && col !== "Ready";
              return <BoardCard key={id} id={id} label={`${lineLabel(t.line)} for ${t.where}, ${title}${late ? ", late" : ""}`} urgency={late ? STATUS.vip.ink : undefined}>
                <div className="flex items-center justify-between gap-2">
                  <StatusPill status={t.line.state === "Ready" ? "ready" : "checkedIn"} label={placeOf(t.orderId)} />
                  <ElapsedBadge text={`${fmtSpan(now().getTime() - t.at.getTime())} waiting`} color={late ? STATUS.vip.ink : INK.caption} strong={late} />
                </div>
                <div>
                  <p className="m-0 text-[30px] font-bold leading-none" style={{ color: INK.primary, fontFamily: display, ...NUM }}>{t.line.qty}<span className="ml-1 text-[18px]" style={{ color: INK.caption }}>×</span></p>
                  <b className="mt-1.5 line-clamp-2 block text-[15px] leading-5" style={{ color: INK.primary }}>{menuItem(t.line.itemId)?.name}</b>
                  {t.line.note && <p className="m-0 mt-1 line-clamp-2 text-[12px]" style={{ color: INK.secondary }}>{t.line.note}</p>}
                </div>
                <div className="flex items-center justify-between gap-2">
                  {late ? <StatusPill status="vip" label="Late" /> : <span />}
                  <span className="shrink-0" onPointerDown={e => e.stopPropagation()}>
                    {col === "New" && <PlainButton onClick={() => move(id, "Cooking")}>Start</PlainButton>}
                    {col === "Cooking" && <PlainButton onClick={() => move(id, "Ready")}>Ready</PlainButton>}
                    {col === "Ready" && <MainButton className="!h-9" onClick={() => move(id, "Served")}>Served</MainButton>}
                  </span>
                </div>
              </BoardCard>; })}
          </BoardColumn>; })}
      </BoardGrid>
    </DragArea>
  </div>;
}

// ── The rest of the department (R3): menu setup, room service, room charges and takings, all list-and-detail.
const Head = ({ title, sub, actions }: { title: string; sub: string; actions?: React.ReactNode }) => <div className="mb-4 flex items-start justify-between gap-4"><div>
  <h1 className="text-2xl font-semibold" style={{ color: TEXT, fontFamily: display }}>{title}</h1><p className="mt-0.5 text-sm" style={{ color: MUTED }}>{sub}</p></div>{actions}</div>;
const Pair = ({ k, v, color }: { k: string; v: React.ReactNode; color?: string }) =>
  <div className="flex justify-between gap-3 py-1.5 text-sm" style={{ borderTop: `1px solid ${BORDER}` }}><span style={{ color: MUTED }}>{k}</span><span style={{ color: color ?? TEXT }}>{v}</span></div>;
const Panel = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) =>
  <div className="p-5"><h2 className="text-base font-semibold" style={{ color: TEXT, fontFamily: display }}>{title}</h2>{sub && <p className="mt-0.5 text-sm" style={{ color: MUTED }}>{sub}</p>}<div className="mt-4">{children}</div></div>;
const linesOf = (o: Order) => o.lines.map(l => <Pair key={l.n} k={lineLabel(l)} v={l.state === "Voided" || l.state === "Comped" ? l.state : naira(l.qty * l.price)} color={l.state === "Voided" || l.state === "Comped" ? MUTED : undefined} />);

export function MenuSetup({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [cat, setCat] = useState("All");
  const [selected, setSelected] = useState<string>();
  const [price, setPrice] = useState("");
  useShortcuts({ Escape: () => setSelected(undefined) });
  const cats = ["All", ...new Set(menu().map(m => m.cat))];
  const rows = menu().filter(m => cat === "All" || m.cat === cat), open = rows.find(m => m.id === selected);
  const save = (patch: { price?: number; available?: boolean }, ok: string) => { const r = setMenuItem(staffName, role, open!.id, patch); add(r ? { type: "error", title: r } : { type: "success", title: ok }); redraw(n => n + 1); };
  return <div>
    <Head title="Menu" sub="What the till sells. The restaurant's supervisors and managers change prices and switch items off. Drinks sold as they are come off their store." />
    <SplitView rows={rows} rowKey={m => m.id} rowLabel={m => m.name} selected={selected} onSelect={k => { setSelected(k); setPrice(String(menuItem(k ?? "")?.price ?? "")); }} empty="Nothing in this category."
      toolbar={<><Segmented label="Category" options={cats} value={cat} onChange={setCat} /><span className="ml-auto text-[13px]" style={{ color: MUTED }}>{rows.length} items</span></>}
      columns={[{ label: "Item", cell: m => <b>{m.name}</b> }, { label: "Category", cell: m => m.cat }, { label: "Price", cell: m => naira(m.price) },
        { label: "On the till", cell: m => <span style={{ color: m.available ? TEAL_INK : MUTED }}>{m.available ? "Available" : "Switched off"}</span> },
        { label: "Comes off", cell: m => m.stock ? `${m.stock.store} store` : "Nothing" }]}
      detail={open && <Panel title={open.name} sub={open.cat}>
        <Pair k="Price" v={naira(open.price)} />
        <Pair k="Comes off" v={open.stock ? `${open.stock.qty} from the ${open.stock.store}, ${available(open.stock.store, open.stock.sku)} free` : "Nothing (made in the kitchen)"} />
        <div className="mt-4 flex items-end gap-2"><div className="w-36"><Field label="New price (₦)" htmlFor="mn-price"><input id="mn-price" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value.replace(/\D/g, ""))} className={controlClass} style={controlStyle()} /></Field></div>
          <BtnO label="Save price" onClick={() => save({ price: Number(price) }, `${open.name} now ${naira(Number(price))}`)} /></div>
        <div className="mt-3"><BtnO label={open.available ? "Switch off on the till" : "Switch on on the till"} onClick={() => save({ available: !open.available }, `${open.name} ${open.available ? "switched off" : "back on the till"}`)} /></div>
      </Panel>} />
  </div>;
}

export function RoomServiceOrders({ nav }: { nav: (s: Screen, label: string, param?: string) => void }) {
  const [selected, setSelected] = useState<string>();
  useShortcuts({ Escape: () => setSelected(undefined) });
  const rows = [...openOrders(), ...closedOrders()].filter(o => o.room), open = rows.find(o => o.id === selected);
  return <div>
    <Head title="Room service" sub="Bills for guests in their rooms. Open one on the till to add items, send them to the kitchen and charge the room." actions={<BtnP label="New room service bill" onClick={() => nav("pos-terminal", "POS Terminal", "room")} />} />
    <SplitView rows={rows} rowKey={o => o.id} rowLabel={o => `${o.id}, room ${o.room}`} selected={selected} onSelect={setSelected} empty="No room service bills yet."
      columns={[{ label: "Bill", cell: o => <b>{o.id}</b> }, { label: "Room", cell: o => o.room }, { label: "Items", cell: o => o.lines.length },
        { label: "Total", cell: o => naira(o.status === "Open" ? orderTotals(o.id).total : o.amount ?? 0) }, { label: "Status", cell: o => <span style={{ color: o.status === "Open" ? WARNING_INK : TEAL_INK }}>{o.status}</span> }]}
      detail={open && <Panel title={`${open.id}, room ${open.room}`} sub={`Opened by ${open.openedBy}`}>{linesOf(open)}
        <Pair k="Total" v={<b>{naira(open.status === "Open" ? orderTotals(open.id).total : open.amount ?? 0)}</b>} />
        {open.status === "Open" && <div className="mt-4"><BtnP label="Open on the till" onClick={() => nav("pos-terminal", "POS Terminal", open.id)} /></div>}
      </Panel>} />
  </div>;
}

export function RoomChargesToday() {
  const [selected, setSelected] = useState<string>();
  useShortcuts({ Escape: () => setSelected(undefined) });
  const rows = closedOrders().filter(o => o.status === "Charged to room"), open = rows.find(o => o.id === selected);
  return <div>
    <Head title="Room charges" sub="Bills charged to a guest's room. Each is one line on the guest's bill at the front desk." />
    <SplitView rows={rows} rowKey={o => o.id} rowLabel={o => `${o.id}, ${o.guest}`} selected={selected} onSelect={setSelected} empty="Nothing charged to a room yet."
      columns={[{ label: "Bill", cell: o => <b>{o.id}</b> }, { label: "Room", cell: o => STAYS.find(s => s.id === o.stayId)?.room ?? "Checked out" }, { label: "Guest", cell: o => o.guest },
        { label: "Total", cell: o => naira(o.amount ?? 0) }, { label: "Charged by", cell: o => o.closedBy }]}
      detail={open && <Panel title={open.id} sub={`${open.guest}, ${where(open)}`}>{linesOf(open)}<Pair k="Total with VAT" v={<b>{naira(open.amount ?? 0)}</b>} /></Panel>} />
  </div>;
}

export function TakingsToday() {
  const [method, setMethod] = useState<"All" | PayMethod | "Room">("All");
  const [selected, setSelected] = useState<string>();
  useShortcuts({ Escape: () => setSelected(undefined) });
  const t = restaurantToday().takings, sum = t.Cash + t.Card + t.Transfer + t.Room;
  const rows = closedOrders().filter(o => method === "All" || (method === "Room" ? o.status === "Charged to room" : o.method === method)), open = rows.find(o => o.id === selected);
  return <div>
    <Head title="Takings" sub="What the restaurant took, by how it was paid. Count the cash drawer against the cash figure." />
    <div className="mb-4 grid grid-cols-5 gap-3">
      {([["All", sum], ["Cash", t.Cash], ["Card", t.Card], ["Transfer", t.Transfer], ["Room", t.Room]] as const).map(([k, v]) =>
        <button key={k} onClick={() => setMethod(k)} aria-pressed={method === k} className="rounded-xl border bg-white px-4 py-3 text-left" style={{ borderColor: method === k ? TEAL : BORDER, boxShadow: method === k ? `0 0 0 1px ${TEAL}` : undefined }}>
          <span className="block text-[13px]" style={{ color: MUTED }}>{k === "All" ? "Everything" : k === "Room" ? "Charged to rooms" : k}</span><span className="text-lg font-semibold" style={{ color: TEXT }}>{naira(v)}</span></button>)}
    </div>
    <SplitView rows={rows} rowKey={o => o.id} rowLabel={o => o.id} selected={selected} onSelect={setSelected} empty="No bills closed this way yet."
      columns={[{ label: "Bill", cell: o => <b>{o.id}</b> }, { label: "Where", cell: o => where(o) }, { label: "Paid by", cell: o => o.status === "Charged to room" ? `Room, ${o.guest}` : o.method },
        { label: "Total", cell: o => naira(o.amount ?? 0) }, { label: "Closed by", cell: o => o.closedBy }]}
      detail={open && <Panel title={open.id} sub={where(open)}>{linesOf(open)}<Pair k="Total with VAT" v={<b>{naira(open.amount ?? 0)}</b>} /></Panel>} />
  </div>;
}

/** H3: the room's meal plan and dietary note, from the booking (mock/guestServices.ts). */
export function PlanTags({ room }: { room: string }) {
  const p = planInRoom(room); if (!p || (p.plan === "Room only" && !p.diet)) return null;
  return <div className="mt-2 flex flex-wrap gap-1.5">
    {p.plan !== "Room only" && <StatusPill status="group" label={p.plan} />}
    {p.diet && <StatusPill status="vip" label={p.diet} />}
  </div>;
}

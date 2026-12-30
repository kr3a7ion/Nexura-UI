// Restaurant & POS screens on mock/restaurant.ts (PRD E1, B): the till (floor, menu, bill) and the kitchen board.
import { papersFor } from "./suite/Paper";
import { vatLabel } from "./mock/tax";
import { useMemo, useRef, useState } from "react";
import { Bed, Minus, Plus, UtensilsCrossed } from "lucide-react";
import type { Screen, Toast } from "./constants";
import { display } from "./constants";
import { BRAND_COLOR, CARD_SHADOW, INK, STATUS, SURFACE, TONE, type BoardTone, type Status } from "./tokens";
import { Dialog, DragArea, DragCard, DropZone, Field, Segmented, controlClass, controlStyle, useShortcuts } from "./ui";
import { DataTable, Drawer, Facts, FilterBar, isoDay, shortDate } from "./suite/layouts";
import { NUM, StatusPill } from "./suite/glass";
import { Figure, MainButton, PageHead, PlainButton } from "./suite/kit";
import { ApprovalPill, useApprovalsLive } from "./suite/ApprovalPill";
import { BoardCard, BoardColumn, ElapsedBadge, fmtSpan, useTicker, BoardGrid } from "./suite/board";
import { STAYS } from "./mock/frontOffice";
import { now } from "./mock/maintenance";
import { LATE_MINUTES, MOOD_WORD, billMood, floorCards, kitchenLine, restaurantToday, type BillMood } from "./mock/restaurant-posHome";
import { available, items, onHand, type StoreName } from "./mock/stores";
import { planInRoom } from "./mock/guestServices";
import { originOfOutOfStock } from "./mock/handshake";
import { HandshakeChip } from "./suite/handshake";
import {
  addMenuItem, addTable,
  addLine, canChangeMenu, chargeToRoom, eightySixed, outOfStock, closedOrders, compBill, compLine, kitchenTickets, menu, menuItem, moveTicket, openOrder, openOrders, order, orderOnTable, orderTotals,
  payOrder, readPrice, sendToKitchen, setLineQty, setMenuItem, voidLine, waitingApproval, where, tables, type MenuItem, type Order, type OrderLine, type PayMethod, type Ticket,
} from "./mock/restaurant";
import { addBooking, booking, bookings, cancelBooking, clashOn, completeBooking, coversBySlot, dayOffset, freeTablesFor, markNoShow, seatBooking, seatWalkIn, stayOf, timeOf, type Booking, type BookingStatus, type NewBooking } from "./mock/dining";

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
          style={{ gridColumn: (t.col + 1) / 2, gridRow: (t.row + 1) / 2, borderColor: on ? BRAND_COLOR.solid : free ? SURFACE.lineStrong : SURFACE.line, backgroundColor: free ? SURFACE.subtle : SURFACE.card, boxShadow: on ? `0 0 0 2px ${BRAND_COLOR.solid}` : undefined }}>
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
          {!live.lines.length && <li className="my-3 rounded-xl border-2 border-dashed px-3 py-6 text-center text-sm" style={{ borderColor: SURFACE.lineStrong, color: INK.caption }}>Drop dishes here, or press them on the menu.</li>}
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
          <Sum k="Subtotal" v={naira(totals!.subtotal)} /><Sum k={vatLabel()} v={naira(totals!.vat)} />
          <div className="mt-1.5 flex items-baseline justify-between border-t pt-2" style={{ borderColor: SURFACE.line }}>
            <span className="text-sm font-semibold" style={{ color: INK.primary }}>Total</span>
            <span className="text-[24px] font-bold" style={{ color: INK.primary, fontFamily: display, ...NUM }}>{naira(totals!.total)}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <PlainButton onClick={() => { const why = sendToKitchen(live.id, staffName); say(why, "Sent to the kitchen"); if (!why) papersFor(["Kitchen ticket when an order is sent", live.id]); }}>Send to kitchen</PlainButton>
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
  return <Dialog title={title} sub={sub} onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave(reason)}>{action}</MainButton></>}>
    <Field label="Reason" htmlFor="pos-reason"><input id="pos-reason" autoFocus value={reason} onChange={e => setReason(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
  </Dialog>;
}

function PayDialog({ total, onClose, onPay }: { total: number; onClose: () => void; onPay: (m: PayMethod) => void }) {
  const [method, setMethod] = useState<PayMethod>("Card");
  return <Dialog title="Take payment" sub={`${naira(total)} including VAT.`} onClose={onClose} footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onPay(method)}>{`Take ${naira(total)}`}</MainButton></>}>
    <Segmented label="Paid by" options={["Card", "Cash", "Transfer"] as const} value={method} onChange={setMethod} />
  </Dialog>;
}

function RoomChargeDialog({ total, onClose, onCharge }: { total: number; onClose: () => void; onCharge: (room: string, guest: string) => void }) {
  const [room, setRoom] = useState("");
  const [guest, setGuest] = useState("");
  return <Dialog title="Charge to room" sub={`${naira(total)} goes on the guest's bill. Ask the guest for their name and type it as they say it.`} onClose={onClose}
    footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onCharge(room, guest)}>Charge to room</MainButton></>}>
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
// The dietary note of the guest whose room ordered, so the kitchen sees an allergy on the ticket itself.
const dietOf = (orderId: string) => { const room = order(orderId)?.room; return room ? planInRoom(room)?.diet : undefined; };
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
                  {dietOf(t.orderId) && <p className="m-0 mt-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold" style={{ backgroundColor: STATUS.vip.pill, color: STATUS.vip.ink }}>{dietOf(t.orderId)}</p>}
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

// ── The rest of the department (WP4): menu, dining bookings, room service, room charges and takings, all on the shared
// List layout (suite/layouts.tsx). A row opens its record in a side drawer.

/** A bill's lines for a drawer: voided and comped lines stay listed, in grey, so the bill reads as the guest saw it. */
const billFacts = (o: Order, totalLabel: string, total: number): [string, React.ReactNode][] => [
  ...o.lines.map((l): [string, React.ReactNode] => [lineLabel(l), l.state === "Voided" || l.state === "Comped"
    ? <span style={{ color: INK.caption }}>{l.state}</span> : naira(l.qty * l.price)]),
  [totalLabel, <b key="t" style={NUM}>{naira(total)}</b>],
];
const billTotal = (o: Order) => o.status === "Open" ? orderTotals(o.id).total : o.amount ?? 0;
const amount = (n: number) => <span style={NUM}>{naira(n)}</span>;

type MenuChip = "All" | string;
export function MenuSetup({ add, staffName, role }: { add: Add; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<MenuChip>("All");
  const [openId, setOpenId] = useState<string>();
  const [price, setPrice] = useState("");
  const canEdit = canChangeMenu(staffName, role);
  const [adding, setAdding] = useState<null | "dish" | "table">(null);
  const added = (r: string | null, ok: string) => { add(r ? { type: "error", title: r } : { type: "success", title: ok }); if (!r) setAdding(null); };
  const all = menu();
  const chips = ["All", ...new Set(all.map(m => m.cat))].map(c => ({ id: c, label: c, count: c === "All" ? all.length : all.filter(m => m.cat === c).length }));
  const rows = all.filter(m => (cat === "All" || m.cat === cat) && m.name.toLowerCase().includes(q.trim().toLowerCase()));
  const open = openId ? menuItem(openId) : undefined;
  const save = (patch: { price?: number; available?: boolean }, ok: string) => {
    const r = setMenuItem(staffName, role, open!.id, patch);
    add(r ? { type: "error", title: r } : { type: "success", title: ok });
    redraw(n => n + 1);
  };
  const onTill = (m: MenuItem) => { const out = m.available && outOfStock(m);
    return !m.available ? <StatusPill status="outOfOrder" label="Switched off" /> : out ? <StatusPill status="dirty" label="Out of stock" /> : <StatusPill status="ready" label="On the till" />; };
  return <div>
    <PageHead title="Menu" sub={canEdit ? "What the till sells. Tap a dish to change its price or switch it off. Drinks sold as they are come off their store." : "What the till sells. Only the restaurant's supervisors and managers change prices or switch dishes off."}
      actions={canEdit ? <span className="flex flex-wrap gap-2"><PlainButton onClick={() => setAdding("table")}>Add a table</PlainButton><MainButton onClick={() => setAdding("dish")}><Plus size={16} />Add a dish</MainButton></span> : undefined} />
    <FilterBar query={q} onQuery={setQ} placeholder="Search dishes" chips={chips} chip={cat} onChip={setCat} />
    <DataTable rows={rows} rowKey={m => m.id} rowLabel={m => m.name} onRow={m => { setOpenId(m.id); setPrice(String(m.price)); }}
      empty={all.length ? { title: "No dishes match", body: "Try another word or category." }
        : { title: "The menu is empty", body: "Add the first dish or drink and the till can sell it.", action: canEdit ? <MainButton onClick={() => setAdding("dish")}><Plus size={16} />Add a dish</MainButton> : undefined }}
      columns={[
        { label: "Dish", cell: m => <b style={{ color: INK.primary }}>{m.name}</b> },
        { label: "Category", cell: m => m.cat, phoneHide: true },
        { label: "Price", cell: m => amount(m.price), align: "right" },
        { label: "On the till", cell: onTill },
        { label: "Comes off", cell: m => m.stock ? `${m.stock.store} store` : m.needs ? `Needs ${m.needs.store} stock` : "Nothing", phoneHide: true },
      ]} />
    {adding === "dish" && <DishDialog onClose={() => setAdding(null)} onSave={x => added(addMenuItem(staffName, role, x), `${x.name.trim()} is on the menu`)} />}
    {adding === "table" && <TableDialog onClose={() => setAdding(null)} onSave={(id, seats) => added(addTable(staffName, role, id, seats), `Table ${id.trim().toUpperCase()} added`)} />}
    {open && <Drawer eyebrow={open.cat} title={open.name} onClose={() => setOpenId(undefined)}
      footer={canEdit ? <PlainButton full danger={open.available} onClick={() => save({ available: !open.available }, `${open.name} ${open.available ? "switched off" : "back on the till"}`)}>
        {open.available ? "Switch off on the till" : "Switch on on the till"}</PlainButton> : undefined}>
      <Facts rows={[
        ["Price", amount(open.price)],
        ["On the till", onTill(open)],
        ["Comes off", open.stock ? `${open.stock.qty} from the ${open.stock.store} store, ${available(open.stock.store, open.stock.sku)} free` : "Nothing (made in the kitchen)"],
        ...(open.needs ? [["Needs", `${outOfStock(open)?.ingredient ?? open.needs.sku} from the ${open.needs.store} store`] as [string, React.ReactNode]] : []),
      ]} />
      {canEdit ? <div className="mt-5 flex items-end gap-2">
        <div className="min-w-0 flex-1"><Field label="New price (₦)" htmlFor="mn-price"><input id="mn-price" inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} className={controlClass} style={controlStyle()} /></Field></div>
        <MainButton disabled={readPrice(price) === open.price} onClick={() => save({ price: readPrice(price) }, `${open.name} now ${naira(readPrice(price))}`)}>Save price</MainButton>
      </div> : <p className="m-0 mt-5 text-[13px]" style={{ color: INK.caption }}>Only the restaurant's supervisors and managers change prices or switch dishes off.</p>}
    </Drawer>}
  </div>;
}

const textInput = (id: string, value: string, set: (v: string) => void, digits = false) =>
  <input id={id} value={value} inputMode={digits ? "numeric" : undefined} onChange={e => set(digits ? e.target.value.replace(/\D/g, "") : e.target.value)} className={controlClass} style={controlStyle()} />;

function DishDialog({ onClose, onSave }: { onClose: () => void; onSave: (x: { name: string; cat: string; price: number; stock?: { store: StoreName; sku: string } }) => void }) {
  const [f, setF] = useState({ name: "", cat: "", price: "", stock: "" });
  const set = (k: keyof typeof f) => (v: string) => setF(p => ({ ...p, [k]: v }));
  const cats = [...new Set(["Starters", "Mains", "Drinks", "Desserts", ...menu().map(m => m.cat)])];
  const save = () => { const [store, sku] = f.stock.split("|"); onSave({ name: f.name, cat: f.cat, price: readPrice(f.price), stock: sku ? { store: store as StoreName, sku } : undefined }); };
  return <Dialog title="Add a dish or drink" sub="It goes on the till straight away." onClose={onClose}
    footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={save}>Add to the menu</MainButton></>}>
    <Field label="Name" htmlFor="nd-name" required>{textInput("nd-name", f.name, set("name"))}</Field>
    <div className="grid grid-cols-2 gap-4">
      <Field label="Category" htmlFor="nd-cat" required hint="Pick one or type a new one.">
        <input id="nd-cat" list="nd-cats" value={f.cat} onChange={e => set("cat")(e.target.value)} className={controlClass} style={controlStyle()} />
        <datalist id="nd-cats">{cats.map(c => <option key={c} value={c} />)}</datalist>
      </Field>
      <Field label="Price (₦)" htmlFor="nd-price" required hint={`Before ${vatLabel()}.`}><input id="nd-price" inputMode="decimal" value={f.price} onChange={e => set("price")(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
    </div>
    <Field label="Comes off a store" htmlFor="nd-stock" hint="For something sold as it is, such as a bottle of water.">
      <select id="nd-stock" value={f.stock} onChange={e => set("stock")(e.target.value)} className={controlClass} style={controlStyle()}>
        <option value="">Nothing (made in the kitchen)</option>
        {(["Bar", "Kitchen"] as StoreName[]).flatMap(s => items().filter(i => s in i.min || onHand(s, i.sku) > 0).map(i => <option key={`${s}${i.sku}`} value={`${s}|${i.sku}`}>{i.name}, {s} store</option>))}
      </select>
    </Field>
  </Dialog>;
}

function TableDialog({ onClose, onSave }: { onClose: () => void; onSave: (id: string, seats: number) => void }) {
  const [id, setId] = useState(""), [seats, setSeats] = useState("4");
  return <Dialog title="Add a table" sub="It takes the next free place on the till's floor plan." onClose={onClose}
    footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave(id, Number(seats))}>Add the table</MainButton></>}>
    <div className="grid grid-cols-2 gap-4">
      <Field label="Table number" htmlFor="nt-id" required>{textInput("nt-id", id, setId)}</Field>
      <Field label="Seats" htmlFor="nt-seats" required>{textInput("nt-seats", seats, setSeats, true)}</Field>
    </div>
  </Dialog>;
}

const BOOKING_TONE: Record<BookingStatus, Status> = { Booked: "checkedIn", Seated: "ready", Completed: "outOfOrder", "No-show": "vip", Cancelled: "outOfOrder" };
type DayChip = "earlier" | "today" | "tomorrow" | "later" | "all";
const DAY_WORD: Record<DayChip, string> = { earlier: "Earlier", today: "Today", tomorrow: "Tomorrow", later: "Later", all: "All" };
const dayChip = (b: Booking): DayChip => { const d = dayOffset(b.at); return d < 0 ? "earlier" : d === 0 ? "today" : d === 1 ? "tomorrow" : "later"; };

/** Dining reservations: tables booked ahead. Seating a party opens their bill on the till (mock/dining.ts). */
export function DiningReservations({ add, staffName, nav }: { add: Add; staffName: string; nav: (s: Screen, label: string, param?: string) => void }) {
  const [, redraw] = useState(0);
  const [q, setQ] = useState("");
  const [day, setDay] = useState<DayChip>("today");
  const [openId, setOpenId] = useState<string>();
  const [dialog, setDialog] = useState<null | "new" | "walkin" | "cancel">(null);
  const all = bookings();
  const chips = (["earlier", "today", "tomorrow", "later", "all"] as DayChip[]).map(id => ({ id, label: DAY_WORD[id], count: id === "all" ? all.length : all.filter(b => dayChip(b) === id).length })).filter(c => c.id !== "earlier" || c.count > 0);
  const rows = all.filter(b => (day === "all" || dayChip(b) === day) && `${b.guest} ${b.table} ${b.id}`.toLowerCase().includes(q.trim().toLowerCase()));
  const today = all.filter(b => dayChip(b) === "today");
  const liveToday = today.filter(b => b.status === "Booked" || b.status === "Seated");
  const slots = coversBySlot(now());
  const open = openId ? booking(openId) : undefined;
  const act = (r: string | null, ok: string) => { add(r ? { type: "error", title: r } : { type: "success", title: ok }); redraw(n => n + 1); return !r; };
  return <div>
    <PageHead title="Dining reservations" sub="Tables booked ahead. A booking holds its table for two hours. Seating the party opens their bill on the till."
      actions={<span className="flex flex-wrap gap-2"><PlainButton onClick={() => setDialog("walkin")}>Seat a walk-in</PlainButton><MainButton onClick={() => setDialog("new")}><Plus size={16} />New booking</MainButton></span>} />
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure label="Booked today" value={String(liveToday.length)} note={`${today.filter(b => b.status === "Seated").length} seated now`} tone="checkedIn" />
      <Figure label="Covers today" value={String(liveToday.reduce((s, b) => s + b.party, 0))} note="Guests expected" tone="ready" />
      <Figure label="VIP today" value={String(liveToday.filter(b => b.vip).length)} note="Special attention" tone="vip" />
      <Figure label="No-shows" value={String(today.filter(b => b.status === "No-show").length)} note="Today" tone="dirty" />
    </div>
    {slots.length > 0 && <CoverStrip slots={slots} />}
    <FilterBar query={q} onQuery={setQ} placeholder="Search guest or table" chips={chips} chip={day} onChip={setDay} />
    <DataTable rows={rows} rowKey={b => b.id} rowLabel={b => `${b.guest}, ${timeOf(b.at)}, table ${b.table}`} onRow={b => setOpenId(b.id)}
      empty={{ title: "No bookings", body: day === "today" ? "Nothing booked for today yet." : "Nothing booked for these days.", action: <MainButton onClick={() => setDialog("new")}>New booking</MainButton> }}
      columns={[
        { label: "Guest", cell: b => <span className="flex min-w-0 items-center gap-1.5"><b className="truncate" style={{ color: INK.primary }}>{b.guest}</b>{b.vip && <StatusPill status="vip" label="VIP" />}{b.stayId && <StatusPill status="group" label={`Room ${stayOf(b)?.room ?? ""}`} />}</span> },
        { label: "Time", cell: b => <span style={NUM}>{day === "today" ? timeOf(b.at) : `${shortDate(b.at)}, ${timeOf(b.at)}`}</span> },
        { label: "Party", cell: b => <span style={NUM}>{b.party}</span>, align: "right" },
        { label: "Table", cell: b => b.table },
        { label: "Requests", cell: b => <span className="line-clamp-1" style={{ color: INK.secondary }}>{b.requests ?? "None"}</span>, phoneHide: true },
        { label: "Status", cell: b => <StatusPill status={BOOKING_TONE[b.status]} label={b.status} /> },
      ]} />
    {open && <Drawer eyebrow={`${open.id} · ${open.status}`} title={open.guest} onClose={() => setOpenId(undefined)}
      footer={open.status === "Booked" ? <div className="flex w-full flex-wrap gap-2">
          <MainButton onClick={() => act(seatBooking(staffName, open.id), `${open.guest} seated at ${open.table}. Their bill is open on the till`)}>Seat party</MainButton>
          {open.at.getTime() <= now().getTime() && <PlainButton onClick={() => act(markNoShow(open.id), `${open.guest} marked as a no-show`)}>No-show</PlainButton>}
          <PlainButton danger onClick={() => setDialog("cancel")}>Cancel booking</PlainButton>
        </div>
        : open.status === "Seated" ? <div className="flex w-full flex-wrap gap-2">
          {open.orderId && order(open.orderId)?.status === "Open" && <MainButton onClick={() => nav("pos-terminal", "POS Terminal", open.orderId)}>Open the bill on the till</MainButton>}
          <PlainButton onClick={() => act(completeBooking(open.id), `${open.guest}'s table is free again`)}>Party has left</PlainButton>
        </div> : undefined}>
      <Facts rows={[
        ["Time", <span key="t" style={NUM}>{`${shortDate(open.at)}, ${timeOf(open.at)}`}</span>],
        ["Party", `${open.party} ${open.party === 1 ? "guest" : "guests"}`],
        ["Table", `${open.table}, holds ${tables().find(t => t.id === open.table)?.seats ?? "?"}`],
        ["Status", <StatusPill key="s" status={BOOKING_TONE[open.status]} label={open.status} />],
        ...(open.phone ? [["Phone", open.phone] as [string, React.ReactNode]] : []),
        ...(stayOf(open) ? [["Staying in", `Room ${stayOf(open)!.room}`] as [string, React.ReactNode]] : []),
        ...(open.orderId ? [["Bill", open.orderId] as [string, React.ReactNode]] : []),
        ...(open.reason ? [["Why cancelled", open.reason] as [string, React.ReactNode]] : []),
        ["Taken by", open.by],
      ]} />
      {open.requests && <div className="mt-4 rounded-xl px-3 py-2.5 text-[13px]" style={{ backgroundColor: STATUS.dirty.pill, color: STATUS.dirty.ink }}>{open.requests}</div>}
      {stayOf(open) && <PlanTags room={stayOf(open)!.room} />}
    </Drawer>}
    {dialog === "new" && <BookingDialog onClose={() => setDialog(null)} onSave={b => { const r = addBooking(staffName, b); if (typeof r === "string") { add({ type: "error", title: r }); return; } add({ type: "success", title: `Table ${r.table} booked for ${r.guest} at ${timeOf(r.at)}` }); setDialog(null); setDay(dayChip(r)); redraw(n => n + 1); }} />}
    {dialog === "walkin" && <WalkInDialog onClose={() => setDialog(null)} onSeat={(party, table) => { if (act(seatWalkIn(staffName, party, table), `Walk-in seated at ${table}. Their bill is open on the till`)) setDialog(null); }} />}
    {dialog === "cancel" && open && <ReasonDialog title={`Cancel ${open.guest}'s booking`} sub={`Table ${open.table} at ${timeOf(open.at)} becomes free.`} action="Cancel booking" onClose={() => setDialog(null)}
      onSave={reason => { if (act(cancelBooking(open.id, reason), "Booking cancelled")) setDialog(null); }} />}
  </div>;
}

/** Today's expected covers by half hour: a quiet bar chart so the floor can see the busy times coming. */
function CoverStrip({ slots }: { slots: { slot: string; covers: number }[] }) {
  const max = Math.max(...slots.map(s => s.covers), 1);
  return <div className="mb-4 rounded-2xl border p-4" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.card, boxShadow: CARD_SHADOW }}>
    <p className="m-0 text-[13px] font-semibold" style={{ color: INK.secondary }}>Covers expected today</p>
    <div className="mt-3 flex items-end gap-3 overflow-x-auto" role="list" aria-label="Covers expected by time">
      {slots.map(s => <div key={s.slot} role="listitem" aria-label={`${s.slot}: ${s.covers} guests`} className="flex w-14 shrink-0 flex-col items-center gap-1">
        <span className="text-[12px] font-semibold" style={{ color: INK.primary, ...NUM }}>{s.covers}</span>
        <span className="w-full rounded-md transition-[height] duration-300 motion-reduce:transition-none" style={{ height: 8 + (s.covers / max) * 56, backgroundImage: STATUS.checkedIn.bar }} />
        <span className="text-[11px]" style={{ color: INK.caption, ...NUM }}>{s.slot}</span>
      </div>)}
    </div>
  </div>;
}

function BookingDialog({ onClose, onSave }: { onClose: () => void; onSave: (b: NewBooking) => void }) {
  const d = new Date(now()); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 2);
  const [date, setDate] = useState(isoDay(d));
  const [time, setTime] = useState(timeOf(d));
  const [party, setParty] = useState("2");
  const [guest, setGuest] = useState("");
  const [phone, setPhone] = useState("");
  const [table, setTable] = useState(tables()[0]?.id ?? "");
  const [requests, setRequests] = useState("");
  const [vip, setVip] = useState(false);
  const at = new Date(`${date}T${time}`);
  return <Dialog title="New booking" sub="The table is held for two hours from the time you choose." onClose={onClose}
    footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton onClick={() => onSave({ at, party: Number(party), guest, phone, table, requests, vip })}>Book table</MainButton></>}>
    <div className="grid grid-cols-2 gap-4">
      <div className="col-span-2"><Field label="Guest's name" htmlFor="db-guest"><input id="db-guest" autoFocus value={guest} onChange={e => setGuest(e.target.value)} className={controlClass} style={controlStyle()} /></Field></div>
      <Field label="Date" htmlFor="db-date"><input id="db-date" type="date" value={date} onChange={e => setDate(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
      <Field label="Time" htmlFor="db-time"><input id="db-time" type="time" step={900} value={time} onChange={e => setTime(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
      <Field label="Party" htmlFor="db-party"><input id="db-party" inputMode="numeric" value={party} onChange={e => setParty(e.target.value.replace(/\D/g, ""))} className={controlClass} style={controlStyle()} /></Field>
      <Field label="Table" htmlFor="db-table"><select id="db-table" value={table} onChange={e => setTable(e.target.value)} className={controlClass} style={controlStyle()}>
        {tables().map(t => { const c = clashOn(t.id, at); return <option key={t.id} value={t.id}>{t.id}, seats {t.seats}{c ? ` (held ${timeOf(c.at)})` : ""}</option>; })}</select></Field>
      <div className="col-span-2"><Field label="Phone" htmlFor="db-phone" hint="Optional."><input id="db-phone" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} className={controlClass} style={controlStyle()} /></Field></div>
      <div className="col-span-2"><Field label="Requests" htmlFor="db-req" hint="Optional. For example a birthday cake or a high chair."><input id="db-req" maxLength={200} value={requests} onChange={e => setRequests(e.target.value)} className={controlClass} style={controlStyle()} /></Field></div>
      <label className="col-span-2 flex items-center gap-2 text-sm" style={{ color: INK.primary }}><input type="checkbox" checked={vip} onChange={e => setVip(e.target.checked)} />VIP guest</label>
    </div>
  </Dialog>;
}

function WalkInDialog({ onClose, onSeat }: { onClose: () => void; onSeat: (party: number, table: string) => void }) {
  const [party, setParty] = useState("2");
  const free = freeTablesFor(Math.max(1, Number(party) || 1));
  const [table, setTable] = useState("");
  const pick = free.some(t => t.id === table) ? table : free[0]?.id ?? "";
  return <Dialog title="Seat a walk-in" sub="Only tables that are free now, big enough, and not booked in the next two hours are listed." onClose={onClose}
    footer={<><PlainButton onClick={onClose}>Cancel</PlainButton><MainButton disabled={!pick} onClick={() => onSeat(Number(party), pick)}>Seat and open bill</MainButton></>}>
    <div className="space-y-4">
      <Field label="Party" htmlFor="wi-party"><input id="wi-party" autoFocus inputMode="numeric" value={party} onChange={e => setParty(e.target.value.replace(/\D/g, ""))} className={controlClass} style={controlStyle()} /></Field>
      {free.length ? <Field label="Table" htmlFor="wi-table"><select id="wi-table" value={pick} onChange={e => setTable(e.target.value)} className={controlClass} style={controlStyle()}>
        {free.map(t => <option key={t.id} value={t.id}>{t.id}, seats {t.seats}</option>)}</select></Field>
        : <p className="m-0 rounded-xl px-3 py-2.5 text-[13px]" style={{ backgroundColor: STATUS.dirty.pill, color: STATUS.dirty.ink }}>No table is free for {party || 1} right now.</p>}
    </div>
  </Dialog>;
}

type RsChip = "open" | "closed" | "all";
export function RoomServiceOrders({ nav }: { nav: (s: Screen, label: string, param?: string) => void }) {
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<RsChip>("open");
  const [openId, setOpenId] = useState<string>();
  const all = [...openOrders(), ...closedOrders()].filter(o => o.room);
  const chips: { id: RsChip; label: string; count: number }[] = [
    { id: "open", label: "Open", count: all.filter(o => o.status === "Open").length },
    { id: "closed", label: "Closed", count: all.filter(o => o.status !== "Open").length },
    { id: "all", label: "All", count: all.length },
  ];
  const rows = all.filter(o => (chip === "all" || (chip === "open") === (o.status === "Open")) && `${o.id} ${o.room}`.toLowerCase().includes(q.trim().toLowerCase()));
  const open = rows.find(o => o.id === openId) ?? all.find(o => o.id === openId);
  return <div>
    <PageHead title="Room service" sub="Bills for guests in their rooms. Open one on the till to add items, send them to the kitchen and charge the room."
      actions={<MainButton onClick={() => nav("pos-terminal", "POS Terminal", "room")}><Plus size={16} />New room service bill</MainButton>} />
    <FilterBar query={q} onQuery={setQ} placeholder="Search bill or room" chips={chips} chip={chip} onChip={setChip} />
    <DataTable rows={rows} rowKey={o => o.id} rowLabel={o => `${o.id}, room ${o.room}`} onRow={o => setOpenId(o.id)}
      empty={{ title: chip === "open" ? "No room service bills open" : "No room service bills", body: "A bill started for a room on the till shows here." }}
      columns={[
        { label: "Room", cell: o => <b style={{ color: INK.primary }}>Room {o.room}</b> },
        { label: "Bill", cell: o => o.id },
        { label: "Items", cell: o => <span style={NUM}>{o.lines.length}</span>, align: "right", phoneHide: true },
        { label: "Total", cell: o => amount(billTotal(o)), align: "right" },
        { label: "Status", cell: o => <StatusPill status={o.status === "Open" ? "dirty" : "ready"} label={o.status} /> },
      ]} />
    {open && <Drawer eyebrow={`${open.id} · opened by ${open.openedBy}`} title={`Room ${open.room}`} onClose={() => setOpenId(undefined)}
      footer={open.status === "Open" ? <MainButton full onClick={() => nav("pos-terminal", "POS Terminal", open.id)}>Open on the till</MainButton> : undefined}>
      <Facts rows={billFacts(open, open.status === "Open" ? "Total so far" : "Total with VAT", billTotal(open))} />
    </Drawer>}
  </div>;
}

export function RoomChargesToday() {
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string>();
  const all = closedOrders().filter(o => o.status === "Charged to room");
  const roomOf = (o: Order) => STAYS.find(s => s.id === o.stayId)?.room;
  const rows = all.filter(o => `${o.id} ${o.guest} ${roomOf(o) ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const open = all.find(o => o.id === openId);
  return <div>
    <PageHead title="Room charges" sub="Bills charged to a guest's room. Each is one line on the guest's bill at the front desk." />
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
      <Figure label="Charged to rooms" value={naira(all.reduce((s, o) => s + (o.amount ?? 0), 0))} note={`${all.length} ${all.length === 1 ? "bill" : "bills"}`} tone="group" />
      <Figure label="Rooms charged" value={String(new Set(all.map(o => o.stayId)).size)} note="Guests who signed" tone="checkedIn" />
    </div>
    <FilterBar query={q} onQuery={setQ} placeholder="Search guest, room or bill" />
    <DataTable rows={rows} rowKey={o => o.id} rowLabel={o => `${o.id}, ${o.guest}`} onRow={o => setOpenId(o.id)}
      empty={{ title: "Nothing charged to a room yet", body: "A bill closed with Charge to room on the till shows here." }}
      columns={[
        { label: "Guest", cell: o => <b style={{ color: INK.primary }}>{o.guest}</b> },
        { label: "Room", cell: o => roomOf(o) ?? "Checked out" },
        { label: "Bill", cell: o => o.id, phoneHide: true },
        { label: "Total", cell: o => amount(o.amount ?? 0), align: "right" },
        { label: "Charged by", cell: o => o.closedBy, phoneHide: true },
      ]} />
    {open && <Drawer eyebrow={`${open.id} · ${where(open)}`} title={open.guest ?? open.id} onClose={() => setOpenId(undefined)}>
      <Facts rows={[...billFacts(open, "Total with VAT", open.amount ?? 0), ["Charged by", open.closedBy]]} />
    </Drawer>}
  </div>;
}

type TakeChip = "All" | PayMethod | "Room";
export function TakingsToday() {
  const [method, setMethod] = useState<TakeChip>("All");
  const [openId, setOpenId] = useState<string>();
  const t = restaurantToday().takings, sum = t.Cash + t.Card + t.Transfer + t.Room;
  const all = closedOrders();
  const byMethod = (m: TakeChip) => all.filter(o => m === "All" || (m === "Room" ? o.status === "Charged to room" : o.method === m && o.status === "Paid"));
  const rows = byMethod(method);
  const open = all.find(o => o.id === openId);
  const chipWord: Record<TakeChip, string> = { All: "Everything", Cash: "Cash", Card: "Card", Transfer: "Transfer", Room: "Charged to rooms" };
  return <div>
    <PageHead title="Takings" sub="What the restaurant took today, by how it was paid. Count the cash drawer against the cash figure." />
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure label="Taken today" value={naira(sum)} note={`${all.length} bills closed`} tone="ready" />
      <Figure label="Cash" value={naira(t.Cash)} note="Count the drawer" tone="dirty" />
      <Figure label="Card and transfer" value={naira(t.Card + t.Transfer)} note={`${naira(t.Card)} card`} tone="checkedIn" />
      <Figure label="Charged to rooms" value={naira(t.Room)} note="On guests' bills" tone="group" />
    </div>
    <FilterBar chips={(["All", "Cash", "Card", "Transfer", "Room"] as TakeChip[]).map(id => ({ id, label: chipWord[id], count: byMethod(id).length }))} chip={method} onChip={setMethod} />
    <DataTable rows={rows} rowKey={o => o.id} rowLabel={o => `${o.id}, ${where(o)}`} onRow={o => setOpenId(o.id)}
      empty={{ title: "No bills closed this way yet", body: "Closed bills show here as the day goes on." }}
      columns={[
        { label: "Where", cell: o => <b style={{ color: INK.primary }}>{where(o).replace(/^./, c => c.toUpperCase())}</b> },
        { label: "Bill", cell: o => o.id, phoneHide: true },
        { label: "Paid by", cell: o => o.status === "Charged to room" ? `Room, ${o.guest}` : o.method },
        { label: "Total", cell: o => amount(o.amount ?? 0), align: "right" },
        { label: "Closed by", cell: o => o.closedBy, phoneHide: true },
      ]} />
    {open && <Drawer eyebrow={open.id} title={where(open).replace(/^./, c => c.toUpperCase())} onClose={() => setOpenId(undefined)}>
      <Facts rows={[...billFacts(open, "Total with VAT", open.amount ?? 0), ["Paid by", open.status === "Charged to room" ? `Room, ${open.guest}` : open.method], ["Closed by", open.closedBy]]} />
    </Drawer>}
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

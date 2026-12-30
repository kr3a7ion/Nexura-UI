// All screen components and shared UI primitives.
// Imported by App.tsx — no circular dependencies.
import { Dialog, DragArea, Field, SwipeRow, controlClass, controlStyle, downloadCsv, useIsPhone } from "./ui";
import { AgendaHead, CalendarToolbar, DataTable, DayHead, Drawer, Facts, FilterBar, FreeBar, Legend, Segment, dayTint, freeTone, isoDay, shortDate } from "./suite/layouts";
import { staffAll } from "./mock/staff";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  LayoutDashboard, CalendarDays, KeyRound, BedDouble, Wrench,
  UtensilsCrossed, MessageSquare, DollarSign, Package, Users,
  Building2, BarChart3, Settings, ChevronLeft, ChevronRight,
  Bell, LogOut, User, ChevronDown, TrendingUp, TrendingDown,
  AlertTriangle, CheckCircle2, WifiOff, Plus, Search, Filter,
  MoreHorizontal, ArrowRight, Home, Layers, X, Lock, Globe,
  ClipboardList, CalendarCheck, Star, AlertCircle, Clock,
  RefreshCw, Hash, FileText, CreditCard, Truck, Phone,
  Edit3, Eye, Trash2, Download, Send, Menu as MenuIcon,
  HelpCircle, Shield, Server, Cpu, Activity, Wifi,
  MinusCircle, PlusCircle, ShoppingCart, MapPin, Mail,
  UserCheck, BookOpen, Inbox, Zap,
  ArrowDownToLine, ArrowUpFromLine, XCircle,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import {
  type Role, type Toast, type ToastType, type AddToast, fmtN, BUSINESS_DATE, fmtDate, uid, actC, actBg,
  mono, PRIMARY, TEAL, ORANGE, SUCCESS, WARNING, ERROR, BORDER, TEXT, MUTED, SUBTLE,
  hkC, woC, priC, tblC, stC, roomStC, resStC,
  occData, occ30Data, revCat, deptKPIs, recentAct, ROOMS, STAFF, BRANCHES, FOLIO_CHARGES, MENU_ITEMS, MENU_CATS, TABLE_LAYOUT, STOCK,
  ACCESS_CREDS, KEY_LOG, ACTIVE_PINS, LOST_FOUND, DND_ROOMS,
  INVOICES_DATA, AP_DATA, DEPT_PERMS, ATTEND_DATA, SYNC_BRANCHES, KDS_ORDERS, REV_DATA,
  USERS_DATA, SUPPLIERS_DATA, PRODUCTS_DATA, STOCK_TXN, PO_DATA, DEVICES,
  INV_CONS, STAFF_RPT, RATE_PLANS, sample, WAITLIST_DATA, ROOM_SERVICE_ORDERS,
  DINING_RES, PAYROLL_DATA, GUEST_ANALYTICS_DATA, NATIONALITY_DATA, ORANGE_INK, TEAL_INK, WARNING_INK, propertyLabel, display } from "./constants";

import { Badge, EmptyState, StatCard, PageHeader, BtnP, BtnO, Inp, Sel, Av } from "./UIKit";
import { DateInput } from "./DateInput";
import { hkRooms, updateRoom, hkAttendants, boardMove, vipRooms, TURNOVER, type HKStatus } from "./mock/housekeeping";
import { BoardCard, BoardColumn, BoardProgress, BoardGrid, ElapsedBadge, fmtSpan, useTicker } from "./suite/board";
import { rushDue, rushOf } from "./mock/roomSignals";
import { checkOutFromRoom, originOfCheckOut, originOfRush } from "./mock/handshake";
import { HandshakeChip } from "./suite/handshake";
import { now } from "./mock/maintenance";
import { PROPERTY_PROFILE } from "./constants";
import { Initials, NUM, StatusPill } from "./suite/glass";
import { MainButton, PageHead, PlainButton } from "./suite/kit";
import { BOARD, BRAND_COLOR, CARD_SHADOW, CATEGORY, CHIP, INK, MAIN_FILL, STATUS, SURFACE, TONE, type Status } from "./tokens";
import { inHouseGuests, gridBookings, reservations, bookedOn } from "./mock/frontOffice";
import { ROOM_TYPES, addRoom, planRate, replaceRoomTypes, roomPrice } from "./mock/property";
import { removeRoom } from "./mock/hotel";
import { roomState, ROOM_STATE_COLOR } from "./mock/rooms";
import { ReportFaultDialog } from "./FaultScreens";


/** Ready rooms shown before "Show all": enough to see what is free, short enough to keep the board on one screen. */
const READY_SHOWN = 8;
export function HKBoard({ add, nav, staffName }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; staffName: string }) {
  const [faultRoom, setFaultRoom] = useState<string | null>(null);
  const [rooms, setRooms] = useState(hkRooms);
  const [search, setSearch] = useState("");
  const [floorFilter, setFloorFilter] = useState("All");
  const [attFilter, setAttFilter] = useState("All");
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkTarget, setBulkTarget] = useState("");
  const [allReady, setAllReady] = useState(false);
  // The guide's four columns: to do, under way, being checked, done. The button on a card and a drop do the same move.
  const COLS = [
    { id: "Dirty", label: "Dirty", tone: "todo", next: "Start cleaning", empty: "No dirty rooms" },
    { id: "In Progress", label: "Cleaning", tone: "doing", next: "Mark clean", empty: "Nobody is cleaning" },
    { id: "Clean", label: "Awaiting inspection", tone: "check", next: "Inspect", empty: "Nothing waiting for inspection" },
    { id: "Inspected", label: "Ready", tone: "done", next: "", empty: "No rooms ready yet" },
  ] as const;
  const vip = vipRooms();
  useTicker(); // the rush countdowns keep moving
  const FLOORS = ["All", ...Array.from(new Set(rooms.map(r => String(r.floor))))];
  const filtered = rooms.filter(r =>
    (!search || r.id.includes(search) || (r.attendant || "").toLowerCase().includes(search.toLowerCase())) &&
    (floorFilter === "All" || String(r.floor) === floorFilter) &&
    (attFilter === "All" || r.attendant === attFilter)
  );
  const DONE_WORD: Record<string, string> = { "In Progress": "cleaning started", Clean: "marked clean, waiting for inspection", Dirty: "sent back to be cleaned" };
  const move = (roomId: string, to: HKStatus) => {
    if (rooms.find(x => x.id === roomId)?.hkSt === to) return; // dropped back on its own column: nothing moved
    const r = boardMove(roomId, to, staffName);
    if (r === "inspect") { nav?.("hk-inspection", "Inspection Log", roomId); return; }
    if (r) { add({ type: "warning", title: r }); return; }
    setRooms(hkRooms());
    if (DONE_WORD[to]) add({ type: "success", title: `Room ${roomId} ${DONE_WORD[to]}` });
  };
  const bulkMove = () => {
    if (!bulkTarget || selected.length === 0) return;
    selected.forEach(id => updateRoom(id, { hkSt: bulkTarget as HKStatus, ...(bulkTarget === "Clean" ? { awaitingInspection: true, cleanedBy: staffName } : bulkTarget === "Dirty" ? { awaitingInspection: false } : {}) }));
    setRooms(hkRooms());
    add({ type: "success", title: `${selected.length} rooms moved to ${COLS.find(c => c.id === bulkTarget)?.label.toLowerCase()}` });
    setSelected([]); setBulkTarget("");
  };
  const toggleSel = (id: string) => setSelected(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const GUEST: Record<string, Status> = { Departure: "dirty", Arrival: "checkedIn", Stayover: "group", Vacant: "outOfOrder" };
  const dirty = rooms.filter(r => r.hkSt === "Dirty").length, pri = rooms.filter(r => r.priority && r.hkSt !== "Inspected").length, waiting = rooms.filter(r => r.hkSt === "Clean").length;
  const chip = (on: boolean) => on ? { backgroundImage: BRAND_COLOR.gradient, color: "white", borderColor: "transparent" } : { backgroundColor: "white", color: INK.secondary, borderColor: SURFACE.line };
  return (
    <div>
      <PageHead title="Housekeeping board" sub={`${dirty} to clean · ${pri} priority · ${waiting} waiting for inspection. Drag a card to the next column, or use its button.`}
        actions={<><PlainButton onClick={() => window.print()} className="inline-flex items-center gap-1.5"><Download size={15} strokeWidth={1.75} />Print</PlainButton><MainButton onClick={() => nav?.("hk-schedule", "Schedule")} className="inline-flex items-center gap-1.5"><Plus size={16} strokeWidth={2} />Assign rooms</MainButton></>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative"><Search size={15} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: INK.caption }} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Room or attendant" aria-label="Room or attendant" className="h-9 w-52 rounded-full border bg-white pl-9 pr-3 text-sm outline-none focus:border-[#2D5BFF]" style={{ borderColor: SURFACE.line, color: INK.primary }} /></div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Floor">
          <span className="text-sm" style={{ color: INK.secondary }}>Floor</span>
          {FLOORS.map(f => <button key={f} onClick={() => setFloorFilter(f)} aria-pressed={floorFilter === f} className="h-9 min-w-9 rounded-full border px-3 text-[13px] font-semibold transition-colors duration-150" style={chip(floorFilter === f)}>{f}</button>)}
        </div>
        <label className="flex items-center gap-1.5 text-sm" style={{ color: INK.secondary }}>Attendant
          <select aria-label="Filter" value={attFilter} onChange={e => setAttFilter(e.target.value)} className="h-9 rounded-full border bg-white px-3 text-sm outline-none" style={{ borderColor: SURFACE.line, color: INK.primary }}>
            {["All", ...hkAttendants()].map(a => <option key={a}>{a}</option>)}
          </select>
        </label>
        {selected.length > 0 && (
          <div className="ml-auto flex items-center gap-2">
            <span className="text-sm" style={{ color: INK.secondary }}>{selected.length} selected</span>
            <select aria-label="Move selected rooms to" value={bulkTarget} onChange={e => setBulkTarget(e.target.value)} className="h-9 rounded-[10px] border bg-white px-2 text-sm outline-none" style={{ borderColor: SURFACE.line }}>
              <option value="">Move to…</option>
              {COLS.filter(c => c.id !== "Inspected").map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <MainButton onClick={bulkMove} disabled={!bulkTarget} className="h-9">Move</MainButton>
            <PlainButton onClick={() => setSelected([])}>Clear</PlainButton>
          </div>
        )}
      </div>
      <DragArea onDrop={(id, col) => move(id, col as HKStatus)}>
        <BoardGrid tabs={COLS.map(col => ({ id: col.id, title: col.label, count: filtered.filter(r => r.hkSt === col.id).length }))} className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {COLS.map((col, ci) => {
            // H1: a rush goes to the top of its column, soonest arrival first; then priority, then VIP.
            const due = (id: string) => { const r = rushOf(id); return r ? rushDue(r, PROPERTY_PROFILE.checkInTime).getTime() : Infinity; };
            const colRooms = filtered.filter(r => r.hkSt === col.id).sort((a, b) => due(a.id) - due(b.id) || Number(b.priority) - Number(a.priority) || Number(vip.has(b.id)) - Number(vip.has(a.id)));
            return (
              <BoardColumn key={col.id} id={col.id} title={col.label} tone={col.tone} count={colRooms.length} hint={col.empty}>
                {(col.id === "Inspected" && !allReady ? colRooms.slice(0, READY_SHOWN) : colRooms).map(r => {
                  const sel = selected.includes(r.id);
                  // Ready rooms are done: a short card, so the column of finished rooms stays easy to scan.
                  if (col.id === "Inspected") return (
                    <BoardCard key={r.id} id={r.id} label={`Room ${r.id}, Ready`} ring={sel ? BRAND_COLOR.solid : undefined}>
                      <label className="flex items-center gap-2" onPointerDown={e => e.stopPropagation()}>
                        <input type="checkbox" checked={sel} onChange={() => toggleSel(r.id)} aria-label={`Select room ${r.id}`} className="h-4 w-4 accent-[#2D5BFF]" />
                        <span className="whitespace-nowrap text-[22px] font-bold leading-none" style={{ color: INK.primary, fontFamily: display, ...NUM }}>{r.id}</span>
                      </label>
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap gap-1">{vip.has(r.id) && <StatusPill status="vip" />}{r.guestState !== "Vacant" && <StatusPill status={GUEST[r.guestState]} label={r.guestState} />}</div>
                        {r.note && <p className="m-0 line-clamp-2 text-[12px]" style={{ color: INK.secondary }} title={r.note}>{r.note}</p>}
                      </div>
                      <BoardProgress done={4} total={4} tone="done" label={r.type} />
                    </BoardCard>
                  );
                  const rush = rushOf(r.id), left = rush ? rushDue(rush, PROPERTY_PROFILE.checkInTime).getTime() - now().getTime() : 0;
                  const outStay = r.hkSt === "Dirty" ? checkOutFromRoom(r.id) : undefined, checkedOut = outStay ? originOfCheckOut(outStay) : undefined; // H2: why the room is dirty
                  return (
                    <BoardCard key={r.id} id={r.id} label={`Room ${r.id}, ${col.label}, ${r.attendant ?? "unassigned"}${rush ? ", rush" : ""}`} ring={sel ? BRAND_COLOR.solid : undefined} urgency={rush ? STATUS.vip.ink : r.priority ? STATUS.dirty.ink : undefined}>
                      <div className="flex items-start justify-between gap-2">
                        <label className="flex items-baseline gap-2" onPointerDown={e => e.stopPropagation()}>
                          <input type="checkbox" checked={sel} onChange={() => toggleSel(r.id)} aria-label={`Select room ${r.id}`} className="h-4 w-4 self-center accent-[#2D5BFF]" />
                          <span className="text-[28px] font-bold leading-none" style={{ color: INK.primary, fontFamily: display, ...NUM }}>{r.id}</span>
                        </label>
                        <div className="flex flex-wrap justify-end gap-1">{vip.has(r.id) && <StatusPill status="vip" />}<StatusPill status={GUEST[r.guestState]} label={r.guestState} /></div>
                      </div>
                      <div className="space-y-2">
                        <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{r.type} · Floor {r.floor} · since {r.since}</p>
                        <div className="flex items-center gap-2 text-[14px]">
                          {r.attendant ? <><Initials text={r.attendant.split(" ").map(w => w[0]).join("").slice(0, 2)} size={30} /><span className="font-semibold" style={{ color: INK.primary }}>{r.attendant}</span></> : <span className="font-semibold" style={{ color: STATUS.dirty.ink }}>Nobody assigned</span>}
                        </div>
                        {rush && <div className="flex flex-wrap items-center gap-1.5">
                          <StatusPill status="vip" label="Rush" solid />
                          <ElapsedBadge strong color={STATUS.vip.ink} text={left >= 0 ? `${fmtSpan(left)} to arrival` : `-${fmtSpan(left)} past arrival`} />
                          <HandshakeChip origin={originOfRush(rush)} />
                        </div>}
                        {checkedOut && <div className="flex flex-wrap items-center gap-1.5"><HandshakeChip origin={checkedOut} /></div>}
                        {((r.priority && !rush) || r.dnd || r.note) && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {r.priority && !rush && <StatusPill status="dirty" label="Priority" />}
                            {r.dnd && <StatusPill status="outOfOrder" label="Do not disturb" />}
                            {r.note && <span className="line-clamp-2 text-[12px]" style={{ color: INK.secondary }} title={r.note}>{r.note}</span>}
                          </div>
                        )}
                      </div>
                      <div>
                        <BoardProgress done={ci + 1} total={4} tone={col.tone} label="Turnover" />
                        <div className="mt-2.5 flex gap-1.5" onPointerDown={e => e.stopPropagation()}>
                          {col.next && (
                            <button onClick={() => move(r.id, TURNOVER[ci + 1])} disabled={r.dnd && ci === 0} title={r.dnd && ci === 0 ? "The guest has asked not to be disturbed" : undefined}
                              className="h-9 flex-1 rounded-[10px] border text-[13px] font-semibold disabled:opacity-40" style={{ color: INK.primary, borderColor: SURFACE.line }}>{col.next}</button>
                          )}
                          <button onClick={() => setFaultRoom(r.id)} aria-label={`Report a fault in room ${r.id}`} title="Report a fault" className="flex h-9 w-9 items-center justify-center rounded-[10px] border" style={{ color: INK.secondary, borderColor: SURFACE.line }}><Wrench size={15} strokeWidth={1.75} /></button>
                        </div>
                      </div>
                    </BoardCard>
                  );
                })}
                {col.id === "Inspected" && colRooms.length > READY_SHOWN && (
                  <button type="button" onClick={() => setAllReady(v => !v)} className="col-span-full h-9 rounded-[10px] text-[13px] font-semibold" style={{ color: BOARD.done.ink }}>
                    {allReady ? "Show fewer" : `Show all ${colRooms.length} ready rooms`}
                  </button>
                )}
              </BoardColumn>
            );
          })}
        </BoardGrid>
      </DragArea>
      {faultRoom && <ReportFaultDialog room={faultRoom} reportedBy={staffName} dept="Housekeeping" onClose={() => setFaultRoom(null)}
        onReported={rep => { add({ type: "success", title: `${rep.id} sent to Maintenance`, body: "You will be told when they decide." }); setFaultRoom(null); }} />}
    </div>
  );
}

export function TableManagement({ add, nav }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string) => void }) {
  type TblStatus = "Available" | "Occupied" | "Reserved" | "Dirty";
  type TblRow = { id: string; seats: number; status: TblStatus; col: number; row: number; guest?: string; time?: string; server?: string; orderValue?: number; covers?: number };

  const TABLES: TblRow[] = [
    { id: "T01", seats: 2, status: "Available", col: 1, row: 1 },
    { id: "T02", seats: 4, status: "Occupied", col: 3, row: 1, guest: "Okafor party", time: "34m", server: "Mike A.", orderValue: 18500, covers: 3 },
    { id: "T03", seats: 4, status: "Occupied", col: 5, row: 1, guest: "Adeyemi ×4", time: "12m", server: "Bisi O.", orderValue: 9200, covers: 4 },
    { id: "T04", seats: 6, status: "Reserved", col: 7, row: 1 },
    { id: "T05", seats: 2, status: "Available", col: 1, row: 3 },
    { id: "T06", seats: 4, status: "Occupied", col: 3, row: 3, guest: "Couple", time: "1h 5m", server: "Mike A.", orderValue: 14800, covers: 2 },
    { id: "T07", seats: 4, status: "Dirty", col: 5, row: 3 },
    { id: "T08", seats: 8, status: "Available", col: 7, row: 3 },
    { id: "T09", seats: 2, status: "Occupied", col: 1, row: 5, guest: "Dr. Bello ×2", time: "22m", server: "Bisi O.", orderValue: 12000, covers: 2 },
    { id: "T10", seats: 6, status: "Reserved", col: 3, row: 5 },
    { id: "T11", seats: 4, status: "Available", col: 5, row: 5 },
    { id: "T12", seats: 4, status: "Occupied", col: 7, row: 5, guest: "Eze family", time: "8m", server: "Mike A.", orderValue: 4500, covers: 3 },
  ];

  const [tables, setTables] = useState<TblRow[]>(TABLES);
  const [selected, setSelected] = useState<string | null>(null);
  const [showSeat, setShowSeat] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [seatParty, setSeatParty] = useState({ size: "2", server: "Mike A." });
  const [transferTo, setTransferTo] = useState("");

  const sel = selected ? tables.find(t => t.id === selected) : null;
  const c = sel ? (tblC[sel.status] ?? { bg: "#F4F4F5", border: "#CBD5E1", text: "#374151" }) : null;

  const seat = () => {
    setTables(p => p.map(t => t.id === selected ? { ...t, status: "Occupied" as TblStatus, guest: `Party of ${seatParty.size}`, time: "0m", server: seatParty.server, covers: parseInt(seatParty.size), orderValue: 0 } : t));
    add({ type: "success", title: `Table ${selected} seated — party of ${seatParty.size}` });
    setShowSeat(false);
  };

  const markClean = (id: string) => { setTables(p => p.map(t => t.id === id ? { ...t, status: "Available" as TblStatus, guest: undefined, time: undefined, server: undefined, orderValue: undefined, covers: undefined } : t)); add({ type: "success", title: `Table ${id} marked clean` }); };
  const markDirty = (id: string) => { setTables(p => p.map(t => t.id === id ? { ...t, status: "Dirty" as TblStatus } : t)); add({ type: "info", title: `Table ${id} marked dirty` }); setSelected(null); };

  const transferTable = () => {
    if (!transferTo || !selected) return;
    const from = tables.find(t => t.id === selected)!;
    setTables(p => p.map(t => {
      if (t.id === selected) return { ...t, status: "Dirty" as TblStatus, guest: undefined, time: undefined, server: undefined, orderValue: undefined };
      if (t.id === transferTo) return { ...t, status: "Occupied" as TblStatus, guest: from.guest, time: from.time, server: from.server, orderValue: from.orderValue, covers: from.covers };
      return t;
    }));
    add({ type: "success", title: `Order transferred ${selected} → ${transferTo}` });
    setSelected(transferTo); setShowTransfer(false);
  };

  const SERVERS = ["Mike A.", "Bisi O.", "Tunde E."];

  return (
    <div>
      <PageHeader title="Table Management" sub="Restaurant floor plan · Live status" actions={<><BtnO label="Dining Reservations" icon={CalendarDays} onClick={() => nav && nav("dining-reservations", "Dining Reservations")} /><BtnP label="Open POS" icon={UtensilsCrossed} onClick={() => nav && nav("pos-terminal", "POS Terminal")} /></>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Occupied" value={String(tables.filter(t=>t.status==="Occupied").length)} sub="Currently serving" icon={UtensilsCrossed} accent={ORANGE} />
        <StatCard label="Available" value={String(tables.filter(t=>t.status==="Available").length)} sub="Ready for seating" icon={CheckCircle2} accent={SUCCESS} />
        <StatCard label="Reserved" value={String(tables.filter(t=>t.status==="Reserved").length)} sub="Upcoming bookings" icon={CalendarDays} accent={TEAL} />
        <StatCard label="On floor" value={`₦${tables.filter(t=>t.status==="Occupied").reduce((s,t)=>s+(t.orderValue??0),0).toLocaleString()}`} sub="Open tab value" icon={DollarSign} accent={PRIMARY} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Floor plan */}
        <div className="lg:col-span-2 bg-white rounded-xl border p-5" style={{ borderColor: BORDER }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: TEXT }}>Floor Plan — Main Dining Room</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(9, 1fr)", gap: 10, minHeight: 300 }}>
            {tables.map(t => {
              const tc = tblC[t.status] ?? { bg: "#F4F4F5", border: "#CBD5E1", text: "#374151" };
              const isSelected = selected === t.id;
              return (
                <div key={t.id} onClick={() => setSelected(isSelected ? null : t.id)} className="cursor-pointer rounded-xl border-2 flex flex-col items-center justify-center transition-all hover:shadow-md" style={{ gridColumn: `${t.col} / span 2`, gridRow: `${t.row} / span 2`, backgroundColor: isSelected ? `${tc.border}25` : tc.bg, borderColor: isSelected ? tc.border : `${tc.border}60`, padding: 8, minHeight: 80 }}>
                  <div className="text-xs font-black" style={{ color: tc.text }}>{t.id}</div>
                  <div className="text-xs" style={{ color: tc.text }}>{t.seats}p</div>
                  {t.status === "Occupied" && t.time && <div className="text-xs font-bold mt-0.5" style={{ color: tc.text, fontFamily: mono }}>{t.time}</div>}
                  {t.status === "Occupied" && t.orderValue != null && t.orderValue > 0 && <div className="text-xs mt-0.5 font-semibold" style={{ color: tc.text }}>₦{Math.round(t.orderValue/1000)}k</div>}
                </div>
              );
            })}
          </div>
          <div className="flex gap-4 mt-4 pt-4 border-t text-xs flex-wrap" style={{ borderColor: "#F4F4F5", color: MUTED }}>
            {Object.entries(tblC).map(([s, tc]) => <span key={s} className="flex items-center gap-1.5"><span className="w-3 h-3 rounded inline-block border" style={{ backgroundColor: tc.bg, borderColor: tc.border }} />{s}</span>)}
          </div>
        </div>

        {/* Action panel */}
        <div className="bg-white rounded-xl border p-5" style={{ borderColor: BORDER }}>
          {sel && c ? (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="text-base font-bold" style={{ color: TEXT }}>Table {sel.id}</div>
                <Badge label={sel.status} colors={{ bg: c.bg, text: c.text }} />
              </div>
              <div className="space-y-2 text-xs mb-4 border-b pb-4" style={{ borderColor: BORDER }}>
                {[["Seats", `${sel.seats} persons`], ...(sel.covers ? [["Covers", `${sel.covers}`]] : []), ...(sel.guest ? [["Party", sel.guest]] : []), ...(sel.time ? [["Seated", sel.time + " ago"]] : []), ...(sel.server ? [["Server", sel.server]] : []), ...(sel.orderValue != null && sel.orderValue > 0 ? [["Tab Value", `₦${sel.orderValue.toLocaleString()}`]] : [])].map(([k,v]) => (
                  <div key={k} className="flex justify-between"><span style={{ color: MUTED }}>{k}</span><span className="font-semibold" style={{ color: TEXT }}>{v}</span></div>
                ))}
              </div>
              <div className="space-y-2">
                {sel.status === "Available" && <BtnP label="Seat party" icon={Users} onClick={() => setShowSeat(true)} />}
                {sel.status === "Occupied" && <>
                  <BtnP label="Open POS / Check" icon={FileText} onClick={() => nav && nav("pos-terminal", "POS")} />
                  <BtnO label="Transfer table" icon={ArrowRight} onClick={() => { setShowTransfer(true); setTransferTo(""); }} />
                  <BtnO label="Mark Dirty / Cleared" icon={AlertCircle} onClick={() => markDirty(sel.id)} />
                </>}
                {sel.status === "Dirty" && <BtnP label="Mark Clean ✓" icon={CheckCircle2} onClick={() => { markClean(sel.id); setSelected(null); }} color={SUCCESS} />}
                {sel.status === "Reserved" && <BtnP label="Seat walk-in" icon={Users} onClick={() => setShowSeat(true)} />}
                {/* Assign server */}
                {sel.status === "Occupied" && (
                  <div className="pt-2">
                    <label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Assign server</label>
                    <select aria-label="Assign server" className="w-full px-3 py-2 text-xs rounded-xl border outline-none" style={{ borderColor: BORDER }} defaultValue={sel.server ?? ""} onChange={e => { setTables(p => p.map(t => t.id === sel.id ? { ...t, server: e.target.value } : t)); add({ type: "info", title: `Server updated — ${sel.id}` }); }}>
                      {SERVERS.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                )}
              </div>
            </div>
          ) : <EmptyState icon={UtensilsCrossed} message="Click a table on the floor plan to view details and actions." />}
        </div>
      </div>

      {/* Seat modal */}
      {showSeat && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: "rgba(13,27,46,0.5)" }} onClick={() => setShowSeat(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-sm" style={{ border: `1px solid ${BORDER}` }}>
            <h3 className="text-base font-bold mb-4" style={{ color: TEXT }}>Seat Party — Table {selected}</h3>
            <div className="space-y-3">
              <div><label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Party size</label>
              <select aria-label="Party size" value={seatParty.size} onChange={e=>setSeatParty(p=>({...p,size:e.target.value}))} className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }}>
                {["1","2","3","4","5","6","7","8"].map(n=><option key={n}>{n}</option>)}
              </select></div>
              <div><label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Server</label>
              <select aria-label="Server" value={seatParty.server} onChange={e=>setSeatParty(p=>({...p,server:e.target.value}))} className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }}>
                {SERVERS.map(s=><option key={s}>{s}</option>)}
              </select></div>
            </div>
            <div className="flex gap-3 mt-4"><BtnO label="Cancel" onClick={() => setShowSeat(false)} /><button onClick={seat} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: SUCCESS }}>Seat party</button></div>
          </div>
        </>
      )}

      {/* Transfer modal */}
      {showTransfer && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: "rgba(13,27,46,0.5)" }} onClick={() => setShowTransfer(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-sm" style={{ border: `1px solid ${BORDER}` }}>
            <h3 className="text-base font-bold mb-4" style={{ color: TEXT }}>Transfer Table {selected} →</h3>
            <div><label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Transfer to</label>
            <select aria-label="Transfer to" value={transferTo} onChange={e=>setTransferTo(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }}>
              <option value="">Select available table…</option>
              {tables.filter(t=>t.status==="Available" && t.id !== selected).map(t=><option key={t.id}>{t.id} ({t.seats} seats)</option>)}
            </select></div>
            <div className="flex gap-3 mt-4"><BtnO label="Cancel" onClick={() => setShowTransfer(false)} /><button disabled={!transferTo} onClick={transferTable} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40" style={{ backgroundColor: PRIMARY }}>Transfer</button></div>
          </div>
        </>
      )}
    </div>
  );
}


export function StockDashboard({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  const PRODUCTS_SD = [
    { sku:"LIN-001", name:"Bath Towels",         cat:"Linen",      par:200, current:148, reorder:80,  reorderQty:100, cost:2800, perishable:false, expiry:"",         unit:"pcs",  fast:true  },
    { sku:"TOI-001", name:"Shower Gel 300ml",    cat:"Toiletries", par:500, current:62,  reorder:100, reorderQty:200, cost:450,  perishable:true,  expiry:"28 Jun",   unit:"btl",  fast:true  },
    { sku:"TOI-002", name:"Shampoo 250ml",       cat:"Toiletries", par:500, current:78,  reorder:100, reorderQty:200, cost:380,  perishable:true,  expiry:"13 Jul",   unit:"btl",  fast:true  },
    { sku:"FB-001",  name:"Mineral Water 50cl",  cat:"F&B",        par:1000,current:240, reorder:300, reorderQty:500, cost:120,  perishable:true,  expiry:"Aug 2026", unit:"btl",  fast:true  },
    { sku:"FB-002",  name:"Eggs (Crate)",        cat:"F&B",        par:80,  current:22,  reorder:25,  reorderQty:40,  cost:3800, perishable:true,  expiry:"28 Jun",   unit:"crate",fast:true  },
    { sku:"CLN-001", name:"Floor Cleaner 5L",    cat:"Cleaning",   par:60,  current:18,  reorder:20,  reorderQty:30,  cost:2200, perishable:false, expiry:"",         unit:"jrn",  fast:false },
    { sku:"CLN-002", name:"Disinfectant Spray",  cat:"Cleaning",   par:100, current:45,  reorder:30,  reorderQty:50,  cost:1800, perishable:false, expiry:"",         unit:"btl",  fast:false },
    { sku:"KIT-001", name:"Cooking Gas (12.5kg)",cat:"Kitchen",    par:12,  current:3,   reorder:4,   reorderQty:6,   cost:12500,perishable:false, expiry:"",         unit:"cyl",  fast:true  },
    { sku:"LIN-002", name:"Bed Sheets (King)",   cat:"Linen",      par:120, current:88,  reorder:50,  reorderQty:60,  cost:4500, perishable:false, expiry:"",         unit:"sets", fast:false },
    { sku:"KIT-002", name:"Palm Oil (25L)",      cat:"Kitchen",    par:20,  current:14,  reorder:6,   reorderQty:10,  cost:42000,perishable:true,  expiry:"Nov 2026", unit:"drum", fast:true  },
  ];
  const SD_MOVEMENTS = [
    { date:"24 Jun 14:22", item:"Bath Towels",         type:"Issue",      qty:-12, ref:"HK-TASK-0441", by:"Ada Okonkwo"  },
    { date:"24 Jun 13:05", item:"Mineral Water 50cl",  type:"Receipt",    qty:500, ref:"PO-0451",      by:"Store Mgr"    },
    { date:"24 Jun 11:30", item:"Eggs (Crate)",        type:"Issue",      qty:-5,  ref:"KITCHEN-DAILY", by:"Chef Emeka"  },
    { date:"24 Jun 09:15", item:"Floor Cleaner 5L",    type:"Adjustment", qty:-2,  ref:"BREAKAGE-ADJ", by:"Mgr. Bello"  },
    { date:"23 Jun 22:00", item:"Shower Gel 300ml",    type:"Issue",      qty:-24, ref:"HK-SHIFT-PM",  by:"HK Supervisor"},
    { date:"23 Jun 16:40", item:"Cooking Gas (12.5kg)",type:"Receipt",    qty:6,   ref:"PO-0448",      by:"Store Mgr"    },
  ];
  const CAT_COLORS = [PRIMARY, TEAL, ORANGE, SUCCESS, "#6366F1"];
  const cats = ["Linen","Toiletries","F&B","Cleaning","Kitchen"];
  const CAT_VALS = cats.map(cat=>({ name:cat, value:PRODUCTS_SD.filter(p=>p.cat===cat).reduce((s,p)=>s+p.current*p.cost,0) }));
  const pending  = PRODUCTS_SD.filter(p=>p.current<=p.reorder);
  const expiring = PRODUCTS_SD.filter(p=>p.perishable&&p.expiry&&!p.expiry.includes("2026")&&!p.expiry.includes("Jul")&&!p.expiry.includes("Aug"));
  const totalVal = PRODUCTS_SD.reduce((s,p)=>s+p.current*p.cost,0);
  const typeColor: Record<string,{bg:string;text:string}> = { Receipt:{bg:"#DCFCE7",text:"#166534"}, Issue:{bg:"#FEF3C7",text:"#92400E"}, Adjustment:{bg:"#EDE9FE",text:"#5B21B6"} };
  const critical = PRODUCTS_SD.filter(i => i.current === 0);
  return (
    <div>
      <PageHeader title="Stock Dashboard" sub={`Live inventory overview · ${propertyLabel()}`} actions={
        <div className="flex gap-2">
          <BtnO label="Export" icon={Download} onClick={() => add({ type:"info", title:"Exporting inventory report" })} />
          <BtnP label="Log transaction" icon={Plus} onClick={() => add({ type:"info", title:"New stock transaction" })} />
        </div>
      } />
      {pending.length > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl mb-5" style={{ backgroundColor:"#FEF2F2", border:"1px solid #FECACA" }}>
          <AlertTriangle size={15} style={{ color: ERROR, flexShrink:0 }} />
          <div className="flex-1 text-sm" style={{ color: ERROR }}><span className="font-semibold">{pending.length} items at or below reorder point</span><span className="ml-2 font-normal text-xs" style={{ color:"#991B1B" }}>{pending.map(p=>p.name).join(" · ")}</span></div>
          <button onClick={() => add({ type:"info", title:"Creating reorder POs" })} className="text-xs font-semibold px-3 py-1.5 rounded-xl text-white flex-shrink-0" style={{ backgroundColor: ERROR }}>Create reorder POs</button>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-5">
        <StatCard label="Total stock value"   value={`₦${(totalVal/1000).toFixed(0)}K`}  sub="Current on-hand value"        icon={DollarSign}    accent={SUCCESS}  />
        <StatCard label="Below reorder"       value={String(pending.length)}               sub="Need replenishment now"       icon={AlertTriangle} accent={ERROR}    />
        <StatCard label="Out of stock"        value={String(critical.length)}              sub="Zero on-hand"                 icon={XCircle}       accent={ERROR}    />
        <StatCard label="Expiring soon"       value={String(expiring.length)}              sub="Within 7 days"                icon={Clock}         accent={WARNING}  />
        <StatCard label="Pending POs"         value="3"                                    sub="Awaiting delivery"            icon={Truck}         accent={TEAL}     />
      </div>
      <div className="grid grid-cols-3 gap-5 mb-5">
        <div className="col-span-2 bg-white rounded-xl border overflow-hidden" style={{ borderColor: BORDER, boxShadow:"0 1px 4px rgba(13,27,46,0.07)" }}>
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: BORDER }}>
            <h3 className="text-sm font-semibold" style={{ color: TEXT }}>Reorder suggestions</h3>
            <span className="text-xs" style={{ color: MUTED }}>{pending.length} items</span>
          </div>
          <table className="w-full">
            <thead><tr style={{ backgroundColor:"#F9FAFB" }}>{["Item","Cat","On hand","Reorder pt","Suggest qty","Est. cost",""].map((h,i)=><th key={i} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap" style={{ color: MUTED }}>{h}</th>)}</tr></thead>
            <tbody>
              {pending.map(p => {
                const pct   = Math.round((p.current/p.par)*100);
                const col   = p.current===0?ERROR:p.current<=p.reorder?WARNING:SUCCESS;
                return (
                  <tr key={p.sku} className="border-t hover:bg-[#F8FAFC]" style={{ borderColor: BORDER }}>
                    <td className="px-4 py-3"><div className="text-sm font-medium" style={{ color: TEXT }}>{p.name}</div><div className="text-xs mt-0.5" style={{ color: SUBTLE, fontFamily: mono }}>{p.sku}</div></td>
                    <td className="px-4 py-3 text-xs" style={{ color: MUTED }}>{p.cat}</td>
                    <td className="px-4 py-3"><div className="text-sm font-bold" style={{ color: col }}>{p.current} <span className="text-xs font-normal" style={{ color: SUBTLE }}>{p.unit}</span></div><div className="mt-1 h-1.5 w-20 rounded-full overflow-hidden" style={{ backgroundColor:"#F4F4F5" }}><div className="h-full rounded-full" style={{ width:`${Math.min(pct,100)}%`, backgroundColor: col }} /></div></td>
                    <td className="px-4 py-3 text-sm" style={{ color: MUTED, fontFamily: mono }}>{p.reorder}</td>
                    <td className="px-4 py-3 text-sm font-semibold" style={{ color: PRIMARY, fontFamily: mono }}>{p.reorderQty} {p.unit}</td>
                    <td className="px-4 py-3 text-sm font-bold" style={{ color: TEXT, fontFamily: mono }}>₦{(p.reorderQty*p.cost).toLocaleString()}</td>
                    <td className="px-4 py-3"><button onClick={() => add({ type:"info", title:`PO draft — ${p.name}` })} className="text-xs px-2.5 py-1.5 rounded border font-semibold whitespace-nowrap" style={{ color: TEAL_INK, borderColor:`${TEAL}30` }}>Draft PO</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="bg-white rounded-xl border p-5" style={{ borderColor: BORDER, boxShadow:"0 1px 4px rgba(13,27,46,0.07)" }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: TEXT }}>Value by category</h3>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={CAT_VALS} dataKey="value" cx="50%" cy="50%" outerRadius={72} innerRadius={40}>
                {CAT_VALS.map((_,i) => <Cell key={i} fill={CAT_COLORS[i%CAT_COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v:any) => [`₦${Number(v).toLocaleString()}`]} contentStyle={{ border:`1px solid ${BORDER}`, borderRadius:8, fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1.5 mt-2">
            {CAT_VALS.map((c,i) => (
              <div key={c.name} className="flex items-center gap-2 text-xs">
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: CAT_COLORS[i%CAT_COLORS.length] }} />
                <span className="flex-1" style={{ color: MUTED }}>{c.name}</span>
                <span className="font-semibold" style={{ color: TEXT, fontFamily: mono }}>₦{c.value.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: BORDER, boxShadow:"0 1px 4px rgba(13,27,46,0.07)" }}>
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: BORDER }}>
            <h3 className="text-sm font-semibold" style={{ color: TEXT }}>Recent movements</h3>
            <span className="text-xs" style={{ color: MUTED }}>Last 24h</span>
          </div>
          <div className="divide-y" style={{ borderColor: BORDER }}>
            {SD_MOVEMENTS.map((m,i) => (
              <div key={i} className="flex items-start gap-3 px-5 py-3 hover:bg-[#F8FAFC]">
                <span className="text-xs px-2 py-0.5 rounded font-semibold mt-0.5 whitespace-nowrap" style={{ backgroundColor: typeColor[m.type]?.bg||"#F4F4F5", color: typeColor[m.type]?.text||TEXT }}>{m.type}</span>
                <div className="flex-1 min-w-0"><div className="text-sm font-medium truncate" style={{ color: TEXT }}>{m.item}</div><div className="text-xs mt-0.5 truncate" style={{ color: MUTED }}>{m.ref} · {m.by}</div></div>
                <div className="text-right flex-shrink-0"><div className="text-sm font-bold" style={{ color: m.qty<0?ERROR:SUCCESS, fontFamily: mono }}>{m.qty>0?"+":""}{m.qty}</div><div className="text-xs" style={{ color: SUBTLE }}>{m.date.split(" ")[1]}</div></div>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white rounded-xl border p-5" style={{ borderColor: BORDER, boxShadow:"0 1px 4px rgba(13,27,46,0.07)" }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: TEXT }}>Fast / Slow Movers</h3>
          <div className="mb-3">
            <div className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: SUCCESS }}>Fast movers</div>
            {PRODUCTS_SD.filter(p=>p.fast).slice(0,4).map(p => (
              <div key={p.sku} className="flex items-center gap-2 mb-1.5">
                <div className="flex-1 text-xs" style={{ color: TEXT }}>{p.name}</div>
                <div className="h-2 w-24 rounded-full overflow-hidden" style={{ backgroundColor:"#F4F4F5" }}><div className="h-full rounded-full" style={{ width:`${Math.min(Math.round((p.current/p.par)*100),100)}%`, backgroundColor: SUCCESS }} /></div>
                <span className="text-xs font-semibold w-8 text-right" style={{ color: MUTED, fontFamily: mono }}>{Math.round((p.current/p.par)*100)}%</span>
              </div>
            ))}
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: SUBTLE }}>Slow movers</div>
            {PRODUCTS_SD.filter(p=>!p.fast).slice(0,3).map(p => (
              <div key={p.sku} className="flex items-center gap-2 mb-1.5">
                <div className="flex-1 text-xs" style={{ color: TEXT }}>{p.name}</div>
                <div className="h-2 w-24 rounded-full overflow-hidden" style={{ backgroundColor:"#F4F4F5" }}><div className="h-full rounded-full" style={{ width:`${Math.min(Math.round((p.current/p.par)*100),100)}%`, backgroundColor: SUBTLE }} /></div>
                <span className="text-xs font-semibold w-8 text-right" style={{ color: MUTED, fontFamily: mono }}>{Math.round((p.current/p.par)*100)}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


export function RoomTypeManagement({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  type RT = { code:string; name:string; count:number; available:number; maxOcc:number; beds:string; size:string; amenities:string[]; base:number; description:string; order:number };

  // Room types and their rooms come from the property setup; changes here are saved back to it.
  const withCounts = (list: Omit<RT, "count" | "available">[]): RT[] => list.map(t => ({ ...t,
    count: ROOMS.filter(r => r.type === t.name).length, available: ROOMS.filter(r => r.type === t.name && roomState(r.id) === "Ready").length }));
  const INIT: RT[] = withCounts(ROOM_TYPES);

  const [roomTypes, setRoomTypesState] = useState<RT[]>(INIT);
  const setRoomTypes = (fn: (prev: RT[]) => RT[]) => setRoomTypesState(prev => {
    const next = fn(prev);
    replaceRoomTypes(next.map(({ count: _c, available: _a, ...t }) => t));
    return next;
  });
  const [selected,      setSelected]      = useState<RT>(INIT[0]);
  const [showEdit,      setShowEdit]      = useState(false);
  const [showAddType,   setShowAddType]   = useState(false);
  const [showAmenity,   setShowAmenity]   = useState(false);
  const [openCode,      setOpenCode]      = useState<string | null>(null);
  const [showManage,    setShowManage]    = useState(false);
  const [editVals,   setEditVals]   = useState({ name:"", base:"", size:"", beds:"", maxOcc:"", description:"" });
  const [newType,    setNewType]    = useState({ code:"", name:"", base:"", size:"", beds:"", maxOcc:"2", description:"" });
  const [newAmenity, setNewAmenity] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<{ code: string; name: string } | null>(null);
  /* room assignments: roomId → rtCode (or "" = unassigned) */
  const initAssign = () => {
    const m: Record<string,string> = {};
    ROOMS.forEach(r => {
      m[r.id] = ROOM_TYPES.find(t => t.name === r.type)?.code ?? "";
    });
    return m;
  };
  const [roomAssign, setRoomAssign] = useState<Record<string,string>>(initAssign);
  const [roomNo, setRoomNo] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  /** After a room is added or taken off, the counts and the picker read the hotel's list again. */
  const roomsChanged = (title: string) => {
    setRoomTypesState(prev => withCounts(prev)); setRoomAssign(prev => { const now = initAssign(); return Object.fromEntries(Object.keys(now).map(id => [id, prev[id] ?? now[id]])); });
    add({ type: "success", title });
  };
  const saveRoom = (type: string) => {
    const id = roomNo.trim().toUpperCase(), why = addRoom(roomNo, type);
    if (why) { add({ type: "error", title: why }); return; }
    setRoomNo(""); roomsChanged(`Room ${id} added to ${type}`);
  };
  const dropRoom = () => {
    const id = removing!, why = removeRoom(id); setRemoving(null);
    if (why) add({ type: "error", title: why }); else roomsChanged(`Room ${id} removed`);
  };

  const PRESETS = ["Room Service","Daily Housekeeping","Parking","Airport Shuttle","Pool Access","Gym Access","Spa Access","Business Centre","Laundry Service","Pet Friendly","Connecting Rooms","Sea View","City View","Butler Service","Kitchenette"];

  const tC = (code: string) => code==="STE" ? ORANGE : code==="DLX" ? TEAL : BRAND_COLOR.solid;

  /* mutate helpers — keep roomTypes array + selected in sync */
  const patchType = (code: string, patch: Partial<RT>) => {
    setRoomTypes(prev => prev.map(r => r.code===code ? {...r,...patch} : r));
    setSelected(prev => prev.code===code ? {...prev,...patch} : prev);
  };

  const openEdit = (rt: RT) => {
    setEditVals({ name:rt.name, base:String(rt.base), size:rt.size, beds:rt.beds, maxOcc:String(rt.maxOcc), description:rt.description });
    setShowEdit(true);
  };

  const saveEdit = () => {
    if (!editVals.name || !editVals.base) { add({ type:"warning", title:"Name and rate are required" }); return; }
    patchType(selected.code, { name:editVals.name, base:Number(editVals.base), size:editVals.size, beds:editVals.beds, maxOcc:Number(editVals.maxOcc)||selected.maxOcc, description:editVals.description });
    setShowEdit(false);
    add({ type:"success", title:"Room type updated", body:editVals.name });
  };

  const doAddAmenity = (a: string) => {
    const t = a.trim();
    if (!t) return;
    if (selected.amenities.includes(t)) { add({ type:"warning", title:"Already added", body:t }); return; }
    patchType(selected.code, { amenities:[...selected.amenities, t] });
    add({ type:"success", title:"Amenity added", body:t });
    setNewAmenity("");
  };

  const removeAmenity = (a: string) => {
    patchType(selected.code, { amenities: selected.amenities.filter(x=>x!==a) });
    add({ type:"info", title:"Amenity removed", body:a });
  };

  const saveNewType = () => {
    if (!newType.code || !newType.name || !newType.base) {
      add({ type:"warning", title:"Code, name and rate are required" }); return;
    }
    const code = newType.code.toUpperCase().slice(0,4);
    if (roomTypes.find(r=>r.code===code)) { add({ type:"warning", title:"Code already exists", body:code }); return; }
    const rt: RT = { code, name:newType.name, count:0, available:0, maxOcc:Number(newType.maxOcc)||2, beds:newType.beds, size:newType.size, amenities:[], base:Number(newType.base), description:newType.description, order:roomTypes.length+1 };
    setRoomTypes(prev=>[...prev, rt]);
    setSelected(rt);
    setShowAddType(false);
    setNewType({ code:"", name:"", base:"", size:"", beds:"", maxOcc:"2", description:"" });
    add({ type:"success", title:"Room type created", body:rt.name });
  };

  const assignedRooms = (rt: RT) =>
    ROOMS.filter(r => roomAssign[r.id] === rt.code);

  /* ── Swipe: right = delete, left = edit ── */
  const deleteType = (code: string) => {
    const inUse = assignedRooms(roomTypes.find(r => r.code === code) ?? selected).length;
    if (inUse) { add({ type: "warning", title: `Move its ${inUse} rooms to another type first` }); return; }
    setRoomTypes(prev => {
      const next = prev.filter(r=>r.code!==code);
      if (selected.code===code) setSelected(next[0] ?? INIT[0]);
      return next;
    });
    add({ type:"info", title:"Room type deleted" });
  };


  const open = roomTypes.find(t => t.code === openCode);
  const field = (id: string, label: string, value: string, set: (v: string) => void, opts?: { type?: string; hint?: string; error?: string; required?: boolean }) =>
    <Field label={label} htmlFor={id} hint={opts?.hint} error={opts?.error} required={opts?.required}>
      <input id={id} type={opts?.type ?? "text"} value={value} onChange={e => set(e.target.value)} className={controlClass} style={controlStyle(!!opts?.error)} /></Field>;

  return (
    <div>
      <PageHeader title="Room types" sub="Each kind of room the hotel sells: its rate, beds, amenities and which rooms belong to it."
        actions={<MainButton onClick={() => setShowAddType(true)}><Plus size={15} />Add room type</MainButton>} />

      <DataTable rows={roomTypes} rowKey={t => t.code} rowLabel={t => `${t.name}, ${t.available} of ${t.count} free`} onRow={t => { setSelected(t); setOpenCode(t.code); }}
        empty={{ title: "No room types yet", body: "Add the kinds of room you sell, for example Standard, Deluxe and Suite, then put rooms in each.", action: <MainButton onClick={() => setShowAddType(true)}><Plus size={15} />Add room type</MainButton> }}
        columns={[
          { label: "Room type", cell: t => <span><b className="font-semibold">{t.name}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{t.code} · {t.beds} · {t.size} · up to {t.maxOcc}</span></span> },
          { label: "Rooms", align: "right", cell: t => t.count },
          { label: "Free now", align: "right", cell: t => <span style={{ color: t.count && t.available <= 2 ? STATUS.dirty.ink : INK.primary, fontWeight: 600 }}>{t.available}</span> },
          { label: "Rate a night", align: "right", cell: t => `₦${t.base.toLocaleString()}` },
          { label: "Amenities", cell: t => <span className="text-[12px]" style={{ color: INK.secondary }}>{t.amenities.slice(0, 3).join(", ")}{t.amenities.length > 3 ? ` +${t.amenities.length - 3}` : ""}{!t.amenities.length && "None yet"}</span> },
        ]} />

      {open && !showEdit && !showManage && !showAmenity && (
        <Drawer eyebrow={`Room type · ${open.code}`} title={open.name} onClose={() => setOpenCode(null)}
          footer={<><MainButton full onClick={() => openEdit(open)}>Edit details</MainButton>
            <PlainButton onClick={() => setShowManage(true)}>Choose rooms</PlainButton>
            <PlainButton danger onClick={() => setConfirmDelete({ code: open.code, name: open.name })}>Delete</PlainButton></>}>
          <Facts rows={[["Rate a night", `₦${open.base.toLocaleString()}`], ["Beds", open.beds], ["Size", open.size], ["Sleeps", `Up to ${open.maxOcc}`], ["Rooms", `${open.count} (${open.available} free now)`]]} />
          {open.description && <p className="m-0 mt-4 text-[13px]" style={{ color: INK.secondary }}>{open.description}</p>}
          <h3 className="m-0 mb-2 mt-5 text-[13px] font-bold" style={{ color: INK.primary }}>Amenities</h3>
          <div className="flex flex-wrap gap-1.5">
            {open.amenities.map(a => <span key={a} className="inline-flex items-center gap-1 rounded-full py-1 pl-3 pr-1.5 text-[12px] font-medium" style={{ backgroundColor: SURFACE.subtle, color: INK.primary }}>{a}
              <button type="button" aria-label={`Remove ${a}`} onClick={() => removeAmenity(a)} className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-white" style={{ color: INK.caption }}><X size={12} /></button></span>)}
            <button type="button" onClick={() => setShowAmenity(true)} className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-semibold" style={{ borderColor: SURFACE.line, color: STATUS.checkedIn.ink }}><Plus size={12} />Add</button>
          </div>
          <h3 className="m-0 mb-2 mt-5 text-[13px] font-bold" style={{ color: INK.primary }}>Rooms</h3>
          <p className="m-0 text-[13px]" style={{ color: INK.secondary, ...NUM }}>{assignedRooms(open).map(r => r.id).join(", ") || "No rooms yet. Choose rooms to add them."}</p>
        </Drawer>
      )}

      {showAmenity && open && (
        <Drawer eyebrow={open.name} title="Add an amenity" onClose={() => setShowAmenity(false)}
          footer={<><MainButton full disabled={!newAmenity.trim()} onClick={() => doAddAmenity(newAmenity)}>Add</MainButton><PlainButton onClick={() => setShowAmenity(false)}>Done</PlainButton></>}>
          {field("rt-amenity", "Amenity", newAmenity, setNewAmenity, { hint: "Or pick one below." })}
          <div className="mt-4 flex flex-wrap gap-1.5">{PRESETS.filter(x => !open.amenities.includes(x)).map(x =>
            <button key={x} type="button" onClick={() => doAddAmenity(x)} className="rounded-full border px-3 py-1 text-[12px]" style={{ borderColor: SURFACE.line, color: INK.primary }}>{x}</button>)}</div>
        </Drawer>
      )}

      {showManage && open && (
        <Drawer eyebrow={open.name} title="Choose its rooms" onClose={() => { setRoomAssign(initAssign()); setShowManage(false); }}
          footer={<><MainButton full onClick={() => {
              ROOMS.forEach(r => { const t = roomTypes.find(x => x.code === roomAssign[r.id]); if (t) r.type = t.name; });
              setRoomTypes(prev => withCounts(prev));
              setShowManage(false); add({ type: "success", title: "Rooms saved", body: `${assignedRooms(open).length} rooms are ${open.name}` }); }}>Save rooms</MainButton>
            <PlainButton onClick={() => { setRoomAssign(initAssign()); setShowManage(false); }}>Cancel</PlainButton></>}>
          <p className="m-0 mb-3 text-[13px]" style={{ color: INK.secondary }}>Tap a room to put it in {open.name}. A room in another type moves here.</p>
          <div className="mb-4 flex items-end gap-2">
            <div className="min-w-0 flex-1">{field("rt-room", "New room number", roomNo, setRoomNo, { hint: "The floor comes from the number: 204 is on floor 2." })}</div>
            <div className="pb-[22px]"><PlainButton disabled={!roomNo.trim()} onClick={() => saveRoom(open.name)}><Plus size={15} />Add room</PlainButton></div>
          </div>
          <div className="grid grid-cols-4 gap-2">{ROOMS.map(r => {
            const mine = roomAssign[r.id] === open.code, other = roomTypes.find(t => t.code === roomAssign[r.id] && t.code !== open.code);
            return <button key={r.id} type="button" aria-pressed={mine} onClick={() => setRoomAssign(prev => ({ ...prev, [r.id]: mine ? "" : open.code }))}
              className="rounded-xl border px-2 py-2 text-center" style={mine ? { ...CHIP.on } : { borderColor: SURFACE.line, backgroundColor: SURFACE.card }}>
              <span className="block text-[14px] font-bold" style={{ color: mine ? STATUS.checkedIn.ink : INK.primary, ...NUM }}>{r.id}</span>
              <span className="block truncate text-[11px]" style={{ color: INK.caption }}>{mine ? "This type" : other ? other.code : "None"}</span>
            </button>;
          })}</div>
          <h3 className="m-0 mb-1 mt-6 text-[13px] font-bold" style={{ color: INK.primary }}>Take a room off the hotel's list</h3>
          <p className="m-0 mb-2 text-[13px]" style={{ color: INK.secondary }}>For a room that is no longer sold. It must be empty, with no bookings and no open work order.</p>
          <select aria-label="Room to remove" value="" onChange={e => setRemoving(e.target.value)} className={controlClass} style={controlStyle()}>
            <option value="">Choose a room</option>{ROOMS.filter(r => r.type === open.name).map(r => <option key={r.id}>{r.id}</option>)}
          </select>
        </Drawer>
      )}
      {removing && <Dialog danger title={`Remove room ${removing}?`} sub="It leaves the grid, the housekeeping board and the locks. Past bills keep its number." onClose={() => setRemoving(null)}
        footer={<><PlainButton onClick={() => setRemoving(null)}>Keep it</PlainButton><PlainButton danger onClick={dropRoom}>Remove room</PlainButton></>}>{null}</Dialog>}

      {showEdit && open && (
        <Drawer eyebrow={open.code} title={`Edit ${open.name}`} onClose={() => setShowEdit(false)}
          footer={<><MainButton full onClick={saveEdit} disabled={!editVals.name || !editVals.base}>Save changes</MainButton><PlainButton onClick={() => setShowEdit(false)}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            {field("rt-name", "Name", editVals.name, v => setEditVals(p => ({ ...p, name: v })), { required: true, error: editVals.name ? undefined : "Enter a name." })}
            {field("rt-base", "Rate a night (₦)", editVals.base, v => setEditVals(p => ({ ...p, base: v })), { type: "number", required: true, error: editVals.base ? undefined : "Enter the nightly rate." })}
            <div className="grid grid-cols-2 gap-3">
              {field("rt-beds", "Beds", editVals.beds, v => setEditVals(p => ({ ...p, beds: v })), { hint: "For example 1 King" })}
              {field("rt-size", "Size", editVals.size, v => setEditVals(p => ({ ...p, size: v })), { hint: "For example 38 m²" })}
            </div>
            {field("rt-max", "Sleeps up to", editVals.maxOcc, v => setEditVals(p => ({ ...p, maxOcc: v })), { type: "number" })}
            <Field label="Description" htmlFor="rt-desc"><textarea id="rt-desc" rows={3} value={editVals.description} onChange={e => setEditVals(p => ({ ...p, description: e.target.value }))} className={`${controlClass} py-2.5`} style={controlStyle()} /></Field>
          </div>
        </Drawer>
      )}

      {showAddType && (
        <Drawer eyebrow="Room types" title="Add a room type" onClose={() => setShowAddType(false)}
          footer={<><MainButton full onClick={saveNewType} disabled={!newType.code || !newType.name || !newType.base}>Add room type</MainButton><PlainButton onClick={() => setShowAddType(false)}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <div className="grid grid-cols-[110px_1fr] gap-3">
              {field("nt-code", "Code", newType.code, v => setNewType(p => ({ ...p, code: v.toUpperCase().slice(0, 4) })), { required: true, hint: "Up to 4 letters" })}
              {field("nt-name", "Name", newType.name, v => setNewType(p => ({ ...p, name: v })), { required: true })}
            </div>
            {field("nt-base", "Rate a night (₦)", newType.base, v => setNewType(p => ({ ...p, base: v })), { type: "number", required: true })}
            <div className="grid grid-cols-2 gap-3">
              {field("nt-beds", "Beds", newType.beds, v => setNewType(p => ({ ...p, beds: v })), { hint: "For example 1 King" })}
              {field("nt-size", "Size", newType.size, v => setNewType(p => ({ ...p, size: v })), { hint: "For example 30 m²" })}
            </div>
            {field("nt-max", "Sleeps up to", newType.maxOcc, v => setNewType(p => ({ ...p, maxOcc: v })), { type: "number" })}
            <Field label="Description" htmlFor="nt-desc"><textarea id="nt-desc" rows={3} value={newType.description} onChange={e => setNewType(p => ({ ...p, description: e.target.value }))} className={`${controlClass} py-2.5`} style={controlStyle()} /></Field>
          </div>
        </Drawer>
      )}

      {confirmDelete && (
        <Dialog danger title={`Delete ${confirmDelete.name}?`} sub="Its rate and amenities are removed. A type that still has rooms can't be deleted." onClose={() => setConfirmDelete(null)}
          footer={<><PlainButton onClick={() => setConfirmDelete(null)}>Keep it</PlainButton><PlainButton danger onClick={() => { deleteType(confirmDelete.code); setConfirmDelete(null); setOpenCode(null); }}>Delete room type</PlainButton></>}>
          {null}
        </Dialog>
      )}
    </div>
  );
}

/** Rate Calendar (PRD F1 Calendar): the price of each room type, night by night, for one rate plan. Pick nights, then
 *  set a price, move it by a percentage, set a minimum stay or close the nights. Changes wait until Publish.
 *  On a phone it shows one night at a time. */
export function RateCalendar({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  const TODAY = BUSINESS_DATE;
  const phone = useIsPhone();
  const [offset,        setOffset]        = useState(0);
  const [dayOffset,     setDayOffset]     = useState(0); // the phone's one night
  const [viewDays,      setViewDays]      = useState<7|14>(7);
  const [planName,      setPlanName]      = useState(RATE_PLANS[0]?.name ?? "");
  const [selectedCells, setSelectedCells] = useState<string[]>([]);
  const [bulkRate,      setBulkRate]      = useState("");
  const [minStay,       setMinStay]       = useState("No restriction");
  const [stopSell,      setStopSell]      = useState<string[]>([]);
  const [cellRates,     setCellRates]     = useState<Record<string,number>>({});

  const DAYS = viewDays;
  const dayAt = (n: number) => { const d = new Date(TODAY); d.setDate(TODAY.getDate() + n); return d; };
  const days = Array.from({ length: DAYS }, (_, i) => dayAt(offset + i));
  /* The next 30 nights, for the overview strip under the grid */
  const overviewDays = Array.from({ length: 30 }, (_, i) => dayAt(i));
  // Room types, counts and price ratios come from the property setup.
  const TYPES = [...ROOM_TYPES].sort((a, b) => a.order - b.order).map(t => ({
    code: t.code, name: t.name, total: ROOMS.filter(r => r.type === t.name).length }));

  const freeOn = (code: string, d: Date) => {
    const t = TYPES.find(x => x.code === code)!;
    return Math.max(0, t.total - bookedOn(t.name, new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)));
  };
  const plan = RATE_PLANS.find(p => p.name === planName);
  const planRateOf = (name: string) => plan ? planRate(plan, name) : roomPrice(name);
  const cKey        = (code: string, d: Date) => `${code}|${isoDay(d)}`;
  const rateOn      = (t: { code: string; name: string }, d: Date) => cellRates[cKey(t.code, d)] ?? planRateOf(t.name);

  const toggleCell = (code: string, d: Date) => {
    const k = cKey(code, d);
    if (stopSell.includes(k)) {
      setStopSell(prev => prev.filter(x=>x!==k));
      add({ type:"success", title:"Night opened again", body:`${code} · ${shortDate(d)}` });
      return;
    }
    setSelectedCells(prev => prev.includes(k) ? prev.filter(x=>x!==k) : [...prev,k]);
  };

  const applyBulk = () => {
    const rate = Number(bulkRate);
    if (!bulkRate || isNaN(rate) || rate <= 0) { add({type:"warning",title:"Enter a price above ₦0"}); return; }
    const updates: Record<string,number> = {};
    selectedCells.forEach(k => { updates[k] = rate; });
    setCellRates(prev => ({...prev,...updates}));
    add({type:"success",title:`₦${rate.toLocaleString()} set`,body:`${selectedCells.length} night${selectedCells.length!==1?"s":""}${minStay!=="No restriction"?` · minimum stay ${minStay}`:""}`});
    setSelectedCells([]); setBulkRate("");
  };

  const applyPct = (pct: number) => {
    const updates: Record<string,number> = {};
    selectedCells.forEach(k => {
      const [code] = k.split("|");
      const t = TYPES.find(t=>t.code===code)!;
      updates[k] = Math.max(1000, Math.round((cellRates[k] ?? planRateOf(t.name)) * (1+pct/100)));
    });
    setCellRates(prev => ({...prev,...updates}));
    add({type:"success",title:`Prices ${pct>0?"raised":"lowered"} ${Math.abs(pct)}%`,body:`${selectedCells.length} night${selectedCells.length!==1?"s":""}`});
    setSelectedCells([]);
  };

  const closeSelected = () => {
    setStopSell(p=>[...new Set([...p,...selectedCells])]);
    add({type:"warning",title:`${selectedCells.length} night${selectedCells.length!==1?"s":""} closed to new bookings`,body:"Pick a closed night to open it again"});
    setSelectedCells([]);
  };

  const avgOcc = (() => {
    let total=0, occ=0;
    TYPES.forEach(rt => days.forEach(d => { total+=rt.total; occ+=rt.total-freeOn(rt.code,d); }));
    return total ? Math.round((occ/total)*100) : 0;
  })();

  const overrides  = Object.keys(cellRates).length;
  const atToday    = offset === 0;
  const DW = viewDays===7 ? 104 : 64, LABEL_W = 196, ROW_H = viewDays===7 ? 76 : 64;
  const k1 = (n: number) => `₦${(n/1000).toFixed(n%1000===0?0:1)}k`;

  /** One night of one room type: its price, how many rooms are free, and whether it is picked or closed. */
  const cell = (rt: (typeof TYPES)[number], d: Date, big: boolean) => {
    const free = freeOn(rt.code, d), k = cKey(rt.code, d);
    const isSel = selectedCells.includes(k), isStop = stopSell.includes(k), custom = k in cellRates;
    const rate = rateOn(rt, d), tone = freeTone(free, rt.total);
    return (
      <button type="button" onClick={() => toggleCell(rt.code, d)} aria-pressed={isSel}
        aria-label={`${rt.name}, ${shortDate(d)}: ${isStop ? "closed, pick to open" : `₦${rate.toLocaleString()}, ${free} of ${rt.total} free${custom ? ", changed" : ""}`}`}
        className="relative flex h-full w-full flex-col justify-between p-2.5 text-left transition-colors duration-150"
        style={{ backgroundColor: isStop ? TONE.danger.bg : isSel ? "rgba(45, 91, 255, 0.08)" : dayTint(d, TODAY),
          boxShadow: isSel ? `inset 0 0 0 2px ${BRAND_COLOR.solid}` : undefined }}>
        {isStop ? (
          <span className="m-auto text-center text-[12px] font-bold" style={{ color: TONE.danger.ink }}>Closed<span className="block font-medium">pick to open</span></span>
        ) : (<>
          <span className="flex items-start justify-between gap-1">
            <span className={`${big ? "text-[15px]" : "text-[13px]"} font-bold`} style={{ color: isSel ? BRAND_COLOR.solid : INK.primary, ...NUM }}>{big ? `₦${rate.toLocaleString()}` : k1(rate)}</span>
            {custom && <span className="mt-1 h-2 w-2 flex-none rounded-full" style={{ backgroundColor: STATUS.dirty.ink }} title="Changed, not published yet" />}
          </span>
          <span className="block">
            <FreeBar free={free} total={rt.total} />
            <span className="mt-1 block text-[12px] font-medium" style={{ color: free <= 4 ? tone.ink : INK.caption, ...NUM }}>{free} of {rt.total} free</span>
          </span>
        </>)}
      </button>
    );
  };

  const phoneDay = dayAt(dayOffset);

  return (
    <div>
      <PageHeader title="Rate Calendar"
        sub="The price of each room type, night by night. Pick nights, then change their price or close them. Nothing goes live until you publish."
        actions={<>
          <PlainButton onClick={()=>add({type:"success",title:"Prices copied 30 days forward",body:`${overrides} change${overrides!==1?"s":""} included`})}><CalendarDays size={16} />Copy forward</PlainButton>
          <MainButton onClick={()=>{ add({type:"success",title:"Prices published",body:overrides?`${overrides} changed price${overrides!==1?"s":""} are now live`:"No changes to publish"}); setCellRates({}); }}>
            <CheckCircle2 size={16} />{overrides>0?`Publish ${overrides} change${overrides!==1?"s":""}`:"Publish prices"}
          </MainButton>
        </>} />

      {/* Plan and the night at a glance */}
      <FilterBar chips={RATE_PLANS.map(p => ({ id: p.name, label: p.active ? p.name : `${p.name} (off)` }))} chip={planName} onChip={setPlanName} />
      <p className="m-0 mb-4 text-[13px]" style={{ color: INK.secondary }}>
        <b style={{ color: INK.primary, ...NUM }}>{RATE_PLANS.filter(r=>r.active).length}</b> plans on · <b style={{ color: stopSell.length ? TONE.danger.ink : INK.primary, ...NUM }}>{stopSell.length}</b> nights closed · <b style={{ color: overrides ? STATUS.dirty.ink : INK.primary, ...NUM }}>{overrides}</b> unpublished changes · <b style={{ color: INK.primary, ...NUM }}>{avgOcc}%</b> booked over these {viewDays} nights
      </p>

      <section className="overflow-hidden bg-white" style={{ border: `1px solid ${SURFACE.line}`, borderRadius: 16, boxShadow: CARD_SHADOW }}>
        {phone ? (<>
          <AgendaHead day={phoneDay} today={TODAY} onPrev={() => setDayOffset(o => Math.max(0, o - 1))} onNext={() => setDayOffset(o => o + 1)} onToday={() => setDayOffset(0)} prevDisabled={dayOffset === 0} />
          <ul className="m-0 list-none p-0">
            {TYPES.map(rt => (
              <li key={rt.code} className="flex items-stretch" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
                <div className="flex w-[132px] flex-none flex-col justify-center px-4 py-3">
                  <span className="text-[14px] font-bold" style={{ color: INK.primary }}>{rt.name}</span>
                  <span className="text-[12px]" style={{ color: INK.caption }}>{rt.total} rooms</span>
                </div>
                <div className="min-h-[68px] flex-1">{cell(rt, phoneDay, true)}</div>
              </li>
            ))}
          </ul>
        </>) : (<>
          <CalendarToolbar range={`${shortDate(days[0])} – ${fmtDate(days[DAYS-1])}`} onPrev={()=>setOffset(o=>Math.max(0,o-viewDays))} prevDisabled={atToday} onNext={()=>setOffset(o=>o+viewDays)} onToday={()=>setOffset(0)} atToday={atToday}>
            <Segment label="Nights shown" options={[{ id: 7, label: "7 nights" }, { id: 14, label: "14 nights" }]} value={viewDays} onChange={v => setViewDays(v as 7|14)} />
          </CalendarToolbar>
          <div className="overflow-x-auto">
            <div style={{ minWidth: LABEL_W + DW * DAYS }}>
              <div className="flex" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
                <div className="sticky left-0 z-10 flex flex-shrink-0 items-end bg-white px-4 pb-2 text-[12px] font-semibold uppercase tracking-[0.04em]" style={{ width: LABEL_W, color: INK.caption, borderRight: `1px solid ${SURFACE.line}` }}>Room type</div>
                {days.map((d,i)=><div key={i} className="flex-1" style={{ minWidth: DW, backgroundColor: dayTint(d, TODAY), borderRight: `1px solid ${SURFACE.line}` }}><DayHead day={d} today={TODAY} first={i===0} /></div>)}
              </div>
              {TYPES.map(rt=>(
                <div key={rt.code} className="flex" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
                  <div className="sticky left-0 z-10 flex flex-shrink-0 flex-col justify-center bg-white px-4" style={{ width: LABEL_W, minHeight: ROW_H, borderRight: `1px solid ${SURFACE.line}` }}>
                    <span className="text-[14px] font-bold" style={{ color: INK.primary }}>{rt.name}</span>
                    <span className="text-[12px]" style={{ color: INK.secondary, ...NUM }}>₦{planRateOf(rt.name).toLocaleString()} on this plan</span>
                    <span className="text-[12px]" style={{ color: INK.caption }}>{rt.total} rooms</span>
                  </div>
                  {days.map((d,i)=><div key={i} className="flex-1" style={{ minWidth: DW, minHeight: ROW_H, borderRight: `1px solid ${SURFACE.line}` }}>{cell(rt, d, viewDays === 7)}</div>)}
                </div>
              ))}
            </div>
          </div>
          <Legend items={[
            { label: "Plenty free", swatch: { backgroundColor: freeTone(9, 9).fill } },
            { label: "4 or fewer", swatch: { backgroundColor: freeTone(4, 9).fill } },
            { label: "2 or fewer", swatch: { backgroundColor: freeTone(2, 9).fill } },
            { label: "Sold out", swatch: { backgroundColor: freeTone(0, 9).fill } },
            { label: "Changed, not published", swatch: { backgroundColor: STATUS.dirty.ink, width: 8, height: 8 } },
          ]} note="Pick nights to change them · pick a closed night to open it" />
        </>)}

        {/* What to do with the picked nights */}
        {selectedCells.length > 0 && (
          <div className="sticky bottom-0 flex flex-wrap items-end gap-3 px-5 py-4" style={{ borderTop: `1px solid ${SURFACE.line}`, backgroundColor: "rgba(45, 91, 255, 0.04)" }}>
            <div className="mr-2">
              <p className="m-0 text-[14px] font-bold" style={{ color: BRAND_COLOR.solid }}>{selectedCells.length} night{selectedCells.length!==1?"s":""} picked</p>
              <button type="button" onClick={()=>setSelectedCells([])} className="text-[12px] font-medium" style={{ color: INK.secondary }}>Clear</button>
            </div>
            <Field label="New price a night (₦)" htmlFor="rc-rate">
              <div className="flex gap-2">
                <input id="rc-rate" type="number" min={1} value={bulkRate} onChange={e=>setBulkRate(e.target.value)} onKeyDown={e=>e.key==="Enter"&&applyBulk()} placeholder="42000" className={`${controlClass} !w-32`} style={{ ...controlStyle(), ...NUM }} />
                <MainButton onClick={applyBulk} disabled={!bulkRate}>Set</MainButton>
              </div>
            </Field>
            <div role="group" aria-label="Change by a percentage" className="flex gap-1.5">
              {([-10,-5,5,10] as number[]).map(p => <PlainButton key={p} onClick={()=>applyPct(p)}>{p>0?`+${p}`:`−${-p}`}%</PlainButton>)}
            </div>
            <Field label="Minimum stay" htmlFor="rc-min">
              <select id="rc-min" value={minStay} onChange={e=>setMinStay(e.target.value)} className={`${controlClass} !w-40`} style={controlStyle()}>
                {["No restriction","1 night","2 nights","3 nights","5 nights","7 nights"].map(v=><option key={v}>{v}</option>)}
              </select>
            </Field>
            <PlainButton danger className="ml-auto" onClick={closeSelected}><MinusCircle size={16} />Close these nights</PlainButton>
          </div>
        )}
      </section>

      {/* The next 30 nights at a glance: pick one to jump there */}
      {!phone && (
        <section aria-label="Next 30 nights" className="mt-4 rounded-2xl border bg-white px-5 pb-5 pt-4" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-[14px] font-bold" style={{ color: INK.primary, fontFamily: display }}>Next 30 nights</h2>
            <span className="text-[12px]" style={{ color: INK.caption }}>Pick a night to show it in the calendar{stopSell.length ? " · grey nights are closed" : ""}</span>
          </div>
          <div className="space-y-2">
            {TYPES.map(rt=>(
              <div key={rt.code} className="flex items-center gap-3">
                <span className="w-24 flex-none truncate text-[12px] font-semibold" style={{ color: INK.secondary }}>{rt.name}</span>
                <div className="flex flex-1 gap-px">
                  {overviewDays.map((od,oi)=>{
                    const free = freeOn(rt.code, od), closed = stopSell.includes(cKey(rt.code, od));
                    const shown = oi >= offset && oi < offset + viewDays;
                    return <button key={oi} type="button" onClick={()=>setOffset(Math.max(0, oi - Math.floor(viewDays/2)))}
                      aria-label={`${rt.name}, ${shortDate(od)}: ${closed ? "closed" : `${free} of ${rt.total} free`}`}
                      className="h-3.5 flex-1 rounded-sm transition-opacity duration-150"
                      style={{ backgroundColor: closed ? INK.muted : freeTone(free, rt.total).fill, opacity: shown ? 1 : 0.35 }} />;
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// B4-3 Availability Board
/** A block of rooms held for a group. `start` and `end` count nights from today, so a block stays on its dates
 *  whichever fortnight the board is showing. */
type GroupBlock = { type: string; start: number; end: number; rooms: number; name: string };

/** Availability Board (PRD F1 Calendar): how many rooms of each type are free, night by night, with group blocks and
 *  closed nights. A night opens its bookings; on a phone the board shows one night at a time. */
export function AvailabilityBoard({ add, nav }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void }) {
  const TODAY = BUSINESS_DATE;
  const phone = useIsPhone();
  const [offset,      setOffset]      = useState(0);
  const [dayOffset,   setDayOffset]   = useState(0);
  const [viewDays,    setViewDays]    = useState<7|14>(14);
  const [drill,       setDrill]       = useState<{ code: string; day: number } | null>(null);
  const [stopSells,   setStopSells]   = useState<string[]>([]);
  const [showGroup,   setShowGroup]   = useState(false);
  const [groupBlocks, setGroupBlocks] = useState<GroupBlock[]>(() => sample([
    { type:"STD", start:3, end:5,  rooms:5, name:"Dangote Group" },
    { type:"DLX", start:3, end:5,  rooms:4, name:"Dangote Group" },
    { type:"STD", start:9, end:11, rooms:3, name:"Adeyemi Wedding" },
  ]));
  const [grpForm, setGrpForm] = useState({ name:"", type:"STD", rooms:"2", checkin:"", checkout:"" });
  const [grpError, setGrpError] = useState<string | null>(null);

  const DAYS = viewDays, LABEL_W = 196, DW = viewDays===7 ? 104 : 64, ROW_H = viewDays===7 ? 76 : 64;
  const dayAt = (n: number) => { const d = new Date(TODAY); d.setDate(TODAY.getDate() + n); return d; };
  const TYPES = [...ROOM_TYPES].sort((a, b) => a.order - b.order)
    .map(t => ({ code: t.code, name: t.name, total: ROOMS.filter(r => r.type === t.name).length }));
  const totalInv  = TYPES.reduce((s,t)=>s+t.total, 0);
  const cKey      = (code: string, n: number) => `${code}|${isoDay(dayAt(n))}`;
  const heldOn    = (code: string, n: number) => groupBlocks.filter(g=>g.type===code&&n>=g.start&&n<g.end);

  /** Rooms sold on night `n` (counted from today): the Reservation Grid's bookings plus any group block held here. */
  const soldOn = (code: string, n: number) => {
    const rt = TYPES.find(t=>t.code===code)!, d = dayAt(n);
    const booked = bookedOn(rt.name, new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12));
    return Math.min(rt.total, booked + heldOn(code, n).reduce((s,g)=>s+g.rooms,0));
  };
  const occOn = (n: number) => totalInv ? Math.round(TYPES.reduce((s,rt)=>s+soldOn(rt.code,n),0) / totalInv * 100) : 0;
  const avgOcc7 = Math.round(Array.from({ length: 7 }, (_, i) => occOn(i)).reduce((a, b) => a + b, 0) / 7);
  const toggleStop = (code: string, n: number) => {
    const k = cKey(code, n), on = stopSells.includes(k), name = TYPES.find(t=>t.code===code)?.name;
    setStopSells(p=>on?p.filter(x=>x!==k):[...p,k]);
    add({ type: on ? "success" : "warning", title: on ? "Night opened again" : "Night closed to new bookings", body: `${name} · ${shortDate(dayAt(n))}` });
  };

  const nightsFrom = (iso: string) => Math.round((new Date(`${iso}T12:00:00`).getTime() - new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate(), 12).getTime()) / 86400000);
  const saveGroupBlock = () => {
    const rooms = parseInt(grpForm.rooms), rt = TYPES.find(t=>t.code===grpForm.type);
    if (!grpForm.name.trim()) return setGrpError("Give the group a name.");
    if (!grpForm.checkin || !grpForm.checkout) return setGrpError("Pick the arrival and departure dates.");
    const start = nightsFrom(grpForm.checkin), end = nightsFrom(grpForm.checkout);
    if (start < 0) return setGrpError("The arrival date has passed.");
    if (end <= start) return setGrpError("Departure must be after arrival.");
    if (!rt || !(rooms >= 1)) return setGrpError("Hold at least 1 room.");
    // A block can't hold rooms that are already sold: check every night it covers.
    const freeMin = Math.min(...Array.from({ length: end - start }, (_, i) => rt.total - soldOn(rt.code, start + i)));
    if (rooms > freeMin) return setGrpError(freeMin > 0 ? `Only ${freeMin} ${rt.name} room${freeMin === 1 ? " is" : "s are"} free on every one of those nights.` : `No ${rt.name} rooms are free on every one of those nights.`);
    setGroupBlocks(p=>[...p, { type: grpForm.type, start, end, rooms, name: grpForm.name.trim() }]);
    add({ type:"success", title:"Rooms held for the group", body:`${grpForm.name.trim()} · ${rooms} ${rt.name} · ${shortDate(dayAt(start))} to ${shortDate(dayAt(end))}` });
    setShowGroup(false); setGrpError(null);
    setGrpForm({ name:"", type:"STD", rooms:"2", checkin:"", checkout:"" });
  };

  const exportCsv = () => {
    downloadCsv(`availability-${isoDay(dayAt(offset))}.csv`, [
      ["Room type", "Night", "Rooms", "Sold", "Free", "Closed"],
      ...TYPES.flatMap(rt => Array.from({ length: DAYS }, (_, i) => {
        const n = offset + i, sold = soldOn(rt.code, n);
        return [rt.name, isoDay(dayAt(n)), rt.total, sold, rt.total - sold, stopSells.includes(cKey(rt.code, n)) ? "Yes" : "No"];
      })),
    ]);
    add({ type:"success", title:"Availability exported", body:`${DAYS} nights from ${shortDate(dayAt(offset))}` });
  };

  /** One night of one room type: free rooms, a fill bar, and any group block. */
  const cell = (rt: (typeof TYPES)[number], n: number, big: boolean) => {
    const sold = soldOn(rt.code, n), free = rt.total - sold, tone = freeTone(free, rt.total);
    const closed = stopSells.includes(cKey(rt.code, n)), held = heldOn(rt.code, n), d = dayAt(n);
    const picked = drill?.code === rt.code && drill.day === n;
    return (
      <button type="button" onClick={() => setDrill({ code: rt.code, day: n })}
        aria-label={`${rt.name}, ${shortDate(d)}: ${closed ? "closed" : `${free} of ${rt.total} free`}${held.length ? `, ${held.reduce((s,g)=>s+g.rooms,0)} held for groups` : ""}`}
        className="flex h-full w-full flex-col justify-between p-2.5 text-left transition-colors duration-150 hover:bg-[rgba(45,91,255,0.05)]"
        style={{ backgroundColor: closed ? TONE.danger.bg : dayTint(d, TODAY),
          // A group block is a 3 px indigo edge along the top; the selected night is a brand outline.
          boxShadow: [picked && `inset 0 0 0 2px ${BRAND_COLOR.solid}`, held.length && `inset 0 3px 0 ${STATUS.group.ink}`].filter(Boolean).join(", ") || undefined }}>
        {closed ? <span className="m-auto text-[12px] font-bold" style={{ color: TONE.danger.ink }}>Closed</span> : (<>
          <span className="whitespace-nowrap"><span className={`${big ? "text-[20px]" : "text-[15px]"} font-bold`} style={{ color: free <= 4 ? tone.ink : INK.primary, ...NUM }}>{free}</span>
            <span className="ml-1 text-[12px]" style={{ color: INK.caption }}>free</span></span>
          <span className="block"><FreeBar free={free} total={rt.total} />
            <span className="mt-1 block truncate text-[12px]" style={{ color: held.length ? STATUS.group.ink : INK.caption, fontWeight: held.length ? 600 : 400, ...NUM }} title={held.map(g=>`${g.name}: ${g.rooms}`).join(", ") || undefined}>
              {held.length ? `${held.reduce((s,g)=>s+g.rooms,0)} ${big ? "for groups" : "held"}` : big ? `${sold} of ${rt.total} sold` : `${sold}/${rt.total}`}</span></span>
        </>)}
      </button>
    );
  };

  const drillType = drill && TYPES.find(t => t.code === drill.code);
  const drillDay = drill ? dayAt(drill.day) : null;
  const drillBookings = drill && drillType && drillDay
    ? gridBookings().filter(b => (b.type ?? ROOMS.find(r => r.id === b.room)?.type) === drillType.name && b.checkin <= drillDay && b.checkout > drillDay)
    : [];
  const atToday = offset === 0;

  return (
    <div>
      <PageHeader title="Availability Board" sub="How many rooms of each type are free, night by night, with group blocks and closed nights."
        actions={<>
          <PlainButton onClick={exportCsv}><Download size={16} />Export</PlainButton>
          <MainButton onClick={()=>setShowGroup(true)}><Plus size={16} />Hold rooms for a group</MainButton>
        </>} />

      <p className="m-0 mb-4 text-[13px]" style={{ color: INK.secondary }}>
        <b style={{ color: INK.primary, ...NUM }}>{totalInv}</b> rooms · <b style={{ color: INK.primary, ...NUM }}>{avgOcc7}%</b> booked over the next 7 nights · <b style={{ color: INK.primary, ...NUM }}>{new Set(groupBlocks.map(g=>g.name)).size}</b> groups holding rooms · <b style={{ color: stopSells.length ? TONE.danger.ink : INK.primary, ...NUM }}>{stopSells.length}</b> nights closed
      </p>

      <section className="overflow-hidden bg-white" style={{ border: `1px solid ${SURFACE.line}`, borderRadius: 16, boxShadow: CARD_SHADOW }}>
        {phone ? (<>
          <AgendaHead day={dayAt(dayOffset)} today={TODAY} onPrev={() => setDayOffset(o => Math.max(0, o - 1))} onNext={() => setDayOffset(o => o + 1)} onToday={() => setDayOffset(0)} prevDisabled={dayOffset === 0} />
          <ul className="m-0 list-none p-0">
            {TYPES.map(rt => (
              <li key={rt.code} className="flex items-stretch" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
                <div className="flex w-[132px] flex-none flex-col justify-center px-4 py-3">
                  <span className="text-[14px] font-bold" style={{ color: INK.primary }}>{rt.name}</span>
                  <span className="text-[12px]" style={{ color: INK.caption }}>{rt.total} rooms</span>
                </div>
                <div className="min-h-[68px] flex-1">{cell(rt, dayOffset, true)}</div>
              </li>
            ))}
            <li className="flex items-center justify-between px-4 py-3 text-[13px]" style={{ color: INK.secondary }}>Whole hotel<b style={{ color: INK.primary, ...NUM }}>{occOn(dayOffset)}% booked</b></li>
          </ul>
        </>) : (<>
          <CalendarToolbar range={`${shortDate(dayAt(offset))} – ${fmtDate(dayAt(offset + DAYS - 1))}`} onPrev={()=>setOffset(o=>Math.max(0,o-viewDays))} prevDisabled={atToday} onNext={()=>setOffset(o=>o+viewDays)} onToday={()=>setOffset(0)} atToday={atToday}>
            <Segment label="Nights shown" options={[{ id: 7, label: "7 nights" }, { id: 14, label: "14 nights" }]} value={viewDays} onChange={v => setViewDays(v as 7|14)} />
          </CalendarToolbar>
          <div className="overflow-x-auto">
            <div style={{ minWidth: LABEL_W + DW * DAYS }}>
              <div className="flex" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
                <div className="sticky left-0 z-10 flex flex-shrink-0 items-end bg-white px-4 pb-2 text-[12px] font-semibold uppercase tracking-[0.04em]" style={{ width: LABEL_W, color: INK.caption, borderRight: `1px solid ${SURFACE.line}` }}>Room type</div>
                {Array.from({ length: DAYS }, (_, i) => <div key={i} className="flex-1" style={{ minWidth: DW, backgroundColor: dayTint(dayAt(offset + i), TODAY), borderRight: `1px solid ${SURFACE.line}` }}><DayHead day={dayAt(offset + i)} today={TODAY} first={i===0} /></div>)}
              </div>
              {TYPES.map(rt=>(
                <div key={rt.code} className="flex" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
                  <div className="sticky left-0 z-10 flex flex-shrink-0 flex-col justify-center bg-white px-4" style={{ width: LABEL_W, minHeight: ROW_H, borderRight: `1px solid ${SURFACE.line}` }}>
                    <span className="text-[14px] font-bold" style={{ color: INK.primary }}>{rt.name}</span>
                    <span className="text-[12px]" style={{ color: INK.caption }}>{rt.total} rooms</span>
                  </div>
                  {Array.from({ length: DAYS }, (_, i) => <div key={i} className="flex-1" style={{ minWidth: DW, minHeight: ROW_H, borderRight: `1px solid ${SURFACE.line}` }}>{cell(rt, offset + i, viewDays === 7)}</div>)}
                </div>
              ))}
              {/* The whole hotel, night by night */}
              <div className="flex" style={{ backgroundColor: SURFACE.subtle }}>
                <div className="sticky left-0 z-10 flex flex-shrink-0 items-center px-4 py-2.5 text-[12px] font-semibold" style={{ width: LABEL_W, color: INK.secondary, backgroundColor: SURFACE.subtle, borderRight: `1px solid ${SURFACE.line}` }}>Whole hotel booked</div>
                {Array.from({ length: DAYS }, (_, i) => { const occ = occOn(offset + i);
                  return <div key={i} className="flex flex-1 items-center justify-center text-[13px] font-bold" style={{ minWidth: DW, color: occ >= 90 ? TONE.danger.ink : occ >= 75 ? STATUS.dirty.ink : INK.primary, borderRight: `1px solid ${SURFACE.line}`, ...NUM }}>{occ}%</div>; })}
              </div>
            </div>
          </div>
          <Legend items={[
            { label: "Plenty free", swatch: { backgroundColor: freeTone(9, 9).fill } },
            { label: "4 or fewer", swatch: { backgroundColor: freeTone(4, 9).fill } },
            { label: "2 or fewer", swatch: { backgroundColor: freeTone(2, 9).fill } },
            { label: "Sold out", swatch: { backgroundColor: freeTone(0, 9).fill } },
            { label: "Held for a group (top edge)", swatch: { backgroundColor: STATUS.group.ink, height: 3 } },
          ]} note={viewDays === 14 ? "Small figures: rooms sold of the total · pick a night to see its bookings" : "Pick a night to see its bookings or close it"} />
        </>)}
      </section>

      {drill && drillType && drillDay && (() => {
        const sold = soldOn(drill.code, drill.day), free = drillType.total - sold, held = heldOn(drill.code, drill.day);
        const closed = stopSells.includes(cKey(drill.code, drill.day));
        return (
          <Drawer eyebrow={drillDay.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} title={drillType.name} onClose={() => setDrill(null)}
            footer={<>
              <MainButton onClick={() => nav?.("new-reservation", "New Reservation")} disabled={closed || free <= 0}>New booking</MainButton>
              <PlainButton danger={!closed} onClick={() => toggleStop(drill.code, drill.day)}>{closed ? "Open this night" : "Close this night"}</PlainButton>
            </>}>
            {closed && <p className="m-0 mb-3 rounded-xl px-3 py-2 text-[13px]" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>Closed: no new bookings for this room type tonight.</p>}
            <Facts rows={[
              ["Rooms", <span style={NUM}>{drillType.total}</span>],
              ["Sold", <span style={NUM}>{sold}</span>],
              ["Free", <b style={{ color: freeTone(free, drillType.total).ink, ...NUM }}>{free}</b>],
              ...held.map(g => [`Held for ${g.name}`, <span style={NUM}>{g.rooms}</span>] as [string, React.ReactNode]),
            ]} />
            <h3 className="mb-2 mt-5 text-[13px] font-bold" style={{ color: INK.primary }}>Bookings this night ({drillBookings.length})</h3>
            {sold - held.reduce((s,g)=>s+g.rooms,0) > drillBookings.length && <p className="m-0 mb-2 text-[12px]" style={{ color: INK.caption }}>
              {sold - held.reduce((s,g)=>s+g.rooms,0) - drillBookings.length} more booked without a room yet (see Room Assignment).</p>}
            {drillBookings.length === 0 ? <p className="m-0 text-[13px]" style={{ color: INK.caption }}>No bookings for this room type on this night.</p> : (
              <ul className="m-0 list-none space-y-2 p-0">
                {drillBookings.map(b => (
                  <li key={b.id}>
                    <button type="button" onClick={() => nav?.("reservation-detail", b.guest, b.id)} className="flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left hover:bg-slate-50" style={{ borderColor: SURFACE.line }}>
                      <span className="min-w-0"><span className="block truncate text-[13px] font-semibold" style={{ color: INK.primary }}>{b.guest}</span>
                        <span className="text-[12px]" style={{ color: INK.caption, ...NUM }}>{b.id} · Room {b.room} · {shortDate(b.checkin)} – {shortDate(b.checkout)}</span></span>
                      <ChevronRight size={16} style={{ color: INK.caption }} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Drawer>
        );
      })()}

      {showGroup && (
        <Drawer eyebrow="Availability Board" title="Hold rooms for a group" onClose={() => { setShowGroup(false); setGrpError(null); }}
          footer={<><MainButton onClick={saveGroupBlock}><Plus size={16} />Hold the rooms</MainButton><PlainButton onClick={() => { setShowGroup(false); setGrpError(null); }}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <Field label="Group or company" htmlFor="ab-name"><input id="ab-name" value={grpForm.name} onChange={e=>setGrpForm(f=>({...f,name:e.target.value}))} placeholder="Dangote Conference" className={controlClass} style={controlStyle()} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Room type" htmlFor="ab-type"><select id="ab-type" value={grpForm.type} onChange={e=>setGrpForm(f=>({...f,type:e.target.value}))} className={controlClass} style={controlStyle()}>
                {TYPES.map(t => <option key={t.code} value={t.code}>{t.name}</option>)}</select></Field>
              <Field label="Rooms" htmlFor="ab-rooms"><input id="ab-rooms" type="number" min={1} value={grpForm.rooms} onChange={e=>setGrpForm(f=>({...f,rooms:e.target.value}))} className={controlClass} style={controlStyle()} /></Field>
              <Field label="Arrival" htmlFor="ab-in"><DateInput id="ab-in" type="date" value={grpForm.checkin} onChange={e=>setGrpForm(f=>({...f,checkin:e.target.value}))} className={controlClass} style={controlStyle()} /></Field>
              <Field label="Departure" htmlFor="ab-out"><DateInput id="ab-out" type="date" value={grpForm.checkout} onChange={e=>setGrpForm(f=>({...f,checkout:e.target.value}))} className={controlClass} style={controlStyle()} /></Field>
            </div>
            {grpError && <p role="alert" className="m-0 text-[13px] font-medium" style={{ color: TONE.danger.ink }}>{grpError}</p>}
          </div>
        </Drawer>
      )}
    </div>
  );
}

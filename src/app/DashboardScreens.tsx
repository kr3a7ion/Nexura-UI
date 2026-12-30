// All screen components and shared UI primitives.
// Imported by App.tsx — no circular dependencies.
import { attendantsToday, roomsFor } from "./mock/housekeeping";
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
  ArrowDownToLine, ArrowUpFromLine, XCircle, Car,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import {
  type Role, type Toast, type ToastType, type AddToast, fmtN, BUSINESS_DATE, fmtDate, uid, actC, actBg,
  mono, PRIMARY, TEAL, ORANGE, SUCCESS, WARNING, ERROR, BORDER, TEXT, MUTED, SUBTLE,
  hkC, tblC, stC, roomStC, resStC,
  occData, deptKPIs, ROOMS, STAFF, BRANCHES, FOLIO_CHARGES, MENU_ITEMS, MENU_CATS, TABLE_LAYOUT, STOCK,
  ACCESS_CREDS, KEY_LOG, ACTIVE_PINS, LOST_FOUND, DND_ROOMS,
  INVOICES_DATA, AP_DATA, DEPT_PERMS, ATTEND_DATA, SYNC_BRANCHES, KDS_ORDERS, REV_DATA,
  USERS_DATA, SUPPLIERS_DATA, PRODUCTS_DATA, STOCK_TXN, PO_DATA, DEVICES,
  INV_CONS, STAFF_RPT, RATE_PLANS, WAITLIST_DATA, ROOM_SERVICE_ORDERS,
  DINING_RES, PAYROLL_DATA, GUEST_ANALYTICS_DATA, NATIONALITY_DATA, ORANGE_INK, TEAL_INK, WARNING_INK, propertyLabel } from "./constants";
import { BRAND_COLOR, CATEGORY, CHIP, INK, MAIN_FILL, SURFACE, TONE } from "./tokens";

import { Badge, EmptyState, StatCard, PageHeader, BtnP, BtnO, Inp, Sel, LiveClock, Av } from "./UIKit";
import { hkRooms } from "./mock/housekeeping";
import { STAYS, ARRIVALS, departures, inHouseGuests, reservations } from "./mock/frontOffice";
import { workOrders, isOpen, isOverdue, ageOf } from "./mock/maintenance";
import { WO_STATUS_C, WO_PRI_C } from "./WorkOrderScreens";
import { roomCounts } from "./mock/rooms";
import { auditBlockers, closedDays } from "./mock/finance";
import { trips } from "./mock/fleet";
import { isOut, papersDue, vehicleState, vehicles } from "./mock/vehicles";
import { departmentCards, nights, pct, today, tonight } from "./mock/reports";
import { lowStock } from "./mock/stores";
import { departmentsOn } from "./suite/departments";
import { itAttention } from "./mock/itHome";
import { server } from "./mock/system";
import { activity } from "./mock/activity";

export function DashboardMgmt({ add, nav }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string) => void }) {
  const go = (s: string, l: string) => nav && nav(s, l);

  // Tonight's figures come from the Reports data (PRD E6), which reads the same rooms and stays Front Office uses.
  const t = tonight(), occupied = t.sold, roomRevenue = t.revenue;
  const trend = nights(29, 0).map(n => ({ day: String(n.date.getDate()), occ: pct(n.sold, n.toSell) }));
  const d = today(), revenue = [["Rooms", d.roomRevenue], ...Object.entries(d.other)] as [string, number][], revTotal = revenue.reduce((a, [, v]) => a + v, 0);
  const CAT_COLORS = [BRAND_COLOR.solid, TEAL, ORANGE, SUCCESS, WARNING, SUBTLE];
  const revCat = revenue.map(([name, v], i) => ({ name, value: pct(v, revTotal) ?? 0, color: CAT_COLORS[i % CAT_COLORS.length] }));
  const cards = departmentCards(departmentsOn().map(x => x.id));
  const overdue = workOrders().filter(isOverdue), low = lowStock();
  const unassigned = ARRIVALS.filter(a => !a.room).length;
  const leaving = departures().length;
  const complaints = STAYS.reduce((t, st) => t + st.complaints, 0);
  const guestsWithComplaints = STAYS.filter(st => st.complaints > 0).length;

  // Fleet from the real register and trips (PRD E5).
  const fleetStates = vehicles().map(v => vehicleState(v.id));
  const papers = vehicles().flatMap(v => papersDue(v).map(d => ({ ...d, plate: v.plate })));
  const ALERTS = [
    ...(papers.length ? [{ icon: Truck, label: `${papers.length} vehicle ${papers.length === 1 ? "paper" : "papers"} due`, sub: papers.slice(0, 2).map(d => `${d.plate} ${d.what} ${d.expired ? "expired" : "due"} ${d.date}`).join(", "), color: WARNING_INK, screen: "vehicle-register", sl: "Vehicles" }] : []),
    ...(overdue.length ? [{ icon: Wrench, label: `${overdue.length} ${overdue.length === 1 ? "job" : "jobs"} past the deadline`, sub: overdue.slice(0, 3).map(w => w.id).join(", "), color: ERROR, screen: "work-orders", sl: "Work Orders" }] : []),
    ...(low.length ? [{ icon: Package, label: `${low.length} ${low.length === 1 ? "item" : "items"} at or below reorder`, sub: low.slice(0, 3).map(l => l.item.name).join(", "), color: ORANGE_INK, screen: "inv-stores", sl: "Stores" }] : []),

    // Server, backups and locks from IT's list (PRD E7); changes waiting for head office from the hotel server.
    ...itAttention().filter(i => i.level === "Urgent" || i.key === "backup" || i.key === "disk").map(i => ({ icon: Shield, label: i.title, sub: i.detail, color: i.level === "Urgent" ? ERROR : ORANGE_INK, screen: i.screen, sl: i.label })),
    ...(server().waitingToSync ? [{ icon: Globe, label: `${server().waitingToSync} changes waiting to sync`, sub: "Sent to head office when the line is up", color: MUTED, screen: "sync-status", sl: "Central Sync Status" }] : []),
  ];
  const recent = activity().slice(0, 7);
  const blockers = auditBlockers(), lastClosed = closedDays().at(-1);

  return (
    <div>
      <PageHeader title="Management Overview" sub={`${propertyLabel()} · Business date ${fmtDate(BUSINESS_DATE)}`}
        actions={<div className="flex flex-wrap gap-2">
          <BtnO label="Check in a guest" onClick={() => go("check-in", "Check-In")} />
          <BtnO label="Check out a guest" onClick={() => go("check-out", "Check-Out")} />
          <BtnP label="New reservation" icon={Plus} onClick={() => go("new-reservation", "New Reservation")} />
        </div>} />

      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 mb-5">
        <StatCard label="Occupancy tonight" value={t.occupancy === null ? "—" : `${t.occupancy}%`} sub={`${occupied} of ${t.toSell} rooms that can be sold`} icon={Building2} accent={BRAND_COLOR.solid} />
        <StatCard label="Room revenue tonight" value={`₦${roomRevenue.toLocaleString()}`} sub={`Average rate ${t.rate === null ? "—" : `₦${t.rate.toLocaleString()}`}, per room ${t.revPerRoom === null ? "—" : `₦${t.revPerRoom.toLocaleString()}`}`} icon={DollarSign} accent={SUCCESS} />
        <StatCard label="Arrivals today" value={String(ARRIVALS.length)} sub={unassigned ? `${unassigned} still need a room` : "All have rooms"} icon={ArrowDownToLine} accent={BRAND_COLOR.solid} />
        <StatCard label="Departures today" value={String(leaving)} sub={`${STAYS.length - leaving} guests staying on`} icon={ArrowUpFromLine} accent={MUTED} />
        <StatCard label="Guests in house" value={String(STAYS.length)} sub={`${STAYS.filter(st => st.vip).length} VIP`} icon={Users} accent={ORANGE} />
        <StatCard label="Open complaints" value={String(complaints)} sub={complaints ? `From ${guestsWithComplaints} guest${guestsWithComplaints === 1 ? "" : "s"}` : "None open"} icon={AlertTriangle} accent={ERROR} />
      </div>

      {/* ── Main grid: chart + room status + revenue donut ───────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">

        {/* Occupancy trend — 30 days */}
        <div className="lg:col-span-6 bg-white rounded-xl p-5 border" style={{ borderColor: BORDER }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-sm font-semibold" style={{ color: TEXT }}>Occupancy trend</div>
              <div className="text-sm mt-0.5" style={{ color: MUTED }}>Rooms sold each night, last 30 nights</div>
            </div>

          </div>
          <ResponsiveContainer width="100%" height={170}>
            <AreaChart data={trend} margin={{ top: 4, right: 0, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={BORDER} />
              <XAxis dataKey="day" tick={{ fontSize: 12, fill: SUBTLE }} axisLine={false} tickLine={false}
                interval={4} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: SUBTLE }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ border: `1px solid ${BORDER}`, borderRadius: 8, fontSize: 12 }}
                formatter={(v: any) => [`${v}%`, "Occupancy"]} />
              <Area type="monotone" dataKey="occ" name="Occupancy" stroke={BRAND_COLOR.solid} strokeWidth={2} fill={BRAND_COLOR.solid + "18"} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Revenue by category — donut */}
        <div className="lg:col-span-3 bg-white rounded-xl p-5 border" style={{ borderColor: BORDER }}>
          <div className="text-sm font-semibold mb-1" style={{ color: TEXT }}>Revenue by category</div>
          <div className="text-sm mb-3" style={{ color: MUTED }}>Share of today's revenue, before VAT</div>
          <div className="flex items-center justify-center">
            <PieChart width={130} height={130}>
              <Pie data={revCat} dataKey="value" cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={2} strokeWidth={0}>
                {revCat.map((e) => <Cell key={e.name} fill={e.color} />)}
              </Pie>
            </PieChart>
          </div>
          <div className="space-y-1.5 mt-2">
            {revCat.map(c => (
              <div key={c.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: c.color }} />{c.name}</span>
                <span className="font-semibold" style={{ color: TEXT, fontFamily: "'Inter', system-ui, sans-serif" }}>{c.value}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Room status panel */}
        <div className="lg:col-span-3 bg-white rounded-xl p-5 border" style={{ borderColor: BORDER }}>
          <div className="flex items-center justify-between mb-3">
            <div className="text-sm font-semibold" style={{ color: TEXT }}>Room status</div>
            <button onClick={() => go("hk-board", "Housekeeping Board")} className="text-xs font-semibold" style={{ color: TEAL_INK }}>Board →</button>
          </div>
          <div className="space-y-2">
            {roomCounts().map(r => (
              <div key={r.state}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium" style={{ color: TEXT }}>{r.state}</span>
                  <span className="text-xs font-bold" style={{ color: r.color, fontFamily: "'Inter', system-ui, sans-serif" }}>{r.count}</span>
                </div>
                <div className="h-1.5 rounded-full" style={{ backgroundColor: BORDER }}>
                  <div className="h-full rounded-full transition-all" style={{ width: `${(r.count / ROOMS.length) * 100}%`, backgroundColor: r.color }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-3 border-t text-xs" style={{ borderColor: BORDER, color: MUTED }}>{ROOMS.length} rooms in total</div>
        </div>
      </div>

      {/* ── Department KPI grid + Activity feed ──────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">

        {/* Department KPI grid */}
        <div className="lg:col-span-5 bg-white rounded-xl border" style={{ borderColor: BORDER }}>
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: BORDER }}>
            <div className="text-sm font-semibold" style={{ color: TEXT }}>Departments today</div>
          </div>
          <div className="divide-y" style={{ borderColor: BORDER }}>
            {cards.map(c => (
                <button key={c.id} onClick={() => go("rp-department", "Departments")} className="flex w-full items-center gap-4 px-5 py-3.5 text-left hover:bg-[var(--bg-surface-subtle)]">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold" style={{ color: TEXT }}>{c.name}</div>
                    <div className="truncate text-xs" style={{ color: MUTED }}>{c.note}</div>
                  </div>
                  <div className="text-sm font-bold flex-shrink-0" style={{ color: TEXT, fontFamily: "'Inter', system-ui, sans-serif" }}>{c.figures[0].value} <span className="text-xs font-normal" style={{ color: MUTED }}>{c.figures[0].label}</span></div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0" style={c.warn ? { backgroundColor: TONE.danger.bg, color: TONE.danger.ink } : { backgroundColor: TONE.success.bg, color: TONE.success.ink }}>{c.warn ? "Look" : "OK"}</span>
                </button>))}
          </div>
        </div>

        {/* Recent activity feed */}
        <div className="lg:col-span-4 bg-white rounded-xl border overflow-hidden" style={{ borderColor: BORDER }}>
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: BORDER }}>
            <div className="text-sm font-semibold" style={{ color: TEXT }}>Live activity</div>
            <button onClick={() => go("audit-log", "Activity log")} className="text-xs font-semibold" style={{ color: TEAL_INK }}>Full log →</button>
          </div>
          <div className="divide-y" style={{ borderColor: BORDER }}>
            {!recent.length && <p className="px-5 py-4 text-xs" style={{ color: MUTED }}>Nothing yet today.</p>}
            {recent.map((r, i) => (
              <div key={i} className="flex items-start gap-3 px-5 py-3">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold truncate" style={{ color: TEXT }}>{r.what}</div>
                  <div className="text-xs truncate mt-0.5" style={{ color: MUTED }}>{r.who}{r.where ? `, ${r.where}` : ""}</div>
                </div>
                <span className="text-xs flex-shrink-0 mt-0.5" style={{ color: SUBTLE, fontFamily: "'Inter', system-ui, sans-serif" }}>{r.at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Alerts + Night Audit */}
        <div className="lg:col-span-3 flex flex-col gap-4">

          {/* Alerts panel */}
          <div className="bg-white rounded-xl border flex-1" style={{ borderColor: BORDER }}>
            <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: BORDER }}>
              <AlertTriangle size={13} style={{ color: ERROR }} />
              <div className="text-sm font-semibold" style={{ color: TEXT }}>Alerts</div>
              <span className="ml-auto text-xs font-bold px-1.5 py-0.5 rounded-full" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>{ALERTS.length}</span>
            </div>
            <div className="divide-y" style={{ borderColor: BORDER }}>
              {ALERTS.map(a => {
                const Icon = a.icon;
                return (
                  <button key={a.label} onClick={() => go(a.screen as any, a.sl)}
                    className="w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)]">
                    <div className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5" style={{ backgroundColor: `${a.color}14` }}>
                      <Icon size={12} style={{ color: a.color }} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate" style={{ color: TEXT }}>{a.label}</div>
                      <div className="text-xs truncate" style={{ color: SUBTLE }}>{a.sub}</div>
                    </div>
                    <ArrowRight size={11} style={{ color: SUBTLE }} className="flex-shrink-0 mt-1" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Night audit: what it still waits on, and the way to it */}
          <div className="bg-white rounded-xl border p-4" style={{ borderColor: BORDER }}>
            <div className="text-xs font-semibold" style={{ color: TEXT }}>Night audit for {fmtDate(BUSINESS_DATE)}</div>
            <div className="mt-1 mb-3 text-xs" style={{ color: MUTED }}>
              {blockers.length ? `${blockers.length} ${blockers.length === 1 ? "thing" : "things"} to finish first` : "Ready to run"} · {lastClosed ? `last run ${fmtDate(lastClosed.at)}` : "not run here yet"}
            </div>
            <button onClick={() => go("night-audit", "Night Audit")} className="w-full py-2 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90" style={MAIN_FILL}>Open the night audit</button>
          </div>
        </div>
      </div>

      {/* ── Fleet & Transport snapshot ───────────────────────────────────── */}
      <div className="bg-white rounded-xl border mt-4" style={{ borderColor: BORDER }}>
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: BORDER }}>
          <div className="flex items-center gap-2">
            <Car size={14} style={{ color: BRAND_COLOR.solid }} />
            <div className="text-sm font-semibold" style={{ color: TEXT }}>Fleet &amp; Transport</div>
          </div>
          <button onClick={() => go("dispatch-board", "Dispatch")} className="text-xs font-semibold" style={{ color: TEAL_INK }}>Dispatch →</button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-0 divide-x" style={{ borderColor: BORDER }}>
          {[
            { label:"Out now",           value:String(trips().filter(isOut).length), sub:"trips on the road", color:BRAND_COLOR.solid },
            { label:"Waiting",           value:String(trips().filter(t => t.status === "waiting-department" || t.status === "waiting-fleet").length), sub:"requests to approve", color:ERROR },
            { label:"Vehicles free",     value:`${fleetStates.filter(x => x === "Available").length}/${fleetStates.length}`, sub:`${fleetStates.filter(x => x === "Maintenance").length} in the workshop`, color:SUCCESS },
            { label:"Papers due",        value:String(papers.length), sub:"expired or within 30 days", color:WARNING_INK },
          ].map(item => (
            <div key={item.label} className="px-5 py-4 text-center">
              <div className="text-2xl font-bold" style={{ color:item.color, fontFamily:"'Inter', system-ui, sans-serif" }}>{item.value}</div>
              <div className="text-xs font-semibold uppercase tracking-wider mt-0.5" style={{ color:item.color }}>{item.label}</div>
              <div className="text-xs mt-0.5" style={{ color:SUBTLE }}>{item.sub}</div>
            </div>
          ))}
        </div>
        <div className="px-5 py-3 border-t flex items-center gap-4" style={{ borderColor: BORDER }}>
          <button onClick={() => go("vehicle-register", "Vehicles")} className="text-xs font-semibold" style={{ color: MUTED }}>Vehicles</button>
          <span style={{ color: BORDER }}>·</span>
          <button onClick={() => go("fuel-log", "Fuel")} className="text-xs font-semibold" style={{ color: MUTED }}>Fuel</button>
          <span style={{ color: BORDER }}>·</span>
          <button onClick={() => go("purchase-orders", "Purchase Orders")} className="text-xs font-semibold" style={{ color: MUTED }}>Procurement</button>
        </div>
      </div>
    </div>
  );
}

// All screen components and shared UI primitives.
// Imported by App.tsx — no circular dependencies.
import { vatOf, withVat, vatLabel } from "./mock/tax";
import { useState, useEffect, useCallback, useRef } from "react";
import { Banknote, Bed, CalendarPlus, Car, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleMinus, CircleX, ClipboardList, Clock, Coffee, Download, FileText, Gift, Globe, Layers, Lock, LogOut, Mail, Package, Phone, Plus, Receipt, Search, Star, TrendingDown, TrendingUp, TriangleAlert, User, Users, Wine } from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import {
  type Role, type Toast, type ToastType, type AddToast, fmtN, BUSINESS_DATE, fmtDate, uid, actC, actBg,
  mono, display, PRIMARY, TEAL, ORANGE, SUCCESS, WARNING, ERROR, BORDER, TEXT, MUTED, SUBTLE,
  PROPERTY_PROFILE,
  hkC, woC, priC, tblC, stC, roomStC, resStC,
  occData, occ30Data, revCat, deptKPIs, recentAct, ROOMS, STAFF, BRANCHES, FOLIO_CHARGES, MENU_ITEMS, MENU_CATS, TABLE_LAYOUT, STOCK,
  ACCESS_CREDS, KEY_LOG, ACTIVE_PINS, LOST_FOUND, DND_ROOMS,
  INVOICES_DATA, AP_DATA, DEPT_PERMS, ATTEND_DATA, SYNC_BRANCHES, KDS_ORDERS, REV_DATA,
  USERS_DATA, SUPPLIERS_DATA, PRODUCTS_DATA, STOCK_TXN, PO_DATA, DEVICES,
  INV_CONS, STAFF_RPT, RATE_PLANS, WAITLIST_DATA, ROOM_SERVICE_ORDERS,
  DINING_RES, PAYROLL_DATA, GUEST_ANALYTICS_DATA, NATIONALITY_DATA, ORANGE_INK, TEAL_INK } from "./constants";
import { TextOrDate } from "./DateInput";
import { originOfCharge } from "./mock/handshake";
import { HandshakeChip } from "./suite/handshake";
import { ApprovalPill, useApprovalsLive } from "./suite/ApprovalPill";
import { approvalFor, approvalsForStay } from "./mock/approvals";
import { accounts, askRefund, billCompany } from "./mock/finance";
import { CHARGES, type ChargeRow, checkoutGuests, inHouseGuests, folios, STAYS, balanceOf, leavesToday, gridBookings, unassignedArrivals, type GridBooking, reservations, stayDates, unassignedFuture } from "./mock/frontOffice";
import { UI, Dialog, controlClass, controlStyle, Field, Card, SectionTitle, Stepper, Choice, Segmented, Row, useIsPhone } from "./ui";
import { ROOM_TYPES, roomPrice, roomTypeNames } from "./mock/property";
import { roomState, ROOM_STATE_COLOR } from "./mock/rooms";
import { activeKeysFor, keysFor, stopAllKeys } from "./mock/access";
import { addBooking, checkOut, typeAvailable, assignRoom, roomsForBooking, extendStay, moveStay, roomsToMoveTo, voidOrAsk, LATE_CHECKOUT_EXTRA } from "./mock/hotel";
import { requestApproval } from "./mock/approvals";
import { addDiscount, discountParts, nightlyRate as rateOfStay, postCharge, moveCharges, takePayment, paymentsFor, DESK_LIMIT } from "./mock/frontOffice";
import { ReportFaultDialog } from "./FaultScreens";
import { PAY_METHODS, paymentCovers } from "./mock/settle";
import { GuestStayPanel } from "./suite/GuestStayPanel";
import { MainButton, PlainButton } from "./suite/kit";
import { AgendaHead, CalendarToolbar, DataTable, DetailCard, DetailLayout, Drawer, Facts, FilterBar, FormCard, FormFooter, Legend, freeTone, isoDay, shortDate } from "./suite/layouts";
import { Initials, NUM, OUT_OF_ORDER_HATCH, StatusPill, TapeChart } from "./suite/glass";
import { closedOn } from "./mock/roomSignals";
import { DIET_MAX, MEAL_PLANS, PICKUP_FARE, setGuestPlan, type MealPlan } from "./mock/guestServices";
import { HeldItemsStrip, OutOfOrderConflicts } from "./suite/roomSignals";
import { initialsOf, tapeStays } from "./mock/front-officeHome";
import { BRAND_COLOR, CARD_SHADOW, CATEGORY, CHIP, INK, MAIN_FILL, STATUS, SURFACE, TONE, type Status } from "./tokens";

// ─── UI Primitives ──────────────────────────────────────────────────────────
// ─── PREMIUM UI PRIMITIVES ────────────────────────────────────────────────────

export function Badge({ label, colors }: { label: string; colors: { bg: string; text: string } }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
      style={{ backgroundColor: colors.bg, color: colors.text }}>
      {label}
    </span>
  );
}

// Shown while a screen's data is on its way from the hotel server.
export function ScreenLoading() {
  const bar = (w: string, h = 12) => <div className="rounded-md motion-safe:animate-pulse" style={{ width: w, height: h, backgroundColor: SURFACE.subtle }} />;
  return (
    <div role="status" aria-label="Loading" className="space-y-6">
      <div className="space-y-2">{bar("220px", 22)}{bar("320px")}</div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <div key={i} className="space-y-3 rounded-2xl border bg-white p-5" style={{ borderColor: BORDER }}>{bar("36px", 36)}{bar("60%", 20)}{bar("40%")}</div>)}</div>
      <div className="space-y-4 rounded-2xl border bg-white p-5" style={{ borderColor: BORDER }}>{[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="flex items-center gap-4">{bar("32px", 32)}{bar("30%")}{bar("15%")}{bar("20%")}</div>)}</div>
    </div>
  );
}

// Shown when the hotel server cannot be reached from this computer.
export function ScreenError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="mx-auto mt-16 max-w-md rounded-2xl border bg-white p-8 text-center" style={{ borderColor: BORDER }}>
      <h1 className="text-lg font-semibold" style={{ color: TEXT }}>Can't reach the hotel server</h1>
      <p className="mt-2 text-sm leading-relaxed" style={{ color: MUTED }}>This computer has lost its connection to the server in the back office. Check the network cable or Wi-Fi, then try again. Nothing you saved has been lost.</p>
      <button onClick={onRetry} className="mt-5 h-11 rounded-[10px] px-5 text-sm font-semibold text-white" style={MAIN_FILL}>Try again</button>
    </div>
  );
}

export function EmptyState({ icon: Icon, message, cta, onCta }: { icon: React.ElementType; message: string; cta?: string; onCta?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4"
        style={{ backgroundColor: STATUS.checkedIn.pill }}>
        <Icon size={24} color={STATUS.checkedIn.ink} />
      </div>
      <p className="text-sm max-w-xs leading-relaxed" style={{ color: MUTED }}>{message}</p>
      {cta && (
        <button onClick={onCta} className="mt-5 h-10 rounded-[10px] px-5 text-sm font-semibold text-white"
          style={MAIN_FILL}>
          {cta}
        </button>
      )}
    </div>
  );
}

export function ToastC({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: string) => void }) {
  const cfg: Record<ToastType, { bg: string; border: string; icon: React.ElementType; accent: string }> = {
    success: { bg: SURFACE.card, border: SURFACE.line, icon: CircleCheck, accent: STATUS.ready.ink },
    error:   { bg: SURFACE.card, border: SURFACE.line, icon: CircleAlert, accent: STATUS.vip.ink },
    info:    { bg: SURFACE.card, border: SURFACE.line, icon: CircleAlert, accent: STATUS.checkedIn.ink },
    warning: { bg: SURFACE.card, border: SURFACE.line, icon: TriangleAlert, accent: STATUS.dirty.ink },
  };
  return (
    // Guide v2.1, 9: top right, under the top bar, gone after 4 s. role=status so screen readers hear it.
    <div role="status" aria-live="polite" className="fixed right-3 top-[76px] z-[60] flex flex-col gap-2.5 pointer-events-none sm:right-5" style={{ maxWidth: "min(360px, calc(100vw - 24px))" }}>
      {toasts.map(t => { const c = cfg[t.type]; const Icon = c.icon; return (
        <div key={t.id} className="pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-2xl border px-4 py-3.5 shadow-xl sm:min-w-72 motion-safe:animate-[toast-in_180ms_ease-out]"
          style={{ backgroundColor: c.bg, borderColor: c.border }}>
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: c.accent }} />
          <div className="w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5"
            style={{ backgroundColor: `${c.accent}15` }}>
            <Icon size={14} style={{ color: c.accent }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold" style={{ color: TEXT }}>{t.title}</div>
            {t.body && <div className="text-xs mt-0.5 leading-relaxed" style={{ color: MUTED }}>{t.body}</div>}
          </div>
          <button aria-label="Close" onClick={() => dismiss(t.id)} className="opacity-50 hover:opacity-100 transition-opacity mt-0.5" style={{ color: MUTED }}>
            <CircleX size={14} />
          </button>
        </div>
      ); })}
    </div>
  );
}

export function LiveClock() {
  const [t, setT] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setT(new Date()), 1000); return () => clearInterval(id); }, []);
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    <div className="text-right">
      <div className="text-sm font-semibold text-white leading-none tracking-wide" style={{ fontFamily: mono }}>
        {p(t.getHours())}:{p(t.getMinutes())}:{p(t.getSeconds())}
      </div>
      <div className="text-xs mt-0.5" style={{ color: "#A1A1AA", fontFamily: mono }}>
        {t.toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })}
      </div>
    </div>
  );
}

/** A figure card (PRD F1/F2): the label with a small icon, one big number, and a line saying what it means.
 *  Same look as the suite's Figure, so old and new screens match. `delta` is an optional up/down change pill. */
export function StatCard({ label, value, sub, delta, deltaPositive, icon: Icon, accent }: {
  label: string; value: string; sub: string; delta?: string; deltaPositive?: boolean; icon: React.ElementType; accent: string;
}) {
  return (
    <section aria-label={label} className="min-w-0 rounded-2xl border bg-white px-5 py-4" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
      <div className="flex items-center gap-2">
        <p className="m-0 min-w-0 flex-1 truncate text-[13px] font-semibold" style={{ color: INK.secondary }}>{label}</p>
        {delta && (
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
            style={{ color: deltaPositive ? STATUS.ready.ink : STATUS.vip.ink, backgroundColor: deltaPositive ? STATUS.ready.pill : STATUS.vip.pill }}>
            {deltaPositive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{delta}
          </span>
        )}
        <Icon size={16} aria-hidden style={{ color: accent, flex: "none" }} />
      </div>
      <p className="m-0 mt-1 truncate text-[26px] font-bold leading-8" style={{ color: INK.primary, fontFamily: display, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.01em" }}>{value}</p>
      <p className="m-0 mt-1 truncate text-[13px]" style={{ color: INK.caption }}>{sub}</p>
    </section>
  );
}

/** The one page heading every screen starts with (PRD F2): title, a one-line purpose, actions on the right. */
export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="m-0 text-[20px] font-bold leading-7" style={{ color: INK.primary, fontFamily: display, letterSpacing: "-0.01em" }}>{title}</h1>
        {sub && <p className="m-0 mt-1 text-sm" style={{ color: INK.secondary }}>{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** The screen's main action: the brand gradient. Pass `color` only for a coloured action such as a red delete. */
export function BtnP({ label, icon: Icon, onClick, color }: { label: string; icon?: React.ElementType; onClick?: () => void; color?: string }) {
  return (
    <button onClick={onClick}
      className="flex items-center justify-center gap-1.5 px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
      style={{ ...(color && color !== PRIMARY ? { backgroundColor: color } : MAIN_FILL), height: 40, borderRadius: 10 }}>
      {Icon && <Icon size={14} />}{label}
    </button>
  );
}

export function BtnO({ label, icon: Icon, onClick }: { label: string; icon?: React.ElementType; onClick?: () => void }) {
  return (
    <button onClick={onClick}
      className="flex items-center justify-center gap-1.5 px-4 text-sm font-semibold border bg-white hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
      style={{ color: INK.primary, borderColor: "#D5DBEC", height: 40, borderRadius: 10 }}>
      {Icon && <Icon size={14} />}{label}
    </button>
  );
}
export function Inp({ label, placeholder, type, defaultValue, value, onChange, readOnly, mono: monoFont }: {
  label?: string; placeholder?: string; type?: string; defaultValue?: string;
  value?: string; onChange?: (e: { target: { value: string } }) => void;
  readOnly?: boolean; mono?: boolean;
}) {
  return (
    <div>
      {label && <label className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>{label}</label>}
      <TextOrDate
        aria-label={label ?? placeholder}
        type={type ?? "text"}
        placeholder={placeholder}
        value={value}
        defaultValue={value === undefined ? defaultValue : undefined}
        onChange={e => onChange?.({ target: { value: e.target.value } })}
        readOnly={readOnly}
        className={controlClass}
        style={{ ...controlStyle(), fontFamily: monoFont ? "'Inter', system-ui, sans-serif" : undefined }}
      />
    </div>
  );
}
export function Sel({ label, options, value, onChange }: {
  label?: string; options: string[];
  value?: string; onChange?: (e: { target: { value: string } }) => void;
}) {
  return (
    <div>
      {label && <label className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>{label}</label>}
      <select
        aria-label={label}
        value={value}
        onChange={e => onChange?.({ target: { value: e.target.value } })}
        className={controlClass}
        style={controlStyle()}
      >
        {options.map(o => <option key={o}>{o}</option>)}
      </select>
    </div>
  );
}

// Gender-coded SVG avatar: blue for male, purple for female
export function Av({ gender = "M", size = 36 }: { gender?: "M" | "F"; size?: number }) {
  const isFemale = gender === "F";
  const bg = isFemale ? "#FDF4FF" : "#EFF6FF";
  const fg = isFemale ? "#A855F7" : "#3B82F6";
  const border = isFemale ? "#E9D5FF" : "#BFDBFE";
  return (
    <div className="flex-shrink-0 rounded-full flex items-center justify-center"
      style={{ width: size, height: size, backgroundColor: bg, border: `2px solid ${border}` }}>
      <svg width={Math.round(size * 0.58)} height={Math.round(size * 0.58)} viewBox="0 0 24 24" fill={fg}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
        {isFemale && <path d="M8.5 6 C9 3.5 15 3.5 15.5 6" fill="none" stroke={fg} strokeWidth="1.5" strokeLinecap="round" />}
      </svg>
    </div>
  );
}
// Bars run from the afternoon of check-in to the morning of check-out (half a day in from each
// edge), so a guest leaving and a guest arriving on the same day sit side by side.
// The status of a booking on the grid, in the guide's status colours, with its word in the key and the drawer.
const BAR_STATUS: Record<GridBooking["status"], Status> = { "Checked in": "checkedIn", Confirmed: "ready", Pending: "dirty" };

/** Reservation Grid (PRD F1 Calendar): one row per room, one column per night, a bar per booking. A free night books
 *  that room from that date; a bar opens the booking. On a phone it becomes one night at a time, room by room. */
/** What each tape-chart colour means; the same words the Front Office home uses. */
const TAPE_LEGEND: [string, Status][] = [["Checked in", "checkedIn"], ["VIP", "vip"], ["Arriving or confirmed", "ready"], ["Pending or room not ready", "dirty"]];

export function ReservationGrid({ add, nav, staffName = "Front desk" }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; staffName?: string }) {
  const phone = useIsPhone();
  // A week on narrow screens so names stay readable; two weeks when there is room.
  const [DAYS] = useState(() => (typeof window !== "undefined" && window.innerWidth < 1280 ? 7 : 14));
  const [offset, setOffset] = useState(-2); // open two days back so in-house stays show where they began
  const [dayOffset, setDayOffset] = useState(0); // the phone's one night, counted from today
  const [type, setType] = useState<string>("All");
  const [floor, setFloor] = useState("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<GridBooking | null>(null);
  const bookings = gridBookings();
  const [, refresh] = useState(0);
  // Bookings with no room yet: today's arrivals and later "room at check-in" bookings. The desk gives each a room here.
  const waiting = [...unassignedArrivals().map(a => ({ id: a.id, guest: a.guest, type: a.type, nights: a.nights, vip: a.vip, from: BUSINESS_DATE })),
    ...unassignedFuture().map(b => ({ id: b.id, guest: b.guest, type: b.type ?? "", nights: Math.round((b.checkout.getTime() - b.checkin.getTime()) / 86400000), vip: b.vip, from: b.checkin }))];

  const start = new Date(BUSINESS_DATE); start.setDate(start.getDate() + offset);
  const days = Array.from({ length: DAYS }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const floors = ["All", ...Array.from(new Set(ROOMS.map(r => String(r.floor))))];
  const q = search.trim().toLowerCase();
  const rooms = ROOMS.filter(r =>
    (type === "All" || r.type === type) && (floor === "All" || String(r.floor) === floor) &&
    (!q || r.id.includes(q) || bookings.some(b => b.room === r.id && b.guest.toLowerCase().includes(q))));
  const stayOn = (room: string, d: Date) => bookings.find(b => b.room === room && b.checkin <= d && b.checkout > d);
  const booked = (d: Date) => rooms.filter(r => stayOn(r.id, d)).length;
  const tonight = booked(BUSINESS_DATE);
  const arriving = bookings.filter(b => b.status !== "Checked in" && b.checkin.toDateString() === BUSINESS_DATE.toDateString()).length + waiting.filter(w => w.from.toDateString() === BUSINESS_DATE.toDateString()).length;
  const leaving = bookings.filter(b => b.checkout.toDateString() === BUSINESS_DATE.toDateString()).length;
  const nightsOf = (b: GridBooking) => Math.round((b.checkout.getTime() - b.checkin.getTime()) / 86400000);
  const book = (room: string, d: Date) => nav?.("new-reservation", "New Reservation", `${room}|${isoDay(d)}`);
  // H8: a night Maintenance has the room closed is never free; the chart hatches it instead.
  const free = (room: string, d: Date) => d >= BUSINESS_DATE && !closedOn(room, d) && !stayOn(room, d);
  const blockedLabel = (room: string, d: Date) => { const c = closedOn(room, d); return c ? `Room ${room} out of order: ${c.job.id}, ${c.job.title}` : undefined; };

  const roomCell = (r: (typeof ROOMS)[number]) => (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[14px] font-bold" style={{ color: INK.primary, ...NUM }}>{r.id}</span>
        <span className="flex items-center gap-1.5 text-[12px]" style={{ color: INK.secondary }} title={`Room is ${roomState(r.id).toLowerCase()} now`}>
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ROOM_STATE_COLOR[roomState(r.id)] }} />{roomState(r.id)}
        </span>
      </div>
      <div className="text-[12px]" style={{ color: INK.caption }}>{r.type} · Floor {r.floor}</div>
    </>
  );

  // The tape chart's row heading: room number, then its state right now and its type.
  const roomLabel = (r: (typeof ROOMS)[number]) => (
    <>
      <span className="text-[13px] font-semibold leading-[18px]" style={{ color: INK.primary, ...NUM }}>Room {r.id}</span>
      <span className="flex items-center gap-1.5 truncate text-[11px] leading-[14px]" style={{ color: INK.caption }} title={`Room is ${roomState(r.id).toLowerCase()} now`}>
        <span className="h-1.5 w-1.5 flex-none rounded-full" style={{ backgroundColor: ROOM_STATE_COLOR[roomState(r.id)] }} />{roomState(r.id)} · {r.type}
      </span>
    </>
  );

  const filters = (
    <>
      <Segmented label="Room type" options={["All", ...roomTypeNames()]} value={type} onChange={setType} />
      <select aria-label="Floor" value={floor} onChange={e => setFloor(e.target.value)} className={`${controlClass} !h-9 !w-auto rounded-full`} style={controlStyle()}>
        {floors.map(f => <option key={f} value={f}>{f === "All" ? "All floors" : `Floor ${f}`}</option>)}
      </select>
      <label className="relative flex items-center">
        <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3" style={{ color: INK.caption }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Guest or room" aria-label="Search guest or room"
          className="h-9 w-44 rounded-full border bg-white pl-9 pr-3 text-[13px] outline-none" style={{ borderColor: SURFACE.line, color: INK.primary }} />
      </label>
    </>
  );

  const noRoomYet = waiting.length > 0 && (
    <div className="flex flex-wrap items-center gap-2 px-5 py-3" style={{ borderBottom: `1px solid ${SURFACE.line}`, backgroundColor: TONE.warning.bg }}>
      <span className="text-[13px] font-semibold" style={{ color: TONE.warning.ink }}>{waiting.length} booking{waiting.length === 1 ? "" : "s"} without a room</span>
      {waiting.map(a => (
        // A pill on wide screens; on a phone it wraps to two lines, so it becomes a small card with a gentler corner and room inside.
        <span key={a.id} className="flex w-full flex-wrap items-center gap-2 rounded-xl border bg-white px-3 py-2.5 text-[13px] sm:w-auto sm:flex-nowrap sm:rounded-full sm:py-1 sm:pl-3 sm:pr-1" style={{ borderColor: TONE.warning.line, color: INK.primary }}>
          <span className="flex min-w-0 items-center gap-1.5">
            {a.vip && <Star size={12} aria-hidden="true" className="flex-none" style={{ color: STATUS.vip.ink, fill: STATUS.vip.ink }} />}
            <span>{a.guest} · {a.type} · {a.nights} night{a.nights === 1 ? "" : "s"} from {a.from.toDateString() === BUSINESS_DATE.toDateString() ? "today" : shortDate(a.from)}</span>
          </span>
          <select aria-label={`Give ${a.guest} a room`} value="" onChange={e => { if (assignRoom(a.id, e.target.value)) { add({ type: "success", title: `Room ${e.target.value} given to ${a.guest}` }); refresh(n => n + 1); } }}
            className="h-9 w-full rounded-lg border bg-white px-2 text-[13px] sm:h-7 sm:w-auto sm:rounded-full" style={{ borderColor: TONE.warning.line, color: INK.primary }}>
            <option value="">Give a room</option>
            {roomsForBooking(a.id).map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </span>
      ))}
      <button type="button" onClick={() => nav?.("room-assignment", "Room Assignment")} className="ml-auto text-[13px] font-semibold" style={{ color: BRAND_COLOR.solid }}>Open Room Assignment</button>
    </div>
  );

  const phoneDay = new Date(BUSINESS_DATE); phoneDay.setDate(phoneDay.getDate() + dayOffset);

  return (
    <div>
      <PageHeader title="Reservation Grid" sub="Who is in which room, night by night. Pick a free night to book that room."
        actions={<MainButton onClick={() => nav?.("new-reservation", "New Reservation")}><Plus size={16} />New reservation</MainButton>} />

      <div className="mb-4"><OutOfOrderConflicts add={add} staffName={staffName} onChange={() => refresh(n => n + 1)} /></div>
      <section className="overflow-hidden bg-white" style={{ border: `1px solid ${SURFACE.line}`, borderRadius: 16, boxShadow: CARD_SHADOW }}>
        {phone ? (
          <>
            <AgendaHead day={phoneDay} today={BUSINESS_DATE} onPrev={() => setDayOffset(o => o - 1)} onNext={() => setDayOffset(o => o + 1)} onToday={() => setDayOffset(0)} prevDisabled={dayOffset <= -7} />
            <div className="flex flex-wrap gap-2 overflow-x-auto px-4 py-3" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>{filters}</div>
            <p className="m-0 px-4 py-2.5 text-[13px]" style={{ color: INK.secondary, borderBottom: `1px solid ${SURFACE.line}` }}>
              <b style={{ color: INK.primary, ...NUM }}>{booked(phoneDay)}</b> of {rooms.length} rooms booked
            </p>
            {noRoomYet}
            <ul className="m-0 list-none p-0">
              {rooms.map(r => {
                const b = stayOn(r.id, phoneDay), st = b && STATUS[BAR_STATUS[b.status]];
                return (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
                    <div className="w-[120px] flex-none">{roomCell(r)}</div>
                    {b && st ? (
                      <button type="button" onClick={() => setSelected(b)} className="min-w-0 flex-1 rounded-xl px-3 py-2 text-left" style={{ backgroundColor: st.pill, borderLeft: `3px solid ${st.ink}` }}>
                        <span className="block truncate text-[13px] font-semibold" style={{ color: INK.primary }}>{b.guest}</span>
                        <span className="text-[12px]" style={{ color: st.ink }}>{b.status} · until {shortDate(b.checkout)}</span>
                      </button>
                    ) : free(r.id, phoneDay) ? (
                      <PlainButton className="ml-auto !h-9" onClick={() => book(r.id, phoneDay)}>Book</PlainButton>
                    ) : <span className="ml-auto text-[12px]" style={{ color: INK.caption }}>{closedOn(r.id, phoneDay) ? "Out of order" : "—"}</span>}
                  </li>
                );
              })}
            </ul>
            {rooms.length === 0 && <EmptyState icon={Search} message="No rooms match. Clear the search or pick another room type or floor." />}
          </>
        ) : (
          <>
            <CalendarToolbar range={`${shortDate(days[0])} – ${fmtDate(days[DAYS - 1])}`} onPrev={() => setOffset(o => o - 7)} onNext={() => setOffset(o => o + 7)} onToday={() => setOffset(-2)} atToday={offset === -2}>
              {filters}
            </CalendarToolbar>

            {/* Tonight at a glance */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 text-[13px]" style={{ borderBottom: `1px solid ${SURFACE.line}`, backgroundColor: SURFACE.subtle }}>
              <span style={{ color: INK.primary }}><b style={NUM}>{tonight}</b> of {rooms.length} rooms booked tonight</span>
              <span style={{ color: INK.secondary }}><b style={NUM}>{arriving}</b> arriving · <b style={NUM}>{leaving}</b> leaving today</span>
            </div>
            {noRoomYet}

            {rooms.length === 0 ? <EmptyState icon={Search} message="No rooms match. Clear the search or pick another room type or floor." /> : (
              <TapeChart rows={rooms.map(r => ({ room: r.id, type: r.type, label: roomLabel(r) }))} labelWidth={168}
                bars={tapeStays().filter(s => rooms.some(r => r.id === s.room)).map(s => ({ ...s, onOpen: () => setSelected(bookings.find(b => b.id === s.id) ?? null) }))}
                from={start} days={DAYS} today={BUSINESS_DATE} now={new Date()} selectedId={selected?.id}
                isFree={free} onFree={book} blocked={blockedLabel} maxHeight="calc(100vh - 340px)"
                footer={{ label: "Rooms booked", cell: d => {
                  const n = booked(d), t = freeTone(rooms.length - n, rooms.length);
                  return <span className="text-[12px] font-semibold" style={{ color: n / Math.max(rooms.length, 1) >= 0.8 ? t.ink : INK.primary, ...NUM }}>{n}/{rooms.length}</span>;
                } }} />
            )}
            <Legend items={[...TAPE_LEGEND.map(([label, st]) => ({ label, swatch: { backgroundImage: STATUS[st].bar, borderRadius: 999 } as React.CSSProperties })),
              { label: "Out of order", swatch: { backgroundColor: SURFACE.subtle, backgroundImage: OUT_OF_ORDER_HATCH, border: `1px solid ${SURFACE.line}` } }]}
              note="Pick a free night to book it · pick a bar to open the booking" />
          </>
        )}
      </section>

      {selected && (() => {
        const nights = nightsOf(selected);
        const arrivesToday = selected.status !== "Checked in" && selected.checkin.toDateString() === BUSINESS_DATE.toDateString();
        return (
          <Drawer eyebrow={`${selected.id} · Room ${selected.room}`} title={selected.guest} onClose={() => setSelected(null)}
            footer={<>
              {selected.status === "Checked in" && <MainButton onClick={() => nav?.("check-out", "Check-Out", selected.id)}>Open check-out</MainButton>}
              {arrivesToday && <MainButton onClick={() => nav?.("check-in", "Check-In")}>Check in</MainButton>}
              <PlainButton onClick={() => nav?.("reservation-detail", `${selected.guest} — Rm ${selected.room}`)}>Open reservation</PlainButton>
            </>}>
            <div className="mb-3 flex gap-2">
              <StatusPill status={BAR_STATUS[selected.status]} label={selected.status} />
              {selected.vip && <StatusPill status="vip" label="VIP" />}
            </div>
            <Facts rows={[
              ["Check-in", fmtDate(selected.checkin)],
              ["Check-out", fmtDate(selected.checkout)],
              ["Nights", <span style={NUM}>{nights}</span>],
              ["Rate per night", <span style={NUM}>₦{selected.rate.toLocaleString()}</span>],
              ["Booked through", selected.source],
              ["Room total before VAT", <b style={NUM}>₦{(selected.rate * nights).toLocaleString()}</b>],
            ]} />
          </Drawer>
        );
      })()}
    </div>
  );
}

export function NewReservation({ add, nav, initialGuestName = "", staffName }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; initialGuestName?: string; staffName: string }) {
  // Opened from a free night on the grid: "101|2026-06-25" means that room from that date.
  const fromGrid = /^(\d+)\|(\d{4}-\d{2}-\d{2})$/.exec(initialGuestName);
  const gridRoom = fromGrid ? ROOMS.find(r => r.id === fromGrid[1]) : undefined;
  const plusDays = (isoDate: string, n: number) => { const d = new Date(`${isoDate}T12:00:00`); d.setDate(d.getDate() + n); return isoDay(d); };
  const todayIso = isoDay(BUSINESS_DATE);
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmed, setConfirmed] = useState(false);
  const [confirmedId, setConfirmedId] = useState("");
  const [guestSearchQ, setGuestSearchQ] = useState("");
  const [showGuestResults, setShowGuestResults] = useState(false);
  const [manualRate, setManualRate] = useState(false);

  const [form, setForm] = useState({
    checkin: fromGrid ? fromGrid[2] : todayIso, checkout: plusDays(fromGrid ? fromGrid[2] : todayIso, 1),
    adults: "2", children: "0",
    roomType: gridRoom?.type ?? "Deluxe", roomNumber: gridRoom?.id ?? "",
    source: "Phone",
    ratePlan: "Standard Rate", nightlyRate: String(roomPrice(gridRoom?.type ?? "Deluxe")),
    manualRateVal: "",
    guestName: fromGrid ? "" : initialGuestName, phone: "", email: "",
    nationality: "Nigerian", company: "", vip: false,
    idType: "International Passport", idNum: "",
    specialNotes: "", mealPlan: "Room only", diet: "",
    extras: [] as string[], transfer: false, flightNum: "",
    depositPct: "50", depositAmount: "", payMethod: "POS / Card",
    payRef: "",
    sendEmail: true, sendSMS: true, printRegCard: true,
  });

  const upd = (k: string, v: string | boolean | string[]) => {
    setForm(p => ({ ...p, [k]: v }));
    setErrors(e => { const n = { ...e }; delete n[k]; return n; });
  };

  // Rooms of each type with no booking overlapping the chosen nights.
  const bookingsNow = gridBookings();
  const stayFrom = new Date(`${form.checkin}T00:00:00`), stayTo = new Date(`${form.checkout}T00:00:00`);
  // Bookings still waiting for a room use up rooms of their type too, so the list is cut to what is really left.
  const freeRooms = (t: string) => ROOMS.filter(r => r.type === t && roomState(r.id) !== "Out of order" && !bookingsNow.some(b => b.room === r.id && b.checkin < stayTo && b.checkout > stayFrom)).map(r => r.id)
    .slice(0, Math.max(0, typeAvailable(t, stayFrom, Math.max(1, Math.round((stayTo.getTime() - stayFrom.getTime()) / 86400000)))));
  const ROOM_DESC = (t: string) => { const rt = ROOM_TYPES.find(x => x.name === t); return rt ? `${rt.beds} · ${rt.size} · up to ${rt.maxOcc} guests` : ""; };

  const EXTRAS_CATALOG = [
    { name: "Champagne on arrival",  price: 8500,  icon: Wine      },
    { name: "Fruit basket",          price: 3500,  icon: Gift      },
    { name: "Extra pillows",         price: 0,     icon: Bed },
    { name: "Breakfast included",    price: 4500,  icon: Coffee    },
    { name: LATE_CHECKOUT_EXTRA, price: 15000, icon: Clock     },
    { name: "Welcome flowers",       price: 4000,  icon: Star      },
    { name: "Laundry package",       price: 6000,  icon: Package   },
  ];

  const GUEST_SUGGESTIONS = reservations().filter(r =>
    guestSearchQ.length >= 2 &&
    (r.guest.toLowerCase().includes(guestSearchQ.toLowerCase()) ||
     r.id.toLowerCase().includes(guestSearchQ.toLowerCase()))
  ).slice(0, 4);

  const nights = Math.max(1, Math.round(
    (new Date(form.checkout).getTime() - new Date(form.checkin).getTime()) / 86400000
  ));
  const baseRate = manualRate && form.manualRateVal
    ? Number(form.manualRateVal)
    : Number(form.nightlyRate) || roomPrice(form.roomType) || 55000;
  const extrasTotal = form.extras.reduce((s, ex) => {
    const cat = EXTRAS_CATALOG.find(e => e.name === ex);
    return s + (cat ? (cat.name === "Breakfast included" ? cat.price * nights : cat.price) : 0);
  }, 0);
  const subtotal = baseRate * nights + extrasTotal;
  const vat = vatOf(subtotal);
  const total = subtotal + vat;
  const depositAmt = form.depositAmount
    ? Number(form.depositAmount)
    : Math.round(total * Number(form.depositPct) / 100);

  const STEPS = ["Stay", "Rate", "Guest", "Extras", "Deposit", "Review"];
  const STEP_SUB = ["When they arrive, how many guests and which room.", "The price per night for this stay.", "Who is staying. Search first to reuse a returning guest.", "Anything to prepare before they arrive.", "What the guest pays now to hold the room.", "Check everything, then confirm the booking."];
  // Rate plans are priced against the Standard room; scale them to the chosen room type.
  const planPrice = (base: number) => Math.round(roomPrice(form.roomType) * base / roomPrice(roomTypeNames()[0]) / 500) * 500;

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (step === 1) {
      if (!form.checkin) errs.checkin = "Choose a check-in date";
      else if (form.checkin < todayIso) errs.checkin = `Choose today, ${fmtDate(BUSINESS_DATE)}, or later`;
      if (!form.checkout) errs.checkout = "Choose a check-out date";
      if (form.checkin && form.checkout && form.checkout <= form.checkin)
        errs.checkout = "Check-out must be after check-in";
      else if (freeRooms(form.roomType).length === 0) errs.roomType = "No rooms of this type are free";
    }
    if (step === 3) {
      if (!form.guestName.trim()) errs.guestName = "Enter the guest's name";
      if (!form.phone.trim()) errs.phone = "Enter a phone number";
      if (!form.idNum.trim()) errs.idNum = "Enter the ID number";
      if (form.diet.trim().length > DIET_MAX) errs.diet = `Keep the dietary note under ${DIET_MAX} characters`;
    }
    if (step === 5 && (depositAmt < 0 || depositAmt > total)) errs.depositAmount = `Enter up to ${naira(total)}, the whole stay`;
    if (step === 5 && depositAmt > 0 && form.payMethod !== "Cash" && !form.payRef.trim())
      errs.payRef = "Enter the reference so the payment can be matched";
    setErrors(errs);
    // Take the person straight to the first field that needs fixing.
    if (Object.keys(errs).length) setTimeout(() => (document.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus(), 0);
    return Object.keys(errs).length === 0;
  };
  // Each step starts at the top of the page.
  useEffect(() => { document.querySelector("[data-suite-content]")?.scrollTo({ top: 0 }); window.scrollTo({ top: 0 }); }, [step]);

  const proceed = () => {
    if (!validate()) return;
    if (step === 6) {
      const id = addBooking({ guest: form.guestName.trim(), room: form.roomNumber, type: form.roomType, checkin: new Date(`${form.checkin}T00:00:00`), nights,
        rate: baseRate, source: form.source, vip: form.vip, by: staffName,
        extras: form.extras.map(name => ({ name, price: extraPrice(name) })),
        details: { phone: form.phone.trim(), email: form.email.trim(), nationality: form.nationality, idType: form.idType, idNumber: form.idNum.trim(), company: form.company.trim(),
          adults: Number(form.adults), children: Number(form.children), requests: form.specialNotes.trim() },
        payment: depositAmt > 0 ? { amount: depositAmt, method: form.payMethod, ref: form.payRef } : undefined });
      if (!id) { add({ type: "error", title: form.roomNumber ? `Room ${form.roomNumber} is already booked on one of those nights` : `No ${form.roomType} room is left on one of those nights`, body: "Choose another room or other dates." }); setStep(1); return; }
      const planError = setGuestPlan(id, form.mealPlan as MealPlan, form.diet); // H3: Restaurant sees the plan and dietary note
      if (planError) add({ type: "error", title: "Booked, but the meal plan was not saved", body: `${planError} Set it again from Arrivals.` });
      setConfirmedId(id);
      setConfirmed(true);
      add({ type: "success", title: "Reservation confirmed", body: `${id} · ${form.guestName || "Guest"} · ${form.roomType}` });
      return;
    }
    setStep(s => s + 1);
  };

  // ── Pieces built on the global values (ui.tsx) ──────────────────────────
  const Input = ({ id, type = "text", value, onChange, placeholder, err }: {
    id: string; type?: string; value: string; onChange: (v: string) => void; placeholder?: string; err?: boolean;
  }) => (
    <TextOrDate id={id} type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      aria-invalid={err || undefined} className={controlClass} style={controlStyle(err)} />
  );
  const Select = ({ id, value, onChange, options }: { id: string; value: string; onChange: (v: string) => void; options: string[] }) => (
    <select id={id} value={value} onChange={e => onChange(e.target.value)} className={controlClass} style={controlStyle()}>
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  );
  const Tog = ({ on, toggle, label }: { on: boolean; toggle: () => void; label: string }) => (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={toggle} className="w-11 h-6 rounded-full relative flex-shrink-0 transition-colors"
      style={{ backgroundColor: on ? UI.focus : TONE.neutral.line }}>
      <span className="absolute w-5 h-5 bg-white rounded-full top-0.5 shadow-sm transition-all" style={{ left: on ? 22 : 2 }} />
    </button>
  );
  const ToggleRow = ({ title, sub, on, toggle }: { title: string; sub?: string; on: boolean; toggle: () => void }) => (
    <div className="flex items-center justify-between gap-4 py-3">
      <div><p className="text-sm font-medium" style={{ color: INK.primary }}>{title}</p>{sub && <p className="text-sm" style={{ color: INK.secondary }}>{sub}</p>}</div>
      <Tog on={on} toggle={toggle} label={title} />
    </div>
  );
  const Pills = ({ options, value, onChange, label }: { options: { v: string; l: string }[]; value: string; onChange: (v: string) => void; label: string }) => (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(o => {
        const on = value === o.v;
        return (
          <button key={o.v} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.v)}
            className="px-4 text-sm transition-colors" style={{ height: 40, borderRadius: UI.radius.control, border: `${on ? 2 : 1}px solid ${on ? UI.focus : TONE.neutral.line}`, backgroundColor: on ? UI.selectedBg : "white", color: INK.primary, fontWeight: on ? 600 : 400 }}>
            {o.l}
          </button>
        );
      })}
    </div>
  );
  const naira = (n: number) => `₦${n.toLocaleString()}`;
  const extraPrice = (name: string) => { const c = EXTRAS_CATALOG.find(e => e.name === name); return c ? (c.name === "Breakfast included" ? c.price * nights : c.price) : 0; };

  // ── After confirming ──────────────────────────────────────────────────────
  if (confirmed) return (
    <div className="max-w-xl mx-auto py-8">
      <Card>
        <div className="pt-8 text-center">
          <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4" style={{ backgroundColor: TONE.info.line }}>
            <CircleCheck size={28} style={{ color: BRAND_COLOR.solid }} />
          </div>
          <p className="text-sm" style={{ color: INK.secondary }}>Reservation confirmed</p>
          <h1 className="text-2xl font-semibold mt-1" style={{ color: INK.primary, fontFamily: display }}>{confirmedId}</h1>
          <p className="text-sm mt-1" style={{ color: INK.primary }}>{form.guestName} · {form.roomType}{form.roomNumber ? `, room ${form.roomNumber}` : ""}</p>
          <p className="text-sm" style={{ color: INK.secondary }}>{fmtDate(form.checkin)} to {fmtDate(form.checkout)} · {nights} night{nights === 1 ? "" : "s"} · {naira(total)} with VAT</p>
          {(form.sendEmail || form.sendSMS || form.printRegCard) && (
            <p className="text-sm mt-4" style={{ color: INK.secondary }}>
              {[form.sendEmail && "Email confirmation queued", form.sendSMS && "SMS queued", form.printRegCard && "Registration card sent to the printer"].filter(Boolean).join(" · ")}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 mt-6">
            {form.checkin === todayIso ? <MainButton full onClick={() => nav?.("check-in", "Check-In", confirmedId)}>Check in now</MainButton> : <MainButton full onClick={() => nav?.("reservation-detail", confirmedId)}>Open reservation</MainButton>}
            <PlainButton full onClick={() => nav?.("reservation-grid", "Reservation Grid")}>Back to the grid</PlainButton>
          </div>
          <button type="button" onClick={() => { setConfirmed(false); setStep(1); setForm(f => ({ ...f, guestName: "", phone: "", email: "", idNum: "", extras: [], roomNumber: "", depositAmount: "", payRef: "", specialNotes: "" })); }}
            className="mt-3 h-10 text-sm font-medium" style={{ color: BRAND_COLOR.solid }}>Book another room</button>
        </div>
      </Card>
    </div>
  );

  const types = roomTypeNames();
  return (
    <div>
      <PageHeader title="New reservation" sub="Book a room in six short steps. The total updates as you go." />

      <div className="mb-5 overflow-x-auto rounded-2xl bg-white px-5 py-4" style={{ border: `1px solid ${SURFACE.line}`, boxShadow: CARD_SHADOW }}>
        <Stepper steps={STEPS} current={step} onStep={setStep} />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl px-4 py-3 xl:hidden" style={{ backgroundColor: TONE.info.bg }} aria-label="Booking so far">
        <span className="min-w-0 truncate text-[13px]" style={{ color: INK.secondary }}>{form.guestName || "New guest"} · {form.roomType}{form.roomNumber ? ` ${form.roomNumber}` : ""} · {nights} night{nights === 1 ? "" : "s"}</span>
        <span className="text-[14px] font-semibold" style={{ color: INK.primary, ...NUM }}>{naira(total)}{Number(form.depositPct) > 0 && <span className="ml-2 text-[12px] font-normal" style={{ color: BRAND_COLOR.solid }}>{naira(depositAmt)} now</span>}</span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <Card title={`${step}. ${["Stay details", "Rate", "Guest details", "Extras", "Deposit", "Review and confirm"][step - 1]}`} sub={STEP_SUB[step - 1]}
          footer={<>
            {step > 1 ? <BtnO label="Back" icon={ChevronLeft} onClick={() => setStep(s => s - 1)} /> : <span />}
            <div className="flex items-center gap-3">
              {step === 6 && <button type="button" onClick={() => add({ type: "info", title: "Saved as a draft", body: "Find it in Reservation Lookup." })} className="h-10 px-3 text-sm font-medium" style={{ color: INK.secondary }}>Save as draft</button>}
              <BtnP label={step === 6 ? "Confirm reservation" : `Continue to ${STEPS[step].toLowerCase()}`} onClick={proceed} />
            </div>
          </>}>
          <div className="space-y-7">

            {step === 1 && (<>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Field label="Check-in" htmlFor="nr-in" required error={errors.checkin}><Input id="nr-in" type="date" value={form.checkin} onChange={v => upd("checkin", v)} err={!!errors.checkin} /></Field>
                <Field label="Check-out" htmlFor="nr-out" required error={errors.checkout} hint={form.checkout > form.checkin ? `${nights} night${nights === 1 ? "" : "s"}` : undefined}><Input id="nr-out" type="date" value={form.checkout} onChange={v => upd("checkout", v)} err={!!errors.checkout} /></Field>
                <Field label="Booked by" htmlFor="nr-src"><Select id="nr-src" value={form.source} onChange={v => upd("source", v)} options={["Phone", "Walk-in", "Email", "Online", "OTA", "Corporate", "Direct"]} /></Field>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <Field label="Adults" htmlFor="nr-ad"><Select id="nr-ad" value={form.adults} onChange={v => upd("adults", v)} options={["1", "2", "3", "4"]} /></Field>
                <Field label="Children" htmlFor="nr-ch"><Select id="nr-ch" value={form.children} onChange={v => upd("children", v)} options={["0", "1", "2", "3"]} /></Field>
              </div>
              <div>
                <SectionTitle sub="Prices are per night before VAT. Availability is for the dates above.">Room type</SectionTitle>
                <div className="space-y-2.5">
                  {types.map(t => {
                    const free = freeRooms(t).length;
                    return (
                      <Choice key={t} name="room-type" selected={form.roomType === t} title={t} sub={ROOM_DESC(t)}
                        badge={<span className="text-xs px-2 py-0.5 rounded-md" style={{ backgroundColor: free ? TONE.success.bg : TONE.danger.bg, color: free ? TONE.success.ink : TONE.danger.ink }}>{free ? `${free} free` : "Full"}</span>}
                        onSelect={() => { upd("roomType", t); upd("roomNumber", ""); upd("nightlyRate", String(roomPrice(t))); upd("ratePlan", "Standard Rate"); setManualRate(false); }}
                        aside={<><span className="block text-base font-semibold" style={{ color: INK.primary }}>{naira(roomPrice(t))}</span><span className="text-sm" style={{ color: INK.secondary }}>per night</span></>} />
                    );
                  })}
                </div>
              </div>
              <div>
                <SectionTitle sub="Leave it for check-in if you are not sure yet.">Room</SectionTitle>
                <Pills label="Room" value={form.roomNumber} onChange={v => upd("roomNumber", v)}
                  options={[{ v: "", l: "Assign at check-in" }, ...freeRooms(form.roomType).map(r => ({ v: r, l: `Room ${r}` }))]} />
                {freeRooms(form.roomType).length === 0 && <p className="text-sm mt-2" style={{ color: ERROR }}>No {form.roomType.toLowerCase()} rooms are free for these nights. Try other dates or put the guest on the waitlist.</p>}
              </div>
            </>)}

            {step === 2 && (<>
              <div className="space-y-2.5">
                {RATE_PLANS.filter(r => r.active && r.rooms.includes(form.roomType)).map((plan, idx) => (
                  <Choice key={plan.id} name="rate-plan" selected={form.ratePlan === plan.name && !manualRate} title={plan.name} sub={plan.dates}
                    badge={idx === 0 ? <span className="text-xs px-2 py-0.5 rounded-md" style={{ backgroundColor: TONE.info.bg, color: BRAND_COLOR.solid }}>Usual rate</span> : undefined}
                    onSelect={() => { upd("ratePlan", plan.name); upd("nightlyRate", String(planPrice(plan.base))); setManualRate(false); }}
                    aside={<><span className="block text-base font-semibold" style={{ color: INK.primary }}>{naira(planPrice(plan.base))}</span><span className="text-sm" style={{ color: INK.secondary }}>per night</span></>} />
                ))}
              </div>
              <div className="px-4" style={{ border: `1px solid ${SURFACE.line}`, borderRadius: UI.radius.control + 2 }}>
                <ToggleRow title="Agreed price" sub="A price agreed with the guest. A manager approves it at check-in." on={manualRate} toggle={() => setManualRate(m => !m)} />
                {manualRate && (
                  <div className="pb-4 max-w-xs"><Field label="Price per night (₦)" htmlFor="nr-rate"><Input id="nr-rate" type="number" value={form.manualRateVal} onChange={v => upd("manualRateVal", v)} placeholder="45000" /></Field></div>
                )}
              </div>
              <div className="p-4" style={{ backgroundColor: UI.surface, borderRadius: UI.radius.control + 2 }}>
                <Row label={`${naira(baseRate)} × ${nights} night${nights === 1 ? "" : "s"}`} value={naira(baseRate * nights)} />
                <Row label={vatLabel()} value={naira(vatOf(baseRate * nights))} />
                <div className="mt-1 pt-1" style={{ borderTop: `1px solid ${SURFACE.line}` }}><Row label="Room total" value={naira(withVat(baseRate * nights))} strong /></div>
              </div>
            </>)}

            {step === 3 && (<>
              <Field label="Returning guest" htmlFor="nr-find" hint="Type at least two letters of a name or a booking number.">
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: INK.caption }} />
                  <input id="nr-find" value={guestSearchQ} onChange={e => { setGuestSearchQ(e.target.value); setShowGuestResults(true); }} onFocus={() => setShowGuestResults(true)}
                    placeholder="Search guests" className={controlClass} style={{ ...controlStyle(), paddingLeft: 40 }} />
                </div>
                {showGuestResults && GUEST_SUGGESTIONS.length > 0 && (
                  <div className="mt-1 overflow-hidden bg-white" style={{ border: `1px solid ${SURFACE.line}`, borderRadius: UI.radius.control, boxShadow: "0 8px 24px rgba(15,23,42,0.08)" }}>
                    {GUEST_SUGGESTIONS.map(g => (
                      <button key={g.id} type="button" className="w-full flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 text-left"
                        onClick={() => {
                          const first = g.guest.split(" ")[0].toLowerCase(), last = g.guest.split(" ").pop()?.toLowerCase() ?? "";
                          upd("guestName", g.guest); upd("phone", `+234 80${g.id.slice(-1)} 000 ${g.id.slice(-4)}`); upd("email", `${first}.${last}@example.com`);
                          upd("idNum", `NG${g.id.replace(/\D/g, "").slice(-8).padStart(8, "0")}`);
                          setGuestSearchQ(g.guest); setShowGuestResults(false); add({ type: "info", title: `${g.guest}'s details filled in` });
                        }}>
                        <span><span className="block text-sm font-medium" style={{ color: INK.primary }}>{g.guest}</span><span className="text-sm" style={{ color: INK.secondary }}>{g.id} · stayed {g.checkin} to {g.checkout}</span></span>
                        <span className="text-sm font-medium" style={{ color: BRAND_COLOR.solid }}>Use</span>
                      </button>
                    ))}
                  </div>
                )}
              </Field>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Full name" htmlFor="nr-name" required error={errors.guestName}><Input id="nr-name" value={form.guestName} onChange={v => upd("guestName", v)} placeholder="As on their ID" err={!!errors.guestName} /></Field>
                <Field label="Phone" htmlFor="nr-phone" required error={errors.phone}><Input id="nr-phone" value={form.phone} onChange={v => upd("phone", v)} placeholder="+234 80x xxx xxxx" err={!!errors.phone} /></Field>
                <Field label="Email" htmlFor="nr-email" hint="For the confirmation and receipt"><Input id="nr-email" type="email" value={form.email} onChange={v => upd("email", v)} placeholder="guest@example.com" /></Field>
                <Field label="Nationality" htmlFor="nr-nat"><Select id="nr-nat" value={form.nationality} onChange={v => upd("nationality", v)} options={["Nigerian", "Ghanaian", "Kenyan", "South African", "British", "American", "Other"]} /></Field>
                <Field label="ID type" htmlFor="nr-idt"><Select id="nr-idt" value={form.idType} onChange={v => upd("idType", v)} options={["International Passport", "NIN", "National ID", "Driver's Licence", "Voter's Card"]} /></Field>
                <Field label="ID number" htmlFor="nr-idn" required error={errors.idNum}><Input id="nr-idn" value={form.idNum} onChange={v => upd("idNum", v)} placeholder="Document number" err={!!errors.idNum} /></Field>
                <Field label="Company" htmlFor="nr-co" hint="Only for corporate bookings"><Input id="nr-co" value={form.company} onChange={v => upd("company", v)} /></Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Meal plan" htmlFor="nr-plan" hint="Restaurant counts covers from this"><Select id="nr-plan" value={form.mealPlan} onChange={v => upd("mealPlan", v)} options={[...MEAL_PLANS]} /></Field>
                <Field label="Dietary note" htmlFor="nr-diet" hint="Allergies or needs the kitchen must know" error={errors.diet}><Input id="nr-diet" value={form.diet} onChange={v => upd("diet", v)} placeholder="Nut allergy, Halal, vegetarian…" err={!!errors.diet} /></Field>
              </div>
              <Field label="Special requests" htmlFor="nr-notes">
                <textarea id="nr-notes" value={form.specialNotes} onChange={e => upd("specialNotes", e.target.value)} placeholder="High floor, anniversary, allergies…" rows={3}
                  className="w-full px-3.5 py-2.5 text-sm outline-none resize-none focus:shadow-[0_0_0_3px_rgba(45,91,255,0.18)]" style={{ border: `1px solid ${TONE.neutral.line}`, borderRadius: UI.radius.control, color: INK.primary }} />
              </Field>
              <div className="px-4" style={{ border: `1px solid ${SURFACE.line}`, borderRadius: UI.radius.control + 2 }}>
                <ToggleRow title="VIP guest" sub="Flags the booking for priority service and amenities." on={form.vip as boolean} toggle={() => upd("vip", !form.vip)} />
              </div>
            </>)}

            {step === 4 && (<>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {EXTRAS_CATALOG.map(ex => {
                  const on = form.extras.includes(ex.name), price = extraPrice(ex.name);
                  return (
                    <label key={ex.name} className="flex items-center gap-3 p-3.5 cursor-pointer" style={{ borderRadius: UI.radius.control + 2, border: `${on ? 2 : 1}px solid ${on ? UI.focus : TONE.neutral.line}`, backgroundColor: on ? UI.selectedBg : "white", margin: on ? 0 : 1 }}>
                      <input type="checkbox" checked={on} onChange={() => upd("extras", on ? form.extras.filter(e => e !== ex.name) : [...form.extras, ex.name])} className="w-4 h-4 accent-[var(--primary)]" />
                      <span className="flex-1 text-sm font-medium" style={{ color: INK.primary }}>{ex.name}</span>
                      <span className="text-sm" style={{ color: INK.secondary }}>{price === 0 ? "Free" : naira(price)}</span>
                    </label>
                  );
                })}
              </div>
              <p className="m-0 text-sm" style={{ color: INK.secondary }}>Airport pickup is booked from Arrivals, so Fleet gets the flight and time. {naira(PICKUP_FARE)} goes on the bill when the trip is back.</p>
            </>)}

            {step === 5 && (<>
              <div>
                <SectionTitle>How much to take now</SectionTitle>
                <Pills label="Deposit" value={form.depositPct} onChange={v => { upd("depositPct", v); upd("depositAmount", ""); }}
                  options={[{ v: "0", l: "No deposit" }, { v: "25", l: "25%" }, { v: "50", l: "50%" }, { v: "100", l: "Full amount" }]} />
              </div>
              <div className="p-5" style={{ backgroundColor: UI.surface, borderRadius: UI.radius.control + 2 }}>
                <p className="text-sm" style={{ color: INK.secondary }}>Deposit due now</p>
                <p className="mt-1" style={{ color: INK.primary, fontSize: 28, fontWeight: 600 }}>{naira(depositAmt)}</p>
                <p className="text-sm" style={{ color: INK.secondary }}>{form.depositAmount ? "Amount entered by hand" : `${form.depositPct}% of ${naira(total)}`}</p>
              </div>
              <Field label="Different amount (₦)" htmlFor="nr-dep" hint="Leave empty to use the percentage above." error={errors.depositAmount}><Input id="nr-dep" type="number" value={form.depositAmount} onChange={v => upd("depositAmount", v)} err={!!errors.depositAmount} /></Field>
              {depositAmt > 0 && (<>
                <div>
                  <SectionTitle>Paid by</SectionTitle>
                  <Pills label="Payment method" value={form.payMethod} onChange={v => upd("payMethod", v)} options={["Cash", "POS / Card", "Bank Transfer"].map(m => ({ v: m, l: m === "POS / Card" ? "Card (POS)" : m === "Bank Transfer" ? "Bank transfer" : m }))} />
                </div>
                {form.payMethod !== "Cash" && (
                  <Field label={form.payMethod === "POS / Card" ? "POS receipt number" : "Transfer reference"} htmlFor="nr-ref" required error={errors.payRef}>
                    <Input id="nr-ref" value={form.payRef} onChange={v => upd("payRef", v)} placeholder={form.payMethod === "POS / Card" ? "POS-00124381" : "NGBT-20260624-0042"} err={!!errors.payRef} />
                  </Field>
                )}
              </>)}
            </>)}

            {step === 6 && (<>
              {([
                ["Stay", 1, [["Dates", `${fmtDate(form.checkin)} to ${fmtDate(form.checkout)}`], ["Nights", String(nights)], ["Room", `${form.roomType}${form.roomNumber ? `, room ${form.roomNumber}` : ", assigned at check-in"}`], ["Guests", `${form.adults} adult${form.adults === "1" ? "" : "s"}, ${form.children} child${form.children === "1" ? "" : "ren"}`], ["Booked by", form.source]]],
                ["Rate", 2, [["Plan", manualRate ? "Agreed price" : form.ratePlan], ["Per night", naira(baseRate)]]],
                ["Guest", 3, [["Name", form.guestName], ["Phone", form.phone], ["Email", form.email || "Not given"], ["ID", `${form.idType} ${form.idNum}`], ...(form.company ? [["Company", form.company]] : []), ...(form.vip ? [["VIP", "Yes"]] : []), ...(form.specialNotes ? [["Requests", form.specialNotes]] : [])]],
                ["Extras", 4, form.extras.length ? form.extras.map(e => [e, extraPrice(e) ? naira(extraPrice(e)) : "Free"]) : [["Extras", "None"]]],
                ["Deposit", 5, [["Due now", naira(depositAmt)], ["Paid by", Number(form.depositPct) > 0 ? form.payMethod : "No deposit"], ...(form.payRef ? [["Reference", form.payRef]] : [])]],
              ] as [string, number, string[][]][]).map(([title, n, rows]) => (
                <div key={title} style={{ borderBottom: `1px solid ${SURFACE.line}` }} className="pb-4">
                  <div className="flex items-center justify-between mb-1"><h3 className="text-sm font-semibold" style={{ color: INK.primary }}>{title}</h3><button type="button" onClick={() => setStep(n)} className="text-sm font-medium h-8" style={{ color: BRAND_COLOR.solid }}>Change</button></div>
                  {rows.map(([k, v]) => <Row key={k} label={k} value={v} />)}
                </div>
              ))}
              <div>
                <SectionTitle>After confirming</SectionTitle>
                <ToggleRow title="Email the confirmation" on={form.sendEmail as boolean} toggle={() => upd("sendEmail", !form.sendEmail)} />
                <ToggleRow title="Text the confirmation" on={form.sendSMS as boolean} toggle={() => upd("sendSMS", !form.sendSMS)} />
                <ToggleRow title="Print the registration card" on={form.printRegCard as boolean} toggle={() => upd("printRegCard", !form.printRegCard)} />
              </div>
            </>)}
          </div>
        </Card>

        {/* Summary */}
        <aside className="hidden xl:sticky xl:top-4 xl:block">
          <Card title="Summary">
            <p className="text-base font-semibold" style={{ color: form.guestName ? TEXT : MUTED }}>{form.vip && "★ "}{form.guestName || "Guest not added yet"}</p>
            <p className="text-sm" style={{ color: INK.secondary }}>{form.roomType}{form.roomNumber ? ` · Room ${form.roomNumber}` : " · Room at check-in"}</p>
            <div className="mt-3 pt-2" style={{ borderTop: `1px solid ${SURFACE.line}` }}>
              <Row label="Check-in" value={fmtDate(form.checkin)} />
              <Row label="Check-out" value={fmtDate(form.checkout)} />
              <Row label="Guests" value={`${form.adults} + ${form.children}`} />
            </div>
            <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${SURFACE.line}` }}>
              <Row label={`Room, ${nights} night${nights === 1 ? "" : "s"}`} value={naira(baseRate * nights)} />
              {extrasTotal > 0 && <Row label={`Extras (${form.extras.length})`} value={naira(extrasTotal)} />}
              <Row label={vatLabel()} value={naira(vat)} />
              <div className="mt-1 pt-1" style={{ borderTop: `1px solid ${SURFACE.line}` }}><Row label="Total" value={naira(total)} strong /></div>
            </div>
            {Number(form.depositPct) > 0 && (
              <div className="mt-3 px-3 py-2.5 flex items-center justify-between" style={{ backgroundColor: TONE.info.bg, borderRadius: UI.radius.control }}>
                <span className="text-sm" style={{ color: BRAND_COLOR.solid }}>Deposit due now</span>
                <span className="text-sm font-semibold" style={{ color: BRAND_COLOR.solid }}>{naira(depositAmt)}</span>
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

export function CheckOut({ add, initialReservationId = "", staffName }: { add: (t: Omit<Toast, "id">) => void; initialReservationId?: string; staffName: string }) {
  useApprovalsLive();

  // The list as the screen opened, so a guest just checked out stays on screen with their receipt.
  const [ALL_GUESTS] = useState(checkoutGuests);

  
  const [selectedId, setSelectedId]         = useState(() => (ALL_GUESTS.find(d => d.dueToday) ?? ALL_GUESTS[0])?.id ?? ""); // who leaves first, else anyone in house
  const [, redrawBill] = useState(0); // the bill lives in mock/frontOffice; this only redraws after a change
  const [checkedOutIds, setCheckedOutIds]   = useState<string[]>([]);
  const [payMethod, setPayMethod]           = useState("Cash");
  const [cashAmt, setCashAmt]               = useState("");
  const [cardAmt, setCardAmt]               = useState("");
  const [cardRef, setCardRef]               = useState("");
  const [bankRef, setBankRef]               = useState("");
  const [corporateAccount, setCorporateAccount] = useState(() => accounts()[0]?.id ?? "");
  const [corporateRef, setCorporateRef]      = useState("");
  const [voidLine, setVoidLine]             = useState<number | null>(null);
  const [voidReason, setVoidReason]         = useState("");
  const [showDiscount, setShowDiscount]     = useState(false);
  const [discountAmt, setDiscountAmt]       = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [showLateCharge, setShowLateCharge] = useState(false);
  const [lateChargeCat, setLateChargeCat]   = useState("Bar");
  const [lateChargeDesc, setLateChargeDesc] = useState("");
  const [lateChargeAmt, setLateChargeAmt]   = useState("");
  const [keyReturned, setKeyReturned]       = useState<Record<string, boolean>>({});
  const [feedbackStatus, setFeedbackStatus] = useState<Record<string, "sent" | "skipped">>({});
  const [guestSearch, setGuestSearch]       = useState("");
  const [listFilter, setListFilter]         = useState("Leaving today");
  const [showReleaseConfirm, setShowReleaseConfirm] = useState(false);
  const [earlyDepartureReason, setEarlyDepartureReason] = useState("");
  const [showSplitFolio, setShowSplitFolio] = useState(false);
  const [splitLines, setSplitLines] = useState<number[]>([]);
  const [splitTarget, setSplitTarget] = useState("Guest Folio B");
  const [splitReference, setSplitReference] = useState("");
  const [showTransferCharge, setShowTransferCharge] = useState(false);
  const [transferLine, setTransferLine] = useState<number | null>(null);
  const [transferTarget, setTransferTarget] = useState("Guest Folio");
  const [transferReference, setTransferReference] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [showExtendStay, setShowExtendStay] = useState(false);
  const [extensionNights, setExtensionNights] = useState("1");
  const [extensionReason, setExtensionReason] = useState("");
  const [extensionMap, setExtensionMap] = useState<Record<string, number>>({});
  const [checkoutOverrides, setCheckoutOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    const [reservationId] = initialReservationId.split("|");
    if (reservationId && ALL_GUESTS.some(d => d.id === reservationId)) {
      setSelectedId(reservationId);
    }
  }, [initialReservationId]);

  // A quiet day has nobody to check out; the placeholder keeps the hooks below in order.
  const baseGuest = ALL_GUESTS.find(d => d.id === selectedId) ?? ALL_GUESTS[0] ?? { id: "", guest: "", av: "", room: "", type: "", nights: 0, checkin: "", checkout: "", deposit: 0, vip: false, phone: "", visits: 0, dueToday: false };
  const addedNights = extensionMap[selectedId] ?? 0;
  const g = {
    ...baseGuest,
    nights: baseGuest.nights + addedNights,
    checkout: checkoutOverrides[selectedId] ?? baseGuest.checkout,
    dueToday: addedNights > 0 ? false : baseGuest.dueToday,
  };
  const charges    = CHARGES[selectedId] ?? [];
  /** Small voids are done at the desk; above DESK_LIMIT a manager approves (mock/hotel.ts voidOrAsk). */
  const askVoid = (line: number, reason: string) => {
    const c = charges[line], r = voidOrAsk(selectedId, line, staffName, reason);
    if (r === "Voided") { redrawBill(n => n + 1); add({ type: "success", title: "Charge voided", body: `${c?.desc}. ${reason}` }); return; }
    if (r !== "Asked") { add({ type: "error", title: r }); return; }
    add({ type: "info", title: "Void sent for approval", body: `${c?.desc}. Above ₦${DESK_LIMIT.toLocaleString()}, a manager approves it from their dashboard.` });
  };

  const isCheckedOut = checkedOutIds.includes(selectedId);
  const stay         = STAYS.find(s => s.id === selectedId); // gone once the guest has checked out
  const off          = discountParts(selectedId);
  // Keys stop by themselves at check-out (mock/access.ts); stopped early only if every key was stopped from In-House.
  const liveKeys     = activeKeysFor(selectedId), keysEnded = !keysFor(selectedId).some(k => k.status === "Active"); // past check-out time is not stopped
  const gKey         = keyReturned[selectedId]   ?? false;
  const gFeedback    = feedbackStatus[selectedId];

  const activeCharges = charges.filter(c => !c.reversed && !c.movedTo && c.cat !== "Discount");
  const subtotal     = activeCharges.reduce((s, c) => s + c.amount, 0);
  const taxTotal     = activeCharges.reduce((s, c) => s + c.tax, 0) - off.tax; // a discount comes off before VAT
  const grand        = subtotal - off.net + taxTotal;
  const paid         = stay?.paid ?? g.deposit;
  const balance      = Math.max(0, grand - paid);
  const owedBack     = Math.max(0, paid - grand); // the guest paid more than the bill
  const refundAsked  = approvalFor("Refund", `${selectedId}/refund/desk`);
  const discountNum  = parseInt(discountAmt || "0") || 0;
  const cashNum      = parseInt(cashAmt.replace(/,/g, "")) || 0;
  const cardNum      = parseInt(cardAmt.replace(/,/g, "")) || 0;
  const totalReceived =
    payMethod === "Cash"       ? cashNum :
    payMethod === "POS / Card" ? cardNum :
    payMethod === "Cash + POS" ? cashNum + cardNum : balance;
  const changeAmt    = Math.max(0, totalReceived - balance);
  const balanceCovered = paymentCovers(payMethod, balance, { cash: cashNum, card: cardNum, cardRef, bankRef, account: corporateAccount, accountRef: corporateRef });
  const canCheckOut  = !!stay && balanceCovered && owedBack === 0 && gKey && !isCheckedOut;
  const releaseConfirmed = g.dueToday || !!earlyDepartureReason.trim();
  const splitTotal = splitLines.reduce((sum, index) => {
    const charge = charges[index];
    return charge && !charge.reversed && !charge.movedTo ? sum + charge.amount + charge.tax : sum;
  }, 0);
  const extensionCount = Math.max(1, parseInt(extensionNights) || 1);
  const nightlyRate = stay ? rateOfStay(stay) : roomPrice(g.type);
  const extensionSubtotal = nightlyRate * extensionCount;
  const extensionTax = vatOf(extensionSubtotal);
  const leaves = stay ? stayDates(stay).checkout : BUSINESS_DATE;
  const extensionCheckout = new Date(leaves.getFullYear(), leaves.getMonth(), leaves.getDate() + extensionCount).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  const money = (n: number) => `₦${n.toLocaleString()}`;
  const amountInput = (id: string, label: string, value: string, set: (v: string) => void, opts: { placeholder?: string; required?: boolean; mono?: boolean; type?: string } = {}) => (
    <Field label={label} htmlFor={id} required={opts.required}>
      <input id={id} type={opts.type ?? "text"} value={value} onChange={e => set(e.target.value)} placeholder={opts.placeholder} className={controlClass} style={{ ...controlStyle(), ...(opts.mono ? NUM : {}) }} />
    </Field>
  );
  const closeDiscount = () => { setShowDiscount(false); setDiscountAmt(""); setDiscountReason(""); };
  const closeLate = () => { setShowLateCharge(false); setLateChargeDesc(""); setLateChargeAmt(""); };
  const closeVoid = () => { setVoidLine(null); setVoidReason(""); };

  if (ALL_GUESTS.length === 0) return (
    <div>
      <PageHeader title="Check-Out" sub="Settle the bill, take the keys back and close the stay." />
      <EmptyState icon={LogOut} message="Nobody is checked in, so there is no one to check out. Guests appear here once they check in." />
    </div>
  );

  // ── MAIN CHECKOUT VIEW ──────────────────────────────────────────────────
  const q = guestSearch.toLowerCase();
  const leavingToday = (d: typeof ALL_GUESTS[0]) => d.dueToday && !(extensionMap[d.id] > 0);
  const LIST: [string, (d: typeof ALL_GUESTS[0]) => boolean][] = [["Leaving today", leavingToday], ["Leaving later", d => !leavingToday(d)], ["All", () => true]];
  const inList = LIST.find(([l]) => l === listFilter)?.[1] ?? (() => true);
  const shown = ALL_GUESTS.filter(d => inList(d) && (!q || d.guest.toLowerCase().includes(q) || d.room.includes(q)));

  const pick = (id: string) => {
    setSelectedId(id); setPayMethod("Cash"); setCashAmt(""); setCardAmt(""); setCardRef(""); setBankRef(""); setCorporateRef("");
    setEarlyDepartureReason(""); setShowReleaseConfirm(false);
    setShowSplitFolio(false); setSplitLines([]); setShowTransferCharge(false); setTransferLine(null); setShowExtendStay(false);
  };
  const steps: [boolean, string][] = [[balanceCovered && owedBack === 0, owedBack > 0 ? "Refund due" : balance === 0 ? "Nothing to pay" : "Bill settled"], [gKey, "Key cards back"]];
  const mainLabel = isCheckedOut ? "Checked out" : owedBack > 0 ? "Deal with the refund first" : !gKey ? "Confirm the keys are back" : !balanceCovered ? "Settle the bill first" : "Check out and release the room";

  return (
    <div>
      <PageHeader title="Check-Out" sub="Settle the bill, take the keys back and close the stay. The room then goes to Housekeeping to be cleaned." />
      <DetailLayout label="Guests in house" items={shown.map(d => ({ key: d.id, title: d.guest, initials: initialsOf(d.guest), vip: d.vip,
          sub: `Rm ${d.room} · ${checkedOutIds.includes(d.id) ? "Checked out" : `leaves ${checkoutOverrides[d.id] ?? d.checkout}${!d.dueToday ? ", early" : ""}`}` }))}
        selected={selectedId} onSelect={pick} total={ALL_GUESTS.length}
        query={guestSearch} onQuery={setGuestSearch} placeholder="Name or room"
        chips={LIST.map(([l, f]) => ({ id: l, label: l, count: ALL_GUESTS.filter(f).length }))} chip={listFilter} onChip={setListFilter}
        empty="No guests match." backLabel="All guests">
        {isCheckedOut ? (
          <DetailCard label="Checked out">
            <BillApprovals stayId={selectedId} />
            <span className="flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }}><CircleCheck size={26} /></span>
            <h2 className="m-0 mt-4 text-[20px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{g.guest} has checked out</h2>
            <p className="m-0 mt-1 text-[13px]" style={{ color: INK.secondary }}>The bill is closed, the keys are stopped and room {g.room} is on the Housekeeping board to be cleaned.</p>
            <div className="mt-5"><Facts rows={[["Booking", g.id], ["Room", `${g.room}, ${g.type}`], ["Nights", String(g.nights)]]} /></div>
            <div className="mt-6 flex flex-wrap gap-2">
              {ALL_GUESTS.some(d => !checkedOutIds.includes(d.id)) && <MainButton onClick={() => { const next = ALL_GUESTS.find(d => !checkedOutIds.includes(d.id)); if (next) pick(next.id); }}>Next guest</MainButton>}
              {([["Print invoice", FileText], ["Email invoice", Mail], ["Print registration card", ClipboardList]] as [string, typeof FileText][]).map(([l, Ic]) =>
                <PlainButton key={l} onClick={() => add({ type: "success", title: l })}><Ic size={15} />{l}</PlainButton>)}
            </div>
          </DetailCard>
        ) : <>
          <DetailCard label="Guest">
            <div className="flex flex-wrap items-center gap-4">
              <Initials text={initialsOf(g.guest)} size={52} />
              <div className="min-w-0 flex-1">
                <p className="m-0 flex flex-wrap items-center gap-2 text-[20px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{g.guest}{g.vip && <StatusPill status="vip" label="VIP" />}{!g.dueToday && <StatusPill status="inspect" label="Leaving early" />}</p>
                <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.secondary, ...NUM }}>{g.id} · Room {g.room}, {g.type} · {g.checkin} to {g.checkout} · {g.visits === 1 ? "First stay" : `${g.visits} stays with us`}</p>
              </div>
            </div>
            <HeldItemsStrip guest={{ id: g.id, guest: g.guest }} />
            <div className="mt-4 flex flex-wrap gap-2">
              <PlainButton onClick={() => setShowLateCharge(true)}><Plus size={15} />Late charge</PlainButton>
              <PlainButton onClick={() => setShowDiscount(true)}>Discount</PlainButton>
              <PlainButton onClick={() => { setSplitLines([]); setSplitTarget("Guest Folio B"); setSplitReference(""); setShowSplitFolio(true); }}>Split the bill</PlainButton>
              <PlainButton onClick={() => { setTransferLine(null); setTransferTarget("Guest Folio"); setTransferReference(""); setTransferReason(""); setShowTransferCharge(true); }}>Move a charge</PlainButton>
              <PlainButton disabled={keysEnded} title={keysEnded ? "Every key was stopped, so the stay can't be extended" : undefined} onClick={() => { setExtensionNights("1"); setExtensionReason(""); setShowExtendStay(true); }}>Extend the stay</PlainButton>
              <PlainButton onClick={() => add({ type: "info", title: "Bill sent to printer" })}><FileText size={15} />Print</PlainButton>
              <PlainButton onClick={() => add({ type: "info", title: "Bill emailed", body: g.guest })}><Mail size={15} />Email</PlainButton>
            </div>
          </DetailCard>
          <BillApprovals stayId={selectedId} />

          <FormCard title="1. Check the bill" sub="A posted charge is never edited: a wrong one is voided and stays on the bill.">
            <DataTable rows={charges.map((c, i) => ({ ...c, i }))} rowKey={c => String(c.i)} rowLabel={c => `${c.desc}, ${money(c.amount + c.tax)}`}
              empty={{ title: "No charges", body: "This bill has no charges yet." }}
              columns={[
                { label: "Charge", cell: c => <span className="block min-w-0">
                  <span className="flex flex-wrap items-center gap-1.5"><span className={c.reversed ? "line-through" : ""} style={{ color: c.reversed || c.movedTo ? INK.caption : INK.primary }}>{c.desc}</span>
                    {c.reversed && <StatusPill status="vip" label="Voided" />}{c.movedTo && <StatusPill status="group" label={`Moved to ${c.movedTo}`} />}</span>
                  <span className="block text-[12px]" style={{ color: INK.caption }}>{c.cat} · {c.date} · {c.by}{c.qty > 1 ? ` · ${c.qty} × ${money(c.unit)}` : ""}</span>
                  {!c.reversed && !c.movedTo && originOfCharge(c) && <span className="mt-1 block"><HandshakeChip origin={originOfCharge(c)!} /></span>}
                  {approvalFor("Void", `${selectedId}/${c.i}`) && <span className="mt-1 block"><ApprovalPill approval={approvalFor("Void", `${selectedId}/${c.i}`)!} compact /></span>}
                </span> },
                { label: "Amount", align: "right", cell: c => <span style={{ color: c.reversed || c.movedTo ? INK.caption : INK.primary }}>{money(c.amount)}</span> },
                { label: "VAT", align: "right", cell: c => <span style={{ color: INK.caption }}>{money(c.tax)}</span> },
                { label: "", width: "88px", cell: c => !c.reversed && !c.movedTo ? <PlainButton danger onClick={() => { setVoidLine(c.i); setVoidReason(""); }}>Void</PlainButton> : null },
              ]} />
            <dl className="m-0 ml-auto max-w-[300px] space-y-1.5 text-[13px]">
              {([["Charges", money(subtotal)], ...(off.net > 0 ? [["Discount", `−${money(off.net)}`]] : []), [vatLabel(), money(taxTotal)], ["Total", money(grand)], ["Paid so far", `−${money(paid)}`]] as [string, string][]).map(([k, v]) => (
                <div key={k} className="flex justify-between"><dt style={{ color: INK.secondary }}>{k}</dt><dd className="m-0" style={{ color: INK.primary, ...NUM }}>{v}</dd></div>))}
              <div className="flex justify-between border-t pt-2 text-[15px] font-bold" style={{ borderColor: SURFACE.line, color: balance > 0 ? TONE.danger.ink : STATUS.ready.ink }}>
                <dt>{owedBack > 0 ? "Refund due" : "Balance to pay"}</dt><dd className="m-0" style={NUM}>{money(owedBack || balance)}</dd></div>
            </dl>
          </FormCard>

          <FormCard title="2. Take payment" sub={balance === 0 ? undefined : `${money(balance)} to pay after what was already paid.`}>
            {owedBack > 0 ? <div className="flex flex-wrap items-center gap-3 rounded-xl px-4 py-3" style={{ backgroundColor: TONE.warning.bg }}>
              <p className="m-0 min-w-0 flex-1 text-[13px]" style={{ color: TONE.warning.ink }}><b>Refund due: {money(owedBack)}.</b> The guest has paid more than the bill. {refundAsked?.status === "Waiting" ? "A manager has been asked to approve it; the guest can check out once they do." : "A manager approves it, then the guest can check out."}</p>
              {refundAsked?.status !== "Waiting" && <PlainButton onClick={() => {
                const r = askRefund(staffName, selectedId, owedBack, "Paid more than the bill", "Front Office");
                if (r !== "Asked") { add({ type: "error", title: r }); return; }
                redrawBill(n => n + 1); add({ type: "info", title: `Refund of ${money(owedBack)} sent for approval` });
              }}>Ask to refund {money(owedBack)}</PlainButton>}
            </div> : balance === 0 ? <p className="m-0 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }}>Nothing to pay. The guest can leave by express check-out.</p> : <>
              <div role="radiogroup" aria-label="Paid by" className="flex flex-wrap gap-2">
                {PAY_METHODS.filter(m => m.value !== "Corporate Account" || accounts().length > 0).map(m => <button key={m.value} type="button" role="radio" aria-checked={payMethod === m.value} onClick={() => setPayMethod(m.value)}
                  className="h-10 rounded-[10px] border px-3.5 text-[13px] font-semibold" style={payMethod === m.value ? CHIP.on : CHIP.off}>{m.label}</button>)}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {(payMethod === "Cash" || payMethod === "Cash + POS") && amountInput("co-cash", "Cash received (₦)", cashAmt, setCashAmt, { type: "number", placeholder: String(balance), mono: true })}
                {(payMethod === "POS / Card" || payMethod === "Cash + POS") && <>
                  {amountInput("co-card", "Card amount (₦)", cardAmt, setCardAmt, { type: "number", placeholder: String(balance), mono: true })}
                  {amountInput("co-card-ref", "POS receipt number", cardRef, setCardRef, { placeholder: "POS-00124381", required: true, mono: true })}
                </>}
                {payMethod === "Bank Transfer" && amountInput("co-bank-ref", "Transfer reference", bankRef, setBankRef, { placeholder: "NGBT-20260624-0042", required: true, mono: true })}
                {payMethod === "Corporate Account" && <>
                  <Field label="Company account" htmlFor="co-account"><select id="co-account" value={corporateAccount} onChange={e => setCorporateAccount(e.target.value)} className={controlClass} style={controlStyle()}>
                    {accounts().map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
                  {amountInput("co-po", "Purchase order number", corporateRef, setCorporateRef, { placeholder: "PO-2026-0042", required: true, mono: true })}
                </>}
              </div>
              {(payMethod === "Cash" || payMethod === "POS / Card" || payMethod === "Cash + POS") && totalReceived > 0 && (
                <dl className="m-0 space-y-1.5 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle }}>
                  <div className="flex justify-between"><dt style={{ color: INK.secondary }}>Received</dt><dd className="m-0 font-semibold" style={NUM}>{money(totalReceived)}</dd></div>
                  {changeAmt > 0 && <div className="flex justify-between"><dt style={{ color: INK.secondary }}>Change to give</dt><dd className="m-0 font-semibold" style={NUM}>{money(changeAmt)}</dd></div>}
                  {totalReceived < balance && <div className="flex justify-between" style={{ color: TONE.danger.ink }}><dt>Still short</dt><dd className="m-0 font-semibold" style={NUM}>{money(balance - totalReceived)}</dd></div>}
                </dl>
              )}
            </>}
          </FormCard>

          <FormCard title="3. Before the guest leaves">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={gKey} onChange={() => setKeyReturned(p => ({ ...p, [selectedId]: !gKey }))} className="mt-0.5 h-4 w-4 flex-none" style={{ accentColor: BRAND_COLOR.solid }} />
              <span><span className="block text-[14px] font-semibold" style={{ color: INK.primary }}>Key cards are back</span>
                <span className="block text-[13px]" style={{ color: INK.secondary }}>{keysEnded ? "Every key is already stopped." : `${liveKeys.map(k => k.kind === "Card" ? `Card ${k.serial}` : "Door passcode").join(", ")} for room ${g.room}. They stop at check-out.`}</span></span>
            </label>
            <div className="border-t pt-4" style={{ borderColor: SURFACE.line }}>
              <p className="m-0 text-[14px] font-semibold" style={{ color: INK.primary }}>Ask for feedback</p>
              {!gFeedback ? <div className="mt-2 flex flex-wrap gap-2">
                <PlainButton onClick={() => { setFeedbackStatus(p => ({ ...p, [selectedId]: "sent" })); add({ type: "success", title: "Feedback sent via WhatsApp", body: g.guest }); }}>WhatsApp</PlainButton>
                <PlainButton onClick={() => { setFeedbackStatus(p => ({ ...p, [selectedId]: "sent" })); add({ type: "success", title: "Feedback sent via Email", body: g.guest }); }}>Email</PlainButton>
                <PlainButton onClick={() => setFeedbackStatus(p => ({ ...p, [selectedId]: "skipped" }))}>Skip</PlainButton>
              </div> : <p className="m-0 mt-1 flex items-center gap-1.5 text-[13px]" style={{ color: gFeedback === "sent" ? STATUS.ready.ink : INK.secondary }}>{gFeedback === "sent" ? <CircleCheck size={14} /> : <CircleMinus size={14} />}{gFeedback === "sent" ? "Feedback request sent" : "Feedback request skipped"}</p>}
            </div>
            {!g.dueToday && <p className="m-0 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}><b>Leaving early.</b> Check the unused nights against the policy; you give the reason when you release the room.</p>}
          </FormCard>

          <FormFooter summary={<span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span><b className="text-[15px]" style={{ color: balance > 0 || owedBack > 0 ? TONE.danger.ink : STATUS.ready.ink, ...NUM }}>{money(owedBack || balance)}</b> {owedBack > 0 ? "to refund" : "to pay"}</span>
            {steps.map(([done, label]) => <span key={label} className="inline-flex items-center gap-1.5" style={{ color: done ? STATUS.ready.ink : INK.caption }}>{done ? <CircleCheck size={14} /> : <CircleMinus size={14} />}{label}</span>)}
          </span>}>
            <MainButton disabled={!canCheckOut} onClick={() => { setEarlyDepartureReason(""); setShowReleaseConfirm(true); }}><LogOut size={15} />{mainLabel}</MainButton>
          </FormFooter>
        </>}
      </DetailLayout>

      {showSplitFolio && (
        <Drawer eyebrow={`${g.guest} · room ${g.room}`} title="Split the bill" onClose={() => setShowSplitFolio(false)}
          footer={<><MainButton full disabled={splitLines.length === 0 || !splitReference.trim()} onClick={() => {
            const destination = `${splitTarget} · ${splitReference.trim()}`;
            if (!moveCharges(selectedId, splitLines, destination)) { add({ type: "error", title: "Those lines can no longer be moved." }); return; }
            redrawBill(n => n + 1);
            add({ type: "success", title: "Bill split", body: `${splitLines.length} charge${splitLines.length === 1 ? "" : "s"} · ${money(splitTotal)} moved to ${splitReference.trim()}` });
            setShowSplitFolio(false); setSplitLines([]); setSplitReference("");
          }}>Move {splitLines.length || ""} charge{splitLines.length === 1 ? "" : "s"}</MainButton><PlainButton onClick={() => setShowSplitFolio(false)}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <fieldset className="m-0 border-0 p-0"><legend className="mb-2 text-sm font-medium" style={{ color: INK.primary }}>Charges to move</legend>
              <div className="space-y-2">{charges.map((charge, index) => charge.reversed || charge.movedTo ? null : (
                <label key={index} className="flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3" style={{ borderColor: splitLines.includes(index) ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: splitLines.includes(index) ? STATUS.checkedIn.pill : SURFACE.card }}>
                  <input type="checkbox" checked={splitLines.includes(index)} onChange={() => setSplitLines(l => l.includes(index) ? l.filter(i => i !== index) : [...l, index])} className="h-4 w-4" style={{ accentColor: BRAND_COLOR.solid }} />
                  <span className="min-w-0 flex-1 text-[13px]"><span className="block truncate font-semibold" style={{ color: INK.primary }}>{charge.desc}</span><span style={{ color: INK.caption }}>{charge.cat} · {charge.date}</span></span>
                  <b className="text-[13px]" style={{ color: INK.primary, ...NUM }}>{money(charge.amount + charge.tax)}</b>
                </label>))}</div>
            </fieldset>
            <Field label="Move to" htmlFor="co-split-to"><select id="co-split-to" value={splitTarget} onChange={e => setSplitTarget(e.target.value)} className={controlClass} style={controlStyle()}>{["Guest Folio B", "Company Master Folio", "Shared Guest Folio"].map(o => <option key={o}>{o}</option>)}</select></Field>
            {amountInput("co-split-ref", "Bill to", splitReference, setSplitReference, { placeholder: "Guest, company or folio number", required: true })}
            <p className="m-0 flex justify-between rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.secondary }}><span>{splitLines.length} charge{splitLines.length === 1 ? "" : "s"} chosen</span><b style={{ color: INK.primary, ...NUM }}>{money(splitTotal)}</b></p>
          </div>
        </Drawer>
      )}

      {showTransferCharge && (
        <Drawer eyebrow={`${g.guest} · room ${g.room}`} title="Move a charge" onClose={() => setShowTransferCharge(false)}
          footer={<><MainButton full disabled={transferLine === null || !transferReference.trim() || !transferReason.trim()} onClick={() => {
            if (transferLine === null) return;
            const destination = `${transferTarget} · ${transferReference.trim()}`;
            const charge = charges[transferLine];
            if (!moveCharges(selectedId, [transferLine], destination)) { add({ type: "error", title: "That line can no longer be moved." }); return; }
            redrawBill(n => n + 1);
            add({ type: "success", title: "Charge moved", body: `${charge.desc} → ${transferReference.trim()} · ${transferReason.trim()}` });
            setShowTransferCharge(false); setTransferLine(null); setTransferReference(""); setTransferReason("");
          }}>Move charge</MainButton><PlainButton onClick={() => setShowTransferCharge(false)}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <Field label="Charge" htmlFor="co-tr-line" required><select id="co-tr-line" value={transferLine ?? ""} onChange={e => setTransferLine(e.target.value === "" ? null : Number(e.target.value))} className={controlClass} style={controlStyle()}>
              <option value="">Choose a charge</option>
              {charges.map((charge, index) => !charge.reversed && !charge.movedTo ? <option key={index} value={index}>{charge.desc} · {money(charge.amount + charge.tax)}</option> : null)}</select></Field>
            <Field label="Move to" htmlFor="co-tr-to"><select id="co-tr-to" value={transferTarget} onChange={e => setTransferTarget(e.target.value)} className={controlClass} style={controlStyle()}>{["Guest Folio", "Company Folio", "Group Master Folio"].map(o => <option key={o}>{o}</option>)}</select></Field>
            {amountInput("co-tr-ref", "Folio or company", transferReference, setTransferReference, { placeholder: "FO-2843 or company name", required: true })}
            <Field label="Why" htmlFor="co-tr-why" required><textarea id="co-tr-why" rows={2} value={transferReason} onChange={e => setTransferReason(e.target.value)} className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} /></Field>
            {transferLine !== null && charges[transferLine] && <p className="m-0 flex justify-between rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.secondary }}><span>With VAT</span><b style={{ color: INK.primary, ...NUM }}>{money(charges[transferLine].amount + charges[transferLine].tax)}</b></p>}
          </div>
        </Drawer>
      )}

      {showExtendStay && (
        <Drawer eyebrow={`${g.guest} · room ${g.room}`} title="Extend the stay" onClose={() => setShowExtendStay(false)}
          footer={<><MainButton full disabled={!extensionReason.trim()} onClick={() => {
            const why = extendStay(selectedId, extensionCount, staffName);
            if (why) { add({ type: "error", title: why }); return; }
            redrawBill(n => n + 1);
            setExtensionMap(map => ({ ...map, [selectedId]: (map[selectedId] ?? 0) + extensionCount }));
            setCheckoutOverrides(map => ({ ...map, [selectedId]: STAYS.find(x => x.id === selectedId)?.checkout ?? extensionCheckout }));
            setShowExtendStay(false);
            add({ type: "success", title: "Stay extended", body: `Room ${g.room}. New check-out ${STAYS.find(x => x.id === selectedId)?.checkout} ${PROPERTY_PROFILE.checkOutTime}; the guest's keys now run to then.` });
          }}>Extend to {extensionCheckout}</MainButton><PlainButton onClick={() => setShowExtendStay(false)}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <Facts rows={[["Leaves now", `${g.checkout}, ${PROPERTY_PROFILE.checkOutTime}`], ["Would leave", `${extensionCheckout}, ${PROPERTY_PROFILE.checkOutTime}`]]} />
            <Field label="More nights" htmlFor="co-ext-n"><select id="co-ext-n" value={extensionNights} onChange={e => setExtensionNights(e.target.value)} className={controlClass} style={controlStyle()}>{["1", "2", "3", "4", "5", "7"].map(n => <option key={n} value={n}>{n} night{n === "1" ? "" : "s"}</option>)}</select></Field>
            <Field label="Why" htmlFor="co-ext-why" required><textarea id="co-ext-why" rows={2} value={extensionReason} onChange={e => setExtensionReason(e.target.value)} placeholder="Guest request, flight change" className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} /></Field>
            <dl className="m-0 space-y-1.5 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle }}>
              <div className="flex justify-between"><dt style={{ color: INK.secondary }}>{extensionCount} night{extensionCount === 1 ? "" : "s"} × {money(nightlyRate)}</dt><dd className="m-0" style={NUM}>{money(extensionSubtotal)}</dd></div>
              <div className="flex justify-between"><dt style={{ color: INK.secondary }}>{vatLabel()}</dt><dd className="m-0" style={NUM}>{money(extensionTax)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Added to the bill</dt><dd className="m-0" style={NUM}>{money(extensionSubtotal + extensionTax)}</dd></div>
            </dl>
          </div>
        </Drawer>
      )}

      {showReleaseConfirm && (
        <Dialog title={`Check out ${g.guest}?`} sub={`Room ${g.room} goes on the Housekeeping board to be cleaned, and the keys stop.`} onClose={() => setShowReleaseConfirm(false)}
          footer={<><PlainButton onClick={() => setShowReleaseConfirm(false)}>Cancel</PlainButton>
            <MainButton disabled={!releaseConfirmed} onClick={() => {
              // What the guest pays now is saved before the stay ends, each payment on its own line, so Finance sees every
              // naira and how it came. A company bill is moved to the company's account instead: nothing was received.
              if (!stay) { setShowReleaseConfirm(false); add({ type: "error", title: `${g.guest} was not checked out`, body: "This stay is no longer open. Choose the guest again from the list." }); return; }
              if (balance > 0) {
                if (payMethod === "Corporate Account") {
                  const why = billCompany(staffName, selectedId, corporateAccount);
                  if (why) { setShowReleaseConfirm(false); add({ type: "error", title: "The bill can't go on that account", body: `${why}. Choose another way to pay.` }); return; }
                } else if (payMethod === "Cash + POS") {
                  const card = Math.min(cardNum, balance);
                  takePayment(selectedId, card, "POS / Card", staffName, cardRef);
                  if (balance > card) takePayment(selectedId, balance - card, "Cash", staffName);
                } else takePayment(selectedId, balance, payMethod, staffName, payMethod === "Bank Transfer" ? bankRef : payMethod === "POS / Card" ? cardRef : undefined);
              }
              if (!checkOut(selectedId, staffName)) { setShowReleaseConfirm(false); add({ type: "error", title: `${g.guest} was not checked out`, body: "Try again, or open the stay from In-House Guests." }); return; }
              setCheckedOutIds(p => p.includes(selectedId) ? p : [...p, selectedId]);
              setShowReleaseConfirm(false);
              add({ type: "success", title: "Check-out complete", body: `Room ${g.room} is on the Housekeeping board to be cleaned.` });
            }}>Check out</MainButton></>}>
          <Facts rows={[["Final balance", money(balance)], ["Paid by", balance === 0 ? "Nothing to pay" : PAY_METHODS.find(m => m.value === payMethod)?.label ?? payMethod], ["Keys", "Stop now"]]} />
          {!g.dueToday && <div className="mt-4"><Field label="Why the guest is leaving early" htmlFor="co-early" required hint="This goes on the booking's history.">
            <textarea id="co-early" rows={3} value={earlyDepartureReason} onChange={e => setEarlyDepartureReason(e.target.value)} placeholder="The guest's reason, and that the unused nights were checked" className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} />
          </Field></div>}
        </Dialog>
      )}

      {voidLine !== null && (
        <Dialog danger title="Void this charge?" sub={`${charges[voidLine]?.desc}, ${money(charges[voidLine]?.amount ?? 0)}. A reversal goes on the bill and can't be undone. Above ${money(DESK_LIMIT)} a manager approves it first.`} onClose={closeVoid}
          footer={<><PlainButton onClick={closeVoid}>Cancel</PlainButton><PlainButton danger disabled={!voidReason} onClick={() => { if (voidLine !== null) askVoid(voidLine, voidReason); closeVoid(); }}>Void charge</PlainButton></>}>
          <fieldset className="m-0 border-0 p-0"><legend className="mb-2 text-[13px] font-semibold" style={{ color: INK.primary }}>Why</legend>
            <div className="space-y-2">{["Guest complaint", "Incorrectly posted", "Complimentary — VIP service", "Manager override", "Other"].map(r => (
              <label key={r} className="flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-[13px]" style={{ borderColor: voidReason === r ? TONE.danger.line : SURFACE.line, backgroundColor: voidReason === r ? TONE.danger.bg : SURFACE.card, color: INK.primary }}>
                <input type="radio" name="co-void" checked={voidReason === r} onChange={() => setVoidReason(r)} style={{ accentColor: TONE.danger.ink }} />{r}</label>))}</div>
          </fieldset>
        </Dialog>
      )}

      {showDiscount && (
        <Drawer eyebrow={`${g.guest} · room ${g.room}`} title="Give a discount" onClose={closeDiscount}
          footer={<><MainButton full disabled={!discountReason || discountNum <= 0 || discountNum > balance} onClick={() => {
            const amt = discountNum;
            if (amt > DESK_LIMIT) {
              requestApproval({ kind: "Discount", dept: "Front Office", ref: selectedId, title: `${g.guest}, room ${g.room}`, detail: `₦${amt.toLocaleString()} off the bill`,
                reason: discountReason, requestedBy: staffName, apply: approver => addDiscount(selectedId, amt, approver, discountReason) });
              add({ type: "info", title: `Discount of ₦${amt.toLocaleString()} sent for approval`, body: "A manager approves it from their dashboard." });
            } else {
              addDiscount(selectedId, amt, staffName, discountReason);
              add({ type: "success", title: `Discount applied: ₦${amt.toLocaleString()}`, body: discountReason });
            }
            closeDiscount();
          }}>{discountNum > DESK_LIMIT ? "Send for approval" : "Give discount"}</MainButton><PlainButton onClick={closeDiscount}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <Field label="Amount (₦)" htmlFor="co-disc" required error={discountNum > balance ? `It can't be more than the ${money(balance)} still to pay.` : undefined}
              hint={discountNum > DESK_LIMIT ? `Above ${money(DESK_LIMIT)} a manager approves it from their dashboard; the bill changes once they do.` : `Up to ${money(DESK_LIMIT)} is given at the desk.`}>
              <input id="co-disc" type="number" min={0} value={discountAmt} onChange={e => setDiscountAmt(e.target.value)} className={controlClass} style={{ ...controlStyle(discountNum > balance), ...NUM }} /></Field>
            <Field label="Why" htmlFor="co-disc-why" required><textarea id="co-disc-why" rows={2} value={discountReason} onChange={e => setDiscountReason(e.target.value)} placeholder="Guest complaint, loyalty benefit" className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} /></Field>
          </div>
        </Drawer>
      )}

      {showLateCharge && (
        <Drawer eyebrow={`${g.guest} · room ${g.room}`} title="Post a late charge" onClose={closeLate}
          footer={<><MainButton full disabled={!lateChargeDesc || (parseInt(lateChargeAmt) || 0) <= 0} onClick={() => {
            const amt = parseInt(lateChargeAmt) || 0;
            if (!postCharge(selectedId, lateChargeCat, lateChargeDesc, amt, 1, staffName)) { add({ type: "error", title: "That guest is no longer in house." }); return; }
            redrawBill(n => n + 1);
            add({ type: "success", title: "Late charge posted", body: `₦${amt.toLocaleString()} · ${lateChargeDesc}` });
            closeLate();
          }}>Post charge</MainButton><PlainButton onClick={closeLate}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <Field label="Type" htmlFor="co-late-cat"><select id="co-late-cat" value={lateChargeCat} onChange={e => setLateChargeCat(e.target.value)} className={controlClass} style={controlStyle()}>{["Bar", "Restaurant", "Laundry", "Room", "Other"].map(o => <option key={o}>{o}</option>)}</select></Field>
            {amountInput("co-late-desc", "What it is for", lateChargeDesc, setLateChargeDesc, { placeholder: "Minibar, 2 beers", required: true })}
            {amountInput("co-late-amt", "Amount before VAT (₦)", lateChargeAmt, setLateChargeAmt, { type: "number", required: true, mono: true })}
          </div>
        </Drawer>
      )}
    </div>
  );
}

export function InHouseGuests({ add, nav, staffName }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; staffName: string }) {
  const [faultRoom, setFaultRoom] = useState<string | null>(null);
  const [ihSearch, setIhSearch] = useState("");
  const [ihFilter, setIhFilter] = useState("All");
  const [guests, setGuests] = useState(inHouseGuests);
  type InHouseGuest = typeof guests[number];
  type GuestAction = "message" | "charge" | "extend" | "move" | "revoke";
  const [guestAction, setGuestAction] = useState<{ type: GuestAction; guestId: string } | null>(null);
  const [messageChannel, setMessageChannel] = useState("WhatsApp");
  const [messageText, setMessageText] = useState("");
  const [chargeForm, setChargeForm] = useState({ category: "Restaurant", description: "", amount: "" });
  const [extendNights, setExtendNights] = useState("1");
  const [extendReason, setExtendReason] = useState("");
  const [moveRoom, setMoveRoom] = useState("");
  const [moveReason, setMoveReason] = useState("");
  const [revokeReason, setRevokeReason] = useState("");
  const [, redrawKeys] = useState(0);
  const filtered = guests.filter(g => {
    const ms = !ihSearch || g.guest.toLowerCase().includes(ihSearch.toLowerCase()) || g.room.includes(ihSearch);
    const mf = ihFilter === "All" ? true : ihFilter === "VIP" ? g.vip : ihFilter === "Outstanding" ? g.balance > 0 : ihFilter === "DND" ? g.dnd : ihFilter === "Attention" ? g.requests > 0 || g.complaints > 0 : g.nightsLeft === 0;
    return ms && mf;
  });
  const typeColors: Record<string, string> = { Suite: PRIMARY, Deluxe: TEAL, Standard: MUTED };
  const actionGuest = guests.find(g => g.id === guestAction?.guestId);
  const [selId, setSelId] = useState<string | null>(null);
  // The selected guest stays selected while the filter keeps them; otherwise the first guest in the list is shown.
  const selected = filtered.find(g => g.id === selId) ?? filtered[0];
  const addDaysLabel = (label: string, days: number) => {
    const [day, mon] = label.split(" ");
    const months: Record<string, number> = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
    const date = new Date(2026, months[mon] ?? 0, Number(day));
    date.setDate(date.getDate() + days);
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  };
  const openAction = (type: GuestAction, guest: InHouseGuest) => {
    setGuestAction({ type, guestId: guest.id });
    setMessageChannel("WhatsApp"); setMessageText("");
    setChargeForm({ category: "Restaurant", description: "", amount: "" });
    setExtendNights("1"); setExtendReason("");
    setMoveRoom(""); setMoveReason(""); setRevokeReason("");
  };
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-[20px] font-bold leading-7" style={{ fontFamily: display, color: INK.primary, letterSpacing: "-0.01em" }}>In-house guests</h1>
          <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{guests.length} checked in · {guests.filter(g => g.nightsLeft === 0).length} leaving today · ₦{guests.reduce((n, g) => n + Math.max(0, g.balance), 0).toLocaleString("en-NG")} still to pay</p>
        </div>
        <PlainButton onClick={() => add({ type: "success", title: "In-house guest list exported" })} className="inline-flex items-center gap-1.5"><Download size={15} />Export</PlainButton>
      </div>
      {guests.length === 0 ? <EmptyState icon={Users} message="Nobody is checked in. Guests appear here once they check in." cta="Go to Check-In" onCta={() => nav?.("check-in", "Check-In")} /> : (
        <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
          <section aria-label="Guests" className="rounded-2xl border bg-white p-3 lg:sticky lg:top-0" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
            <div className="relative mb-2"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: INK.caption }} /><input value={ihSearch} onChange={e => setIhSearch(e.target.value)} placeholder="Guest name or room" aria-label="Search guests by name or room" className="h-10 w-full rounded-[10px] border pl-9 pr-3 text-[13px] outline-none focus:border-[#2D5BFF]" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.subtle }} /></div>
            <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Show">
              {["All", "VIP", "Outstanding", "Departing", "Attention", "DND"].map(f => <button key={f} onClick={() => setIhFilter(f)} aria-pressed={ihFilter === f} className="h-7 rounded-full px-3 text-[12px] font-semibold" style={ihFilter === f ? { backgroundImage: BRAND_COLOR.gradient, color: "#FFFFFF" } : { backgroundColor: SURFACE.subtle, color: INK.secondary }}>{f}</button>)}
            </div>
            <p className="m-0 mb-1.5 px-1 text-[12px]" style={{ color: INK.caption }}>{filtered.length} of {guests.length}</p>
            {filtered.length === 0 && <p className="m-0 px-1 py-6 text-center text-[13px]" style={{ color: INK.secondary }}>No guests match.</p>}
            <div className="max-h-[calc(100vh-300px)] space-y-1.5 overflow-y-auto pr-0.5" style={{ scrollbarWidth: "thin" }}>
              {filtered.map(g => { const on = g.id === selected?.id; return (
                <button key={g.id} type="button" onClick={() => setSelId(g.id)} aria-current={on ? "true" : undefined}
                  className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-shadow duration-150 motion-reduce:transition-none"
                  style={on ? { backgroundImage: BRAND_COLOR.gradient, color: "#FFFFFF", boxShadow: BRAND_COLOR.shadow } : { border: `1px solid ${SURFACE.line}`, color: INK.primary }}>
                  <span aria-hidden="true" className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-[12px] font-bold" style={on ? { backgroundColor: "rgba(255, 255, 255, 0.25)" } : { backgroundColor: "#EEF2FF", color: "#3730A3" }}>{g.av}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5"><span className="truncate text-[13px] font-semibold">{g.guest}</span>{g.vip && <span className="rounded-full px-1.5 text-[10px] font-bold" style={on ? { backgroundColor: "rgba(255, 255, 255, 0.25)" } : { backgroundColor: STATUS.vip.pill, color: STATUS.vip.ink }}>VIP</span>}</span>
                    <span className="block truncate text-[12px]" style={{ color: on ? "rgba(255, 255, 255, 0.9)" : INK.caption, fontVariantNumeric: "tabular-nums" }}>Rm {g.room} · {g.nightsLeft === 0 ? "Departs today" : `${g.nightsLeft} night${g.nightsLeft === 1 ? "" : "s"} left`}{g.dnd ? " · DND" : ""}</span>
                  </span>
                  {g.balance > 0 && <span className="flex-none text-[12px] font-semibold" style={{ color: on ? "#FFFFFF" : STATUS.vip.ink, fontVariantNumeric: "tabular-nums" }}>₦{g.balance.toLocaleString("en-NG")}</span>}
                </button>); })}
            </div>
          </section>
          {selected ? <GuestStayPanel stayId={selected.id} actions={{
            folio: nav && (() => nav("folio", "Folio", selected.id)),
            checkOut: nav && (() => nav("check-out", "Check-Out", selected.id)),
            profile: nav && (() => nav("guest-profile-detail", selected.guest, selected.id)),
            message: () => openAction("message", selected), charge: () => openAction("charge", selected), extend: () => openAction("extend", selected),
            move: () => openAction("move", selected), fault: () => setFaultRoom(selected.room), revoke: () => openAction("revoke", selected),
          }} /> : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Pick a guest on the left.</p>}
        </div>
      )}
      {guestAction && actionGuest && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: "rgba(13,27,46,0.5)" }} onClick={() => setGuestAction(null)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-2xl w-[calc(100%-2rem)] max-w-lg overflow-hidden" style={{ border: `1.5px solid ${BORDER}` }}>
            <div className="px-6 pt-5 pb-4" style={{ borderBottom: "1px solid #E2E8F0" }}>
              <p className="text-base font-semibold" style={{ color: TEXT, fontFamily: display }}>
                {guestAction.type === "message" ? "Message the guest" : guestAction.type === "charge" ? "Post a charge" : guestAction.type === "extend" ? "Extend the stay" : guestAction.type === "move" ? "Move to another room" : "End room access"}
              </p>
              <p className="text-sm mt-0.5" style={{ color: MUTED }}>{actionGuest.guest} · Room {actionGuest.room} · {actionGuest.id}</p>
            </div>
            <div className="p-6 space-y-4">
              {guestAction.type === "message" && (
                <>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Channel</label>
                    <div className="grid grid-cols-3 gap-2">
                      {["WhatsApp", "SMS", "Guest Portal"].map(channel => <button key={channel} onClick={() => setMessageChannel(channel)} className="py-2.5 rounded-xl text-xs font-bold border" style={{ borderColor: messageChannel === channel ? PRIMARY : BORDER, backgroundColor: messageChannel === channel ? PRIMARY : "white", color: messageChannel === channel ? "white" : MUTED }}>{channel}</button>)}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Message *</label>
                    <textarea value={messageText} onChange={e => setMessageText(e.target.value)} rows={4} placeholder="Type a message for the guest…" aria-label="Type a message for the guest" className="w-full px-4 py-3 rounded-xl text-sm outline-none resize-none" style={{ border: `1.5px solid ${BORDER}` }} />
                  </div>
                </>
              )}

              {guestAction.type === "charge" && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Category</label>
                      <select aria-label="Category" value={chargeForm.category} onChange={e => setChargeForm(form => ({ ...form, category: e.target.value }))} className="w-full px-4 py-3 rounded-xl text-sm outline-none appearance-none" style={{ border: `1.5px solid ${BORDER}`, backgroundColor: "white", color: TEXT }}>
                        {["Restaurant", "Bar", "Laundry", "Minibar", "Telephone", "Other"].map(category => <option key={category}>{category}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Amount (₦) *</label>
                      <input type="number" value={chargeForm.amount} onChange={e => setChargeForm(form => ({ ...form, amount: e.target.value }))} placeholder="0" aria-label="Charge amount (₦)" className="w-full px-4 py-3 rounded-xl text-sm outline-none" style={{ border: `1.5px solid ${BORDER}`, fontFamily: mono }} />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Description *</label>
                    <input value={chargeForm.description} onChange={e => setChargeForm(form => ({ ...form, description: e.target.value }))} placeholder="e.g. Room service order #RS-055" aria-label="e.g. Room service order #RS-055" className="w-full px-4 py-3 rounded-xl text-sm outline-none" style={{ border: `1.5px solid ${BORDER}` }} />
                  </div>
                  {(parseInt(chargeForm.amount) || 0) > 0 && (
                    <div className="flex justify-between p-3 rounded-xl text-sm" style={{ backgroundColor: "#EFF6FF", color: PRIMARY }}>
                      <span>Charge + {vatLabel()}</span>
                      <span className="font-black" style={{ fontFamily: mono }}>₦{withVat((parseInt(chargeForm.amount) || 0)).toLocaleString()}</span>
                    </div>
                  )}
                </>
              )}

              {guestAction.type === "extend" && (
                <>
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold" style={{ backgroundColor: "#F0FDF4", color: "#065F46", border: "1px solid #BBF7D0" }}>
                    <CircleCheck size={14} />Room {actionGuest.room} is available for the selected extension.
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl" style={{ backgroundColor: "#F8FAFC", border: `1px solid ${BORDER}` }}>
                      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: MUTED }}>Current checkout</p>
                      <p className="text-sm font-bold mt-1" style={{ color: TEXT }}>{actionGuest.checkout} · {PROPERTY_PROFILE.checkOutTime}</p>
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Additional nights</label>
                      <select aria-label="Additional nights" value={extendNights} onChange={e => setExtendNights(e.target.value)} className="w-full px-4 py-3 rounded-xl text-sm outline-none appearance-none" style={{ border: `1.5px solid ${BORDER}`, backgroundColor: "white", color: TEXT }}>
                        {["1", "2", "3", "4", "5", "7"].map(nights => <option key={nights} value={nights}>{nights} night{nights === "1" ? "" : "s"}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Reason *</label>
                    <textarea value={extendReason} onChange={e => setExtendReason(e.target.value)} rows={2} placeholder="Guest request, flight change, business extension…" aria-label="Guest request, flight change, business extension" className="w-full px-4 py-3 rounded-xl text-sm outline-none resize-none" style={{ border: `1.5px solid ${BORDER}` }} />
                  </div>
                  <div className="flex justify-between p-3 rounded-xl text-sm" style={{ backgroundColor: "#F8FAFC", border: `1px solid ${BORDER}` }}>
                    <span style={{ color: MUTED }}>New checkout</span>
                    <span className="font-bold" style={{ color: SUCCESS }}>{addDaysLabel(actionGuest.checkout, parseInt(extendNights) || 1)} · {PROPERTY_PROFILE.checkOutTime}</span>
                  </div>
                </>
              )}

              {guestAction.type === "move" && (
                <>
                  <div className="flex items-center gap-3 p-3 rounded-xl" style={{ backgroundColor: "#F8FAFC", border: `1px solid ${BORDER}` }}>
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-black text-white" style={{ backgroundColor: typeColors[actionGuest.type] ?? PRIMARY }}>{actionGuest.room}</div>
                    <div><p className="text-sm font-bold" style={{ color: TEXT }}>Current room</p><p className="text-xs" style={{ color: MUTED }}>{actionGuest.type} · Floor {Math.floor(Number(actionGuest.room) / 100)}</p></div>
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>New Inspected Room *</label>
                    <select aria-label="New inspected room" value={moveRoom} onChange={e => setMoveRoom(e.target.value)} className="w-full px-4 py-3 rounded-xl text-sm outline-none appearance-none" style={{ border: `1.5px solid ${moveRoom ? BORDER : ERROR}`, backgroundColor: "white", color: TEXT }}>
                      <option value="">Choose a ready room</option>
                      {roomsToMoveTo(actionGuest.id).map(r => <option key={r.id} value={r.id}>{r.id} · {r.type}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Move Reason *</label>
                    <textarea value={moveReason} onChange={e => setMoveReason(e.target.value)} rows={2} placeholder="Maintenance issue, guest request, service recovery…" aria-label="Maintenance issue, guest request, service recovery" className="w-full px-4 py-3 rounded-xl text-sm outline-none resize-none" style={{ border: `1.5px solid ${BORDER}` }} />
                  </div>
                  <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl text-xs" style={{ backgroundColor: "#FFFBEB", color: "#92400E", border: "1px solid #FDE68A" }}>
                    <TriangleAlert size={14} className="flex-shrink-0" />Room access will be reissued for the new room and housekeeping will be notified about both rooms.
                  </div>
                </>
              )}

              {guestAction.type === "revoke" && (
                <>
                  <div className="flex items-start gap-3 p-3 rounded-xl" style={{ backgroundColor: "#FEF2F2", color: ERROR }}>
                    <Lock size={18} className="flex-shrink-0" />
                    <div><p className="text-sm font-bold">Stop every key for room {actionGuest.room}</p><p className="text-xs mt-1 leading-relaxed">Every card and the door passcode stop now. Managers and the front desk are told.</p></div>
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: ERROR }}>Reason *</label>
                    <select aria-label="Reason for stopping every key" value={revokeReason} onChange={e => setRevokeReason(e.target.value)} className="w-full px-4 py-3 rounded-xl text-sm outline-none appearance-none" style={{ border: `1.5px solid ${revokeReason ? BORDER : ERROR}`, backgroundColor: "white", color: TEXT }}>
                      <option value="">Select reason</option>
                      {["Guest safety concern", "Lost or stolen credential", "Security incident", "Management instruction", "Room move", "Other"].map(reason => <option key={reason}>{reason}</option>)}
                    </select>
                  </div>
                </>
              )}

              <div className="flex gap-3 pt-1">
                <button onClick={() => setGuestAction(null)} className="flex-1 py-2.5 rounded-xl text-sm font-bold border" style={{ borderColor: BORDER, color: MUTED }}>Cancel</button>
                {guestAction.type === "message" && <button disabled={!messageText.trim()} onClick={() => { add({ type: "success", title: `Message sent via ${messageChannel}`, body: `${actionGuest.guest} · Room ${actionGuest.room}` }); setGuestAction(null); }} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-35" style={{ backgroundColor: PRIMARY }}>Send message</button>}
                {guestAction.type === "charge" && <button disabled={!chargeForm.description.trim() || (parseInt(chargeForm.amount) || 0) <= 0} onClick={() => {
                  const amount = parseInt(chargeForm.amount) || 0, total = withVat(amount);
                  if (!postCharge(actionGuest.id, chargeForm.category, chargeForm.description.trim(), amount, 1, staffName)) { add({ type: "error", title: "That guest is no longer in house." }); return; }
                  setGuests(inHouseGuests());
                  add({ type: "success", title: "Charge posted", body: `${actionGuest.guest} · ${chargeForm.category} · ₦${total.toLocaleString()} incl. VAT` }); setGuestAction(null);
                }} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-35" style={{ backgroundColor: PRIMARY }}>Post charge</button>}
                {guestAction.type === "extend" && <button disabled={!extendReason.trim()} onClick={() => {
                  const why = extendStay(actionGuest.id, parseInt(extendNights) || 1, staffName);
                  if (why) { add({ type: "error", title: why }); return; }
                  setGuests(inHouseGuests());
                  add({ type: "success", title: "Stay extended", body: `${actionGuest.guest}. New check-out ${STAYS.find(x => x.id === actionGuest.id)?.checkout} ${PROPERTY_PROFILE.checkOutTime}; the keys now run to then.` }); setGuestAction(null);
                }} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-35" style={{ backgroundColor: PRIMARY }}>Confirm extension</button>}
                {guestAction.type === "move" && <button disabled={!moveRoom || !moveReason.trim()} onClick={() => {
                  const oldRoom = actionGuest.room, why = moveStay(actionGuest.id, moveRoom, staffName, moveReason);
                  if (why) { add({ type: "error", title: why }); return; }
                  setGuests(inHouseGuests());
                  add({ type: "success", title: `${actionGuest.guest} moved to room ${moveRoom}`, body: `Room ${oldRoom}'s keys stopped and new ones issued. Room ${oldRoom} goes to Housekeeping to clean.` }); setGuestAction(null);
                }} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-35" style={{ backgroundColor: PRIMARY }}>Confirm move</button>}
                {guestAction.type === "revoke" && <button disabled={!revokeReason} onClick={() => {
                  const r = stopAllKeys(actionGuest.id, staffName, revokeReason);
                  if (typeof r === "string") { add({ type: "error", title: r }); return; }
                  add({ type: "warning", title: `Every key for room ${actionGuest.room} stopped`, body: `${r} key${r === 1 ? "" : "s"}. Managers and the front desk have been told.` }); setGuestAction(null); redrawKeys(n => n + 1);
                }} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-35" style={{ backgroundColor: ERROR }}>Stop every key</button>}
              </div>
            </div>
          </div>
        </>
      )}
      {faultRoom && <ReportFaultDialog room={faultRoom} reportedBy={staffName} dept="Front Office" onClose={() => setFaultRoom(null)}
        onReported={rep => { add({ type: "success", title: `${rep.id} sent to Maintenance`, body: "You will be told when they decide." }); setFaultRoom(null); }} />}
    </div>
  );
}

export function GuestProfiles({ add, nav }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void }) {
  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState<string>("All");
  const [showNew, setShowNew] = useState(false);
  const [showMerge, setShowMerge] = useState(false);
  const [newGuest, setNewGuest] = useState({ name: "", phone: "", email: "", nationality: "Nigerian" });
  const [mergeForm, setMergeForm] = useState({ primaryId: "", duplicateId: "", reason: "" });
  const [guests, setGuests] = useState([
    { name: "Adaeze Okonkwo", av: "AO", id: "G-001", phone: "+234 801 111 2222", email: "a.okonkwo@corp.ng", nationality: "Nigerian", stays: 8, lastStay: "24 Jun", lifetimeValue: 520000, vip: true, vipTier: "Gold", tag: "Regular", activeStay: true, balance: 0, blacklist: false, allergy: "Seafood" },
    { name: "Dr. Chukwuemeka Bello", av: "CB", id: "G-002", phone: "+234 803 555 6666", email: "c.bello@example.com", nationality: "Nigerian", stays: 15, lastStay: "24 Jun", lifetimeValue: 2400000, vip: true, vipTier: "Platinum", tag: "VIP", activeStay: true, balance: 0, blacklist: false, allergy: "" },
    { name: "Emmanuel Adeyemi", av: "EA", id: "G-003", phone: "+234 802 333 4444", email: "e.adeyemi@email.com", nationality: "Nigerian", stays: 3, lastStay: "23 Jun", lifetimeValue: 185000, vip: false, vipTier: "", tag: "", activeStay: true, balance: 45000, blacklist: false, allergy: "" },
    { name: "Ibrahim Lawal", av: "IL", id: "G-004", phone: "+234 805 999 0000", email: "i.lawal@corp.ng", nationality: "Nigerian", stays: 5, lastStay: "23 Jun", lifetimeValue: 340000, vip: false, vipTier: "", tag: "Corporate", activeStay: true, balance: 0, blacklist: false, allergy: "Gluten" },
    { name: "Fatima Al-Hassan", av: "FA", id: "G-005", phone: "+234 804 777 8888", email: "f.alhassan@mail.com", nationality: "Nigerian", stays: 1, lastStay: "22 Jun", lifetimeValue: 55000, vip: false, vipTier: "", tag: "", activeStay: false, balance: 0, blacklist: false, allergy: "" },
    { name: "Tunde Bakare", av: "TB", id: "G-006", phone: "+234 809 123 4567", email: "t.bakare@corp.ng", nationality: "Nigerian", stays: 2, lastStay: "20 Jun", lifetimeValue: 92000, vip: false, vipTier: "", tag: "Corporate", activeStay: false, balance: 18500, blacklist: false, allergy: "" },
    { name: "Ngozi Adeyemi", av: "NA", id: "G-007", phone: "+234 807 654 3210", email: "n.adeyemi@email.com", nationality: "Nigerian", stays: 4, lastStay: "18 Jun", lifetimeValue: 210000, vip: false, vipTier: "", tag: "", activeStay: false, balance: 0, blacklist: false, allergy: "" },
    { name: "Chidi Eze", av: "CE", id: "G-008", phone: "+234 806 222 3333", email: "c.eze@example.com", nationality: "Nigerian", stays: 6, lastStay: "15 Jun", lifetimeValue: 480000, vip: true, vipTier: "Gold", tag: "VIP", activeStay: false, balance: 0, blacklist: false, allergy: "" },
    { name: "Amara Nwachukwu", av: "AN", id: "G-009", phone: "+234 811 444 5555", email: "a.nwachukwu@corp.ng", nationality: "Nigerian", stays: 0, lastStay: "—", lifetimeValue: 0, vip: false, vipTier: "", tag: "", activeStay: false, balance: 0, blacklist: true, allergy: "" },
  ].map(g => {
    // In-house status and balance come from the same stays the other Front Office screens use.
    const stay = STAYS.find(x => x.guest === g.name);
    return stay ? { ...g, activeStay: true, balance: balanceOf(stay) } : { ...g, activeStay: false };
  }));
  type G = (typeof guests)[number];
  const filtered = guests.filter(g => {
    const query = search.trim().toLowerCase();
    if (query && ![g.name, g.id, g.phone, g.email, g.nationality].some(value => value.toLowerCase().includes(query))) return false;
    if (filterTab === "VIP") return g.vip;
    if (filterTab === "In house") return g.activeStay;
    if (filterTab === "Balance") return g.balance > 0;
    if (filterTab === "Blacklisted") return g.blacklist;
    return true;
  });
  const createGuest = () => {
    if (!newGuest.name.trim() || (!newGuest.phone.trim() && !newGuest.email.trim())) {
      add({ type: "error", title: "Guest details incomplete", body: "Enter a name and at least a phone number or email address." });
      return;
    }
    const nextNumber = Math.max(0, ...guests.map(g => Number(g.id.replace(/\D/g, "")) || 0)) + 1;
    const guest = {
      name: newGuest.name.trim(), av: "", id: `G-${String(nextNumber).padStart(3, "0")}`,
      phone: newGuest.phone.trim() || "Not provided", email: newGuest.email.trim() || "Not provided",
      nationality: newGuest.nationality.trim() || "Not provided", stays: 0, lastStay: "—",
      lifetimeValue: 0, vip: false, vipTier: "", tag: "", activeStay: false, balance: 0,
      blacklist: false, allergy: "",
    };
    setGuests(list => [guest, ...list]);
    setSearch("");
    setFilterTab("All");
    setNewGuest({ name: "", phone: "", email: "", nationality: "Nigerian" });
    setShowNew(false);
    add({ type: "success", title: "Guest profile created", body: `${guest.name} · ${guest.id}` });
  };
  const mergeGuests = () => {
    const primary = guests.find(g => g.id === mergeForm.primaryId);
    const duplicate = guests.find(g => g.id === mergeForm.duplicateId);
    if (!primary || !duplicate || primary.id === duplicate.id || !mergeForm.reason.trim()) {
      add({ type: "error", title: "Merge details incomplete", body: "Choose two different profiles and record a merge reason." });
      return;
    }
    setGuests(list => list.filter(g => g.id !== duplicate.id).map(g => g.id === primary.id ? {
      ...g,
      stays: g.stays + duplicate.stays,
      lifetimeValue: g.lifetimeValue + duplicate.lifetimeValue,
      balance: g.balance + duplicate.balance,
      activeStay: g.activeStay || duplicate.activeStay,
      vip: g.vip || duplicate.vip,
      blacklist: g.blacklist || duplicate.blacklist,
      allergy: g.allergy || duplicate.allergy,
      tag: g.tag || duplicate.tag,
    } : g));
    setMergeForm({ primaryId: "", duplicateId: "", reason: "" });
    setShowMerge(false);
    add({ type: "success", title: "Duplicate profiles merged", body: `${duplicate.name} was consolidated into ${primary.name}.` });
  };
  const [selId, setSelId] = useState<string | undefined>();
  const selected = filtered.find(g => g.id === selId) ?? filtered[0];
  const TABS = [["All", () => true], ["In house", (g: G) => g.activeStay], ["VIP", (g: G) => g.vip], ["Balance", (g: G) => g.balance > 0], ["Blacklisted", (g: G) => g.blacklist]] as const;
  const money = (n: number) => `₦${n.toLocaleString()}`;
  const merging = { primary: guests.find(g => g.id === mergeForm.primaryId), duplicate: guests.find(g => g.id === mergeForm.duplicateId) };
  return (
    <div>
      <PageHeader title="Guest Profiles" sub="Everyone who has stayed or booked: contacts, stays, spending and anything the desk must know."
        actions={<><PlainButton onClick={() => setShowMerge(true)}><Layers size={15} />Merge duplicates</PlainButton><MainButton onClick={() => setShowNew(true)}><Plus size={15} />New profile</MainButton></>} />
      <DetailLayout label="Guest profiles" items={filtered.map(g => ({ key: g.id, title: g.name, initials: initialsOf(g.name), vip: g.vip,
          sub: `${g.id} · ${g.stays} stay${g.stays === 1 ? "" : "s"}${g.activeStay ? " · In house" : ""}${g.blacklist ? " · Blacklisted" : ""}`,
          right: g.balance > 0 ? <span style={{ color: g.id === selected?.id ? undefined : STATUS.vip.ink }}>{money(g.balance)}</span> : undefined }))}
        selected={selected?.id} onSelect={setSelId} total={guests.length}
        query={search} onQuery={setSearch} placeholder="Name, phone, email or ID"
        chips={TABS.map(([t, f]) => ({ id: t, label: t, count: guests.filter(f).length }))} chip={filterTab} onChip={setFilterTab}
        empty={search ? `No profile matches "${search}".` : "No profiles in this group."} backLabel="All profiles">
        {selected && <>
          <DetailCard label="Guest">
            <div className="flex flex-wrap items-center gap-4">
              <Initials text={initialsOf(selected.name)} size={52} />
              <div className="min-w-0 flex-1">
                <p className="m-0 flex flex-wrap items-center gap-2 text-[20px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{selected.name}
                  {selected.vipTier && <StatusPill status={selected.vipTier === "Platinum" ? "inspect" : "vip"} label={selected.vipTier} />}
                  {selected.activeStay && <StatusPill status="checkedIn" label="In house" />}
                  {selected.blacklist && <StatusPill status="outOfOrder" label="Blacklisted" />}</p>
                <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.secondary }}>{selected.id}{selected.tag ? ` · ${selected.tag}` : ""} · {selected.nationality}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <PlainButton onClick={() => nav?.("guest-profile-detail", selected.name, selected.id)}><User size={15} />Full profile</PlainButton>
                <PlainButton disabled={selected.blacklist} title={selected.blacklist ? "Blacklisted guests can't be booked" : undefined} onClick={() => nav?.("new-reservation", "New Reservation", selected.name)}><CalendarPlus size={15} />Reserve</PlainButton>
              </div>
            </div>
            <HeldItemsStrip guest={{ guest: selected.name }} />
            <dl className="m-0 mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([["Stays", String(selected.stays)], ["Last stay", selected.lastStay === "—" ? "Never" : selected.lastStay], ["Spent with us", money(selected.lifetimeValue)], ["Balance to pay", money(selected.balance)]] as const).map(([k, v]) => (
                <div key={k} className="rounded-xl px-4 py-3" style={{ backgroundColor: SURFACE.subtle }}>
                  <dt className="text-[12px] font-semibold" style={{ color: INK.secondary }}>{k}</dt>
                  <dd className="m-0 mt-0.5 text-[18px] font-bold" style={{ color: k === "Balance to pay" && selected.balance > 0 ? TONE.danger.ink : INK.primary, fontFamily: display, ...NUM }}>{v}</dd>
                </div>))}
            </dl>
          </DetailCard>
          <div className="grid gap-5 xl:grid-cols-2">
            <DetailCard title="Contact" icon={<Phone size={16} />}>
              <Facts rows={[["Phone", selected.phone], ["Email", <span key="e" className="break-all">{selected.email}</span>], ["Nationality", selected.nationality]]} />
            </DetailCard>
            <DetailCard title="The desk should know" icon={<TriangleAlert size={16} />}>
              {!selected.allergy && !selected.blacklist && selected.balance <= 0 && !selected.vip
                ? <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Nothing to flag for this guest.</p>
                : <ul className="m-0 list-none space-y-2 p-0 text-[13px]">
                  {selected.blacklist && <li className="rounded-xl px-4 py-3" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>Blacklisted. Do not book without a manager.</li>}
                  {selected.allergy && <li className="rounded-xl px-4 py-3" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>Allergic to {selected.allergy.toLowerCase()}. Tell the kitchen and room service.</li>}
                  {selected.balance > 0 && <li className="rounded-xl px-4 py-3" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>{money(selected.balance)} still to pay.</li>}
                  {selected.vip && <li className="rounded-xl px-4 py-3" style={{ backgroundColor: STATUS.vip.pill, color: STATUS.vip.ink }}>{selected.vipTier || "VIP"} guest. Greet by name and offer an upgrade when one is free.</li>}
                </ul>}
            </DetailCard>
          </div>
        </>}
      </DetailLayout>

      {showNew && (
        <Drawer eyebrow="Guest profiles" title="New profile" onClose={() => setShowNew(false)}
          footer={<><MainButton full onClick={createGuest} disabled={!newGuest.name.trim() || (!newGuest.phone.trim() && !newGuest.email.trim())}>Create profile</MainButton><PlainButton onClick={() => setShowNew(false)}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <Field label="Full name" htmlFor="gp-name" required><input id="gp-name" value={newGuest.name} onChange={e => setNewGuest(p => ({ ...p, name: e.target.value }))} placeholder="Amina Yusuf" className={controlClass} style={controlStyle()} /></Field>
            <Field label="Phone" htmlFor="gp-phone" hint="A phone number or an email is needed, so the same guest isn't added twice."><input id="gp-phone" value={newGuest.phone} onChange={e => setNewGuest(p => ({ ...p, phone: e.target.value }))} placeholder="+234" className={controlClass} style={controlStyle()} /></Field>
            <Field label="Email" htmlFor="gp-email"><input id="gp-email" type="email" value={newGuest.email} onChange={e => setNewGuest(p => ({ ...p, email: e.target.value }))} placeholder="guest@example.com" className={controlClass} style={controlStyle()} /></Field>
            <Field label="Nationality" htmlFor="gp-nat"><input id="gp-nat" value={newGuest.nationality} onChange={e => setNewGuest(p => ({ ...p, nationality: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
          </div>
        </Drawer>
      )}
      {showMerge && (
        <Drawer eyebrow="Guest profiles" title="Merge duplicate profiles" onClose={() => setShowMerge(false)}
          footer={<><PlainButton danger full disabled={!merging.primary || !merging.duplicate || !mergeForm.reason.trim()} onClick={mergeGuests}>Merge into {merging.primary?.name ?? "the kept profile"}</PlainButton><PlainButton onClick={() => setShowMerge(false)}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <p className="m-0 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>The duplicate's stays, balance, flags and spending move to the kept profile, and the duplicate is removed. This can't be undone.</p>
            {([["Keep this profile", "primaryId"], ["Remove this duplicate", "duplicateId"]] as const).map(([label, key]) => (
              <Field key={key} label={label} htmlFor={`gp-${key}`} required>
                <select id={`gp-${key}`} value={mergeForm[key]} onChange={e => setMergeForm(p => ({ ...p, [key]: e.target.value }))} className={controlClass} style={controlStyle()}>
                  <option value="">Choose a profile</option>
                  {guests.filter(g => key === "primaryId" ? g.id !== mergeForm.duplicateId : g.id !== mergeForm.primaryId).map(g => <option key={g.id} value={g.id}>{g.name} · {g.id} · {g.phone}</option>)}
                </select>
              </Field>))}
            <Field label="How you checked they are the same person" htmlFor="gp-reason" required><textarea id="gp-reason" rows={3} value={mergeForm.reason} onChange={e => setMergeForm(p => ({ ...p, reason: e.target.value }))} className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} /></Field>
          </div>
        </Drawer>
      )}
    </div>
  );
}

export function FolioScreen({ add, nav, stayId, staffName }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; stayId?: string; staffName: string }) {
  useApprovalsLive();
  // Any in-house guest's bill, read from and written to mock/frontOffice. Opens on the guest it was opened for.
  const [id, setId] = useState(STAYS.some(s => s.id === stayId) ? stayId! : STAYS[0]?.id ?? "");
  const [, redraw] = useState(0);
  const stay = STAYS.find(s => s.id === id);
  const [search, setSearch] = useState("");
  const [listFilter, setListFilter] = useState<"All" | "To pay" | "Leaving today">("All");
  const [catFilter, setCatFilter] = useState("All");
  const [panel, setPanel] = useState<"charge" | "payment" | null>(null);
  const [charge, setCharge] = useState({ cat: "Restaurant", desc: "", qty: "1", amount: "" });
  const [payAmt, setPayAmt] = useState("");
  const [payMethod, setPayMethod] = useState("Cash");
  const [voidId, setVoidId] = useState<number | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const lines = (CHARGES[id] ?? []).map((c, i) => ({ ...c, id: i })).filter(l => !l.movedTo);
  const PAYMENTS = paymentsFor(id).map((p, i) => ({ date: p.at, desc: p.ref ?? "Payment", method: p.method, amount: p.amount, by: p.by, id: `P${i}` }));
  const roomLine = lines.find(l => l.cat === "Room" && !l.reversed);
  const cats = ["All", ...Array.from(new Set(lines.map(l => l.cat)))];
  const visibleLines = catFilter === "All" ? lines : lines.filter(l => l.cat === catFilter);
  const chargesTotal = lines.filter(l => !l.reversed).reduce((s, l) => s + l.amount, 0);
  const taxTotal = lines.filter(l => !l.reversed).reduce((s, l) => s + l.tax, 0);
  const grand = chargesTotal + taxTotal;
  const paidTotal = PAYMENTS.reduce((s, p) => s + p.amount, 0);
  const balance = grand - paidTotal;
  // Payments less the charges so far, line by line from the top: below zero is what the guest owes. A reversed line has none.
  let running = paidTotal;
  const after = new Map(visibleLines.map(l => { running += l.reversed ? l.amount + l.tax : -(l.amount + l.tax); return [l.id, l.reversed ? null : running]; }));
  const leaving = leavesToday;
  const LIST: [typeof listFilter, (s: (typeof STAYS)[number]) => boolean][] = [["All", () => true], ["To pay", s => balanceOf(s) > 0], ["Leaving today", leaving]];
  const shown = STAYS.filter(s => (LIST.find(([f]) => f === listFilter)?.[1] ?? (() => true))(s)
    && (!search || [s.guest, s.room, s.folio].some(v => v.toLowerCase().includes(search.toLowerCase()))));
  const qtyN = parseInt(charge.qty) || 1, amtN = parseInt(charge.amount) || 0;
  const submitCharge = () => {
    if (!charge.desc || !charge.amount) { add({ type: "warning", title: "Fill in description and amount" }); return; }
    if (!postCharge(id, charge.cat, charge.desc, amtN, qtyN, staffName)) { add({ type: "error", title: "That guest is no longer in house." }); return; }
    redraw(n => n + 1);
    setPanel(null); setCharge({ cat: "Restaurant", desc: "", qty: "1", amount: "" });
    add({ type: "success", title: "Charge posted", body: `${charge.cat} · ₦${(amtN * qtyN).toLocaleString()}` });
  };
  const submitPayment = () => {
    const amt = parseInt(payAmt || "0");
    if (!takePayment(id, amt, payMethod, staffName)) { add({ type: "error", title: "Enter an amount above zero." }); return; }
    setPanel(null); setPayAmt(""); redraw(n => n + 1);
    add({ type: "success", title: "Payment posted", body: `₦${amt.toLocaleString()} ${payMethod}` });
  };
  const voiding = voidId !== null ? lines.find(l => l.id === voidId) : undefined;
  const money = (n: number) => `₦${n.toLocaleString()}`;

  if (STAYS.length === 0) return (
    <div>
      <PageHeader title="Folio Management" sub="Every in-house guest's bill." />
      <EmptyState icon={Receipt} message="No open bills. A bill opens when a guest checks in." cta="Go to Check-In" onCta={() => nav?.("check-in", "Check-In")} />
    </div>
  );
  return (
    <div>
      <PageHeader title="Folio Management" sub={`Every in-house guest's bill. A posted charge is never edited: a wrong one is reversed and stays on the bill.`} />
      <DetailLayout label="Bills" items={shown.map(s => ({ key: s.id, title: s.guest, initials: s.av, vip: s.vip, sub: `Rm ${s.room} · ${s.folio}${leaving(s) ? " · Leaves today" : ""}`,
          right: balanceOf(s) > 0 ? <span style={{ color: s.id === id ? undefined : STATUS.vip.ink }}>{money(balanceOf(s))}</span> : undefined }))}
        selected={stay?.id} onSelect={k => { setId(k); setCatFilter("All"); }} total={STAYS.length}
        query={search} onQuery={setSearch} placeholder="Guest, room or folio"
        chips={LIST.map(([f, fn]) => ({ id: f, label: f, count: STAYS.filter(fn).length }))} chip={listFilter} onChip={setListFilter}
        empty="No bills match." backLabel="All bills">
        {stay && <>
          <DetailCard label="Guest">
            <div className="flex flex-wrap items-center gap-4">
              <Initials text={stay.av} size={52} />
              <div className="min-w-0 flex-1">
                <p className="m-0 flex flex-wrap items-center gap-2 text-[20px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{stay.guest}{stay.vip && <StatusPill status="vip" label="VIP" />}{leaving(stay) && <StatusPill status="dirty" label="Leaves today" />}</p>
                <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.secondary, ...NUM }}>Folio {stay.folio} · Room {stay.room}, {stay.type} · {stay.checkin} to {stay.checkout}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <PlainButton onClick={() => setPanel("payment")}><Banknote size={15} />Take payment</PlainButton>
                <MainButton onClick={() => setPanel("charge")}><Plus size={15} />Post charge</MainButton>
              </div>
            </div>
            <dl className="m-0 mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([["Charges with VAT", money(grand), INK.primary], ["Paid", money(paidTotal), STATUS.ready.ink], ["Balance to pay", money(Math.max(0, balance)), balance > 0 ? TONE.danger.ink : STATUS.ready.ink], ["Nightly rate", money(roomLine?.unit ?? 0), INK.primary]] as const).map(([k, v, c]) => (
                <div key={k} className="rounded-xl px-4 py-3" style={{ backgroundColor: SURFACE.subtle }}>
                  <dt className="text-[12px] font-semibold" style={{ color: INK.secondary }}>{k}</dt>
                  <dd className="m-0 mt-0.5 text-[18px] font-bold" style={{ color: c, fontFamily: display, ...NUM }}>{v}</dd>
                </div>))}
            </dl>
          </DetailCard>
          <BillApprovals stayId={id} />
          <DetailCard title="Charges" icon={<Receipt size={16} />} actions={nav && <PlainButton onClick={() => nav("check-out", "Check-Out", id)}><LogOut size={15} />Check out</PlainButton>}>
            <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Charge type">
              {cats.map(c => <button key={c} type="button" onClick={() => setCatFilter(c)} aria-pressed={catFilter === c} className="h-8 rounded-full border px-3 text-[12px] font-semibold" style={catFilter === c ? CHIP.on : CHIP.off}>{c}</button>)}
            </div>
            <DataTable rows={visibleLines} rowKey={l => String(l.id)} rowLabel={l => `${l.desc}, ${money(l.amount + l.tax)}`}
              empty={{ title: "No charges of this type", body: "Charges posted from the desk, the restaurant, the bar or laundry appear here." }}
              columns={[
                { label: "Charge", cell: l => <span className="block min-w-0">
                  <span className="flex flex-wrap items-center gap-1.5"><span className={l.reversed ? "line-through" : ""} style={{ color: l.reversed ? INK.caption : INK.primary }}>{l.desc}</span>{l.reversed && <StatusPill status="vip" label="Reversed" />}</span>
                  <span className="block text-[12px]" style={{ color: INK.caption }}>{l.cat} · {l.date} · {l.by}</span>
                  {!l.reversed && originOfCharge(l) && <span className="mt-1 block"><HandshakeChip origin={originOfCharge(l)!} /></span>}
                  {approvalFor("Void", `${id}/${l.id}`) && <span className="mt-1 block"><ApprovalPill approval={approvalFor("Void", `${id}/${l.id}`)!} compact /></span>}
                </span> },
                { label: "Qty", align: "right", cell: l => l.qty },
                { label: "Amount", align: "right", cell: l => <span style={{ color: l.reversed ? INK.caption : INK.primary }}>{money(l.amount)}</span> },
                { label: "VAT", align: "right", cell: l => <span style={{ color: INK.caption }}>{money(l.tax)}</span> },
                { label: "Owing after", align: "right", phoneHide: true, cell: l => { const r = after.get(l.id); return r == null ? "–" : r < 0 ? <span style={{ color: TONE.danger.ink }}>{money(-r)}</span> : <span style={{ color: STATUS.ready.ink }}>{r ? `${money(r)} in credit` : "Nothing"}</span>; } },
                { label: "", width: "104px", cell: l => !l.reversed ? <PlainButton danger onClick={() => setVoidId(l.id)}>Reverse</PlainButton> : null },
              ]} />
          </DetailCard>
          <DetailCard title="Payments" icon={<Banknote size={16} />}>
            {PAYMENTS.length === 0 ? <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>No payments yet. Take a deposit or a payment with Take payment.</p> :
              <ul className="m-0 list-none p-0">{PAYMENTS.map(p => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b py-2.5 text-[13px] last:border-b-0" style={{ borderColor: SURFACE.line }}>
                  <span className="min-w-0 flex-1" style={{ color: INK.primary }}>{p.desc} · {p.method}<span className="block text-[12px]" style={{ color: INK.caption }}>{p.date} · {p.by}</span></span>
                  <b style={{ color: STATUS.ready.ink, ...NUM }}>−{money(p.amount)}</b>
                </li>))}</ul>}
            <dl className="m-0 mt-4 ml-auto max-w-[300px] space-y-1.5 border-t pt-4 text-[13px]" style={{ borderColor: SURFACE.line }}>
              {[["Charges", money(chargesTotal)], [vatLabel(), money(taxTotal)], ["Total", money(grand)], ["Paid", `−${money(paidTotal)}`]].map(([k, v]) => (
                <div key={k} className="flex justify-between"><dt style={{ color: INK.secondary }}>{k}</dt><dd className="m-0" style={{ color: INK.primary, ...NUM }}>{v}</dd></div>))}
              <div className="flex justify-between border-t pt-2 text-[15px] font-bold" style={{ borderColor: SURFACE.line, color: balance > 0 ? TONE.danger.ink : STATUS.ready.ink }}>
                <dt>Balance to pay</dt><dd className="m-0" style={NUM}>{money(Math.max(0, balance))}</dd></div>
            </dl>
          </DetailCard>
        </>}
      </DetailLayout>

      {panel === "charge" && stay && (
        <Drawer eyebrow={`${stay.guest} · room ${stay.room}`} title="Post a charge" onClose={() => setPanel(null)}
          footer={<><MainButton full disabled={!charge.desc.trim() || amtN <= 0} onClick={submitCharge}>Post charge</MainButton><PlainButton onClick={() => setPanel(null)}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Type" htmlFor="fo-cat"><select id="fo-cat" value={charge.cat} onChange={e => setCharge(p => ({ ...p, cat: e.target.value }))} className={controlClass} style={controlStyle()}>{["Room", "Restaurant", "Bar", "Laundry", "Minibar", "Telephone", "Other"].map(c => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Quantity" htmlFor="fo-qty"><input id="fo-qty" type="number" min="1" value={charge.qty} onChange={e => setCharge(p => ({ ...p, qty: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
            </div>
            <Field label="What it is for" htmlFor="fo-desc" required><input id="fo-desc" value={charge.desc} onChange={e => setCharge(p => ({ ...p, desc: e.target.value }))} placeholder="Room service RS-055" className={controlClass} style={controlStyle()} /></Field>
            <Field label="Price each, before VAT (₦)" htmlFor="fo-amt" required><input id="fo-amt" type="number" min="0" value={charge.amount} onChange={e => setCharge(p => ({ ...p, amount: e.target.value }))} className={controlClass} style={{ ...controlStyle(), ...NUM }} /></Field>
            {amtN > 0 && <div className="flex justify-between rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.info.bg, color: TONE.info.ink }}><span>{money(amtN * qtyN)} + VAT {money(vatOf(amtN * qtyN))}</span><b style={NUM}>{money(withVat(amtN * qtyN))}</b></div>}
          </div>
        </Drawer>
      )}
      {panel === "payment" && stay && (
        <Drawer eyebrow={`${stay.guest} · room ${stay.room}`} title="Take a payment" onClose={() => setPanel(null)}
          footer={<><MainButton full disabled={!(parseInt(payAmt) > 0)} onClick={submitPayment}>Take payment</MainButton><PlainButton onClick={() => setPanel(null)}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <Field label="Amount (₦)" htmlFor="fo-pay" required hint={`Balance to pay: ${money(Math.max(0, balance))}`}><input id="fo-pay" type="number" min="0" value={payAmt} onChange={e => setPayAmt(e.target.value)} placeholder={String(Math.max(0, balance))} className={controlClass} style={{ ...controlStyle(), ...NUM }} /></Field>
            <Field label="Paid by" htmlFor="fo-method"><select id="fo-method" value={payMethod} onChange={e => setPayMethod(e.target.value)} className={controlClass} style={controlStyle()}>{["Cash", "POS / Card", "Bank Transfer", "Corporate Account"].map(m => <option key={m}>{m}</option>)}</select></Field>
          </div>
        </Drawer>
      )}
      {voiding && (
        <Dialog danger title="Reverse this charge?" sub={`${voiding.desc}, ${money(voiding.amount + voiding.tax)}. The line stays on the bill, marked reversed. Above ${money(DESK_LIMIT)} a manager approves it first.`}
          onClose={() => { setVoidId(null); setVoidReason(""); }}
          footer={<><PlainButton onClick={() => { setVoidId(null); setVoidReason(""); }}>Cancel</PlainButton>
            <PlainButton danger disabled={!voidReason} onClick={() => { const c = CHARGES[id]?.[voidId!], r = voidOrAsk(id, voidId!, staffName, voidReason); add(r === "Voided" ? { type: "success", title: "Charge reversed", body: `${c?.desc}. ${voidReason}` } : r === "Asked" ? { type: "info", title: "Reversal sent for approval", body: `${c?.desc}. Above ₦${DESK_LIMIT.toLocaleString()}, a manager approves it from their dashboard.` } : { type: "error", title: r }); redraw(n => n + 1); setVoidId(null); setVoidReason(""); }}>Reverse charge</PlainButton></>}>
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2 text-[13px] font-semibold" style={{ color: INK.primary }}>Why</legend>
            <div className="space-y-2">{["Guest complaint / dispute", "Incorrectly posted", "Complimentary by manager", "Other"].map(r => (
              <label key={r} className="flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-[13px]" style={{ borderColor: voidReason === r ? TONE.danger.line : SURFACE.line, backgroundColor: voidReason === r ? TONE.danger.bg : SURFACE.card, color: INK.primary }}>
                <input type="radio" name="fo-void" checked={voidReason === r} onChange={() => setVoidReason(r)} style={{ accentColor: TONE.danger.ink }} />{r}</label>))}</div>
          </fieldset>
        </Dialog>
      )}
    </div>
  );
}

/** Money requests about this bill and where each stands, so the desk sees the answer without asking the manager. */
function BillApprovals({ stayId }: { stayId: string }) {
  useApprovalsLive();
  const list = approvalsForStay(stayId);
  if (!list.length) return null;
  return (
    <DetailCard label="Approvals on this bill">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-semibold" style={{ color: INK.secondary }}>Approvals</span>
        {list.map(a => <ApprovalPill key={a.id} approval={a} />)}
      </div>
    </DetailCard>
  );
}

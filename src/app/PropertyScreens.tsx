// All screen components and shared UI primitives.
// Imported by App.tsx — no circular dependencies.
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  LayoutDashboard, CalendarDays, KeyRound, BedDouble, Wrench,
  UtensilsCrossed, MessageSquare, DollarSign, Package, Users,
  Building2, BarChart3, Settings, ChevronLeft, ChevronRight,
  Bell, LogOut, User, ChevronDown, ChevronUp, TrendingUp, TrendingDown,
  AlertTriangle, CheckCircle2, WifiOff, Plus, Search, Filter,
  MoreHorizontal, ArrowRight, Home, Layers, X, Lock, Globe,
  ClipboardList, CalendarCheck, Star, AlertCircle, Clock,
  RefreshCw, Hash, FileText, CreditCard, Truck, Phone,
  Edit3, Eye, Trash2, Download, Send, Menu as MenuIcon,
  HelpCircle, Shield, Server, Cpu, Activity, Wifi,
  MinusCircle, PlusCircle, ShoppingCart, MapPin, Mail,
  UserCheck, BookOpen, Inbox, Zap,
  ArrowDownToLine, ArrowUpFromLine, XCircle, Camera, Copy, CloudLightning,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import {
  type Role, type Toast, type ToastType, type AddToast, fmtN, BUSINESS_DATE, fmtDate, uid, actC, actBg,
  display, mono, PRIMARY, TEAL, ORANGE, SUCCESS, WARNING, ERROR, BORDER, TEXT, MUTED, SUBTLE,
  hkC, woC, priC, tblC, stC, roomStC, resStC,
  occData, revCat, deptKPIs, recentAct, ROOMS, STAFF, BRANCHES, FOLIO_CHARGES, MENU_ITEMS, MENU_CATS, TABLE_LAYOUT, STOCK,
  ACCESS_CREDS, KEY_LOG, ACTIVE_PINS, LOST_FOUND, DND_ROOMS,
  INVOICES_DATA, AP_DATA, DEPT_PERMS, ATTEND_DATA, SYNC_BRANCHES, KDS_ORDERS, REV_DATA,
  USERS_DATA, SUPPLIERS_DATA, PRODUCTS_DATA, STOCK_TXN, PO_DATA, DEVICES,
  INV_CONS, STAFF_RPT, RATE_PLANS, WAITLIST_DATA, ROOM_SERVICE_ORDERS,
  DINING_RES, PAYROLL_DATA, GUEST_ANALYTICS_DATA, NATIONALITY_DATA, ORANGE_INK, TEAL_INK, WARNING_INK, propertyLabel } from "./constants";
import { BRAND_COLOR, CARD_SHADOW, CATEGORY, CHIP, INK, MAIN_FILL, STATUS, SURFACE, TONE } from "./tokens";
import { DataTable, Drawer, Facts, FilterBar, FormCard, FormFooter, MainButton, PlainButton } from "./suite/layouts";
import { NUM, StatusPill } from "./suite/glass";
import { Dialog, Field, controlClass, controlStyle } from "./ui";

// ─── UI Primitives ──────────────────────────────────────────────────────────
// ─── PREMIUM UI PRIMITIVES ────────────────────────────────────────────────────

import { Badge, EmptyState, ToastC, LiveClock, StatCard, PageHeader, BtnP, BtnO, Inp, Sel } from "./UIKit";
import { Av } from "./AdminScreens";
import { DateInput, TextOrDate } from "./DateInput";
import { roomPrice, roomTypeNames } from "./mock/property";
import { hkRooms } from "./mock/housekeeping";
import { reservations } from "./mock/frontOffice";
import { walkIn } from "./mock/hotel";
import { requestApproval } from "./mock/approvals";
import { setRoomRate } from "./mock/frontOffice";
export function WalkInReg({ add, nav, staffName }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; staffName: string }) {
  const [step, setStep] = useState(1);
  const [selRoom, setSelRoom] = useState<{ id: string; type: string; rate: number } | null>(null);
  const [rateOverride, setRateOverride] = useState("");
  const [showOverride, setShowOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [roomType, setRoomType] = useState("All");
  const [tried, setTried] = useState(false); // errors show under their fields after the first try, not while typing
  const initialForm = {
    firstName: "", lastName: "", phone: "", email: "", nationality: "Nigerian", address: "",
    idType: "International Passport", idNumber: "", checkin: "2026-06-24", checkout: "2026-06-25",
    adults: "1", children: "0", deposit: "", paymentMethod: "Cash", paymentRef: "", specialRequests: "",
  };
  const [form, setForm] = useState(initialForm);
  const updateForm = (key: keyof typeof initialForm, value: string) => setForm(previous => ({ ...previous, [key]: value }));
  // Free rooms that Housekeeping has cleaned or inspected, priced from the property's room types.
  const AVAIL_ROOMS = hkRooms().filter(r => r.guestState === "Vacant" && (r.hkSt === "Clean" || r.hkSt === "Inspected") && !r.note.startsWith("Out of order"))
    .map(r => ({ id: r.id, type: r.type, floor: r.floor, rate: roomPrice(r.type), hkSt: r.hkSt }));
  const requestedRate = parseInt(rateOverride.replace(/,/g, ""), 10) || 0;
  // The guest checks in at the standard rate; an override changes the bill only once it is approved.
  const effectiveRate = selRoom?.rate;
  const asksOverride = showOverride && requestedRate > 0 && requestedRate !== selRoom?.rate;
  const nights = form.checkin && form.checkout ? Math.max(0, Math.round((new Date(form.checkout).getTime() - new Date(form.checkin).getTime()) / 86400000)) : 0;
  const subtotal = (effectiveRate ?? 0) * nights;
  const vat = Math.round(subtotal * 0.075);
  const total = subtotal + vat;
  const deposit = form.deposit ? parseInt(form.deposit.replace(/,/g, ""), 10) || 0 : subtotal;
  const guestName = `${form.firstName.trim()} ${form.lastName.trim()}`.trim();
  // The same checks registerWalkIn makes, in words under the field each belongs to.
  const errors: Partial<Record<"room" | "firstName" | "lastName" | "contact" | "idNumber" | "dates" | "adults" | "deposit" | "paymentRef" | "reason", string>> = {
    ...(!selRoom && { room: "Choose a room." }),
    ...(!form.firstName.trim() && { firstName: "Enter the first name." }),
    ...(!form.lastName.trim() && { lastName: "Enter the last name." }),
    ...(!form.phone.trim() && !form.email.trim() && { contact: "Give a phone number or an email." }),
    ...(!form.idNumber.trim() && { idNumber: "Record the ID number before check-in." }),
    ...(nights < 1 && { dates: "Check-out must be after check-in." }),
    ...((parseInt(form.adults, 10) || 0) < 1 && { adults: "At least one adult." }),
    ...((deposit < 0 || deposit > total) && { deposit: "The deposit can't be more than the stay costs." }),
    ...(form.paymentMethod !== "Cash" && deposit > 0 && !form.paymentRef.trim() && { paymentRef: `Enter the ${form.paymentMethod} reference.` }),
    ...(asksOverride && !overrideReason.trim() && { reason: "Say why. The approver sees this." }),
  };
  const err = (k: keyof typeof errors) => (tried ? errors[k] : undefined);
  const registerWalkIn = () => {
    setTried(true);
    if (!selRoom) { add({ type: "error", title: "Select a room first" }); return; }
    if (!form.firstName.trim() || !form.lastName.trim() || (!form.phone.trim() && !form.email.trim())) { add({ type: "error", title: "Guest details incomplete", body: "Enter first and last name plus a phone number or email." }); return; }
    if (!form.idNumber.trim()) { add({ type: "error", title: "Identification required", body: "Record the guest’s ID number before check-in." }); return; }
    if (nights < 1) { add({ type: "error", title: "Invalid stay dates", body: "Check-out must be after check-in." }); return; }
    if ((parseInt(form.adults, 10) || 0) < 1 || (parseInt(form.children, 10) || 0) < 0) { add({ type: "error", title: "Invalid guest count", body: "At least one adult is required." }); return; }
    if (deposit < 0 || deposit > total) { add({ type: "error", title: "Invalid deposit", body: "Deposit cannot exceed the stay total." }); return; }
    if (form.paymentMethod !== "Cash" && deposit > 0 && !form.paymentRef.trim()) { add({ type: "error", title: "Payment reference required", body: `Enter the ${form.paymentMethod} transaction reference.` }); return; }
    if (asksOverride && !overrideReason.trim()) { add({ type: "error", title: "Say why the rate should change", body: "The approver sees this reason." }); return; }
    const stay = walkIn({ guest: guestName, room: selRoom.id, type: selRoom.type, nights, rate: effectiveRate ?? selRoom.rate, source: "Walk-in", balance: total - deposit }, deposit, staffName);
    if (!stay) { add({ type: "error", title: `Room ${selRoom.id} is not free for those nights`, body: "Choose another room or fewer nights." }); return; }
    const id = stay.id;
    if (asksOverride) requestApproval({ kind: "Rate override", dept: "Front Office", ref: id, title: `${guestName}, room ${selRoom.id}`,
      detail: `₦${selRoom.rate.toLocaleString()} → ₦${requestedRate.toLocaleString()} a night for ${nights} night${nights === 1 ? "" : "s"}`,
      reason: overrideReason.trim(), requestedBy: staffName, apply: () => setRoomRate(id, requestedRate) });
    setBookingId(id);
    setStep(2);
    add({ type: "success", title: "Walk-in registered and checked in", body: `${id} · ${guestName} · Room ${selRoom.id}${asksOverride ? ". The new rate is waiting for approval." : ""}` });
  };
  const reset = () => { setStep(1); setSelRoom(null); setRateOverride(""); setShowOverride(false); setOverrideReason(""); setBookingId(""); setForm(initialForm); setTried(false); };
  const money = (n: number) => `₦${n.toLocaleString()}`;
  const input = (key: keyof typeof initialForm, e?: string, p: { type?: string; placeholder?: string } = {}) =>
    <TextOrDate id={`wi-${key}`} type={p.type ?? "text"} value={form[key]} onChange={ev => updateForm(key, ev.target.value)} placeholder={p.placeholder} aria-invalid={!!e || undefined} className={controlClass} style={controlStyle(!!e)} />;
  const select = (key: keyof typeof initialForm, options: string[]) =>
    <select id={`wi-${key}`} value={form[key]} onChange={e => updateForm(key, e.target.value)} className={controlClass} style={controlStyle()}>{options.map(o => <option key={o}>{o}</option>)}</select>;
  const summaryRows: [string, React.ReactNode][] = [
    ["Guest", guestName || "Not entered"], ["Room", selRoom ? `${selRoom.id} · ${selRoom.type}` : "Not chosen"],
    ["Check-in", form.checkin ? fmtDate(form.checkin) : "Not chosen"], ["Check-out", form.checkout ? fmtDate(form.checkout) : "Not chosen"],
    ["Guests", `${form.adults || "0"} adult${form.adults === "1" ? "" : "s"}, ${form.children || "0"} children`],
    ["Rate a night", selRoom ? money(selRoom.rate) : "–"], [`Room, ${nights} night${nights === 1 ? "" : "s"}`, money(subtotal)], ["VAT 7.5%", money(vat)],
    ["Total", <b key="t" style={NUM}>{money(total)}</b>], ["Deposit now", money(deposit)],
  ];

  if (step === 2) return (
    <div>
      <PageHeader title="Walk-In Registration" sub="A guest with no booking: a clean room and check-in in one go." />
      <section aria-label="Checked in" className="mx-auto max-w-[560px] rounded-2xl border bg-white p-6 sm:p-8" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
        <span className="flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }}><CheckCircle2 size={26} /></span>
        <h2 className="m-0 mt-4 text-[20px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{guestName} is checked in</h2>
        <p className="m-0 mt-1 text-[13px]" style={{ color: INK.secondary }}>The bill is open and the room shows occupied on every board.</p>
        <div className="mt-5"><Facts rows={[["Booking", bookingId], ["Room", `${selRoom?.id ?? "–"}, ${selRoom?.type ?? ""}`], ["Nights", String(nights)], ["Deposit", `${money(deposit)} by ${form.paymentMethod}`]]} /></div>
        <div className="mt-6 flex flex-wrap gap-2">
          <MainButton onClick={reset}><Plus size={15} />Next walk-in</MainButton>
          <PlainButton onClick={() => nav?.("room-access", "Room Access Management", selRoom?.id)}><Lock size={15} />Give room access</PlainButton>
          <PlainButton onClick={() => add({ type: "success", title: "Deposit receipt sent to printer", body: `${bookingId} · ${guestName}` })}><FileText size={15} />Print receipt</PlainButton>
        </div>
      </section>
    </div>
  );

  return (
    <div>
      <PageHeader title="Walk-In Registration" sub="A guest with no booking: give them a clean, free room and check them in in one go." />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,640px)_320px]">
        <div className="min-w-0 space-y-5">
          <FormCard title="Room" sub="Free rooms Housekeeping has cleaned, with the room type's price a night.">
            {AVAIL_ROOMS.length === 0 ? <p className="m-0 text-[13px]" style={{ color: TONE.danger.ink }}>No clean, free room right now. Ask Housekeeping on the board, or put the guest on the Waitlist.</p> : (<>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Room type">
                {["All", ...Array.from(new Set(AVAIL_ROOMS.map(r => r.type)))].map(t => <button key={t} type="button" aria-pressed={roomType === t} onClick={() => setRoomType(t)}
                  className="h-8 rounded-full border px-3 text-[12px] font-semibold" style={roomType === t ? CHIP.on : CHIP.off}>{t} <span style={NUM}>{AVAIL_ROOMS.filter(r => t === "All" || r.type === t).length}</span></button>)}
              </div>
              <div role="radiogroup" aria-label="Room" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {AVAIL_ROOMS.filter(r => roomType === "All" || r.type === roomType || r.id === selRoom?.id).map(r => { const on = selRoom?.id === r.id; return (
                  <button key={r.id} type="button" role="radio" aria-checked={on} aria-label={`Room ${r.id}, ${r.type}, ${money(r.rate)} a night, ${r.hkSt}`} onClick={() => setSelRoom({ id: r.id, type: r.type, rate: r.rate })}
                    className="rounded-xl border px-3 py-2.5 text-left transition-shadow duration-150 motion-reduce:transition-none"
                    style={{ borderColor: on ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: on ? STATUS.checkedIn.pill : SURFACE.card, boxShadow: on ? `0 0 0 1px ${BRAND_COLOR.solid}` : undefined }}>
                    <span className="flex items-baseline justify-between gap-2"><span className="text-[15px] font-bold" style={{ color: on ? STATUS.checkedIn.ink : INK.primary, fontFamily: display, ...NUM }}>{r.id}</span>
                      <span className="text-[11px]" style={{ color: r.hkSt === "Inspected" ? STATUS.ready.ink : STATUS.inspect.ink }}>{r.hkSt}</span></span>
                    <span className="block truncate text-[12px]" style={{ color: INK.caption }}>{r.type}</span>
                    <span className="block text-[13px] font-semibold" style={{ color: INK.primary, ...NUM }}>{money(r.rate)}</span>
                  </button>); })}
              </div>
            </>)}
            {err("room") && <p role="alert" className="m-0 text-sm" style={{ color: TONE.danger.ink }}>{err("room")}</p>}
          </FormCard>

          <FormCard title="Guest" sub="As written on their ID.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First name" htmlFor="wi-firstName" required error={err("firstName")}>{input("firstName", err("firstName"), { placeholder: "Chukwuemeka" })}</Field>
              <Field label="Last name" htmlFor="wi-lastName" required error={err("lastName")}>{input("lastName", err("lastName"), { placeholder: "Okafor" })}</Field>
              <Field label="Phone" htmlFor="wi-phone" error={err("contact")} hint="A phone number or an email is needed.">{input("phone", err("contact"), { placeholder: "+234 801 234 5678" })}</Field>
              <Field label="Email" htmlFor="wi-email">{input("email", undefined, { type: "email", placeholder: "guest@email.com" })}</Field>
              <Field label="Nationality" htmlFor="wi-nationality">{select("nationality", ["Nigerian", "Ghanaian", "Kenyan", "South African", "British", "American", "Other"])}</Field>
              <Field label="Address" htmlFor="wi-address">{input("address", undefined, { placeholder: "12 Murtala Mohammed Way, Abuja" })}</Field>
              <Field label="ID type" htmlFor="wi-idType" required>{select("idType", ["International Passport", "National ID", "Driver's License", "Voter's Card"])}</Field>
              <Field label="ID number" htmlFor="wi-idNumber" required error={err("idNumber")}>{input("idNumber", err("idNumber"), { placeholder: "A12345678" })}</Field>
            </div>
          </FormCard>

          <FormCard title="Stay">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Check-in" htmlFor="wi-checkin" required>{input("checkin", undefined, { type: "date" })}</Field>
              <Field label="Check-out" htmlFor="wi-checkout" required error={err("dates")}>{input("checkout", err("dates"), { type: "date" })}</Field>
              <Field label="Adults" htmlFor="wi-adults" error={err("adults")}>{input("adults", err("adults"), { type: "number" })}</Field>
              <Field label="Children" htmlFor="wi-children">{input("children", undefined, { type: "number" })}</Field>
            </div>
            <Field label="Special requests" htmlFor="wi-specialRequests">{input("specialRequests", undefined, { placeholder: "Accessibility, diet, transfer or room preferences" })}</Field>
          </FormCard>

          <FormCard title="Payment" sub="The deposit is taken now and opens the guest's bill.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Deposit (₦)" htmlFor="wi-deposit" error={err("deposit")} hint="Leave empty to take the room cost before VAT.">{input("deposit", err("deposit"), { placeholder: subtotal.toLocaleString() })}</Field>
              <Field label="Paid by" htmlFor="wi-paymentMethod">{select("paymentMethod", ["Cash", "POS / Card", "Bank Transfer"])}</Field>
            </div>
            {form.paymentMethod !== "Cash" && <Field label={form.paymentMethod === "POS / Card" ? "POS receipt number" : "Transfer reference"} htmlFor="wi-paymentRef" required error={err("paymentRef")}>{input("paymentRef", err("paymentRef"), { placeholder: "Transaction or terminal reference" })}</Field>}
            <div className="border-t pt-4" style={{ borderColor: SURFACE.line }}>
              <button type="button" onClick={() => setShowOverride(!showOverride)} aria-expanded={showOverride} className="inline-flex h-9 items-center gap-1.5 text-[13px] font-semibold" style={{ color: showOverride ? TONE.warning.ink : BRAND_COLOR.solid }}>
                <AlertTriangle size={14} />{showOverride ? "Keep the standard rate" : "Ask for a different rate"}
              </button>
              {showOverride && (
                <div className="mt-3 space-y-4 rounded-xl px-4 py-4" style={{ backgroundColor: TONE.warning.bg }}>
                  <p className="m-0 text-[13px]" style={{ color: TONE.warning.ink }}>The guest checks in at the standard rate now. The new rate goes on the bill once a manager approves it from their dashboard.</p>
                  <Field label="New rate (₦ a night)" htmlFor="wi-rate"><input id="wi-rate" value={rateOverride} onChange={e => setRateOverride(e.target.value)} placeholder={String(selRoom?.rate ?? "")} className={controlClass} style={controlStyle()} /></Field>
                  <Field label="Why the rate should change" htmlFor="wi-reason" required error={err("reason")}><input id="wi-reason" value={overrideReason} onChange={e => setOverrideReason(e.target.value)} placeholder="Corporate agreement, service recovery, approved discount" className={controlClass} style={controlStyle(!!err("reason"))} /></Field>
                </div>
              )}
            </div>
          </FormCard>

          <FormFooter summary={<><b className="text-[15px]" style={{ color: INK.primary, ...NUM }}>{money(total)}</b> for {nights} night{nights === 1 ? "" : "s"} with VAT · deposit now <b style={{ color: INK.primary, ...NUM }}>{money(deposit)}</b>
            {tried && Object.keys(errors).length > 0 && <span className="block" role="alert" style={{ color: TONE.danger.ink }}>{Object.keys(errors).length} thing{Object.keys(errors).length === 1 ? "" : "s"} to fix above.</span>}</>}>
            <MainButton onClick={registerWalkIn}><CheckCircle2 size={15} />Register and check in</MainButton>
          </FormFooter>
        </div>
        <aside className="hidden xl:sticky xl:top-0 xl:block">
          <section aria-label="Summary" className="rounded-2xl border bg-white p-5" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
            <h2 className="m-0 mb-2 text-[15px] font-bold" style={{ color: INK.primary, fontFamily: display }}>Summary</h2>
            <Facts rows={summaryRows} />
          </section>
        </aside>
      </div>
    </div>
  );
}


// InspectionLog, LinenSupplies, HousekeepingSchedule, HKMyTasks → HKOpsScreens.tsx
export { InspectionLog, LinenSupplies, HousekeepingSchedule, HKMyTasks } from "./HKOpsScreens";




// VendorContacts → MaintenanceScreens.tsx (assets and planned work → PlannedScreens.tsx)
export { VendorContacts } from "./MaintenanceScreens";


// RT-05 Dining Reservations
export function DiningReservations({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  const [viewMode, setViewMode] = useState<"list"|"timeline">("list");
  const [dayFilter, setDayFilter] = useState("Today");
  const [showNew, setShowNew] = useState(false);
  const [showWalkin, setShowWalkin] = useState(false);
  const [selectedRes, setSelectedRes] = useState<string|null>(null);
  const [walkinParty, setWalkinParty] = useState("2");
  const [walkinTable, setWalkinTable] = useState("T04");

  const FULL_DINING_RES = [
    { id: "DR001", date: "2026-06-24", time: "13:00", party: 2, guest: "Adaeze Okafor", phone: "0801 234 5678", table: "T02", status: "Seated", requests: "Gluten-free menu", vip: false, resId: "RES-2041" },
    { id: "DR002", date: "2026-06-24", time: "19:30", party: 6, guest: "Bello Family", phone: "0802 345 6789", table: "T08", status: "Booked", requests: "Birthday cake, high chair", vip: true, resId: "" },
    { id: "DR003", date: "2026-06-24", time: "20:00", party: 4, guest: "Chike Eze", phone: "0803 456 7890", table: "T11", status: "Booked", requests: "", vip: false, resId: "RES-2033" },
    { id: "DR004", date: "2026-06-24", time: "20:00", party: 2, guest: "Suleiman & partner", phone: "0804 567 8901", table: "T05", status: "Booked", requests: "Vegetarian options, anniversary dinner", vip: true, resId: "" },
    { id: "DR005", date: "2026-06-24", time: "12:30", party: 3, guest: "Ngozi Dike", phone: "0805 678 9012", table: "T03", status: "Completed", requests: "", vip: false, resId: "" },
    { id: "DR006", date: "2026-06-24", time: "14:00", party: 1, guest: "Walk-in", phone: "", table: "T01", status: "Completed", requests: "", vip: false, resId: "" },
    { id: "DR007", date: "2026-06-24", time: "21:00", party: 8, guest: "Emeka Obi Group", phone: "0806 789 0123", table: "T14", status: "Booked", requests: "Corporate dinner, projector setup", vip: true, resId: "RES-2055" },
    { id: "DR008", date: "2026-06-24", time: "19:00", party: 2, guest: "Fatima Ibrahim", phone: "0807 890 1234", table: "T07", status: "No-show", requests: "", vip: false, resId: "" },
  ];

  const [reservations, setReservations] = useState(FULL_DINING_RES.map(r => ({ ...r })));

  const statusColors: Record<string,{bg:string;text:string}> = {
    "Booked":    { bg: "#DBEAFE", text: "#1E40AF" },
    "Seated":    { bg: "#DCFCE7", text: "#166534" },
    "Completed": { bg: "#F1F5F9", text: "#475569" },
    "No-show":   { bg: "#FEE2E2", text: "#991B1B" },
    "Cancelled": { bg: "#FEE2E2", text: "#991B1B" },
  };

  const timeSlots = ["12:00","12:30","13:00","13:30","14:00","14:30","19:00","19:30","20:00","20:30","21:00","21:30"];
  const TABLES_AVL = ["T01","T03","T04","T06","T09","T10","T12","T13"];

  const changeStatus = (id: string, status: string) => {
    setReservations(prev => prev.map(r => r.id === id ? { ...r, status } : r));
    add({ type: "success", title: `Reservation ${id} — ${status}` });
  };

  const coverForecast = timeSlots.map(t => ({
    slot: t,
    covers: reservations.filter(r => r.time === t && r.status !== "Cancelled" && r.status !== "No-show").reduce((s,r)=>s+r.party,0)
  }));
  const maxCovers = Math.max(...coverForecast.map(c=>c.covers), 1);

  const sel = reservations.find(r => r.id === selectedRes);

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0">
        <PageHeader title="Dining Reservations" sub="Day-view timeline, cover forecast, and booking management" actions={
          <div className="flex gap-2">
            <button onClick={() => setViewMode(v => v === "list" ? "timeline" : "list")} className="text-xs px-3 py-2 rounded-xl border font-medium" style={{ borderColor: BORDER, color: MUTED }}>{viewMode === "list" ? "Timeline View" : "List View"}</button>
            <BtnO label="Walk-in" icon={Plus} onClick={() => setShowWalkin(true)} />
            <BtnP label="New Reservation" icon={Plus} onClick={() => setShowNew(true)} />
          </div>
        } />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
          <StatCard label="Tonight's Bookings" value={String(reservations.filter(r=>r.status==="Booked"||r.status==="Seated").length)} sub="Confirmed" icon={CalendarDays} accent={PRIMARY} />
          <StatCard label="Total covers" value={String(reservations.filter(r=>r.status!=="Cancelled"&&r.status!=="No-show").reduce((s,r)=>s+r.party,0))} sub="Expected diners" icon={Users} accent={TEAL} />
          <StatCard label="No-shows" value={String(reservations.filter(r=>r.status==="No-show").length)} sub="Today" icon={AlertTriangle} accent={ERROR} />
          <StatCard label="VIP bookings" value={String(reservations.filter(r=>r.vip).length)} sub="Special attention" icon={Star} accent={ORANGE} />
        </div>

        {/* Day toggle */}
        <div className="flex items-center gap-2 mb-4">
          {["Today","Tomorrow","This Week"].map(d => <button key={d} onClick={() => setDayFilter(d)} className="text-xs px-3 py-2 rounded-xl border font-medium" style={{ backgroundColor: dayFilter===d ? PRIMARY : "white", color: dayFilter===d ? "white" : MUTED, borderColor: dayFilter===d ? PRIMARY : BORDER }}>{d}</button>)}
        </div>

        {viewMode === "timeline" ? (
          <div className="bg-white rounded-xl border p-5" style={{ borderColor: BORDER }}>
            <h3 className="text-sm font-semibold mb-4" style={{ color: TEXT }}>Cover Forecast — Today</h3>
            <div className="flex gap-2 items-end" style={{ height: 120 }}>
              {coverForecast.map(c => (
                <div key={c.slot} className="flex-1 flex flex-col items-center gap-1">
                  {c.covers > 0 && <div className="rounded-t" style={{ width: "100%", height: `${(c.covers/maxCovers)*90}px`, backgroundColor: c.covers >= 8 ? ORANGE : c.covers >= 4 ? PRIMARY : TEAL, minHeight: c.covers > 0 ? 16 : 0 }} />}
                  {c.covers === 0 && <div style={{ flex: 1 }} />}
                  <span className="text-xs" style={{ color: MUTED, fontSize: 12 }}>{c.slot}</span>
                  {c.covers > 0 && <span className="text-xs font-bold" style={{ color: TEXT, fontSize: 12 }}>{c.covers}</span>}
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {reservations.filter(r=>r.status==="Booked"||r.status==="Seated").map(r => (
                <div key={r.id} onClick={() => setSelectedRes(r.id)} className="border rounded-xl px-3 py-2 cursor-pointer hover:border-blue-300" style={{ borderColor: r.vip ? ORANGE : BORDER }}>
                  <div className="flex items-center justify-between"><span className="text-xs font-mono font-semibold" style={{ color: TEXT, fontFamily: mono }}>{r.time}</span>{r.vip && <span className="text-xs px-1 rounded" style={{ backgroundColor: "#FFF7ED", color: ORANGE_INK }}>VIP</span>}</div>
                  <div className="text-xs font-medium mt-0.5" style={{ color: TEXT }}>{r.guest}</div>
                  <div className="text-xs mt-0.5" style={{ color: MUTED }}>{r.party} covers · {r.table}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: BORDER, boxShadow: "0 1px 4px rgba(13,27,46,0.07)" }}>
            <table className="w-full">
              <thead><tr style={{ backgroundColor: "#F9FAFB" }}>{["Time","Party","Guest","Table","Requests","Status",""].map((h,i)=><th key={i} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: MUTED }}>{h}</th>)}</tr></thead>
              <tbody>
                {reservations.map(r => (
                  <tr key={r.id} onClick={() => setSelectedRes(r.id)} className="border-t hover:bg-[#F8FAFC] cursor-pointer transition-colors" style={{ borderColor: BORDER, backgroundColor: selectedRes===r.id ? "#EFF6FF" : undefined }}>
                    <td className="px-4 py-3 text-sm font-semibold" style={{ color: TEXT, fontFamily: mono }}>{r.time}</td>
                    <td className="px-4 py-3 text-sm font-bold" style={{ color: PRIMARY }}>{r.party}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {r.vip && <Star size={11} style={{ color: ORANGE_INK }} />}
                        <span className="text-sm font-medium" style={{ color: TEXT }}>{r.guest}</span>
                        {r.resId && <span className="text-xs" style={{ color: SUBTLE }}>{r.resId}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3"><Badge label={r.table} colors={{ bg: "#EFF6FF", text: PRIMARY }} /></td>
                    <td className="px-4 py-3 text-xs max-w-40 truncate" style={{ color: MUTED }}>{r.requests || "—"}</td>
                    <td className="px-4 py-3"><Badge label={r.status} colors={statusColors[r.status] ?? { bg: "#F1F5F9", text: MUTED }} /></td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                        {r.status === "Booked" && <><button onClick={() => changeStatus(r.id, "Seated")} className="text-xs px-2 py-1 rounded border font-medium" style={{ color: SUCCESS, borderColor: `${SUCCESS}30` }}>Seat</button><button onClick={() => changeStatus(r.id, "No-show")} className="text-xs px-2 py-1 rounded border" style={{ color: MUTED, borderColor: BORDER }}>No-show</button></>}
                        {r.status === "Seated" && <button onClick={() => changeStatus(r.id, "Completed")} className="text-xs px-2 py-1 rounded border font-medium" style={{ color: PRIMARY, borderColor: `${PRIMARY}30` }}>Complete</button>}
                        {(r.status === "Booked") && <button onClick={() => changeStatus(r.id, "Cancelled")} className="text-xs px-2 py-1 rounded border" style={{ color: ERROR, borderColor: `${ERROR}20` }}>Cancel</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Side panel */}
      {sel && (
        <div className="w-72 flex-shrink-0 bg-white rounded-xl border p-5" style={{ borderColor: BORDER, boxShadow: "0 1px 4px rgba(13,27,46,0.07)" }}>
          <div className="flex items-start justify-between mb-4"><div><div className="flex items-center gap-1.5">{sel.vip && <Star size={12} style={{ color: ORANGE_INK }} />}<h3 className="text-sm font-bold" style={{ color: TEXT }}>{sel.guest}</h3></div><div className="text-xs mt-0.5" style={{ color: MUTED }}>{sel.id}</div></div><button onClick={() => setSelectedRes(null)} className="text-sm" style={{ color: MUTED }}>✕</button></div>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between"><span style={{ color: MUTED }}>Time</span><span className="font-semibold" style={{ fontFamily: mono, color: TEXT }}>{sel.time}</span></div>
            <div className="flex justify-between"><span style={{ color: MUTED }}>Party size</span><span className="font-bold" style={{ color: PRIMARY }}>{sel.party} covers</span></div>
            <div className="flex justify-between"><span style={{ color: MUTED }}>Table</span><span className="font-semibold" style={{ color: TEXT }}>{sel.table}</span></div>
            {sel.phone && <div className="flex justify-between"><span style={{ color: MUTED }}>Phone</span><span style={{ color: TEXT }}>{sel.phone}</span></div>}
            {sel.resId && <div className="flex justify-between"><span style={{ color: MUTED }}>Room Res.</span><span style={{ color: TEAL_INK }}>{sel.resId}</span></div>}
            <div className="flex justify-between items-start"><span style={{ color: MUTED }}>Status</span><Badge label={sel.status} colors={statusColors[sel.status] ?? { bg: "#F1F5F9", text: MUTED }} /></div>
            {sel.requests && <div className="px-3 py-2 rounded-xl text-xs" style={{ backgroundColor: "#FFFBEB", color: "#92400E" }}>{sel.requests}</div>}
          </div>
          <div className="mt-4 space-y-2">
            {sel.status === "Booked" && <button onClick={() => changeStatus(sel.id, "Seated")} className="w-full py-2 rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: SUCCESS }}>Seat party</button>}
            {sel.status === "Seated" && <button onClick={() => changeStatus(sel.id, "Completed")} className="w-full py-2 rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: PRIMARY }}>Mark completed</button>}
            {sel.status === "Booked" && <button onClick={() => { changeStatus(sel.id, "No-show"); setSelectedRes(null); }} className="w-full py-2 rounded-xl text-sm font-semibold border" style={{ color: ERROR, borderColor: `${ERROR}30` }}>Mark no-show</button>}
          </div>
        </div>
      )}

      {/* Walk-in modal */}
      {showWalkin && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: "rgba(13,27,46,0.5)" }} onClick={() => setShowWalkin(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-sm" style={{ border: `1px solid ${BORDER}` }}>
            <h3 className="text-base font-bold mb-4" style={{ color: TEXT }}>Seat walk-in party</h3>
            <div className="space-y-3">
              <div><label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Party size</label><input aria-label="Party size" type="number" min="1" max="20" value={walkinParty} onChange={e=>setWalkinParty(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
              <div><label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Available table</label><select aria-label="Available table" value={walkinTable} onChange={e=>setWalkinTable(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }}>{TABLES_AVL.map(t=><option key={t}>{t}</option>)}</select></div>
            </div>
            <div className="flex gap-3 mt-4"><BtnO label="Cancel" onClick={() => setShowWalkin(false)} /><button onClick={() => { add({ type: "success", title: `Walk-in seated at ${walkinTable}`, body: `${walkinParty} covers` }); setShowWalkin(false); }} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: SUCCESS }}>Seat now</button></div>
          </div>
        </>
      )}
    </div>
  );
}

// Payroll summary (hidden from the menu until it runs on the data)
export function PayrollSummary({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  const total = PAYROLL_DATA.reduce((s, p) => s + p.net, 0);
  return (
    <div>
      <PageHeader title="Payroll Summary" sub={`June 2026 · ${propertyLabel()}`} actions={<><BtnO label="Export for payroll" icon={Download} /><BtnP label="Process payroll" icon={DollarSign} onClick={() => add({ type: "success", title: "Payroll submitted for processing" })} /></>} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5"><StatCard label="Total gross pay" value={`₦${PAYROLL_DATA.reduce((s,p)=>s+p.baseSalary+p.overtime,0).toLocaleString()}`} sub="This pay period" icon={DollarSign} accent={PRIMARY} /><StatCard label="Total deductions" value={`₦${PAYROLL_DATA.reduce((s,p)=>s+p.deductions,0).toLocaleString()}`} sub="Tax + pension + misc" icon={TrendingDown} accent={ERROR} /><StatCard label="Net payroll" value={fmtN(total)} sub="To be disbursed" icon={CheckCircle2} accent={SUCCESS} /></div>
      <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: BORDER, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
        <table className="w-full"><thead><tr style={{ backgroundColor: "#F9FAFB" }}>{["Staff member", "Department", "Base salary", "Overtime", "Deductions", "Net pay", ""].map((h, i) => <th key={i} className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: MUTED }}>{h}</th>)}</tr></thead>
          <tbody>{PAYROLL_DATA.map(p => <tr key={p.name} className="border-t hover:bg-[#F9FAFB]" style={{ borderColor: "#F4F4F5" }}><td className="px-5 py-3"><div className="flex items-center gap-2.5"><div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${PRIMARY}14` }}><User size={13} style={{ color: PRIMARY }} /></div><span className="text-sm font-medium" style={{ color: TEXT }}>{p.name}</span></div></td><td className="px-5 py-3 text-xs" style={{ color: MUTED }}>{p.dept}</td><td className="px-5 py-3 text-sm" style={{ color: TEXT }}>₦{p.baseSalary.toLocaleString()}</td><td className="px-5 py-3 text-sm" style={{ color: p.overtime > 0 ? TEAL : MUTED }}>{p.overtime > 0 ? `+₦${p.overtime.toLocaleString()}` : "—"}</td><td className="px-5 py-3 text-sm" style={{ color: ERROR }}>−₦{p.deductions.toLocaleString()}</td><td className="px-5 py-3 text-sm font-bold" style={{ color: SUCCESS }}>₦{p.net.toLocaleString()}</td><td className="px-5 py-3"><button className="text-xs px-2 py-1 rounded border" style={{ color: MUTED, borderColor: BORDER }}>Breakdown</button></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// MB-02 Branch Comparison
// BranchComparison → MultibranchSettingsScreens.tsx
export { BranchComparison } from "./MultibranchSettingsScreens";


export function GroupBookings({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  // ── Constants ──────────────────────────────────────────────────────────────
  const PASS_BG     = SURFACE.subtle;
  const PASS_BORDER = SURFACE.line;
  const PASS_MUTED  = INK.secondary;
  const PASS_DASH   = TONE.neutral.line;
  // This screen was teal; it now takes the brand blue like the rest of the suite.
  const TEAL = BRAND_COLOR.solid, TEAL_INK = BRAND_COLOR.solid;

  const RATE_PLANS      = ["Group Rate", "Corporate Rate", "Negotiated", "Full Package"];
  const STATUS_PIPELINE = ["Tentative", "Contracted", "Confirmed", "Active", "Departed"];

  // ── State ──────────────────────────────────────────────────────────────────
  const [groupTypes,   setGroupTypes]   = useState(["Corporate", "Wedding", "Conference", "Government", "Tour Group", "Other"]);
  const [selectedId,   setSelectedId]   = useState<string | null>(null);
  const [detailTab,    setDetailTab]    = useState<"overview"|"rooming"|"folio"|"contract">("overview");
  const [showCreate,   setShowCreate]   = useState(false);
  const [filterType,   setFilterType]   = useState("All");
  const [searchTerm,   setSearchTerm]   = useState("");
  const [assignSlot,   setAssignSlot]   = useState<number | null>(null);
  const [assignName,   setAssignName]   = useState("");
  const [editingFolio, setEditingFolio] = useState(false);
  const [newCharge,    setNewCharge]    = useState({ description: "", amount: "" });
  const [showTypeManager, setShowTypeManager] = useState(false);
  const [newTypeName,     setNewTypeName]     = useState("");
  const [paymentInput,    setPaymentInput]    = useState({ show: false, amount: "", groupId: "" });
  const [editingGroup,  setEditingGroup]  = useState<string | null>(null);
  const [editForm,      setEditForm]      = useState<Record<string, any>>({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [form, setForm] = useState({
    name: "", type: "Corporate", organizer: "", phone: "", email: "",
    checkin: "2026-09-10", checkout: "2026-09-12",
    rooms: Object.fromEntries(roomTypeNames().map((t, i) => [t, i === 0 ? 4 : i === 1 ? 4 : 0])) as Record<string, number>,
    ratePlan: "Group Rate", cutoffDate: "2026-09-05", notes: "",
  });
  // Room blocks are counted per room type of the property, priced from its setup.
  const blockTotal = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
  const blockValue = (r: Record<string, number>, nights: number) => Object.entries(r).reduce((t, [k, v]) => t + v * roomPrice(k), 0) * nights;
  const blockSlots = (r: Record<string, number>) => roomTypeNames().flatMap(t => Array(r[t] ?? 0).fill(t) as string[]);
  const upd = (k: string, v: string | number) => setForm(p => ({ ...p, [k]: v }));

  // ── Types & Mock Data ──────────────────────────────────────────────────────
  type RoomingGuest = { id: number; name: string; room: string; type: string; status: "Checked In" | "Assigned" | "Pending" };
  type FolioLine    = { id: number; description: string; amount: number; date: string; category: "room"|"fnb"|"extra"|"payment" };
  type Group = {
    id: string; name: string; type: string; organizer: string; phone: string; email: string;
    checkin: string; checkout: string; nights: number;
    rooms: Record<string, number>;
    ratePlan: string; cutoffDate: string; notes: string; cancelPolicy?: string;
    depositPct: number; depositPaid: number; estValue: number;
    status: string; contractSent: boolean; contractSigned: boolean;
    rooming: RoomingGuest[]; folio: FolioLine[];
  };

  const [groups, setGroups] = useState<Group[]>([
    {
      id: "GRP-001", name: "Dangote Group Executive Retreat", type: "Corporate",
      organizer: "Mrs. Toyin Ahmed", phone: "+234 802 000 0001", email: "toyin@dangote.com",
      checkin: "2026-08-04", checkout: "2026-08-06", nights: 2,
      rooms: { Standard: 4, Deluxe: 6, Suite: 2 }, ratePlan: "Corporate Rate", cutoffDate: "2026-08-01", notes: "VIP group — priority handling for all requests.",
      depositPct: 30, depositPaid: 756000, estValue: 2520000,
      status: "Confirmed", contractSent: true, contractSigned: true,
      rooming: [
        { id: 1, name: "Alhaji A. Dangote",  room: "Suite 501",  type: "Suite",  status: "Checked In" },
        { id: 2, name: "Mrs. Toyin Ahmed",   room: "Suite 502",  type: "Suite",  status: "Assigned"   },
        { id: 3, name: "Emeka Obi",          room: "Deluxe 301", type: "Deluxe", status: "Assigned"   },
        { id: 4, name: "Kemi Afolabi",       room: "Deluxe 302", type: "Deluxe", status: "Assigned"   },
        { id: 5, name: "Bode Adewale",       room: "Deluxe 303", type: "Deluxe", status: "Pending"    },
      ],
      folio: [
        { id: 1, description: "Room charges — 12 rooms × 2 nights", amount: 2520000, date: "2026-08-06", category: "room"    },
        { id: 2, description: "Conference hall hire",                amount: 150000,  date: "2026-08-04", category: "extra"   },
        { id: 3, description: "Airport transfer × 4",               amount: 80000,   date: "2026-08-04", category: "extra"   },
        { id: 4, description: "Deposit received",                    amount: -756000, date: "2026-07-15", category: "payment" },
      ],
    },
    {
      id: "GRP-002", name: "Adeyemi Wedding Party", type: "Wedding",
      organizer: "Mr. Bolu Adeyemi", phone: "+234 803 555 2233", email: "bolu@adeyemi.ng",
      checkin: "2026-08-10", checkout: "2026-08-12", nights: 2,
      rooms: { Standard: 4, Deluxe: 3, Suite: 1 }, ratePlan: "Group Rate", cutoffDate: "2026-08-05", notes: "Bridal suite must be ready by 14:00 check-in.",
      depositPct: 50, depositPaid: 460000, estValue: 920000,
      status: "Confirmed", contractSent: false, contractSigned: false,
      rooming: [
        { id: 1, name: "Mr. Bolu Adeyemi",   room: "Suite 501",  type: "Suite",  status: "Assigned" },
        { id: 2, name: "Mrs. Ngozi Adeyemi", room: "Deluxe 301", type: "Deluxe", status: "Assigned" },
        { id: 3, name: "Tunde Bakare",       room: "Deluxe 302", type: "Deluxe", status: "Pending"  },
      ],
      folio: [
        { id: 1, description: "Room charges — 8 rooms × 2 nights", amount: 920000,  date: "2026-08-12", category: "room"    },
        { id: 2, description: "Wedding setup & décor",              amount: 75000,   date: "2026-08-10", category: "extra"   },
        { id: 3, description: "Welcome cocktail reception",         amount: 45000,   date: "2026-08-10", category: "fnb"     },
        { id: 4, description: "Deposit received",                   amount: -460000, date: "2026-07-20", category: "payment" },
      ],
    },
    {
      id: "GRP-003", name: "CBN Policy Summit Delegation", type: "Government",
      organizer: "Alhaji M. Sanusi", phone: "+234 809 100 4400", email: "msanusi@cbn.gov.ng",
      checkin: "2026-08-20", checkout: "2026-08-22", nights: 2,
      rooms: { Standard: 6, Deluxe: 4, Suite: 2 }, ratePlan: "Negotiated", cutoffDate: "2026-08-15", notes: "",
      depositPct: 25, depositPaid: 0, estValue: 1730000,
      status: "Tentative", contractSent: false, contractSigned: false,
      rooming: [],
      folio: [
        { id: 1, description: "Room charges — 12 rooms × 2 nights", amount: 1730000, date: "2026-08-22", category: "room" },
      ],
    },
  ]);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const totalBlocked = (g: Group) => blockTotal(g.rooms);
  const pickupPct    = (g: Group) => totalBlocked(g) === 0 ? 0 : Math.round((g.rooming.length / totalBlocked(g)) * 100);
  const cutoffDays   = (g: Group) => Math.round((new Date(g.cutoffDate).getTime() - BUSINESS_DATE.getTime()) / 86400000);
  const statusStage  = (g: Group) => {
    if (g.status === "Departed")    return 4;
    if (g.status === "Active")      return 3;
    if (g.status === "Confirmed")   return 2;
    if (g.status === "Contracted")  return 1;
    return 0;
  };
  const statusColor = (s: string) =>
    s === "Confirmed"   ? { bg: TONE.success.bg, text: SUCCESS } :
    s === "Active"      ? { bg: TONE.info.line, text: BRAND_COLOR.solid }  :
    s === "Departed"    ? { bg: TONE.neutral.bg, text: MUTED }    :
    s === "Contracted"  ? { bg: TONE.warning.bg, text: ORANGE }   :
    s === "Tentative"   ? { bg: TONE.warning.bg, text: TONE.warning.ink } :
                          { bg: TONE.neutral.bg, text: MUTED };
  const roomingStatusColor = (s: string) =>
    s === "Checked In" ? { bg: TONE.success.bg, text: SUCCESS } :
    s === "Assigned"   ? { bg: TONE.info.bg, text: BRAND_COLOR.solid }  :
                         { bg: TONE.warning.bg, text: TONE.warning.ink  };

  // ── Computed ───────────────────────────────────────────────────────────────
  // Union of configured types + types that appear in actual group data
  const allTypes     = Array.from(new Set([...groupTypes, ...groups.map(g => g.type)])).sort();
  const filterOptions = ["All", ...allTypes];

  const filtered = groups.filter(g => {
    const matchType   = filterType === "All" || g.type === filterType;
    const matchSearch = !searchTerm || g.name.toLowerCase().includes(searchTerm.toLowerCase())
                     || g.organizer.toLowerCase().includes(searchTerm.toLowerCase())
                     || g.id.toLowerCase().includes(searchTerm.toLowerCase());
    return matchType && matchSearch;
  });
  const selectedG     = groups.find(g => g.id === selectedId) ?? null;
  const totalRevenue  = groups.reduce((s, g) => s + g.estValue, 0);
  const totalPickedUp = groups.reduce((s, g) => s + g.rooming.length, 0);
  const totalBlock    = groups.reduce((s, g) => s + totalBlocked(g), 0);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const doCreateGroup = () => {
    if (!form.name.trim() || !form.organizer.trim()) {
      add({ type: "warning", title: "Group name and organizer are required" }); return;
    }
    const totalRms  = blockTotal(form.rooms);
    const estNights = Math.max(1, Math.round((new Date(form.checkout).getTime() - new Date(form.checkin).getTime()) / 86400000));
    const estVal    = blockValue(form.rooms, estNights);
    const newId     = `GRP-${String(groups.length + 1).padStart(3, "0")}`;
    setGroups(prev => [...prev, {
      id: newId, name: form.name.trim(), type: form.type,
      organizer: form.organizer.trim(), phone: form.phone, email: form.email,
      checkin: form.checkin, checkout: form.checkout, nights: estNights,
      rooms: { ...form.rooms },
      ratePlan: form.ratePlan, cutoffDate: form.cutoffDate, notes: form.notes,
      depositPct: 30, depositPaid: 0, estValue: estVal,
      status: "Tentative", contractSent: false, contractSigned: false,
      rooming: [],
      folio: [{ id: 1, description: `Room charges — ${totalRms} rooms × ${estNights} nights`, amount: estVal, date: form.checkout, category: "room" as const }],
    }]);
    add({ type: "success", title: "Group created", body: `${form.name} · ${totalRms} rooms · Tentative` });
    setShowCreate(false);
    setForm({ name: "", type: "Corporate", organizer: "", phone: "", email: "", checkin: "2026-09-10", checkout: "2026-09-12", rooms: Object.fromEntries(roomTypeNames().map((t, i) => [t, i === 0 ? 4 : i === 1 ? 4 : 0])) as Record<string, number>, ratePlan: "Group Rate", cutoffDate: "2026-09-05", notes: "" });
  };

  const doAssign = (groupId: string, slotIdx: number) => {
    if (!assignName.trim()) return;
    setGroups(prev => prev.map(g => {
      if (g.id !== groupId) return g;
      const type = blockSlots(g.rooms)[slotIdx] || roomTypeNames()[0];
      const newGuest: RoomingGuest = { id: slotIdx + 1, name: assignName.trim(), room: `${type} TBA`, type, status: "Assigned" };
      const newRooming = [...g.rooming]; newRooming[slotIdx] = newGuest;
      return { ...g, rooming: newRooming };
    }));
    add({ type: "success", title: `${assignName} assigned to slot ${slotIdx + 1}` });
    setAssignSlot(null); setAssignName("");
  };

  const doAdvanceStatus = (g: Group) => {
    const stage = statusStage(g);
    if (stage >= 4) return;
    let updates: Partial<Group> = {};
    let msg = "";
    if (stage === 0) { updates = { contractSent: true, status: "Contracted" }; msg = `Contract sent to ${g.email}`; }
    else if (stage === 1) { updates = { status: "Confirmed" };  msg = `${g.id} confirmed`; }
    else if (stage === 2) { updates = { status: "Active" };     msg = `${g.id} is now active`; }
    else if (stage === 3) { updates = { status: "Departed" };   msg = `${g.id} marked departed`; }
    setGroups(prev => prev.map(x => x.id === g.id ? { ...x, ...updates } : x));
    add({ type: "success", title: msg });
  };

  const doSaveGroupEdit = (groupId: string) => {
    setGroups(prev => prev.map(g => {
      if (g.id !== groupId) return g;
      const cin  = editForm.checkin  ?? g.checkin;
      const cout = editForm.checkout ?? g.checkout;
      const nights = Math.max(1, Math.round((new Date(cout).getTime() - new Date(cin).getTime()) / 86400000));
      return {
        ...g,
        organizer:    editForm.organizer    ?? g.organizer,
        phone:        editForm.phone        ?? g.phone,
        email:        editForm.email        ?? g.email,
        checkin:      cin,
        checkout:     cout,
        nights,
        rooms:        editForm.rooms        ?? g.rooms,
        ratePlan:     editForm.ratePlan     ?? g.ratePlan,
        cutoffDate:   editForm.cutoffDate   ?? g.cutoffDate,
        notes:        editForm.notes        ?? g.notes,
        cancelPolicy: editForm.cancelPolicy ?? g.cancelPolicy,
      };
    }));
    add({ type: "success", title: "Group details updated" });
    setEditingGroup(null);
    setShowDeleteConfirm(false);
  };

  const doDeleteGroup = (groupId: string) => {
    const name = groups.find(g => g.id === groupId)?.name ?? groupId;
    setGroups(prev => prev.filter(g => g.id !== groupId));
    setSelectedId(null);
    setDetailTab("overview");
    setShowDeleteConfirm(false);
    setEditingGroup(null);
    add({ type: "info", title: `${name} deleted` });
  };

  // ── Inline create form values ──────────────────────────────────────────────
  const createTotalRms  = blockTotal(form.rooms);
  const createNights    = Math.max(1, Math.round((new Date(form.checkout).getTime() - new Date(form.checkin).getTime()) / 86400000));
  const createEstVal    = blockValue(form.rooms, createNights);

  // ────────────────────────────────────────────────────────────────────────────
  return (
    <div className="relative">

      {/* ── Quick Create Modal ─────────────────────────────────────────────── */}
      {showCreate && (
        <Drawer eyebrow="New group · saved as tentative" title="New group booking" onClose={() => setShowCreate(false)}
          footer={<>
            <MainButton onClick={doCreateGroup}><CheckCircle2 size={16} />Create group booking</MainButton>
            <PlainButton onClick={() => setShowCreate(false)}>Cancel</PlainButton>
          </>}>
            <div className="space-y-5">
              {/* Group name + type */}
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Group Name <span style={{ color: ERROR }}>*</span></label>
                  <input value={form.name} onChange={e => upd("name", e.target.value)} placeholder="e.g. Zenith Bank Team Offsite" aria-label="e.g. Zenith Bank Team Offsite"
                    className={controlClass} style={controlStyle()} />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Group type</label>
                  <select aria-label="Group type" value={form.type} onChange={e => upd("type", e.target.value)}
                    className={controlClass} style={controlStyle()}>
                    {allTypes.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              {/* Organizer + contact */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Organizer <span style={{ color: ERROR }}>*</span></label>
                  <input value={form.organizer} onChange={e => upd("organizer", e.target.value)} placeholder="Full name" aria-label="Full name"
                    className={controlClass} style={controlStyle()} />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Phone</label>
                  <input value={form.phone} onChange={e => upd("phone", e.target.value)} placeholder="+234 …" aria-label="+234"
                    className={controlClass} style={controlStyle()} />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Email</label>
                  <input value={form.email} onChange={e => upd("email", e.target.value)} placeholder="organizer@company.com" aria-label="organizer@company.com"
                    className={controlClass} style={controlStyle()} />
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Check-In</label>
                  <DateInput aria-label="Check-In" type="date" value={form.checkin} onChange={e => upd("checkin", e.target.value)}
                    className={controlClass} style={controlStyle()} />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Check-Out</label>
                  <DateInput aria-label="Check-Out" type="date" value={form.checkout} onChange={e => upd("checkout", e.target.value)}
                    className={controlClass} style={controlStyle()} />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Cut-off date</label>
                  <DateInput aria-label="Cut-Off Date" type="date" value={form.cutoffDate} onChange={e => upd("cutoffDate", e.target.value)}
                    className={controlClass} style={controlStyle()} />
                </div>
              </div>

              {/* Room block */}
              <div>
                <label className="mb-2 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Room block</label>
                <div className="grid grid-cols-2 gap-3">
                  {roomTypeNames().map(label => [label, label, `₦${roomPrice(label).toLocaleString()}/night`] as const).map(([label, key, rate]) => (
                    <div key={key} className="rounded-xl p-4 text-center" style={{ border: `1.5px solid ${PASS_DASH}`, backgroundColor: "white" }}>
                      <p className="text-xs font-bold" style={{ color: PASS_MUTED }}>{label}</p>
                      <p className="text-xs mb-3" style={{ color: PASS_MUTED, opacity: 0.7 }}>{rate}</p>
                      <div className="flex items-center justify-center gap-3">
                        <button aria-label={`One fewer ${label} room`} onClick={() => setForm(p => ({ ...p, rooms: { ...p.rooms, [key]: Math.max(0, (p.rooms[key] ?? 0) - 1) } }))}
                          className="w-7 h-7 rounded-full flex items-center justify-center font-bold"
                          style={{ backgroundColor: PASS_BG, border: `1.5px solid ${PASS_DASH}`, color: PASS_MUTED, fontSize: 18, lineHeight: 1 }}>−</button>
                        <span className="text-xl font-bold w-6 text-center" style={{ color: TEXT, fontFamily: mono }}>{form.rooms[key] ?? 0}</span>
                        <button aria-label={`One more ${label} room`} onClick={() => setForm(p => ({ ...p, rooms: { ...p.rooms, [key]: (p.rooms[key] ?? 0) + 1 } }))}
                          className="w-7 h-7 rounded-full flex items-center justify-center font-bold"
                          style={{ backgroundColor: TEAL_INK, color: "white", fontSize: 18, lineHeight: 1 }}>+</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Rate plan + live estimate */}
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Rate plan</label>
                  <select aria-label="Rate Plan" value={form.ratePlan} onChange={e => upd("ratePlan", e.target.value)}
                    className={controlClass} style={controlStyle()}>
                    {RATE_PLANS.map(r => <option key={r}>{r}</option>)}
                  </select>
                </div>
                <div className="rounded-xl p-4 flex flex-col justify-center" style={{ backgroundColor: `${TEAL}0D`, border: `1.5px solid ${TEAL}28` }}>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: PASS_MUTED }}>{createTotalRms} rooms · {createNights} nights</span>
                    <span className="font-bold" style={{ color: TEAL_INK }}>{form.type}</span>
                  </div>
                  <p className="text-xl font-bold" style={{ color: TEAL_INK, fontFamily: mono }}>₦{createEstVal.toLocaleString()}</p>
                  <p className="text-xs mt-0.5" style={{ color: PASS_MUTED }}>Estimated value (excl. taxes)</p>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="mb-1.5 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Notes</label>
                <textarea value={form.notes} onChange={e => upd("notes", e.target.value)} placeholder="Special requirements, inclusions, concessions…" aria-label="Special requirements, inclusions, concessions" rows={2}
                  className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} />
              </div>
            </div>

        </Drawer>
      )}

      {/* ── Page header ────────────────────────────────────────────────────── */}
      <PageHeader title="Group bookings" sub="Room blocks for weddings, conferences and companies: pick-up, rooming lists and the group bill."
        actions={<BtnP label="New group" icon={Plus} onClick={() => setShowCreate(true)} />} />

      <div className="flex flex-col gap-5 items-stretch md:flex-row md:items-start">

        {/* ── Left column: KPI strip + filter + table ─────────────────────── */}
        <div className={selectedId ? "hidden w-80 flex-shrink-0 md:block" : "min-w-0 flex-1"}>

          {/* KPI strip — hidden when detail panel is open */}
          {!selectedId && (
            <div className="grid grid-cols-2 gap-4 mb-5 lg:grid-cols-4">
              {([
                ["Active Groups",  String(groups.length),                        "Confirmed & Tentative", Users,        TEAL   ],
                ["Rooms Blocked",  String(totalBlock),                           "Across all groups",      BedDouble,    BRAND_COLOR.solid],
                ["Guests Assigned",String(totalPickedUp),                        "Rooming list total",     UserCheck,    SUCCESS],
                ["Est. Revenue",   fmtN(totalRevenue),    "Combined value",         DollarSign,   ORANGE ],
              ] as [string,string,string,React.ElementType,string][]).map(([label, value, sub, Icon, accent]) => (
                <StatCard key={label} label={label} value={value} sub={sub} icon={Icon} accent={accent} />
              ))}
            </div>
          )}

          {/* Search + type filter */}
          <FilterBar query={searchTerm} onQuery={setSearchTerm} placeholder="Search groups" />
          {!selectedId && <FilterBar chips={filterOptions.map(t => ({ id: t, label: t, count: t === "All" ? groups.length : groups.filter(g => g.type === t).length }))}
            chip={filterType} onChip={setFilterType}>
            <PlainButton onClick={() => setShowTypeManager(v => !v)} className="!h-9"><Settings size={14} />Group types</PlainButton>
          </FilterBar>}

          {/* Type manager panel */}
          {showTypeManager && (
            <div className="rounded-xl mb-4 overflow-hidden" style={{ border: `1.5px solid ${TEAL}30`, backgroundColor: `${TEAL}06` }}>
              <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: `1px solid ${TEAL}20` }}>
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: TEAL_INK }}>Manage group types</p>
                <p className="text-xs" style={{ color: PASS_MUTED }}>Types in use appear as filter pills automatically</p>
              </div>
              <div className="p-3 flex flex-wrap gap-2">
                {allTypes.map(t => {
                  const inUse = groups.some(g => g.type === t);
                  const inConfig = groupTypes.includes(t);
                  return (
                    <div key={t} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold"
                      style={{ backgroundColor: "white", border: `1.5px solid ${inUse ? TEAL + "40" : PASS_BORDER}`, color: inUse ? TEAL : PASS_MUTED }}>
                      {t}
                      {inUse && <span className="font-normal opacity-60" style={{ fontSize: 12 }}>in use</span>}
                      {!inUse && inConfig && (
                        <button onClick={() => { setGroupTypes(prev => prev.filter(x => x !== t)); if (filterType === t) setFilterType("All"); }}
                          className="ml-1 opacity-50 hover:opacity-100 transition-opacity" title={`Remove "${t}"`}>
                          <X size={11} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 px-3 pb-3">
                <input value={newTypeName} onChange={e => setNewTypeName(e.target.value)}
                  placeholder="New type name (e.g. Sports Team)…" aria-label="New type name (e.g. Sports Team)"
                  className="flex-1 px-3 py-2 rounded-lg text-xs outline-none"
                  style={{ border: `1.5px solid ${TEAL}40`, backgroundColor: "white" }}
                  onKeyDown={e => {
                    if (e.key === "Enter" && newTypeName.trim() && !groupTypes.includes(newTypeName.trim())) {
                      setGroupTypes(prev => [...prev, newTypeName.trim()]);
                      setNewTypeName("");
                    }
                  }} />
                <button onClick={() => {
                  const t = newTypeName.trim();
                  if (t && !groupTypes.includes(t)) { setGroupTypes(prev => [...prev, t]); setNewTypeName(""); }
                }}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-white"
                  style={{ backgroundColor: TEAL }}>
                  + Add
                </button>
              </div>
            </div>
          )}

          {/* Table: the shared list when nothing is open */}
          {!selectedId ? (
            <DataTable rows={filtered} rowKey={g => g.id} rowLabel={g => `${g.name}, ${g.status}`}
              onRow={g => { setSelectedId(g.id); setDetailTab("overview"); setAssignSlot(null); }}
              empty={{ title: "No groups found", body: "Clear the search or pick another group type." }}
              columns={[
                { label: "Group", cell: g => {
                  const cd = cutoffDays(g);
                  return <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[12px]" style={{ color: INK.caption, ...NUM }}>{g.id}</span>
                      <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: TONE.info.bg, color: BRAND_COLOR.solid }}>{g.type}</span>
                      {cd > 0 && cd <= 5 && <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>Cut-off in {cd}d</span>}
                      {cd <= 0 && <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>Cut-off passed</span>}
                    </div>
                    <p className="m-0 mt-0.5 truncate text-[14px] font-semibold" style={{ color: INK.primary }}>{g.name}</p>
                  </div>;
                } },
                { label: "Organizer", cell: g => <div className="min-w-0"><p className="m-0 truncate text-[13px]" style={{ color: INK.primary }}>{g.organizer}</p><p className="m-0 truncate text-[12px]" style={{ color: INK.caption }}>{g.email}</p></div>, phoneHide: true },
                { label: "Dates", cell: g => <div><p className="m-0 text-[13px]" style={{ color: INK.primary }}>{fmtDate(g.checkin)}</p><p className="m-0 text-[12px]" style={{ color: INK.caption }}>{g.nights} night{g.nights === 1 ? "" : "s"} · out {fmtDate(g.checkout)}</p></div> },
                { label: "Rooms", align: "right", cell: g => <span style={NUM}>{totalBlocked(g)}</span> },
                { label: "Pick-up", cell: g => {
                  const pct = pickupPct(g), tone = pct >= 80 ? TONE.success : pct >= 50 ? TONE.warning : TONE.danger;
                  return <div className="w-28">
                    <div className="mb-1 flex justify-between text-[12px]"><span className="font-semibold" style={{ color: tone.ink, ...NUM }}>{pct}%</span><span style={{ color: INK.caption, ...NUM }}>{g.rooming.length}/{totalBlocked(g)}</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: TONE.neutral.bg }}><div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: tone.ink }} /></div>
                  </div>;
                } },
                { label: "Value", align: "right", cell: g => <span className="font-semibold" style={NUM}>{fmtN(g.estValue)}</span> },
                { label: "Status", align: "right", cell: g => { const sc = statusColor(g.status); return <span className="rounded-full px-2.5 py-1 text-[12px] font-semibold" style={{ backgroundColor: sc.bg, color: sc.text }}>{g.status}</span>; } },
              ]} />
          ) : (
            // Beside an open group: a short list to hop between groups.
            <ul className="m-0 list-none overflow-hidden rounded-2xl border bg-white p-0" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }} aria-label="Groups">
              {filtered.map(g => {
                const on = selectedId === g.id;
                return <li key={g.id} style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
                  <button type="button" aria-current={on || undefined} onClick={() => { setSelectedId(on ? null : g.id); setDetailTab("overview"); setAssignSlot(null); }}
                    className="block w-full px-4 py-3 text-left transition-colors duration-150 hover:bg-[rgba(45,91,255,0.04)]"
                    style={{ backgroundColor: on ? TONE.info.bg : undefined, boxShadow: on ? `inset 3px 0 0 ${BRAND_COLOR.solid}` : undefined }}>
                    <span className="block text-[12px]" style={{ color: INK.caption, ...NUM }}>{g.id} · {g.type}</span>
                    <span className="block truncate text-[14px] font-semibold" style={{ color: INK.primary }}>{g.name}</span>
                    <span className="block truncate text-[12px]" style={{ color: INK.secondary }}>{g.organizer} · {fmtDate(g.checkin)}</span>
                  </button>
                </li>;
              })}
              {filtered.length === 0 && <li className="px-4 py-6 text-center text-[13px]" style={{ color: INK.secondary }}>No groups match.</li>}
            </ul>
          )}
        </div>

        {/* ── Right column: Detail panel ──────────────────────────────────── */}
        {selectedId && selectedG && (() => {
          const g        = selectedG;
          const stage    = statusStage(g);
          const cd       = cutoffDays(g);
          const pct      = pickupPct(g);
          const total    = totalBlocked(g);
          const sc       = statusColor(g.status);
          const charges  = g.folio.filter(l => l.category !== "payment").reduce((s, l) => s + l.amount, 0);
          const payments = Math.abs(g.folio.filter(l => l.category === "payment").reduce((s, l) => s + l.amount, 0));
          const vat      = Math.round(charges * 0.075);
          const balance  = charges + vat - payments;
          const nextBtnLabel = stage === 0 ? "Send Contract" : stage === 1 ? "Mark Confirmed" : stage === 2 ? "Set Active" : stage === 3 ? "Mark Departed" : "Completed";

          return (
            <div className="flex-1 rounded-2xl overflow-hidden bg-white flex flex-col" style={{ border: `1px solid ${SURFACE.line}`, boxShadow: CARD_SHADOW, minWidth: 0 }}>

              {/* Panel header */}
              <div className="px-5 py-4" style={{ backgroundColor: "#FFFFFF", borderBottom: `1px solid ${SURFACE.line}` }}>
                <button type="button" onClick={() => { setSelectedId(null); setDetailTab("overview"); setAssignSlot(null); setEditingFolio(false); }}
                  className="mb-2 inline-flex items-center gap-1 text-[13px] font-semibold md:hidden" style={{ color: BRAND_COLOR.solid }}>
                  <ChevronLeft size={15} />All groups
                </button>
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-[12px]" style={{ color: INK.caption, ...NUM }}>{g.id}</span>
                      <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: TONE.info.bg, color: BRAND_COLOR.solid }}>{g.type}</span>
                    </div>
                    <h2 className="m-0 truncate text-[18px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{g.name}</h2>
                    <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.secondary }}>{g.organizer} · {g.email}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    <span className="rounded-full px-2.5 py-1 text-[12px] font-semibold" style={{ backgroundColor: sc.bg, color: sc.text }}>{g.status}</span>
                    <button aria-label="Close" onClick={() => { setSelectedId(null); setDetailTab("overview"); setAssignSlot(null); setEditingFolio(false); }}
                      className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[rgba(17,19,40,0.06)]" style={{ color: INK.secondary }}>
                      <X size={16} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Status pipeline */}
              <div className="px-5 py-3" style={{ backgroundColor: PASS_BG, borderBottom: `1px solid ${PASS_BORDER}` }}>
                <div className="flex items-center">
                  {STATUS_PIPELINE.map((s, i) => (
                    <React.Fragment key={s}>
                      <div className="flex flex-col items-center">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center mb-1"
                          style={{ backgroundColor: i <= stage ? TEAL : PASS_DASH }}>
                          {i < stage
                            ? <CheckCircle2 size={12} color="white" />
                            : <span className="w-2 h-2 rounded-full block" style={{ backgroundColor: i === stage ? "white" : PASS_MUTED }} />}
                        </div>
                        <p className="text-center font-bold" style={{ fontSize: 12, color: i <= stage ? TEAL : PASS_MUTED }}>{s}</p>
                      </div>
                      {i < STATUS_PIPELINE.length - 1 && (
                        <div className="flex-1 h-0.5 mx-1 mb-3.5" style={{ backgroundColor: i < stage ? TEAL : PASS_DASH }} />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Tabs */}
              <div className="flex" style={{ borderBottom: `1.5px solid ${PASS_BORDER}`, backgroundColor: PASS_BG }}>
                {(["overview", "rooming", "folio", "contract"] as const).map(t => (
                  <button key={t} onClick={() => setDetailTab(t)}
                    className="flex-1 py-3 text-[13px] font-semibold transition-colors"
                    style={{ borderBottom: `2px solid ${detailTab === t ? TEAL : "transparent"}`, color: detailTab === t ? TEAL : PASS_MUTED }}>
                    {t === "rooming" ? `Rooming (${g.rooming.length}/${total})` : t.charAt(0).toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </div>

              {/* Tab content */}
              <div className="flex-1 overflow-y-auto" style={{ backgroundColor: PASS_BG }}>

                {/* ── Overview tab ─────────────────────────────────────────── */}
                {detailTab === "overview" && (
                  <div className="p-5 space-y-4">
                    {cd > 0 && cd <= 5 && editingGroup !== g.id && (
                      <div className="flex items-center gap-2 p-3 rounded-xl text-sm font-semibold" style={{ backgroundColor: TONE.warning.bg, border: `1.5px solid ${ORANGE}30`, color: TONE.warning.ink }}>
                        <AlertTriangle size={15} /> Cut-off in {cd} day{cd !== 1 ? "s" : ""} — confirm unassigned rooms
                      </div>
                    )}
                    {cd <= 0 && editingGroup !== g.id && (
                      <div className="flex items-center gap-2 p-3 rounded-xl text-sm font-semibold" style={{ backgroundColor: TONE.danger.bg, border: `1.5px solid ${ERROR}30`, color: ERROR }}>
                        <AlertTriangle size={15} /> Cut-off has passed — room block is frozen
                      </div>
                    )}

                    {editingGroup === g.id ? (
                      <div className="space-y-3">
                        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: PASS_MUTED }}>Edit group details</p>

                        {/* Contact fields */}
                        {([["Organizer","organizer","text"],["Phone","phone","tel"],["Email","email","email"]] as [string,string,string][]).map(([label,field,type]) => (
                          <div key={field}>
                            <label className="mb-1 block text-[13px] font-semibold" style={{ color: INK.secondary }}>{label}</label>
                            <TextOrDate aria-label={label} type={type} value={editForm[field] ?? ""} onChange={e => setEditForm(p => ({ ...p, [field]: e.target.value }))}
                              className={controlClass}
                              style={controlStyle()} />
                          </div>
                        ))}

                        {/* Date fields */}
                        <div className="grid grid-cols-3 gap-2">
                          {([["Check-In","checkin"],["Check-Out","checkout"],["Cut-Off","cutoffDate"]] as [string,string][]).map(([label,field]) => (
                            <div key={field}>
                              <label className="mb-1 block text-[13px] font-semibold" style={{ color: INK.secondary }}>{label}</label>
                              <DateInput aria-label={label} type="date" value={editForm[field] ?? ""} onChange={e => setEditForm(p => ({ ...p, [field]: e.target.value }))}
                                className={controlClass}
                                style={controlStyle()} />
                            </div>
                          ))}
                        </div>

                        {/* Rate plan */}
                        <div>
                          <label className="mb-1 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Rate plan</label>
                          <select aria-label="Rate Plan" value={editForm.ratePlan ?? g.ratePlan} onChange={e => setEditForm(p => ({ ...p, ratePlan: e.target.value }))}
                            className={controlClass}
                            style={controlStyle()}>
                            {RATE_PLANS.map(rp => <option key={rp} value={rp}>{rp}</option>)}
                          </select>
                        </div>

                        {/* Room allocation steppers */}
                        <div>
                          <label className="block text-xs font-bold mb-2" style={{ color: PASS_MUTED }}>Room allocation</label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {roomTypeNames().map(rt => {
                              const cur: Record<string, number> = editForm.rooms ?? g.rooms;
                              const val = cur[rt] ?? 0;
                              return (
                                <div key={rt} className="flex flex-col items-center gap-1 p-3 rounded-xl" style={{ backgroundColor: "white", border: `1.5px solid ${PASS_BORDER}` }}>
                                  <p className="text-xs font-bold" style={{ color: PASS_MUTED }}>{rt}</p>
                                  <div className="flex items-center gap-2">
                                    <button aria-label={`One fewer ${rt} room`} onClick={() => setEditForm(p => ({ ...p, rooms: { ...cur, [rt]: Math.max(0, val - 1) } }))}
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold"
                                      style={{ backgroundColor: PASS_DASH, color: TEXT }}>−</button>
                                    <span className="text-lg font-bold w-6 text-center" style={{ color: TEXT, fontFamily: mono }}>{val}</span>
                                    <button aria-label={`One more ${rt} room`} onClick={() => setEditForm(p => ({ ...p, rooms: { ...cur, [rt]: val + 1 } }))}
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold"
                                      style={{ backgroundColor: TEAL_INK, color: "white" }}>+</button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Notes */}
                        <div>
                          <label className="mb-1 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Notes</label>
                          <textarea aria-label="Notes" value={editForm.notes ?? g.notes} onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))}
                            rows={3} className="w-full px-3 py-2 rounded-lg text-sm resize-none"
                            style={{ border: `1.5px solid ${PASS_BORDER}`, backgroundColor: "white", color: TEXT, outline: "none" }} />
                        </div>

                        {/* Cancellation policy */}
                        <div>
                          <label className="mb-1 block text-[13px] font-semibold" style={{ color: INK.secondary }}>Cancellation policy</label>
                          <input aria-label="Cancellation policy" type="text"
                            value={editForm.cancelPolicy ?? (g.cancelPolicy ?? "48h notice / 1 night penalty")}
                            onChange={e => setEditForm(p => ({ ...p, cancelPolicy: e.target.value }))}
                            className={controlClass}
                            style={controlStyle()} />
                        </div>

                        {/* Save / Cancel */}
                        <div className="flex gap-2 pt-1">
                          <button onClick={() => doSaveGroupEdit(g.id)}
                            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white"
                            style={{ backgroundColor: TEAL }}>Save changes</button>
                          <button onClick={() => { setEditingGroup(null); setShowDeleteConfirm(false); }}
                            className="flex-1 py-2.5 rounded-xl text-xs font-bold"
                            style={{ border: `1.5px solid ${PASS_BORDER}`, color: PASS_MUTED, backgroundColor: "white" }}>Cancel</button>
                        </div>

                        {/* Delete zone */}
                        {showDeleteConfirm ? (
                          <div className="p-4 rounded-xl space-y-3" style={{ backgroundColor: TONE.danger.bg, border: `1.5px solid ${ERROR}30` }}>
                            <p className="text-sm font-bold" style={{ color: ERROR }}>Delete {g.name}?</p>
                            <p className="text-xs" style={{ color: PASS_MUTED }}>This cannot be undone. All rooming and folio data will be lost.</p>
                            <div className="flex gap-2">
                              <button onClick={() => doDeleteGroup(g.id)}
                                className="flex-1 py-2 rounded-lg text-xs font-bold text-white"
                                style={{ backgroundColor: ERROR }}>Yes, Delete</button>
                              <button onClick={() => setShowDeleteConfirm(false)}
                                className="flex-1 py-2 rounded-lg text-xs font-bold"
                                style={{ border: `1.5px solid ${PASS_BORDER}`, color: PASS_MUTED, backgroundColor: "white" }}>Keep group</button>
                            </div>
                          </div>
                        ) : (
                          <button onClick={() => setShowDeleteConfirm(true)}
                            className="w-full py-2 rounded-xl text-xs font-bold"
                            style={{ border: `1.5px solid ${ERROR}30`, color: ERROR, backgroundColor: TONE.danger.bg }}>
                            Delete This Group
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          {([
                            ["Check-in",    fmtDate(g.checkin),  CalendarDays ],
                            ["Check-out",   fmtDate(g.checkout), CalendarDays ],
                            ["Nights",      String(g.nights), Clock        ],
                            ["Cut-off",     fmtDate(g.cutoffDate), AlertTriangle],
                            ["Rate Plan",   g.ratePlan,       DollarSign   ],
                            ["Total Rooms", String(total),    BedDouble    ],
                          ] as [string, string, React.ElementType][]).map(([label, value, Icon]) => (
                            <div key={label} className="flex items-center gap-3 p-3 rounded-xl" style={{ backgroundColor: "white", border: `1px solid ${PASS_BORDER}` }}>
                              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}10` }}>
                                <Icon size={15} style={{ color: TEAL_INK }} />
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold uppercase" style={{ fontSize: 12, color: PASS_MUTED }}>{label}</p>
                                <p className="font-semibold text-sm mt-0.5 truncate" style={{ color: TEXT }}>{value}</p>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="p-4 rounded-xl" style={{ backgroundColor: "white", border: `1px solid ${PASS_BORDER}` }}>
                          <div className="flex justify-between text-xs mb-2">
                            <span className="font-bold uppercase tracking-wider" style={{ color: PASS_MUTED }}>Pick-up progress</span>
                            <span className="font-bold" style={{ color: pct >= 80 ? SUCCESS : pct >= 50 ? ORANGE : ERROR, fontFamily: mono }}>{pct}% · {g.rooming.length}/{total}</span>
                          </div>
                          <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: PASS_DASH }}>
                            <div className="h-2 rounded-full" style={{ width: `${pct}%`, backgroundColor: pct >= 80 ? SUCCESS : pct >= 50 ? ORANGE : ERROR }} />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {roomTypeNames().map(type => [type, g.rooms[type] ?? 0, `₦${roomPrice(type).toLocaleString()} a night`] as const).map(([type, count, rate]) => (
                            <div key={type} className="text-center p-3 rounded-xl" style={{ backgroundColor: "white", border: `1px solid ${PASS_BORDER}` }}>
                              <p className="text-xs font-bold" style={{ color: PASS_MUTED }}>{type}</p>
                              <p className="text-2xl font-bold my-1" style={{ color: count > 0 ? TEXT : PASS_DASH, fontFamily: mono }}>{count}</p>
                              <p className="text-xs" style={{ color: PASS_MUTED }}>{rate}</p>
                            </div>
                          ))}
                        </div>

                        {g.notes && (
                          <div className="px-4 py-3 rounded-xl text-sm italic" style={{ backgroundColor: "white", border: `1px solid ${PASS_BORDER}`, color: PASS_MUTED }}>
                            "{g.notes}"
                          </div>
                        )}

                        <div className="flex gap-2">
                          <button onClick={() => doAdvanceStatus(g)} disabled={stage >= 4}
                            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5"
                            style={{ backgroundColor: stage < 4 ? TEAL : PASS_DASH }}>
                            <ArrowRight size={13} />{nextBtnLabel}
                          </button>
                          <button onClick={() => {
                            setEditForm({
                              organizer: g.organizer, phone: g.phone, email: g.email,
                              checkin: g.checkin, checkout: g.checkout, cutoffDate: g.cutoffDate,
                              ratePlan: g.ratePlan, notes: g.notes,
                              rooms: { ...g.rooms },
                              cancelPolicy: g.cancelPolicy ?? "48h notice / 1 night penalty",
                            });
                            setEditingGroup(g.id);
                          }}
                            className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
                            style={{ border: `1.5px solid ${PASS_BORDER}`, color: TEXT, backgroundColor: "white" }}>
                            <Edit3 size={13} />Edit
                          </button>
                          <button aria-label="Download" onClick={() => add({ type: "info", title: `PDF — ${g.id}` })}
                            className="px-3 py-2.5 rounded-xl text-xs font-bold flex items-center"
                            style={{ border: `1.5px solid ${PASS_BORDER}`, color: PASS_MUTED, backgroundColor: "white" }}>
                            <Download size={13} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* ── Rooming list tab ─────────────────────────────────────── */}
                {detailTab === "rooming" && (
                  <div>
                    <div className="flex items-center justify-between px-5 py-3 sticky top-0 z-10" style={{ backgroundColor: TONE.neutral.bg, borderBottom: `1px solid ${PASS_BORDER}` }}>
                      <p className="text-xs font-bold uppercase tracking-widest" style={{ color: PASS_MUTED }}>{g.rooming.length} of {total} slots assigned</p>
                      <button onClick={() => add({ type: "info", title: "Rooming list exported" })} className="flex items-center gap-1 text-xs font-bold" style={{ color: TEAL_INK }}>
                        <Download size={11} />CSV
                      </button>
                    </div>
                    <table className="w-full text-sm">
                      <thead>
                        <tr style={{ backgroundColor: "white", borderBottom: `1px solid ${PASS_BORDER}` }}>
                          {["#", "GUEST", "TYPE", "ROOM", "STATUS", ""].map(h => (
                            <th key={h} className={`px-4 py-2.5 font-bold ${h === "" ? "text-right" : "text-left"}`} style={{ fontSize: 12, color: PASS_MUTED }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {Array.from({ length: total }, (_, idx) => {
                          const roomTypes = blockSlots(g.rooms);
                          const guest = g.rooming[idx];
                          const rType = roomTypes[idx] || roomTypeNames()[0];
                          const rsc   = guest ? roomingStatusColor(guest.status) : null;
                          return (
                            <tr key={idx} style={{ borderBottom: `1px solid ${PASS_DASH}`, backgroundColor: idx % 2 === 0 ? "white" : SURFACE.subtle }}>
                              <td className="px-4 py-3 font-bold" style={{ color: PASS_MUTED, fontFamily: mono, fontSize: 12 }}>{String(idx + 1).padStart(2, "0")}</td>
                              <td className="px-4 py-3">
                                {guest ? (
                                  <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}18` }}>
                                      <User size={12} style={{ color: TEAL_INK }} />
                                    </div>
                                    <span className="font-semibold" style={{ color: TEXT }}>{guest.name}</span>
                                  </div>
                                ) : (
                                  <span style={{ color: PASS_MUTED }}>Slot {idx + 1}</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-xs font-semibold" style={{ color: PASS_MUTED }}>{guest ? guest.type : rType}</td>
                              <td className="px-4 py-3 text-xs" style={{ color: guest ? TEXT : PASS_MUTED, fontFamily: mono }}>{guest ? guest.room : "—"}</td>
                              <td className="px-4 py-3">
                                {rsc
                                  ? <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ backgroundColor: rsc.bg, color: rsc.text }}>{guest!.status}</span>
                                  : <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ backgroundColor: TONE.neutral.bg, color: MUTED }}>Unassigned</span>}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {assignSlot === idx ? (
                                  <div className="flex items-center gap-1 justify-end">
                                    <input value={assignName} onChange={e => setAssignName(e.target.value)}
                                      placeholder="Guest name…" aria-label="Guest name" autoFocus
                                      className="px-2 py-1.5 text-xs rounded-lg outline-none"
                                      style={{ border: `1.5px solid ${TEAL}`, width: 120 }}
                                      onKeyDown={e => e.key === "Enter" && doAssign(g.id, idx)} />
                                    <button onClick={() => doAssign(g.id, idx)} className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white" style={{ backgroundColor: TEAL_INK }}>OK</button>
                                    <button onClick={() => { setAssignSlot(null); setAssignName(""); }} className="px-2 py-1.5 rounded-lg text-xs" style={{ color: PASS_MUTED }}>✕</button>
                                  </div>
                                ) : (
                                  <button onClick={() => { setAssignSlot(idx); setAssignName(""); }}
                                    className="text-xs px-3 py-1.5 rounded-lg font-bold"
                                    style={{ border: `1.5px solid ${guest ? PASS_BORDER : TEAL}28`, color: guest ? PASS_MUTED : TEAL, backgroundColor: guest ? "transparent" : `${TEAL}08` }}>
                                    {guest ? "Reassign" : "Assign"}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* ── Folio tab ────────────────────────────────────────────── */}
                {detailTab === "folio" && (
                  <div>
                    <div className="flex items-center justify-between px-5 py-3 sticky top-0 z-10" style={{ backgroundColor: TONE.neutral.bg, borderBottom: `1px solid ${PASS_BORDER}` }}>
                      <p className="text-xs font-bold uppercase tracking-widest" style={{ color: PASS_MUTED }}>Master Folio — {g.id}</p>
                      <button onClick={() => setEditingFolio(v => !v)} className="flex items-center gap-1 text-xs font-bold" style={{ color: editingFolio ? ORANGE : TEAL }}>
                        <Plus size={11} />{editingFolio ? "Done" : "Add Charge"}
                      </button>
                    </div>
                    {editingFolio && (
                      <div className="px-5 py-3 flex items-center gap-2" style={{ backgroundColor: `${TEAL}08`, borderBottom: `1px solid ${PASS_BORDER}` }}>
                        <input value={newCharge.description} onChange={e => setNewCharge(p => ({ ...p, description: e.target.value }))}
                          placeholder="Description (e.g. Welcome dinner)" aria-label="Description (e.g. Welcome dinner)"
                          className="flex-1 px-3 py-2 rounded-lg text-xs outline-none" style={{ border: `1.5px solid ${TEAL}40`, backgroundColor: "white" }} />
                        <input value={newCharge.amount} onChange={e => setNewCharge(p => ({ ...p, amount: e.target.value }))}
                          placeholder="Amount (₦)" aria-label="Amount (₦)" type="number"
                          className="w-28 px-3 py-2 rounded-lg text-xs outline-none" style={{ border: `1.5px solid ${TEAL}40`, backgroundColor: "white" }} />
                        <button onClick={() => {
                          if (!newCharge.description || !newCharge.amount) return;
                          setGroups(prev => prev.map(x => x.id === g.id ? {
                            ...x, folio: [...x.folio, { id: x.folio.length + 1, description: newCharge.description, amount: Number(newCharge.amount), date: "2026-06-24", category: "extra" as const }],
                          } : x));
                          setNewCharge({ description: "", amount: "" });
                          add({ type: "success", title: "Charge added to folio" });
                        }} className="px-4 py-2 rounded-lg text-xs font-bold text-white" style={{ backgroundColor: TEAL_INK }}>Add</button>
                      </div>
                    )}
                    <table className="w-full text-sm">
                      <thead>
                        <tr style={{ backgroundColor: "white", borderBottom: `1px solid ${PASS_BORDER}` }}>
                          <th className="px-5 py-2.5 text-left font-bold" style={{ fontSize: 12, color: PASS_MUTED }}>DESCRIPTION</th>
                          <th className="px-5 py-2.5 text-left font-bold" style={{ fontSize: 12, color: PASS_MUTED }}>DATE</th>
                          <th className="px-5 py-2.5 text-right font-bold" style={{ fontSize: 12, color: PASS_MUTED }}>AMOUNT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {g.folio.map(line => (
                          <tr key={line.id} style={{ borderBottom: `1px solid ${PASS_DASH}`, backgroundColor: line.category === "payment" ? TONE.success.bg : "white" }}>
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: line.category === "payment" ? SUCCESS : line.category === "room" ? TEAL : line.category === "fnb" ? ORANGE : BRAND_COLOR.solid }} />
                                <span style={{ color: TEXT }}>{line.description}</span>
                              </div>
                            </td>
                            <td className="px-5 py-3 text-xs" style={{ color: PASS_MUTED, fontFamily: mono }}>{fmtDate(line.date)}</td>
                            <td className="px-5 py-3 text-right font-semibold" style={{ color: line.category === "payment" ? SUCCESS : TEXT, fontFamily: mono }}>
                              {line.category === "payment" ? "–" : ""}₦{Math.abs(line.amount).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                        <tr style={{ backgroundColor: SURFACE.subtle, borderBottom: `1.5px dashed ${PASS_DASH}` }}>
                          <td className="px-5 py-2.5 text-xs font-semibold" style={{ color: PASS_MUTED }}>VAT (7.5%)</td>
                          <td></td>
                          <td className="px-5 py-2.5 text-right font-semibold text-xs" style={{ color: PASS_MUTED, fontFamily: mono }}>₦{vat.toLocaleString()}</td>
                        </tr>
                      </tbody>
                      <tfoot>
                        <tr style={{ backgroundColor: PASS_BG, borderTop: `1.5px solid ${PASS_BORDER}` }}>
                          <td className="px-5 py-4 font-bold text-sm" style={{ color: TEXT }}>Balance due</td>
                          <td></td>
                          <td className="px-5 py-4 text-right font-bold text-lg" style={{ color: balance > 0 ? ORANGE : SUCCESS, fontFamily: mono }}>₦{balance.toLocaleString()}</td>
                        </tr>
                      </tfoot>
                    </table>
                    {paymentInput.show && paymentInput.groupId === g.id && (
                      <div className="px-5 py-3 flex items-center gap-2" style={{ backgroundColor: `${SUCCESS}08`, borderTop: `1px solid ${PASS_BORDER}` }}>
                        <span className="text-xs font-bold" style={{ color: PASS_MUTED }}>Amount (₦)</span>
                        <input value={paymentInput.amount} onChange={e => setPaymentInput(p => ({ ...p, amount: e.target.value }))}
                          placeholder="e.g. 500000" aria-label="e.g. 500000" type="number" autoFocus
                          className="flex-1 px-3 py-2 rounded-lg text-xs outline-none" style={{ border: `1.5px solid ${SUCCESS}40`, backgroundColor: "white" }} />
                        <button onClick={() => {
                          const amt = Number(paymentInput.amount);
                          if (!amt || amt <= 0) return;
                          setGroups(prev => prev.map(x => x.id === g.id ? {
                            ...x,
                            depositPaid: x.depositPaid + amt,
                            folio: [...x.folio, { id: x.folio.length + 1, description: `Payment received`, amount: -amt, date: "2026-06-24", category: "payment" as const }],
                          } : x));
                          add({ type: "success", title: `₦${amt.toLocaleString()} recorded — ${g.id}` });
                          setPaymentInput({ show: false, amount: "", groupId: "" });
                        }} className="px-4 py-2 rounded-lg text-xs font-bold text-white" style={{ backgroundColor: SUCCESS }}>Record</button>
                        <button onClick={() => setPaymentInput({ show: false, amount: "", groupId: "" })} className="px-2 py-2 text-xs" style={{ color: PASS_MUTED }}>✕</button>
                      </div>
                    )}
                    <div className="px-5 py-4 flex gap-2">
                      <button onClick={() => add({ type: "info", title: `Invoice sent — ${g.id}` })} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white" style={MAIN_FILL}>
                        Send Invoice
                      </button>
                      <button onClick={() => setPaymentInput({ show: !paymentInput.show || paymentInput.groupId !== g.id, amount: "", groupId: g.id })} className="flex-1 py-2.5 rounded-xl text-xs font-bold" style={{ border: `1.5px solid ${paymentInput.show && paymentInput.groupId === g.id ? SUCCESS : PASS_BORDER}`, color: paymentInput.show && paymentInput.groupId === g.id ? SUCCESS : PASS_MUTED, backgroundColor: "white" }}>
                        Record Payment
                      </button>
                    </div>
                  </div>
                )}

                {/* ── Contract tab ─────────────────────────────────────────── */}
                {detailTab === "contract" && (
                  <div className="p-5 space-y-4">
                    <div className="rounded-xl p-4 flex items-center gap-3" style={{ backgroundColor: g.contractSigned ? TONE.success.bg : g.contractSent ? TONE.warning.bg : "white", border: `1.5px solid ${g.contractSigned ? SUCCESS + "30" : g.contractSent ? ORANGE + "30" : PASS_BORDER}` }}>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: g.contractSigned ? `${SUCCESS}15` : g.contractSent ? `${ORANGE}15` : PASS_BORDER }}>
                        {g.contractSigned ? <CheckCircle2 size={20} style={{ color: SUCCESS }} /> : g.contractSent ? <Clock size={20} style={{ color: ORANGE_INK }} /> : <FileText size={20} style={{ color: PASS_MUTED }} />}
                      </div>
                      <div>
                        <p className="font-bold text-sm" style={{ color: TEXT }}>{g.contractSigned ? "Contract Signed" : g.contractSent ? "Contract Sent — Awaiting Signature" : "Contract Not Sent"}</p>
                        <p className="text-xs mt-0.5" style={{ color: PASS_MUTED }}>{g.contractSigned ? "Organizer has signed. Booking confirmed." : g.contractSent ? `Sent to ${g.email}` : "Contract has not been issued yet."}</p>
                      </div>
                    </div>

                    <div className="rounded-xl overflow-hidden" style={{ border: `1.5px solid ${PASS_BORDER}` }}>
                      <div className="px-4 py-2.5" style={{ backgroundColor: TONE.neutral.bg }}>
                        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: PASS_MUTED }}>Contract terms</p>
                      </div>
                      {([
                        ["Rate Plan",        g.ratePlan],
                        ["Cut-off date",     fmtDate(g.cutoffDate)],
                        ["Deposit Required", `${g.depositPct}% of est. value`],
                        ["Cancellation",     g.cancelPolicy ?? "48h notice / 1 night penalty"],
                        ["Room Block",       `${total} rooms held until cut-off`],
                      ]).map(([label, value]) => (
                        <div key={label} className="flex justify-between px-4 py-2.5 text-sm" style={{ borderTop: `1px solid ${PASS_DASH}` }}>
                          <span style={{ color: PASS_MUTED }}>{label}</span>
                          <span className="font-semibold" style={{ color: TEXT }}>{value}</span>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl overflow-hidden" style={{ border: `1.5px solid ${PASS_BORDER}` }}>
                      <div className="px-4 py-2.5" style={{ backgroundColor: TONE.neutral.bg }}>
                        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: PASS_MUTED }}>Payment schedule</p>
                      </div>
                      {([
                        [`Deposit (${g.depositPct}%)`, `₦${Math.round(g.estValue * g.depositPct / 100).toLocaleString()}`, g.depositPaid > 0, "On contract signing"],
                        ["Balance",                     `₦${Math.round(g.estValue * (1 - g.depositPct / 100) * 1.075).toLocaleString()}`, false, "On check-in"],
                      ] as [string, string, boolean, string][]).map(([label, amount, paid, due]) => (
                        <div key={label} className="flex items-center justify-between px-4 py-3" style={{ borderTop: `1px solid ${PASS_DASH}` }}>
                          <div>
                            <p className="font-semibold text-sm" style={{ color: TEXT }}>{label}</p>
                            <p className="text-xs" style={{ color: PASS_MUTED }}>{due}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-sm" style={{ color: TEXT, fontFamily: mono }}>{amount}</p>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: paid ? TONE.success.bg : TONE.warning.bg, color: paid ? SUCCESS : TONE.warning.ink }}>{paid ? "Paid" : "Pending"}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      {!g.contractSent && (
                        <button onClick={() => { setGroups(prev => prev.map(x => x.id === g.id ? { ...x, contractSent: true } : x)); add({ type: "success", title: "Contract sent", body: g.email }); }}
                          className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5" style={{ backgroundColor: TEAL_INK }}>
                          <Send size={13} />Send Contract
                        </button>
                      )}
                      {g.contractSent && !g.contractSigned && (
                        <button onClick={() => { setGroups(prev => prev.map(x => x.id === g.id ? { ...x, contractSigned: true, status: "Confirmed" } : x)); add({ type: "success", title: "Contract signed", body: g.id }); }}
                          className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5" style={{ backgroundColor: SUCCESS }}>
                          <CheckCircle2 size={13} />Mark as Signed
                        </button>
                      )}
                      {g.contractSent && (
                        <button onClick={() => { setGroups(prev => prev.map(x => x.id === g.id ? { ...x, contractSent: true } : x)); add({ type: "info", title: "Contract resent", body: g.email }); }}
                          className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
                          style={{ border: `1.5px solid ${PASS_BORDER}`, color: PASS_MUTED, backgroundColor: "white" }}>
                          <RefreshCw size={13} />Resend
                        </button>
                      )}
                      <button onClick={() => add({ type: "info", title: `Contract PDF — ${g.id}` })}
                        className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
                        style={{ border: `1.5px solid ${PASS_BORDER}`, color: PASS_MUTED, backgroundColor: "white" }}>
                        <Download size={13} />PDF
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}

export function Waitlist({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  const ROOM_TYPES  = roomTypeNames();
  const SOURCES     = ["Walk-in", "Phone", "Online", "Referral"];

  type WLEntry = {
    id: string; guest: string; phone: string; email: string;
    type: string; dates: string; waitDays: number; priority: number;
    source: string; notes: string;
    contacted: boolean; contactedAt: string | null;
    availMatch: boolean;
  };

  const [entries, setEntries] = useState<WLEntry[]>([
    { id:"WL-018", guest:"Amara Nwosu",   phone:"+234 802 111 2233", email:"amara@nwosu.ng",   type:"Suite",    dates:"6–9 May", waitDays:2, priority:1, source:"Phone",    notes:"VIP — CEO of Nwosu Group. Prefers high floor.",              contacted:false, contactedAt:null,          availMatch:true  },
    { id:"WL-017", guest:"Kunle Badmus",  phone:"+234 803 445 6677", email:"kunle@badmus.com",  type:"Deluxe",   dates:"5–7 May", waitDays:3, priority:2, source:"Walk-in",  notes:"Travelling with spouse. Needs connecting rooms if possible.", contacted:true,  contactedAt:"Today 09:14", availMatch:false },
    { id:"WL-016", guest:"Sade Oladipo",  phone:"+234 809 900 1122", email:"sade@gmail.com",    type:"Standard", dates:"5 May",    waitDays:1, priority:3, source:"Online",   notes:"",                                                           contacted:false, contactedAt:null,          availMatch:false },
    { id:"WL-015", guest:"Emeka Obi",   phone:"+234 706 334 5566", email:"emeka@nwosu.ng",    type:"Deluxe",   dates:"14–16 May",   waitDays:5, priority:4, source:"Referral", notes:"Referred by GRP-001.",                                       contacted:true,  contactedAt:"Yesterday",   availMatch:false },
    { id:"WL-014", guest:"Funke Abosede", phone:"+234 812 667 8899", email:"funke@abosede.ng",  type:"Standard", dates:"13–15 May",   waitDays:6, priority:5, source:"Phone",    notes:"Requested ground-floor room.",                               contacted:false, contactedAt:null,          availMatch:false },
  ]);

  const [dismissed,     setDismissed]     = useState<string[]>([]);
  const [filterType,    setFilterType]    = useState("All");
  const [searchTerm,    setSearchTerm]    = useState("");
  const [showAdd,       setShowAdd]       = useState(false);
  const [editingId,     setEditingId]     = useState<string | null>(null);
  const [showPromoteId, setShowPromoteId] = useState<string | null>(null);
  const [openId,        setOpenId]        = useState<string | null>(null);
  const [roomAvailType, setRoomAvailType] = useState<string | null>("Suite");
  const [form, setForm] = useState({ guest:"", phone:"", email:"", type:"Suite", dates:"", source:"Walk-in", notes:"" });
  const upd = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const list    = entries.filter(e =>
    !dismissed.includes(e.id) &&
    (filterType === "All" || e.type === filterType) &&
    (!searchTerm || e.guest.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.phone.includes(searchTerm))
  );
  const sorted  = [...list].sort((a, b) => a.priority - b.priority);
  const matches = roomAvailType ? sorted.filter(e => e.type === roomAvailType) : [];
  const avgWait = list.length ? (list.reduce((s, e) => s + e.waitDays, 0) / list.length).toFixed(1) : "0";
  const contactedCount = list.filter(e => e.contacted).length;

  const doPromote = (e: WLEntry) => {
    add({ type:"success", title:`${e.guest} promoted to reservation`, body:`${e.type} · ${e.dates}` });
    setDismissed(d => [...d, e.id]);
    setShowPromoteId(null);
    if (e.availMatch) setRoomAvailType(null);
  };

  const closeForm = () => { setShowAdd(false); setEditingId(null); setForm({ guest:"", phone:"", email:"", type:"Suite", dates:"", source:"Walk-in", notes:"" }); };
  const startEdit = (e: WLEntry) => { setForm({ guest:e.guest, phone:e.phone, email:e.email, type:e.type, dates:e.dates, source:e.source, notes:e.notes }); setEditingId(e.id); setOpenId(null); setShowAdd(true); };

  const doContact = (e: WLEntry) => {
    setEntries(prev => prev.map(x => x.id === e.id ? { ...x, contacted:true, contactedAt:"Just now" } : x));
    add({ type:"info", title:`Contacted ${e.guest}`, body:"SMS + email sent" });
  };

  const doRemove = (e: WLEntry) => {
    add({ type:"warning", title:`${e.guest} removed from waitlist` });
    setDismissed(d => [...d, e.id]);
  };

  const doMove = (id: string, dir: -1 | 1) => {
    setEntries(prev => {
      const arr  = [...prev];
      const idx  = arr.findIndex(e => e.id === id);
      const tgt  = arr.findIndex(e => e.priority === arr[idx].priority + dir);
      if (tgt === -1) return prev;
      [arr[idx].priority, arr[tgt].priority] = [arr[tgt].priority, arr[idx].priority];
      return arr;
    });
  };

  const doAdd = () => {
    if (!form.guest.trim()) { add({ type:"warning", title:"Guest name is required" }); return; }
    if (editingId) {
      setEntries(prev => prev.map(e => e.id === editingId ? {
        ...e, guest:form.guest.trim(), phone:form.phone, email:form.email,
        type:form.type, dates:form.dates, source:form.source, notes:form.notes,
      } : e));
      add({ type:"success", title:`${form.guest} updated` });
    } else {
      const maxP  = entries.length ? Math.max(...entries.map(e => e.priority)) : 0;
      const newId = `WL-0${String(entries.length + 13).padStart(2,"0")}`;
      setEntries(prev => [...prev, {
        id:newId, guest:form.guest.trim(), phone:form.phone, email:form.email,
        type:form.type, dates:form.dates, waitDays:0, priority:maxP + 1,
        source:form.source, notes:form.notes, contacted:false, contactedAt:null, availMatch:false,
      }]);
      add({ type:"success", title:`${form.guest} added to waitlist`, body:`${form.type} · Priority ${maxP + 1}` });
    }
    setShowAdd(false);
    setEditingId(null);
    setForm({ guest:"", phone:"", email:"", type:"Suite", dates:"", source:"Walk-in", notes:"" });
  };

  const typeCount = (t: string) => entries.filter(e => !dismissed.includes(e.id) && (t === "All" || e.type === t)).length;
  const open = sorted.find(e => e.id === openId);
  const promoting = sorted.find(e => e.id === showPromoteId);

  return (
    <div>
      <PageHeader title="Waitlist" sub="Guests waiting for a room type that is full. Offer them the room as soon as one frees up."
        actions={<MainButton onClick={() => { closeForm(); setShowAdd(true); }}><Plus size={15} />Add to waitlist</MainButton>} />

      {roomAvailType && matches.length > 0 && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border px-5 py-3.5" style={{ backgroundColor: STATUS.ready.pill, borderColor: SURFACE.line }}>
          <p className="m-0 min-w-0 flex-1 text-[13px]" style={{ color: INK.primary }}>
            <b>A {roomAvailType} room is free.</b> {matches.length} {matches.length === 1 ? "guest is" : "guests are"} waiting for one: {matches.map(m => m.guest).join(", ")}.
          </p>
          <MainButton onClick={() => setShowPromoteId(matches[0].id)}>Offer to {matches[0].guest}</MainButton>
        </div>
      )}

      <FilterBar query={searchTerm} onQuery={setSearchTerm} placeholder="Search name, phone, email or ID"
        chips={["All", ...ROOM_TYPES].map(t => ({ id: t, label: t, count: typeCount(t) }))} chip={filterType} onChip={setFilterType}>
        <span className="text-[13px]" style={{ color: INK.secondary }}>Average wait <b style={{ color: INK.primary, ...NUM }}>{avgWait} days</b> · {contactedCount} of {list.length} contacted</span>
      </FilterBar>

      <DataTable rows={sorted} rowKey={e => e.id} rowLabel={e => `${e.guest}, ${e.type}, ${e.dates}`} onRow={e => setOpenId(e.id)}
        empty={{ title: searchTerm || filterType !== "All" ? "Nobody matches" : "Nobody is waiting", body: "When a room type is full, add the guest here and offer them the first room that frees up.",
          action: <MainButton onClick={() => setShowAdd(true)}><Plus size={15} />Add to waitlist</MainButton> }}
        columns={[
          { label: "Guest", cell: e => <span className="flex items-center gap-2.5"><span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[12px] font-bold" style={{ backgroundColor: e.priority === 1 ? STATUS.vip.pill : SURFACE.subtle, color: e.priority === 1 ? STATUS.vip.ink : INK.secondary, ...NUM }}>{e.priority}</span>
            <span className="min-w-0"><b className="font-semibold">{e.guest}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{e.id} · {e.phone}</span></span></span> },
          { label: "Room type", cell: e => <span className="flex items-center gap-2">{e.type}{roomAvailType === e.type && <StatusPill status="ready" label="Free now" />}</span> },
          { label: "Dates", cell: e => e.dates || "Any" },
          { label: "Waiting", align: "right", cell: e => `${e.waitDays} ${e.waitDays === 1 ? "day" : "days"}` },
          { label: "Source", cell: e => e.source },
          { label: "Contacted", cell: e => e.contacted ? <StatusPill status="checkedIn" label={e.contactedAt ?? "Yes"} /> : <StatusPill status="dirty" label="Not yet" /> },
          { label: "Order", phoneHide: true, cell: e => <span className="flex gap-1" onClick={ev => ev.stopPropagation()}>
            <button type="button" aria-label={`Move ${e.guest} up`} disabled={e.priority === 1} onClick={() => doMove(e.id, -1)} className="flex h-7 w-7 items-center justify-center rounded-lg border disabled:opacity-30" style={{ borderColor: SURFACE.line, color: INK.secondary }}><ChevronUp size={14} /></button>
            <button type="button" aria-label={`Move ${e.guest} down`} disabled={e.priority === sorted.length} onClick={() => doMove(e.id, 1)} className="flex h-7 w-7 items-center justify-center rounded-lg border disabled:opacity-30" style={{ borderColor: SURFACE.line, color: INK.secondary }}><ChevronDown size={14} /></button>
          </span> },
        ]} />

      {open && (
        <Drawer eyebrow={`Waitlist · priority ${open.priority}`} title={open.guest} onClose={() => setOpenId(null)}
          footer={<><MainButton full onClick={() => { setOpenId(null); setShowPromoteId(open.id); }}>Make a reservation</MainButton>
            <PlainButton onClick={() => doContact(open)}>{open.contacted ? "Contact again" : "Contact"}</PlainButton>
            <PlainButton onClick={() => startEdit(open)}>Edit</PlainButton>
            <PlainButton danger onClick={() => { doRemove(open); setOpenId(null); }}>Remove</PlainButton></>}>
          <Facts rows={[["Room type", open.type], ["Dates", open.dates || "Any"], ["Waiting", `${open.waitDays} days`], ["Phone", open.phone], ["Email", open.email || "None"], ["Came by", open.source], ["Contacted", open.contacted ? open.contactedAt ?? "Yes" : "Not yet"]]} />
          {open.notes && <p className="m-0 mt-4 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.primary }}>{open.notes}</p>}
        </Drawer>
      )}

      {showAdd && (
        <Drawer eyebrow="Waitlist" title={editingId ? `Edit ${form.guest || "entry"}` : "Add a guest"} onClose={closeForm}
          footer={<><MainButton full onClick={doAdd} disabled={!form.guest.trim()}>{editingId ? "Save changes" : "Add to waitlist"}</MainButton><PlainButton onClick={closeForm}>Cancel</PlainButton></>}>
          <div className="space-y-4">
            <Field label="Guest name" htmlFor="wl-guest" required error={form.guest.trim() ? undefined : "Enter the guest's name."}><input id="wl-guest" value={form.guest} onChange={e => upd("guest", e.target.value)} className={controlClass} style={controlStyle(!form.guest.trim())} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Phone" htmlFor="wl-phone"><input id="wl-phone" value={form.phone} onChange={e => upd("phone", e.target.value)} className={controlClass} style={controlStyle()} /></Field>
              <Field label="Email" htmlFor="wl-email"><input id="wl-email" value={form.email} onChange={e => upd("email", e.target.value)} className={controlClass} style={controlStyle()} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Room type" htmlFor="wl-type"><select id="wl-type" value={form.type} onChange={e => upd("type", e.target.value)} className={controlClass} style={controlStyle()}>{ROOM_TYPES.map(t => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Came by" htmlFor="wl-source"><select id="wl-source" value={form.source} onChange={e => upd("source", e.target.value)} className={controlClass} style={controlStyle()}>{SOURCES.map(t => <option key={t}>{t}</option>)}</select></Field>
            </div>
            <Field label="Dates wanted" htmlFor="wl-dates" hint="For example 6–9 May. Leave empty for any dates."><input id="wl-dates" value={form.dates} onChange={e => upd("dates", e.target.value)} className={controlClass} style={controlStyle()} /></Field>
            <Field label="Notes" htmlFor="wl-notes"><textarea id="wl-notes" rows={3} value={form.notes} onChange={e => upd("notes", e.target.value)} className={`${controlClass} py-2.5`} style={controlStyle()} /></Field>
          </div>
        </Drawer>
      )}

      {promoting && (
        <Dialog title={`Make a reservation for ${promoting.guest}?`} sub={`${promoting.type} · ${promoting.dates || "any dates"}. They come off the waitlist.`} onClose={() => setShowPromoteId(null)}
          footer={<><PlainButton onClick={() => setShowPromoteId(null)}>Cancel</PlainButton><MainButton onClick={() => doPromote(promoting)}>Make reservation</MainButton></>}>
          {promoting.notes ? <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{promoting.notes}</p> : null}
        </Dialog>
      )}
    </div>
  );
}

export function RateManagement({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  // A plan's base is the price of the cheapest room type; other types keep the same ratio as their own prices.
  const ROOM_CATEGORIES = roomTypeNames();
  const ROOM_TYPE_MULTIPLIERS: Record<string, number> = Object.fromEntries(ROOM_CATEGORIES.map(t => [t, roomPrice(t) / (roomPrice(ROOM_CATEGORIES[0]) || 1)]));

  const [plans, setPlansState] = useState(RATE_PLANS.map(r => ({ ...r })));
  // Saved back to the shared list so New Reservation offers the same plans and prices.
  const setPlans = (fn: (prev: typeof plans) => typeof plans) => setPlansState(prev => {
    const next = fn(prev); RATE_PLANS.splice(0, RATE_PLANS.length, ...next.map(r => ({ ...r }))); return next;
  });
  const [selectedPlan, setSelectedPlan] = useState<(typeof RATE_PLANS)[0] | null>(null);
  const [editPlan, setEditPlan] = useState<(typeof RATE_PLANS)[0] | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [editValues, setEditValues] = useState({ name: "", base: "", dates: "", rooms: [] as string[] });
  const [createValues, setCreateValues] = useState({ name: "", base: "", dates: "Year-round", rooms: [...ROOM_CATEGORIES] as string[] });
  const updC = (k: string, v: string) => setCreateValues(p => ({ ...p, [k]: v }));

  const openEdit = (r: typeof RATE_PLANS[0]) => {
    setEditPlan(r);
    setEditValues({ name: r.name, base: r.base.toString(), dates: r.dates, rooms: [...(r.rooms as string[])] });
  };
  const saveEdit = () => {
    if (!editPlan) return;
    const rooms = editValues.rooms.length > 0 ? editValues.rooms : (editPlan.rooms as string[]);
    const base  = Number(editValues.base) || editPlan.base;
    setPlans(p => p.map(r => r.id === editPlan.id ? { ...r, name: editValues.name, base, dates: editValues.dates, rooms } : r));
    if (selectedPlan?.id === editPlan.id) setSelectedPlan(p => p ? { ...p, name: editValues.name, base, dates: editValues.dates, rooms } : null);
    setEditPlan(null);
    add({ type: "success", title: "Rate plan updated", body: editValues.name });
  };
  const doCreate = () => {
    if (!createValues.name.trim() || !createValues.base) {
      add({ type: "warning", title: "Plan name and base rate are required" }); return;
    }
    const newId = `RP-${String(plans.length + 1).padStart(3, "0")}`;
    const rooms = createValues.rooms.length > 0 ? createValues.rooms : [ROOM_CATEGORIES[0]];
    setPlans(prev => [...prev, { id: newId, name: createValues.name.trim(), base: Number(createValues.base), dates: createValues.dates || "Year-round", active: true, rooms } as typeof RATE_PLANS[0]]);
    add({ type: "success", title: "Rate plan created", body: `${createValues.name} · ${rooms.join(", ")}` });
    setShowCreate(false);
    setCreateValues({ name: "", base: "", dates: "Year-round", rooms: [...ROOM_CATEGORIES] });
  };
  const doDelete = (id: string) => {
    const plan = plans.find(r => r.id === id);
    setPlans(prev => prev.filter(r => r.id !== id));
    if (selectedPlan?.id === id) setSelectedPlan(null);
    setShowDeleteConfirm(false);
    add({ type: "warning", title: `${plan?.name} deleted` });
  };
  const toggleActive = (id: string) => {
    const plan = plans.find(r => r.id === id);
    setPlans(p => p.map(r => r.id === id ? { ...r, active: !r.active } : r));
    add({ type: plan?.active ? "warning" : "success", title: `${plan?.name} ${plan?.active ? "deactivated" : "activated"}` });
  };
  const [filter, setFilter] = useState<"All" | "On" | "Off">("All");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = plans.filter(r => (filter === "All" || (filter === "On") === r.active) && (!q || r.name.toLowerCase().includes(q) || r.id.toLowerCase().includes(q)));
  const naira = (n: number) => `₦${n.toLocaleString()}`;
  const typeRate = (base: number, rt: string) => Math.round(base * ROOM_TYPE_MULTIPLIERS[rt]);
  const closePlan = () => { setSelectedPlan(null); setShowDeleteConfirm(false); };

  // The on/off switch, shared by the table and the plan drawer.
  const OnOff = ({ plan }: { plan: (typeof RATE_PLANS)[0] }) => (
    <button type="button" role="switch" aria-checked={!!plan.active} aria-label={`${plan.name} offered to guests`}
      onClick={e => { e.stopPropagation(); toggleActive(plan.id); if (selectedPlan?.id === plan.id) setSelectedPlan(p => p ? { ...p, active: !p.active } : null); }}
      className="relative h-6 w-11 flex-none rounded-full transition-colors duration-150 motion-reduce:transition-none" style={{ backgroundColor: plan.active ? BRAND_COLOR.solid : TONE.neutral.line }}>
      <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all duration-150 motion-reduce:transition-none" style={{ left: plan.active ? 22 : 2 }} />
    </button>
  );

  // One form for a new plan and for changing one: name, cheapest-room price, dates, room types, and what each type costs.
  const planForm = (v: { name: string; base: string; dates: string; rooms: string[] }, set: (k: "name" | "base" | "dates", val: string) => void, toggleRoom: (rt: string) => void, idp: string) => (
    <div className="space-y-4">
      <Field label="Plan name" htmlFor={`${idp}-name`} required>
        <input id={`${idp}-name`} value={v.name} onChange={e => set("name", e.target.value)} placeholder="Early Bird Discount" className={controlClass} style={controlStyle()} />
      </Field>
      <Field label={`Price for a ${ROOM_CATEGORIES[0]} room (₦ per night)`} htmlFor={`${idp}-base`} required hint="Other room types keep the same ratio to this price as their own prices.">
        <input id={`${idp}-base`} type="number" value={v.base} onChange={e => set("base", e.target.value)} placeholder="42000" className={controlClass} style={{ ...controlStyle(), ...NUM }} />
      </Field>
      <Field label="When it applies" htmlFor={`${idp}-dates`}>
        <input id={`${idp}-dates`} value={v.dates} onChange={e => set("dates", e.target.value)} placeholder="Year-round, or Dec 20 – Jan 5" className={controlClass} style={controlStyle()} />
      </Field>
      <div>
        <p className="m-0 mb-1.5 text-sm font-medium" style={{ color: INK.primary }}>Room types</p>
        <div role="group" aria-label="Room types" className="flex flex-wrap gap-2">
          {ROOM_CATEGORIES.map(rt => {
            const on = v.rooms.includes(rt);
            return <button key={rt} type="button" aria-pressed={on} onClick={() => toggleRoom(rt)}
              className="h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-colors" style={on ? CHIP.on : CHIP.off}>{rt}</button>;
          })}
        </div>
      </div>
      {Number(v.base) > 0 && v.rooms.length > 0 && (
        <div className="rounded-xl p-4" style={{ backgroundColor: SURFACE.subtle }}>
          <p className="m-0 mb-2 text-[13px] font-semibold" style={{ color: INK.primary }}>Price per night</p>
          {ROOM_CATEGORIES.filter(rt => v.rooms.includes(rt)).map(rt => (
            <div key={rt} className="flex justify-between py-0.5 text-[13px]"><span style={{ color: INK.secondary }}>{rt}</span><span style={{ color: INK.primary, ...NUM }}>{naira(typeRate(Number(v.base), rt))} · {naira(Math.round(typeRate(Number(v.base), rt) * 1.075))} with VAT</span></div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div>
      <PageHeader title="Rate Management" sub="The prices guests are offered, plan by plan. Changes apply to new bookings only."
        actions={<MainButton onClick={() => setShowCreate(true)}><Plus size={16} />New rate plan</MainButton>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Offered now" value={String(plans.filter(r => r.active).length)} sub="Plans guests can book" icon={DollarSign} accent={SUCCESS} />
        <StatCard label="Switched off" value={String(plans.filter(r => !r.active).length)} sub="Seasonal or paused" icon={AlertTriangle} accent={WARNING} />
        <StatCard label="All plans" value={String(plans.length)} sub="Every rate plan" icon={Layers} accent={BRAND_COLOR.solid} />
        <StatCard label="Average price" value={naira(Math.round(plans.filter(r => r.active).reduce((s, r) => s + r.base, 0) / Math.max(1, plans.filter(r => r.active).length)))} sub={`${ROOM_CATEGORIES[0]} room, plans offered now`} icon={TrendingUp} accent={BRAND_COLOR.violet} />
      </div>

      <FilterBar query={query} onQuery={setQuery} placeholder="Search plans" />
      <FilterBar chip={filter} onChip={setFilter} chips={[
        { id: "All", label: "All", count: plans.length },
        { id: "On", label: "Offered", count: plans.filter(r => r.active).length },
        { id: "Off", label: "Switched off", count: plans.filter(r => !r.active).length },
      ]} />

      <DataTable rows={shown} rowKey={r => r.id} rowLabel={r => `${r.name}, ${r.active ? "offered" : "switched off"}`}
        onRow={r => { setSelectedPlan(r); setShowDeleteConfirm(false); }}
        empty={{ title: "No rate plans match", body: "Clear the search or pick another filter.", action: <MainButton onClick={() => setShowCreate(true)}><Plus size={16} />New rate plan</MainButton> }}
        columns={[
          { label: "Plan", cell: r => <div className="min-w-0"><p className="m-0 truncate text-[14px] font-semibold" style={{ color: INK.primary }}>{r.name}</p><p className="m-0 text-[12px]" style={{ color: INK.caption, ...NUM }}>{r.id} · {r.active ? "Offered" : "Switched off"}</p></div> },
          { label: "Room types", phoneHide: true, cell: r => <div className="flex flex-wrap gap-1">{(r.rooms as string[]).map(rt => <span key={rt} className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: TONE.info.bg, color: BRAND_COLOR.solid }}>{rt}</span>)}</div> },
          { label: "When", cell: r => <span className="text-[13px]" style={{ color: INK.secondary }}>{r.dates}</span> },
          { label: `${ROOM_CATEGORIES[0]} price`, align: "right", cell: r => <span className="font-semibold" style={{ color: INK.primary, ...NUM }}>{naira(r.base)}</span> },
          // On a phone each row is one tappable card, so the switch lives in the plan panel there.
          { label: "Offered", align: "right", phoneHide: true, cell: r => <OnOff plan={r} /> },
        ]} />

      {selectedPlan && (
        <Drawer eyebrow={`${selectedPlan.id} · ${selectedPlan.active ? "Offered to guests" : "Switched off"}`} title={selectedPlan.name} onClose={closePlan}
          footer={<>
            <MainButton onClick={() => { const plan = selectedPlan; closePlan(); openEdit(plan); }}>Change plan</MainButton>
            <PlainButton onClick={() => { toggleActive(selectedPlan.id); setSelectedPlan(p => p ? { ...p, active: !p.active } : null); }}>{selectedPlan.active ? "Switch off" : "Offer again"}</PlainButton>
          </>}>
          <Facts rows={[["When it applies", selectedPlan.dates], ["Room types", (selectedPlan.rooms as string[]).join(", ")]]} />
          <p className="m-0 mb-2 mt-5 text-[13px] font-semibold" style={{ color: INK.primary }}>Price per night by room type</p>
          <div className="overflow-hidden rounded-xl border" style={{ borderColor: SURFACE.line }}>
            {ROOM_CATEGORIES.map(rt => {
              const applies = (selectedPlan.rooms as string[]).includes(rt), rate = typeRate(selectedPlan.base, rt);
              return <div key={rt} className="flex items-center justify-between px-4 py-2.5 text-[13px]" style={{ borderBottom: `1px solid ${SURFACE.line}`, opacity: applies ? 1 : 0.5 }}>
                <span style={{ color: INK.primary }}>{rt}<span className="block text-[12px]" style={{ color: INK.caption }}>{applies ? "In this plan" : "Not in this plan"}</span></span>
                <span className="text-right" style={NUM}><span className="block font-semibold" style={{ color: INK.primary }}>{naira(rate)}</span><span className="text-[12px]" style={{ color: INK.caption }}>{naira(Math.round(rate * 1.075))} with VAT</span></span>
              </div>;
            })}
          </div>
          <div className="mt-6">
            {showDeleteConfirm ? (
              <div role="alert" className="rounded-xl p-4" style={{ backgroundColor: TONE.danger.bg, border: `1px solid ${TONE.danger.line}` }}>
                <p className="m-0 text-[13px] font-semibold" style={{ color: TONE.danger.ink }}>Delete "{selectedPlan.name}"?</p>
                <p className="m-0 mt-1 text-[13px]" style={{ color: INK.secondary }}>The plan is removed for good. Bookings already made keep their price.</p>
                <div className="mt-3 flex gap-2">
                  <PlainButton danger onClick={() => doDelete(selectedPlan.id)}>Yes, delete</PlainButton>
                  <PlainButton onClick={() => setShowDeleteConfirm(false)}>Keep it</PlainButton>
                </div>
              </div>
            ) : <button type="button" onClick={() => setShowDeleteConfirm(true)} className="text-[13px] font-semibold" style={{ color: TONE.danger.ink }}>Delete this plan</button>}
          </div>
        </Drawer>
      )}

      {editPlan && (
        <Drawer eyebrow="Change rate plan · new bookings only" title={editPlan.name} onClose={() => setEditPlan(null)}
          footer={<><MainButton onClick={saveEdit}>Save changes</MainButton><PlainButton onClick={() => setEditPlan(null)}>Cancel</PlainButton></>}>
          {planForm(editValues, (k, val) => setEditValues(p => ({ ...p, [k]: val })), rt => setEditValues(p => ({ ...p, rooms: p.rooms.includes(rt) ? p.rooms.filter(r => r !== rt) : [...p.rooms, rt] })), "rp-edit")}
        </Drawer>
      )}

      {showCreate && (
        <Drawer eyebrow="Rate plans" title="New rate plan" onClose={() => setShowCreate(false)}
          footer={<><MainButton onClick={doCreate}><Plus size={16} />Create plan</MainButton><PlainButton onClick={() => setShowCreate(false)}>Cancel</PlainButton></>}>
          {planForm(createValues, updC, rt => setCreateValues(p => ({ ...p, rooms: p.rooms.includes(rt) ? p.rooms.filter(r => r !== rt) : [...p.rooms, rt] })), "rp-new")}
        </Drawer>
      )}
    </div>
  );
}

// R-08 Cancellation & Refund
export function CancellationRefund({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  const ALL_RES = reservations();
  // Opens on the first booking still to arrive, so there is something to cancel.
  const firstFuture = ALL_RES.find(r => r.status !== "Checked In" && new Date(`${r.checkin} ${BUSINESS_DATE.getFullYear()}`) > BUSINESS_DATE) ?? ALL_RES[0];
  const [lookupQ,      setLookupQ]      = useState(firstFuture?.id ?? "");
  const [selectedRes,  setSelectedRes]  = useState(firstFuture);
  const [waived,       setWaived]       = useState(false);
  const [waiverReason, setWaiverReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [approver,     setApprover]     = useState("Grace Mensah");
  const [refundMethod, setRefundMethod] = useState("Original Method");
  const [refundNote,   setRefundNote]   = useState("");
  const [step,         setStep]         = useState<"form"|"refund"|"done">("form");
  const [cancRef,      setCancRef]      = useState("");

  const CANCEL_REASONS: { label: string; icon: React.ElementType; sub: string }[] = [
    { label: "Guest Request",      icon: User,           sub: "Guest initiated"          },
    { label: "OTA Cancellation",   icon: Globe,          sub: "Via booking platform"     },
    { label: "Medical / Emergency",icon: AlertCircle,    sub: "Compassionate waiver"     },
    { label: "Duplicate Booking",  icon: Copy,           sub: "Reservation error"        },
    { label: "Force Majeure",      icon: CloudLightning, sub: "Act of God / flight etc." },
    { label: "Other",              icon: MoreHorizontal, sub: "See notes"                },
  ];
  const cancFee  = 17500;
  const deposit  = 35000;
  const refund   = waived ? deposit : deposit - cancFee;

  // Days until check-in (using checkin string like "28 Jun 2026")
  const checkinDate = new Date(selectedRes.checkin + " 2026");
  const daysToCheckin = Math.ceil((checkinDate.getTime() - BUSINESS_DATE.getTime()) / 86400000);
  const withinWindow  = daysToCheckin <= 2;

  const lookupResult = ALL_RES.find(r =>
    r.id.toLowerCase().includes(lookupQ.toLowerCase()) ||
    r.guest.toLowerCase().includes(lookupQ.toLowerCase())
  );

  const AUDIT_HISTORY = [
    { ts:"22 Jun 14:03", action:"BK-2820 cancelled — fee ₦17,500 retained",             by:"Fatima Al-Hassan", type:"cancel" },
    { ts:"18 Jun 09:22", action:"BK-2801 cancelled — fee waived (medical emergency)",    by:"Grace Mensah",    type:"waived" },
    { ts:"15 Jun 11:00", action:"Refund ₦42,000 processed — Bank Transfer",              by:"Bola Adewale",    type:"refund" },
    { ts:"10 Jun 16:45", action:"BK-2778 cancelled — fee ₦17,500 retained",              by:"John Abubakar",   type:"cancel" },
  ];

  const doCancel = () => {
    if (!cancelReason) { add({ type:"warning", title:"Select a cancellation reason" }); return; }
    const ref = `CX-${Math.floor(10000 + Math.random() * 90000)}`;
    setCancRef(ref);
    add({ type:"warning", title:"Reservation cancelled", body:`${selectedRes.id} · ${ref}` });
    setStep("refund");
  };

  const doRefund = () => {
    add({ type:"success", title:"Refund processed", body:`₦${refund.toLocaleString()} → ${selectedRes.guest} via ${refundMethod}` });
    setStep("done");
  };

  const reset = () => {
    setStep("form"); setWaived(false); setWaiverReason(""); setCancelReason(""); setRefundNote(""); setCancRef("");
  };

  const kpi = [
    { label:"Cancellations",  value:"24",       sub:"This month",          color:ERROR,   icon:XCircle    },
    { label:"Total Refunded", value:"₦384,500", sub:"Returned to guests",  color:WARNING_INK, icon:DollarSign },
    { label:"Fees Collected", value:"₦98,000",  sub:"Cancellation charges", color:SUCCESS, icon:TrendingUp },
  ];

  return (
    <div>
      <PageHeader title="Cancellation & Refund" sub="Cancel a booking under the hotel's policy, then refund what the guest is owed." />

      {/* KPI strip */}
      <div className="grid grid-cols-1 gap-4 mb-5 sm:grid-cols-3">
        {kpi.map(k => <StatCard key={k.label} label={k.label} value={String(k.value)} sub={k.sub} icon={k.icon} accent={k.color} />)}
      </div>

      {/* Reservation lookup bar */}
      <div className="mb-4">
        <form className="flex max-w-xl items-center gap-2.5" onSubmit={e => { e.preventDefault(); if (lookupResult) { setSelectedRes(lookupResult); reset(); } else add({ type: "warning", title: "No reservation found" }); }}>
          <label className="relative flex h-10 min-w-0 flex-1 items-center">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5" style={{ color: INK.caption }} />
            <input value={lookupQ} onChange={e => setLookupQ(e.target.value)} placeholder="Booking number or guest name" aria-label="Booking number or guest name"
              className="h-10 w-full rounded-full border bg-white pl-10 pr-4 text-[14px] outline-none focus:shadow-[0_0_0_3px_rgba(45,91,255,0.18)]" style={{ borderColor: SURFACE.line, color: INK.primary }} />
          </label>
          <PlainButton type="submit">Find booking</PlainButton>
        </form>
        {lookupResult && lookupResult.id !== selectedRes.id && (
          <div className="mt-2 flex max-w-xl items-center gap-3 rounded-2xl border bg-white p-3" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${BRAND_COLOR.solid}18` }}>
              <User size={15} style={{ color: BRAND_COLOR.solid }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold" style={{ color: TEXT }}>{lookupResult.guest}</p>
              <p className="text-xs" style={{ color: MUTED, fontFamily: mono }}>{lookupResult.id} · {lookupResult.type} · {lookupResult.checkin}–{lookupResult.checkout}</p>
            </div>
            <PlainButton className="!h-9 flex-shrink-0" onClick={() => { setSelectedRes(lookupResult); reset(); }}>Use this booking</PlainButton>
          </div>
        )}
      </div>

      {/* ── DONE OVERLAY ── */}
      {step === "done" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ backgroundColor: "rgba(15,23,42,0.55)", backdropFilter: "blur(2px)" }}>
          <div className="bg-white rounded-2xl overflow-hidden w-full max-w-md shadow-2xl">
            {/* Hero */}
            <div className="px-8 pb-4 pt-8 text-center relative" style={{ backgroundColor: "#FFFFFF" }}>
              <button aria-label="Close" onClick={reset}
                className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-[rgba(17,19,40,0.06)]"
                style={{ color: INK.secondary }}>
                <X size={16} />
              </button>
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
                style={{ backgroundColor: TONE.success.bg }}>
                <CheckCircle2 size={30} style={{ color: TONE.success.ink }} />
              </div>
              <p className="m-0 mb-1 text-[13px] font-semibold" style={{ color: TONE.success.ink }}>Cancellation complete</p>
              <p className="m-0 mb-1 text-[28px] font-bold" style={{ color: INK.primary, fontFamily: display, ...NUM }}>{cancRef}</p>
              <p className="m-0 text-sm" style={{ color: INK.secondary }}>{selectedRes.guest} · {selectedRes.id}</p>
            </div>
            {/* Body */}
            <div className="px-6 py-5">
              <div className="grid grid-cols-1 gap-2.5 mb-4 sm:grid-cols-3">
                {([
                  ["Cancellation Ref", cancRef,                      mono     ],
                  ["Refund Amount",    `₦${refund.toLocaleString()}`, mono     ],
                  ["Refund Via",       refundMethod,                  undefined],
                ] as [string, string, string | undefined][]).map(([k, v, f]) => (
                  <div key={k} className="p-3 rounded-xl text-center" style={{ backgroundColor:SURFACE.subtle }}>
                    <p className="m-0 mb-1 text-[12px]" style={{ color: INK.caption }}>{k}</p>
                    <p className="text-sm font-bold truncate" style={{ color: TEXT, fontFamily: f }}>{v}</p>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 p-3 rounded-xl mb-5" style={{ backgroundColor:TONE.success.bg, border:`1px solid ${TONE.success.line}` }}>
                <CheckCircle2 size={13} style={{ color: SUCCESS }} />
                <span className="text-xs font-medium" style={{ color: SUCCESS }}>Confirmation email sent · Refund queued for processing</span>
              </div>
              <MainButton full onClick={reset}><Plus size={16} />Cancel another booking</MainButton>
            </div>
          </div>
        </div>
      )}

      {/* ── MAIN FORM (always visible; done overlay sits on top) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

          {/* Left — Cancellation form */}
          <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
            {/* Step header */}
            <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: SURFACE.line }}>
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                style={step === "refund" ? { backgroundColor: TONE.success.ink, color: "#FFFFFF" } : { backgroundImage: BRAND_COLOR.gradient, color: "#FFFFFF" }}>
                {step === "refund" ? "✓" : "1"}
              </div>
              <p className="m-0 text-[15px] font-bold" style={{ color: step === "refund" ? TONE.success.ink : INK.primary, fontFamily: display }}>
                {step === "refund" ? "Cancellation confirmed" : "Cancel the booking"}
              </p>
              {step === "refund" && <span className="text-xs ml-auto font-semibold" style={{ color: TEXT, fontFamily: mono }}>{cancRef}</span>}
            </div>

            <div className="p-5">
              {/* Reservation card */}
              <div className="flex items-center gap-3 p-4 rounded-xl mb-4" style={{ backgroundColor:SURFACE.subtle, border:`1px solid ${BORDER}` }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${BRAND_COLOR.solid}14` }}>
                  <User size={18} style={{ color: BRAND_COLOR.solid }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold" style={{ color: TEXT }}>{selectedRes.guest}</p>
                  <p className="text-xs" style={{ color: MUTED, fontFamily: mono }}>{selectedRes.id} · {selectedRes.type} · {selectedRes.checkin}–{selectedRes.checkout}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs font-bold" style={{ color: withinWindow ? ERROR : SUCCESS }}>
                    {daysToCheckin > 0 ? `${daysToCheckin}d to check-in` : daysToCheckin === 0 ? "Today" : "Past"}
                  </p>
                  <p className="text-xs" style={{ color: withinWindow ? ERROR : SUCCESS }}>
                    {withinWindow ? "Fee applies" : "Free cancel"}
                  </p>
                </div>
              </div>

              {/* Policy banner */}
              <div className="border-l-4 p-3 rounded-r-xl mb-4" style={{ borderColor: withinWindow ? ERROR : SUCCESS, backgroundColor: withinWindow ? TONE.danger.bg : TONE.success.bg }}>
                <p className="text-xs font-bold mb-1" style={{ color: withinWindow ? ERROR : SUCCESS }}>
                  {withinWindow ? "Within cancellation window — fee applies" : "Outside cancellation window — free cancellation"}
                </p>
                <ul className="text-xs space-y-0.5" style={{ color: withinWindow ? TONE.danger.ink : TONE.success.ink }}>
                  <li>• Free cancellation up to 48 hours before check-in</li>
                  <li>• Within 48 hours: ₦{cancFee.toLocaleString()} (50% first night)</li>
                  <li>• No-show: 100% of first night charged</li>
                </ul>
              </div>

              {/* Fee calculation */}
              <div className="space-y-2 text-sm mb-4 p-3 rounded-xl" style={{ backgroundColor:SURFACE.subtle }}>
                {([
                  ["Cancellation fee",  `₦${waived ? 0 : cancFee.toLocaleString()}`, waived ? MUTED : ERROR],
                  ["Deposit paid",      `₦${deposit.toLocaleString()}`,               TEXT  ],
                ] as [string, string, string][]).map(([k, v, c]) => (
                  <div key={k} className="flex justify-between">
                    <span style={{ color: MUTED }}>{k}</span>
                    <span className="font-semibold" style={{ color: c, fontFamily: mono, textDecoration: waived && k === "Cancellation fee" ? "line-through" : undefined }}>{v}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold pt-2 border-t" style={{ borderColor: BORDER }}>
                  <span style={{ color: TEXT }}>Refundable</span>
                  <span style={{ color: refund > 0 ? SUCCESS : ERROR, fontFamily: mono }}>₦{refund.toLocaleString()}</span>
                </div>
              </div>

              {/* Cancellation reason */}
              <div className="mb-4">
                <label className="mb-1.5 block text-sm font-medium" style={{ color: INK.primary }}>
                  Why is it cancelled? <span style={{ color: ERROR }}>*</span>
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CANCEL_REASONS.map(r => {
                    const selected = cancelReason === r.label;
                    const RIcon = r.icon;
                    return (
                      <button key={r.label} onClick={() => setCancelReason(r.label)}
                        className="flex items-start gap-3 px-4 py-3.5 border-2 text-left transition-all"
                        style={{
                          borderRadius: 10,
                          borderColor: selected ? BRAND_COLOR.solid : BORDER,
                          backgroundColor: selected ? TONE.info.bg : "white",
                        }}>
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                          style={{ backgroundColor: selected ? `${BRAND_COLOR.solid}18` : TONE.neutral.bg }}>
                          <RIcon size={15} style={{ color: selected ? BRAND_COLOR.solid : MUTED }} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold leading-tight" style={{ color: selected ? BRAND_COLOR.solid : TEXT }}>{r.label}</p>
                          <p className="text-xs mt-0.5" style={{ color: selected ? `${BRAND_COLOR.solid}99` : SUBTLE }}>{r.sub}</p>
                        </div>
                        {selected && (
                          <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ml-auto mt-0.5"
                            style={{ backgroundColor: BRAND_COLOR.solid }}>
                            <CheckCircle2 size={10} color="white" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Waiver toggle */}
              <label className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer mb-3" style={{ borderColor: waived ? WARNING : BORDER, backgroundColor: waived ? TONE.warning.bg : "white" }}>
                <div className="w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0"
                  style={{ borderColor: waived ? WARNING : TONE.neutral.line, backgroundColor: waived ? WARNING : "transparent" }}>
                  {waived && <CheckCircle2 size={10} color="white" />}
                </div>
                <input type="checkbox" className="hidden" checked={waived} onChange={e => setWaived(e.target.checked)} />
                <div>
                  <p className="text-sm font-medium" style={{ color: TEXT }}>Waive cancellation fee</p>
                  <p className="text-xs" style={{ color: MUTED }}>Manager authorisation required</p>
                </div>
              </label>

              {waived && (
                <div className="space-y-2 mb-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium" style={{ color: INK.primary }}>Waiver reason</label>
                    <textarea value={waiverReason} onChange={e => setWaiverReason(e.target.value)} rows={2}
                      placeholder="e.g. Guest experienced medical emergency…" aria-label="e.g. Guest experienced medical emergency"
                      className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium" style={{ color: INK.primary }}>Approving manager</label>
                    <select aria-label="Approving Manager" value={approver} onChange={e => setApprover(e.target.value)} className={controlClass} style={controlStyle()}>
                      {["Grace Mensah","Bola Adewale","John Abubakar"].map(m => <option key={m}>{m}</option>)}
                    </select>
                  </div>
                </div>
              )}

              {/* Action buttons — clear hierarchy, disabled when already done */}
              {step === "form" && (
                <button onClick={doCancel}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white"
                  style={{ backgroundColor: ERROR }}>
                  <XCircle size={15} />Confirm Cancellation
                </button>
              )}
            </div>
          </div>

          {/* Right — Refund + Audit */}
          <div className="space-y-4">
            {/* Refund panel — locked until step = "refund" */}
            <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
              <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: SURFACE.line }}>
                <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                  style={step === "refund" ? { backgroundImage: BRAND_COLOR.gradient, color: "#FFFFFF" } : { backgroundColor: TONE.neutral.line, color: "#FFFFFF" }}>2</div>
                <p className="m-0 text-[15px] font-bold" style={{ color: step === "refund" ? INK.primary : INK.secondary, fontFamily: display }}>Refund the guest</p>
                {step === "form" && <span className="text-xs ml-auto" style={{ color: SUBTLE }}>Complete step 1 first</span>}
              </div>

              <div className={`p-5 transition-opacity ${step === "form" ? "opacity-40 pointer-events-none select-none" : ""}`}>
                {/* Refund summary */}
                <div className="flex items-center gap-3 p-3 rounded-xl mb-4" style={{ backgroundColor:`${SUCCESS}10`, border:`1px solid ${SUCCESS}30` }}>
                  <DollarSign size={16} style={{ color: SUCCESS }} />
                  <div>
                    <p className="text-sm font-bold" style={{ color: TEXT, fontFamily: mono }}>₦{refund.toLocaleString()} to refund</p>
                    <p className="text-xs" style={{ color: MUTED }}>Deposit ₦{deposit.toLocaleString()} · Fee {waived ? "waived" : `₦${cancFee.toLocaleString()} retained`}</p>
                  </div>
                </div>

                <div className="mb-3">
                  <label className="mb-1.5 block text-sm font-medium" style={{ color: INK.primary }}>Refund method</label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {([
                      { label: "Original Method", icon: CreditCard,  sub: "Card / transfer" },
                      { label: "Cash",             icon: DollarSign, sub: "Physical payout" },
                      { label: "Bank Transfer",    icon: Building2,  sub: "1–3 business days" },
                    ] as { label: string; icon: React.ElementType; sub: string }[]).map(m => {
                      const sel = refundMethod === m.label;
                      const MI = m.icon;
                      return (
                        <button key={m.label} onClick={() => setRefundMethod(m.label)}
                          className="flex flex-col items-start gap-2 px-3 py-3 border-2 text-left transition-all"
                          style={{ borderRadius: 10, borderColor: sel ? BRAND_COLOR.solid : BORDER, backgroundColor: sel ? TONE.info.bg : "white" }}>
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: sel ? `${BRAND_COLOR.solid}18` : TONE.neutral.bg }}>
                            <MI size={13} style={{ color: sel ? BRAND_COLOR.solid : MUTED }} />
                          </div>
                          <div>
                            <p className="text-xs font-semibold leading-tight" style={{ color: sel ? BRAND_COLOR.solid : TEXT }}>{m.label}</p>
                            <p className="text-xs mt-0.5" style={{ color: sel ? `${BRAND_COLOR.solid}80` : SUBTLE }}>{m.sub}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mb-3">
                  <label className="mb-1.5 block text-sm font-medium" style={{ color: INK.primary }}>Refund amount (₦)</label>
                  <input aria-label="Refund amount (₦)" value={refund.toLocaleString()} readOnly
                    className={`${controlClass} font-semibold`}
                    style={{ ...controlStyle(), ...NUM, color: TONE.success.ink, backgroundColor: TONE.success.bg }} />
                </div>

                <div className="mb-3">
                  <label className="mb-1.5 block text-sm font-medium" style={{ color: INK.primary }}>Approving manager</label>
                  <select aria-label="Approving Manager" value={approver} onChange={e => setApprover(e.target.value)} className={controlClass} style={controlStyle()}>
                    {["Grace Mensah","Bola Adewale","John Abubakar"].map(m => <option key={m}>{m}</option>)}
                  </select>
                </div>

                <div className="mb-4">
                  <label className="mb-1.5 block text-sm font-medium" style={{ color: INK.primary }}>Note for guest (optional)</label>
                  <textarea value={refundNote} onChange={e => setRefundNote(e.target.value)} rows={2}
                    placeholder="Message to include in refund notification…" aria-label="Message to include in refund notification"
                    className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} />
                </div>

                <MainButton onClick={doRefund}><DollarSign size={16} />Process refund</MainButton>
              </div>
            </div>

            {/* Audit trail */}
            <div className="bg-white rounded-2xl border p-5" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
              <h3 className="m-0 mb-4 text-[15px] font-bold" style={{ color: INK.primary, fontFamily: display }}>Recent cancellations</h3>
              <div className="space-y-3">
                {AUDIT_HISTORY.map(a => (
                  <div key={a.ts + a.by} className="flex gap-3 items-start">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: a.type==="refund" ? TONE.info.bg : a.type==="waived" ? TONE.warning.bg : TONE.danger.bg }}>
                      {a.type==="refund"
                        ? <DollarSign size={13} style={{ color: BRAND_COLOR.solid }} />
                        : a.type==="waived"
                        ? <AlertTriangle size={13} style={{ color: ORANGE_INK }} />
                        : <XCircle size={13} style={{ color: ERROR }} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium" style={{ color: TEXT }}>{a.action}</p>
                      <p className="text-xs mt-0.5" style={{ color: MUTED }}><span style={{ fontFamily: mono }}>{a.ts}</span> · {a.by}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
    </div>
  );
}






// StockTransactions → InventoryProcurementScreens.tsx
export { StockTransactions } from "./InventoryProcurementScreens";

// RP-05 Inventory Reports
// InventoryReports → ReportsScreens.tsx
export { InventoryReports } from "./ReportsScreens";

// StaffReports → ReportsScreens.tsx
export { StaffReports } from "./ReportsScreens";

// DeviceManagement → ITAdminScreens.tsx
export { DeviceManagement } from "./ITAdminScreens";

// SyncSettings → MultibranchSettingsScreens.tsx
export { SyncSettings } from "./MultibranchSettingsScreens";


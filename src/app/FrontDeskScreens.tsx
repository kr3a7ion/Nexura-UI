// All screen components and shared UI primitives.
// Imported by App.tsx — no circular dependencies.
import { withVat, vatLabel } from "./mock/tax";
import { useState } from "react";
import { AlertCircle, AlertTriangle, Archive, Car, CheckCircle2, CircleCheck, Clock, FileText, Info, Key, LogOut, NotebookPen, Package, Plus, Search, Send, X } from "lucide-react";
import { type Toast, BUSINESS_DATE, fmtDate, BLUE, ORANGE, SUCCESS, WARNING, ERROR, BORDER, TEXT, MUTED, SUBTLE, PROPERTY_PROFILE, BLUE_INK, stampNow } from "./constants";
import { BRAND_COLOR, CHIP, INK, STATUS, SURFACE, TONE, SCRIM, CARD_SHADOW } from "./tokens";
import { DataTable, Drawer, Facts, FilterBar, MainButton, PlainButton } from "./suite/layouts";
import { NUM, StatusPill } from "./suite/glass";
import { GuestCell, bookingTone } from "./suite/guest";

// ─── UI Primitives ──────────────────────────────────────────────────────────
// ─── PREMIUM UI PRIMITIVES ────────────────────────────────────────────────────

import { Badge, StatCard, PageHeader, BtnP, BtnO } from "./UIKit";

import { ARRIVALS as FO_ARRIVALS, departedToday, departures, STAYS, setLateCheckout, checkedInToday, noShowsToday, addArrivalNote, balanceOf, bookingBalance, nightlyRate as rateOfStay, openBooking, postCharge, type ArrivalNote } from "./mock/frontOffice";
import { isManagerLogin } from "./mock/accounts";
import { FOUND_ITEMS, logFoundItem, hkRooms } from "./mock/housekeeping";
import { UI, controlClass, controlStyle, Dialog, Field } from "./ui";

import { papersFor, printWith } from "./suite/Paper";

import { notify } from "./mock/notify";



import { airports } from "./mock/extras";


import { endQuote } from "./mock/cancellation";
import { bookingPolicy } from "./mock/bookingPolicy";
import { checkOut, openMeals, assignRoom, roomsForBooking, markNoShow } from "./mock/hotel";
import { requestRush, rushOf, rushDue, dndHours, dndSince, recordWelfareCheck, welfareChecks, WELFARE_OUTCOMES, type WelfareOutcome } from "./mock/roomSignals";
import { WelfareChecks } from "./suite/roomSignals";
import { MEAL_PLANS, TRIP_WORD, bookPickup, livePickup, pickupFare, planOf, setGuestPlan, type MealPlan } from "./mock/guestServices";
import { originOfPickup } from "./mock/handshake";
import { HandshakeChip } from "./suite/handshake";
import { fmtWhen, isOutOfOrder } from "./mock/maintenance";

// Local gender-coded avatar (mirrors ScreensA Av)
function Av({ gender = "M", size = 36 }: { gender?: "M" | "F"; size?: number }) {
  const isFemale = gender === "F";
  const bg = isFemale ? TONE.violet.bg : TONE.info.bg;
  const fg = isFemale ? TONE.violet.ink : BRAND_COLOR.solid;
  const border = isFemale ? TONE.violet.line : TONE.info.line;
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
// BackupRestore → ITAdminScreens.tsx
export { BackupRestore } from "./ITAdminScreens";

// AuditLog → ITAdminScreens.tsx
export { AuditLog } from "./ITAdminScreens";


// ─── Router ──────────────────────────────────────────────────────────────────
// ─── NEW SCREENS ─────────────────────────────────────────────────────────────


const MENU_ALL = [
  { id: 1, name: "Jollof Rice + Chicken", price: 4500, cat: "Mains", avail: true },
  { id: 2, name: "Egusi Soup + Pounded Yam", price: 5200, cat: "Mains", avail: true },
  { id: 3, name: "Grilled Fish", price: 6800, cat: "Mains", avail: true },
  { id: 4, name: "Fried Plantain", price: 1500, cat: "Sides", avail: true },
  { id: 5, name: "Moi Moi", price: 1200, cat: "Sides", avail: false },
  { id: 6, name: "Chapman", price: 2000, cat: "Drinks", avail: true },
  { id: 7, name: "Zobo", price: 1000, cat: "Drinks", avail: true },
  { id: 8, name: "Chocolate Cake", price: 3500, cat: "Desserts", avail: true },
  { id: 9, name: "Suya", price: 3000, cat: "Starters", avail: true },
  { id: 10, name: "Spring Rolls (6pc)", price: 2800, cat: "Starters", avail: true },
];




export function ArrivalsScreen({ add, nav, staffName }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; staffName: string }) {
  const [arSearch, setArSearch] = useState("");
  const [arTab, setArTab] = useState("Still to come");
  const [, refresh] = useState(0);
  // Everything here comes from Front Office, so a change made here shows on the grid, Check-In and Reservation Search.
  const hk = hkRooms();
  const arrivals = [
    ...FO_ARRIVALS.map(a => ({ ...a, balance: bookingBalance(a) })),
    ...checkedInToday().map(s => ({ id: s.id, guest: s.guest, type: s.type, room: s.room, nights: s.nights, eta: "Arrived", rate: rateOfStay(s), paid: s.paid, balance: Math.max(0, balanceOf(s)), vip: s.vip, requests: "", status: "Checked In", risk: false, notes: [] as ArrivalNote[] })),
    ...noShowsToday().map(n => ({ id: n.id, guest: n.guest, type: n.type, room: "", nights: n.nights, eta: "Did not arrive", rate: n.rate, paid: 0, balance: 0, vip: false, requests: n.reason, status: "No Show", risk: false, notes: [] as ArrivalNote[] })),
  ];
  type Arrival = typeof arrivals[number];
  // The open record, and which panel it shows: its details, or one of the three short forms.
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "assign" | "note" | "noshow" | "plan" | "pickup">("view");
  // H3 and H4: the meal plan and the airport pickup the desk books for the guest.
  const [plan, setPlan] = useState<MealPlan>("Room only");
  const [diet, setDiet] = useState("");
  const [pickup, setPickup] = useState({ airport: "", time: "", flight: "", pax: "1" });
  const [selectedRoom, setSelectedRoom] = useState("");
  const [noteType, setNoteType] = useState("Internal note");
  const [noteText, setNoteText] = useState("");
  const [noShowReason, setNoShowReason] = useState("");
  const open = arrivals.find(a => a.id === openId);
  const expecting = (a: Arrival) => a.status !== "Checked In" && a.status !== "No Show";
  // How the guest's room stands right now on the Housekeeping board.
  const readiness = (room: string) => {
    const r = hk.find(x => x.id === room);
    if (!r) return { label: "", ready: false, color: INK.secondary, priority: false };
    if (isOutOfOrder(room)) return { label: "Out of order", ready: false, color: TONE.danger.ink, priority: r.priority };
    if (r.hkSt === "Inspected") return { label: "Ready", ready: true, color: STATUS.ready.ink, priority: r.priority };
    if (r.hkSt === "Clean") return { label: "Awaiting inspection", ready: false, color: STATUS.inspect.ink, priority: r.priority };
    if (r.hkSt === "In Progress") return { label: `Being cleaned${r.attendant ? ` by ${r.attendant}` : ""}`, ready: false, color: TONE.warning.ink, priority: r.priority };
    return { label: `Not cleaned yet${r.attendant ? `, ${r.attendant}` : ", nobody assigned"}`, ready: false, color: TONE.danger.ink, priority: r.priority };
  };
  const TABS: [string, (a: Arrival) => boolean][] = [
    ["Still to come", expecting],
    ["No room yet", a => expecting(a) && !a.room],
    ["Room not ready", a => expecting(a) && !!a.room && !readiness(a.room).ready],
    ["No-show risk", a => expecting(a) && a.risk],
    ["VIP", a => a.vip],
    ["Checked in", a => a.status === "Checked In"],
    ["All", () => true],
  ];
  const inTab = TABS.find(([t]) => t === arTab)?.[1] ?? (() => true);
  const filtered = arrivals.filter(a => inTab(a) && (!arSearch || a.guest.toLowerCase().includes(arSearch.toLowerCase()) || a.id.toLowerCase().includes(arSearch.toLowerCase())));
  const arrived = arrivals.filter(a => a.status === "Checked In").length;
  const noShows = arrivals.filter(a => a.status === "No Show").length;
  const openAs = (a: Arrival, m: typeof mode) => {
    setOpenId(a.id); setMode(m);
    setSelectedRoom(a.room); setNoteType("Internal note"); setNoteText(""); setNoShowReason("");
    setPlan(planOf(a.id).plan); setDiet(planOf(a.id).diet); setPickup({ airport: airports()[0]?.item ?? "", time: a.eta && /^\d{2}:\d{2}$/.test(a.eta) ? a.eta : "", flight: "", pax: "1" });
  };
  const close = () => { setOpenId(null); setMode("view"); };
  const done = () => { setMode("view"); refresh(n => n + 1); };
  // The drawer's Check in is the gradient action; on the rows it is a plain button, so the page keeps one main action.
  const checkInBtn = (a: Arrival, full?: boolean) => { const B = full ? MainButton : PlainButton; return <B full={full} className="whitespace-nowrap" onClick={e => { e.stopPropagation(); nav?.("check-in", "Check-In", a.id); }}><Key size={14} />Check in</B>; };
  const roomLine = (a: Arrival) => {
    if (!expecting(a)) return null;
    const rd = a.room ? readiness(a.room) : null;
    return rd
      ? <span className="block text-[12px] font-semibold" style={{ color: rd.color }}>{rd.label}{!rd.ready && rushOf(a.room) ? ", sent as a rush" : rd.priority && !rd.ready ? ", Housekeeping doing it next" : ""}</span>
      : <span className="block text-[12px] font-semibold" style={{ color: TONE.danger.ink }}>No room yet</span>;
  };

  return (
    <div data-print-area>
      <PageHeader title="Arrivals" sub={`Guests booked to arrive today, ${fmtDate(BUSINESS_DATE)}. Check-in from ${PROPERTY_PROFILE.checkInTime}.`}
        actions={<><PlainButton onClick={() => printWith("printing-area")}><FileText size={15} />Print manifest</PlainButton><MainButton onClick={() => nav?.("check-in", "Check-In")}><Key size={15} />Check in a guest</MainButton></>} />

      <FilterBar query={arSearch} onQuery={setArSearch} placeholder="Search guest or booking number"
        chips={TABS.map(([t, f]) => ({ id: t, label: t, count: arrivals.filter(f).length }))} chip={arTab} onChip={setArTab}>
        <span className="text-[13px]" style={{ color: INK.secondary }}><b style={{ color: INK.primary, ...NUM }}>{arrived} of {arrivals.length}</b> arrived{noShows ? ` · ${noShows} no-show${noShows === 1 ? "" : "s"}` : ""}</span>
      </FilterBar>

      <DataTable rows={filtered} rowKey={a => a.id} rowLabel={a => `${a.guest}, ${a.id}, ${a.status}`} onRow={a => openAs(a, "view")}
        empty={{ title: arrivals.length === 0 ? "No arrivals today" : "Nobody matches", body: arrivals.length === 0 ? "New bookings for today appear here as soon as they are made." : "Try another filter, or clear the search." }}
        columns={[
          { label: "Guest", cell: a => <GuestCell name={a.guest} vip={a.vip} sub={a.requests || a.id}
            extra={a.risk && expecting(a) ? <StatusPill status="dirty" label="No-show risk" /> : undefined} /> },
          { label: "Arrives", cell: a => <span style={{ color: expecting(a) ? INK.primary : INK.caption, ...NUM }}>{a.eta || "No time given"}</span> },
          { label: "Room", cell: a => <span><span>{a.type}{a.room ? `, room ${a.room}` : ""}</span>{roomLine(a)}</span> },
          { label: "Nights", align: "right", cell: a => a.nights },
          { label: "Balance", align: "right", cell: a => a.balance > 0 ? <span className="font-semibold" style={{ color: TONE.danger.ink }}>₦{a.balance.toLocaleString()}</span> : <span style={{ color: STATUS.ready.ink }}>Settled</span> },
          { label: "Status", cell: a => <StatusPill status={bookingTone(a.status)} label={a.status} /> },
          { label: "", width: "128px", cell: a => expecting(a) ? <span className="flex justify-end">{checkInBtn(a)}</span> : null },
        ]} />

      {open && mode === "view" && (
        <Drawer eyebrow={`${open.id} · ${open.status}`} title={open.guest} onClose={close}
          footer={expecting(open) ? <>{checkInBtn(open, true)}
            <PlainButton onClick={() => openAs(open, "assign")}>{open.room ? "Change room" : "Assign room"}</PlainButton>
            <PlainButton onClick={() => openAs(open, "note")}><NotebookPen size={14} />Note</PlainButton>
            <PlainButton onClick={() => openAs(open, "plan")}>Meal plan</PlainButton>
            {!livePickup(open.id) && <PlainButton onClick={() => openAs(open, "pickup")}><Car size={14} />Airport pickup</PlainButton>}
            <PlainButton danger onClick={() => openAs(open, "noshow")}>No-show</PlainButton></> : undefined}>
          <Facts rows={[
            ["Arrives", open.eta || "No time given"],
            ["Room", <span key="r">{open.type}{open.room ? `, room ${open.room}` : ""}{roomLine(open)}</span>],
            ["Nights", String(open.nights)],
            ["Rate a night before VAT", `₦${open.rate.toLocaleString()}`],
            ["Paid so far", `₦${open.paid.toLocaleString()}`],
            ["Balance", open.balance > 0 ? `₦${open.balance.toLocaleString()} to pay` : "Settled"],
            ["Meal plan", `${planOf(open.id).plan}${planOf(open.id).diet ? ` · ${planOf(open.id).diet}` : ""}`],
            ["Airport pickup", (() => { const t = livePickup(open.id); return t
              ? <span key="p" className="inline-flex flex-wrap items-center gap-1.5">{t.flight} at {t.scheduledTime} · {TRIP_WORD[t.status] ?? t.status}{t.driver ? `, ${t.driver}` : ""} <HandshakeChip origin={originOfPickup(t)} /></span>
              : "None booked"; })()],
          ]} />
          {(() => {
            // H1: a room that isn't ready can be rushed; Housekeeping then turns it first, with a countdown to this arrival.
            const rd = open.room && expecting(open) ? readiness(open.room) : null;
            if (!rd || rd.ready || ["Out of order", "Awaiting inspection"].includes(rd.label)) return null;
            const rush = rushOf(open.room);
            if (rush) return <p className="m-0 mt-4 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: STATUS.dirty.pill, color: STATUS.dirty.ink }}>
              Rush sent to Housekeeping by {rush.by} at {rush.at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}. They have it at the top of their board, timed to {rushDue(rush, PROPERTY_PROFILE.checkInTime).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.</p>;
            return (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl px-4 py-3" style={{ backgroundColor: TONE.warning.bg }}>
                <p className="m-0 min-w-0 flex-1 text-[13px]" style={{ color: TONE.warning.ink }}>Room {open.room} is not ready yet. A rush puts it first on the Housekeeping board.</p>
                <PlainButton onClick={() => {
                  const why = requestRush(open.room, open.id, staffName);
                  if (why) { add({ type: "error", title: why }); return; }
                  add({ type: "success", title: `Room ${open.room} sent to Housekeeping as a rush`, body: `${open.guest} arrives ${open.eta ? `at ${open.eta}` : "today"}.` }); refresh(n => n + 1); }}>Rush this room</PlainButton>
              </div>
            );
          })()}
          {open.requests && <p className="m-0 mt-4 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.primary }}>{open.requests}</p>}
          {(open.notes ?? []).length > 0 && (
            <ul className="m-0 mt-4 list-none space-y-2 p-0">
              {(open.notes ?? []).map((n, i) => <li key={i} className="rounded-xl border px-4 py-3 text-[13px]" style={{ borderColor: SURFACE.line, color: INK.primary }}><b className="font-semibold">{n.kind}</b>: {n.text}<span className="block text-[12px]" style={{ color: INK.caption }}>{n.by} · {n.at}</span></li>)}
            </ul>
          )}
        </Drawer>
      )}

      {open && mode !== "view" && (
        <Drawer eyebrow={`${open.guest} · ${open.id}`} title={mode === "assign" ? (open.room ? "Change room" : "Assign a room") : mode === "note" ? "Add an arrival note" : mode === "plan" ? "Meal plan and dietary note" : mode === "pickup" ? "Book an airport pickup" : "Mark as no-show"} onClose={() => setMode("view")}
          footer={<>
            {mode === "assign" && <MainButton full disabled={!selectedRoom} onClick={() => {
              if (!selectedRoom || !assignRoom(open.id, selectedRoom)) { add({ type: "error", title: "Choose a free room" }); return; }
              add({ type: "success", title: `Room ${selectedRoom} assigned to ${open.guest}`, body: readiness(selectedRoom).label }); done(); }}>Assign room</MainButton>}
            {mode === "note" && <MainButton full disabled={!noteText.trim()} onClick={() => {
              addArrivalNote(open.id, { kind: noteType, text: noteText.trim(), by: staffName, at: stampNow() });
              add({ type: "success", title: `${noteType} saved`, body: "It shows here and at check-in." }); done(); }}>Save note</MainButton>}
            {mode === "plan" && <MainButton full onClick={() => {
              const why = setGuestPlan(open.id, plan, diet); if (why) { add({ type: "error", title: why }); return; }
              add({ type: "success", title: `${plan} saved for ${open.guest}`, body: "Restaurant sees it on the till and on its home." }); done(); }}>Save meal plan</MainButton>}
            {mode === "pickup" && <MainButton full disabled={!airports().length} onClick={() => {
              const t = bookPickup({ booking: open.id, airport: pickup.airport, direction: "To the hotel", time: pickup.time, flight: pickup.flight, pax: Number(pickup.pax) }, staffName, "FD");
              if (typeof t === "string") { add({ type: "error", title: t }); return; }
              add({ type: "success", title: `Pickup ${t.id} sent to Fleet`, body: `₦${pickupFare(pickup.airport).toLocaleString()} goes on ${open.guest}'s bill when the trip is back.` }); done(); }}>Book the pickup</MainButton>}
            {mode === "noshow" && <PlainButton danger full disabled={!noShowReason.trim()} onClick={() => {
              const ended = markNoShow(open.id, noShowReason.trim(), staffName);
              if (typeof ended === "string") { add({ type: "error", title: ended }); return; }
              add({ type: "info", title: `${open.guest} marked as no-show`, body: [ended.kept > 0 && `₦${ended.kept.toLocaleString()} fee kept.`, ended.refund > 0 && `₦${ended.refund.toLocaleString()} refund sent for approval.`, open.room && `Room ${open.room} can be sold again.`].filter(Boolean).join(" ") || undefined }); close(); refresh(n => n + 1); }}>Mark as no-show</PlainButton>}
            <PlainButton onClick={() => setMode("view")}>Back</PlainButton>
          </>}>
          {mode === "assign" && (
            <Field label="Room" htmlFor="ar-room" required hint={`${open.type} rooms free for all ${open.nights} night${open.nights === 1 ? "" : "s"}, ready rooms first.`}>
              <select id="ar-room" value={selectedRoom} onChange={e => setSelectedRoom(e.target.value)} className={controlClass} style={controlStyle()}>
                <option value="">Choose a room</option>
                {roomsForBooking(open.id).map(r => <option key={r} value={r}>{r}: {readiness(r).label}</option>)}
              </select>
            </Field>
          )}
          {mode === "note" && <div className="space-y-4">
            <Field label="Note type" htmlFor="ar-note-type">
              <select id="ar-note-type" value={noteType} onChange={e => setNoteType(e.target.value)} className={controlClass} style={controlStyle()}>{["Internal note", "Guest request", "Payment", "Transport"].map(t => <option key={t}>{t}</option>)}</select>
            </Field>
            <Field label="Note" htmlFor="ar-note" required hint="Shown on this list and at check-in.">
              <textarea id="ar-note" value={noteText} onChange={e => setNoteText(e.target.value)} rows={3} className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} />
            </Field>
          </div>}
          {mode === "plan" && <div className="space-y-4">
            <Field label="Meal plan" htmlFor="ar-plan" hint="Restaurant counts covers from this.">
              <select id="ar-plan" value={plan} onChange={e => setPlan(e.target.value as MealPlan)} className={controlClass} style={controlStyle()}>{MEAL_PLANS.map(p => <option key={p}>{p}</option>)}</select>
            </Field>
            <Field label="Dietary note" htmlFor="ar-diet" hint="Allergies and needs, for example Nut allergy or Halal. Shown to the kitchen.">
              <input id="ar-diet" value={diet} onChange={e => setDiet(e.target.value)} className={controlClass} style={controlStyle()} />
            </Field>
          </div>}
          {mode === "pickup" && <div className="space-y-4">
            <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{airports().length ? `Fleet gives it a car and driver. The fare of ₦${pickupFare(pickup.airport).toLocaleString()} goes on the guest's bill when the trip is back.` : "No airport fare is set yet. A manager adds the airports and their fares in Front Office Setup."}</p>
            {airports().length > 0 && <Field label="From" htmlFor="ar-airport"><select id="ar-airport" value={pickup.airport} onChange={e => setPickup(p => ({ ...p, airport: e.target.value }))} className={controlClass} style={controlStyle()}>{airports().map(a => <option key={a.item} value={a.item}>{a.item}, ₦{a.price.toLocaleString()}</option>)}</select></Field>}
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Flight" htmlFor="ar-flight" required><input id="ar-flight" value={pickup.flight} onChange={e => setPickup(p => ({ ...p, flight: e.target.value }))} placeholder="ET902" className={controlClass} style={controlStyle()} /></Field>
              <Field label="Pickup time" htmlFor="ar-ptime" required><input id="ar-ptime" type="time" value={pickup.time} onChange={e => setPickup(p => ({ ...p, time: e.target.value }))} className={controlClass} style={controlStyle()} /></Field>
              <Field label="Travelling" htmlFor="ar-pax" required><input id="ar-pax" inputMode="numeric" value={pickup.pax} onChange={e => setPickup(p => ({ ...p, pax: e.target.value.replace(/\D/g, "") }))} className={controlClass} style={controlStyle()} /></Field>
            </div>
          </div>}
          {mode === "noshow" && <div className="space-y-4">
            <p className="m-0 text-[13px]" style={{ color: INK.primary }}>The booking shows No-show in Reservation Lookup{open.room ? ` and room ${open.room} can be sold again` : ""}.</p>
            {(() => { const b = openBooking(open.id); if (!b) return null; const f = endQuote(b, "No Show"); return <Facts rows={[
              [`No-show fee, ${bookingPolicy().noShowPct}% of the first night`, `₦${f.fee.toLocaleString()}`], ["Already paid", `₦${f.paid.toLocaleString()}`],
              ["Kept from what was paid", `₦${f.kept.toLocaleString()}`], ["Refund, once approved", `₦${f.refund.toLocaleString()}`],
              ...(f.fee > f.kept ? [["Not covered by a payment", `₦${(f.fee - f.kept).toLocaleString()}`] as [string, string]] : [])]} />; })()}
            <Field label="Why the guest is a no-show" htmlFor="ar-noshow" required hint="Say how you tried to reach them.">
              <textarea id="ar-noshow" value={noShowReason} onChange={e => setNoShowReason(e.target.value)} rows={3} className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} />
            </Field>
          </div>}
        </Drawer>
      )}
    </div>
  );
}

export function DeparturesScreen({ add, nav, staffName }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; staffName: string }) {
  const [dep, setDep] = useState(() => [...departures(), ...departedToday()]);
  type Departure = typeof dep[number];
  const [depSearch, setDepSearch] = useState("");
  const [depFilter, setDepFilter] = useState("Still here");
  const [selectedRooms, setSelectedRooms] = useState<string[]>([]);
  // The open record, and which panel it shows: its details, or the late check-out or charge form.
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "late" | "charge">("view");
  const [lateTime, setLateTime] = useState("14:00");
  const [lateReason, setLateReason] = useState("");
  const [chargeDesc, setChargeDesc] = useState("");
  const [chargeAmount, setChargeAmount] = useState("");
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const open = dep.find(d => d.id === openId);
  const left = (d: Departure) => d.status === "Departed";
  // Express is only for a bill that is exactly settled: not while the hotel owes the guest, or a meal is still off the bill.
  const canExpress = (d: Departure) => d.balance === 0 && openMeals(d.id).length === 0;
  const balanceWord = (d: Departure) => d.balance < 0 ? `Refund due ₦${(-d.balance).toLocaleString()}` : openMeals(d.id).length ? "Meal not billed" : "Settled";
  const FILTERS: [string, (d: Departure) => boolean][] = [
    ["Still here", d => !left(d)],
    ["Balance to pay", d => !left(d) && d.balance > 0],
    ["Late check-out", d => d.lateFlag],
    ["Overstay", d => d.overstay && !left(d)],
    ["Departed", left],
    ["All", () => true],
  ];
  const inFilter = FILTERS.find(([f]) => f === depFilter)?.[1] ?? (() => true);
  const filteredDep = dep.filter(d => inFilter(d) && (!depSearch || d.guest.toLowerCase().includes(depSearch.toLowerCase()) || d.room.includes(depSearch) || d.id.toLowerCase().includes(depSearch.toLowerCase())));
  const departed = dep.filter(left).length;
  const eligibleForExpress = dep.filter(d => d.status === "Pending" && canExpress(d));
  const selectedEligible = eligibleForExpress.filter(d => selectedRooms.includes(d.room));
  const openAs = (d: Departure, m: typeof mode) => {
    setOpenId(d.id); setMode(m);
    setLateTime("14:00"); setLateReason(""); setChargeDesc(""); setChargeAmount("");
  };
  const close = () => { setOpenId(null); setMode("view"); };
  const checkOutBtn = (d: Departure, full?: boolean) => { const B = full ? MainButton : PlainButton; return <B full={full} className="whitespace-nowrap" onClick={e => { e.stopPropagation(); add({ type: "info", title: "Check-out started", body: `Room ${d.room} · ${d.guest}` }); nav?.("check-out", "Check-Out", d.id); }}><LogOut size={14} /><span className="whitespace-nowrap">Check out</span></B>; };
  const toggle = (room: string) => setSelectedRooms(rs => rs.includes(room) ? rs.filter(r => r !== room) : [...rs, room]);
  const chargeTotal = withVat((parseInt(chargeAmount) || 0));

  return (
    <div data-print-area>
      <PageHeader title="Departures" sub={`Guests due to leave today, ${fmtDate(BUSINESS_DATE)}. Check-out by ${PROPERTY_PROFILE.checkOutTime}.`}
        actions={<><PlainButton onClick={() => printWith("printing-area")}><FileText size={15} />Print list</PlainButton>
          <MainButton onClick={() => setShowBulkConfirm(true)}><LogOut size={15} />Express check-out{selectedEligible.length ? ` (${selectedEligible.length})` : ""}</MainButton></>} />

      <FilterBar query={depSearch} onQuery={setDepSearch} placeholder="Search guest, room or booking"
        chips={FILTERS.map(([f, fn]) => ({ id: f, label: f, count: dep.filter(fn).length }))} chip={depFilter} onChip={setDepFilter}>
        <span className="text-[13px]" style={{ color: INK.secondary }}><b style={{ color: INK.primary, ...NUM }}>{departed} of {dep.length}</b> gone · {eligibleForExpress.length} can leave by express</span>
      </FilterBar>

      <DataTable rows={filteredDep} rowKey={d => d.id} rowLabel={d => `${d.guest}, room ${d.room}, ${d.status}`} onRow={d => openAs(d, "view")}
        empty={{ title: dep.length === 0 ? "No departures today" : "Nobody matches", body: dep.length === 0 ? "Guests due to leave today appear here." : "Try another filter, or clear the search." }}
        columns={[
          { label: "Guest", cell: d => <GuestCell name={d.guest} sub={`Room ${d.room} · ${d.nights} night${d.nights === 1 ? "" : "s"}`} /> },
          { label: "Leaves", cell: d => <span className="flex flex-wrap items-center gap-1.5"><span style={{ color: d.overstay && !left(d) ? TONE.danger.ink : INK.primary, ...NUM }}>{d.checkout}</span>
            {d.overstay && !left(d) && <StatusPill status="vip" label="Overstay" />}{d.lateFlag && !left(d) && <StatusPill status="inspect" label="Late" />}</span> },
          { label: "Balance", align: "right", cell: d => d.balance > 0 ? <span className="font-semibold" style={{ color: TONE.danger.ink }}>₦{d.balance.toLocaleString()}</span> : <span style={{ color: canExpress(d) || left(d) ? STATUS.ready.ink : TONE.danger.ink }}>{balanceWord(d)}</span> },
          { label: "Pays by", cell: d => d.method },
          { label: "Status", cell: d => <StatusPill status={left(d) ? "dirty" : "checkedIn"} label={left(d) ? "Departed, room to clean" : "In house"} /> },
          { label: "Express", width: "80px", phoneHide: true, cell: d => !left(d) && canExpress(d)
            ? <span className="flex justify-center" onClick={e => e.stopPropagation()}><input type="checkbox" checked={selectedRooms.includes(d.room)} onChange={() => toggle(d.room)} aria-label={`Choose room ${d.room} for express check-out`} className="h-4 w-4 cursor-pointer" style={{ accentColor: BRAND_COLOR.solid }} /></span>
            : <span className="block text-center" style={{ color: INK.caption }} title={left(d) ? "Already gone" : d.balance > 0 ? "Pay the balance first" : balanceWord(d)}>–</span> },
          { label: "", width: "136px", cell: d => !left(d) ? <span className="flex justify-end">{checkOutBtn(d)}</span> : null },
        ]} />

      {open && mode === "view" && (
        <Drawer eyebrow={`Room ${open.room} · ${open.id}`} title={open.guest} onClose={close}
          footer={!left(open) ? <>{checkOutBtn(open, true)}
            <PlainButton onClick={() => openAs(open, "charge")}>Post charge</PlainButton>
            {!open.lateFlag && !open.overstay && <PlainButton onClick={() => openAs(open, "late")}>Late check-out</PlainButton>}</> : undefined}>
          <Facts rows={[
            ["Leaves", `${open.checkout}${open.lateFlag ? " (late check-out)" : ""}${open.overstay && !left(open) ? ", past check-out time" : ""}`],
            ["Nights", String(open.nights)],
            ["Balance", open.balance > 0 ? `₦${open.balance.toLocaleString()} to pay` : balanceWord(open)],
            ["Pays by", open.method],
            ["Status", left(open) ? "Departed. The room is on the Housekeeping board." : "In house"],
          ]} />
          {!left(open) && canExpress(open) && <p className="m-0 mt-4 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }}>Nothing to pay. This guest can leave by express check-out.</p>}
        </Drawer>
      )}

      {open && mode !== "view" && (
        <Drawer eyebrow={`${open.guest} · room ${open.room}`} title={mode === "late" ? "Set a late check-out" : "Post a charge"} onClose={() => setMode("view")}
          footer={<>
            {mode === "late" ? <MainButton full disabled={!lateReason.trim()} onClick={() => {
              setLateCheckout(open.id, lateTime);
              setDep(list => list.map(d => d.id === open.id ? { ...d, lateFlag: true, checkout: lateTime, overstay: false } : d));
              add({ type: "success", title: `Late check-out set for room ${open.room}`, body: `${lateTime} · ${lateReason}` }); setMode("view");
            }}>Set late check-out</MainButton>
            : <MainButton full disabled={!chargeDesc.trim() || chargeTotal <= 0} onClick={() => {
              // The charge goes on the guest's bill, so Check-Out and Folio Management see it too.
              postCharge(open.id, "Other", chargeDesc.trim(), parseInt(chargeAmount) || 0, 1, staffName);
              setDep(list => list.map(d => d.id === open.id ? { ...d, balance: d.balance + chargeTotal } : d));
              setSelectedRooms(rs => rs.filter(r => r !== open.room));
              add({ type: "success", title: "Charge posted", body: `Room ${open.room} · ₦${chargeTotal.toLocaleString()} with VAT` }); setMode("view");
            }}>Post charge</MainButton>}
            <PlainButton onClick={() => setMode("view")}>Back</PlainButton>
          </>}>
          {mode === "late" ? <div className="space-y-4">
            <Field label="New check-out time" htmlFor="dep-late-time" hint="Post a late charge separately if one applies.">
              <input id="dep-late-time" type="time" value={lateTime} onChange={e => setLateTime(e.target.value)} className={controlClass} style={controlStyle()} />
            </Field>
            <Field label="Reason" htmlFor="dep-late-reason" required>
              <textarea id="dep-late-reason" value={lateReason} onChange={e => setLateReason(e.target.value)} rows={3} placeholder="Flight delay, guest request, loyalty benefit" className={`${controlClass} resize-none py-2.5`} style={{ ...controlStyle(), height: "auto" }} />
            </Field>
          </div> : <div className="space-y-4">
            <Field label="What it is for" htmlFor="dep-charge-desc" required>
              <input id="dep-charge-desc" value={chargeDesc} onChange={e => setChargeDesc(e.target.value)} placeholder="Minibar, room service, damage" className={controlClass} style={controlStyle()} />
            </Field>
            <Field label="Amount before VAT (₦)" htmlFor="dep-charge-amt" required>
              <input id="dep-charge-amt" type="number" min={0} value={chargeAmount} onChange={e => setChargeAmount(e.target.value)} className={controlClass} style={{ ...controlStyle(), ...NUM }} />
            </Field>
            {chargeTotal > 0 && <div className="flex justify-between rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.info.bg, color: TONE.info.ink }}><span>With {vatLabel()}</span><b style={NUM}>₦{chargeTotal.toLocaleString()}</b></div>}
          </div>}
        </Drawer>
      )}

      {showBulkConfirm && (
        <Dialog title="Express check-out" sub={selectedEligible.length ? `${selectedEligible.length} room${selectedEligible.length === 1 ? "" : "s"} with nothing to pay.` : undefined} onClose={() => setShowBulkConfirm(false)}
          footer={<><PlainButton onClick={() => setShowBulkConfirm(false)}>Cancel</PlainButton>
            <MainButton disabled={selectedEligible.length === 0} onClick={() => {
              const rooms = selectedEligible.map(d => d.room);
              selectedEligible.forEach(d => checkOut(d.id, staffName)); papersFor(...selectedEligible.map(d => ["Bill on check-out", d.id] as const)); // each was settled with no open meal when listed
              setDep(list => list.map(d => rooms.includes(d.room) ? { ...d, status: "Departed", hkSt: "Dirty", checkout: "Now" } : d));
              setSelectedRooms([]); setShowBulkConfirm(false);
              add({ type: "success", title: `${rooms.length} express check-out${rooms.length === 1 ? "" : "s"} done`, body: `Rooms ${rooms.join(", ")} are on the Housekeeping board to be cleaned.` });
            }}>Check them out</MainButton></>}>
          {selectedEligible.length === 0
            ? <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Tick the Express box on one or more rooms with nothing to pay. {eligibleForExpress.length} room{eligibleForExpress.length === 1 ? " is" : "s are"} ready for it now.</p>
            : <>
              <ul className="m-0 list-none space-y-2 p-0">{selectedEligible.map(d => <li key={d.id} className="flex items-center justify-between rounded-xl border px-4 py-3 text-[13px]" style={{ borderColor: SURFACE.line }}><span><b className="font-semibold" style={{ color: INK.primary }}>Room {d.room} · {d.guest}</b><span className="block text-[12px]" style={{ color: INK.caption }}>Nothing to pay · {d.method} on file</span></span><CircleCheck size={16} style={{ color: STATUS.ready.ink }} /></li>)}</ul>
              <p className="m-0 mt-3 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>The stays end and the rooms go on the Housekeeping board to be cleaned.</p>
            </>}
        </Dialog>
      )}
    </div>
  );
}



export function LostFound({ add, staffName }: { add: (t: Omit<Toast, "id">) => void; staffName: string }) {
  const stC: Record<string, { bg: string; text: string }> = { Held: { bg: TONE.warning.bg, text: TONE.warning.ink }, Claimed: { bg: TONE.success.bg, text: TONE.success.ink }, Shipped: { bg: TONE.violet.bg, text: TONE.violet.ink }, Disposed: { bg: TONE.neutral.bg, text: INK.secondary } };
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [showClaim, setShowClaim] = useState<string | null>(null);
  const [showShip, setShowShip] = useState<string | null>(null);
  const [claimant, setClaimant] = useState({ name: "", id: "", phone: "" });
  const [shipAddr, setShipAddr] = useState("");
  const [, refresh] = useState(0);
  const [showLog, setShowLog] = useState(false);
  const [draft, setDraft] = useState({ desc: "", cat: "Personal", room: "", storage: "Front desk safe B-1" });
  const [confirmDispose, setConfirmDispose] = useState<string | null>(null);
  const items = FOUND_ITEMS.map(i => ({ ...i, status: statuses[i.id] ?? i.status }));
  const saveItem = () => {
    const stay = STAYS.find(x => x.room === draft.room.trim());
    const item = logFoundItem({ ...draft, room: draft.room.trim(), guest: stay?.guest ?? "Unknown", guestRes: stay?.id ?? "", date: fmtDate(BUSINESS_DATE), loggedBy: staffName });
    add({ type: "success", title: `${item.id} logged: ${item.desc}` });
    setShowLog(false); setDraft({ desc: "", cat: "Personal", room: "", storage: "Front desk safe B-1" }); refresh(n => n + 1);
  };
  const visible = items.filter(i => (filter === "All" || i.status === filter) && (!search || i.desc.toLowerCase().includes(search.toLowerCase()) || i.room.includes(search) || i.guest.toLowerCase().includes(search.toLowerCase())));
  return (
    <div>
      <PageHeader title="Lost & Found" sub={`${items.length} items logged · ${items.filter(i=>i.status==="Held").length} currently held`} actions={<BtnP label="Log found item" icon={Plus} onClick={() => setShowLog(true)} />} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Items held" value={String(items.filter(i=>i.status==="Held").length)} sub="In safe keeping" icon={Package} accent={WARNING} />
        <StatCard label="Claimed" value={String(items.filter(i=>i.status==="Claimed").length)} sub="Collected in person" icon={CheckCircle2} accent={SUCCESS} />
        <StatCard label="Shipped" value={String(items.filter(i=>i.status==="Shipped").length)} sub="Dispatched to guest" icon={Send} accent={BLUE} />
        <StatCard label="Disposed" value={String(items.filter(i=>i.status==="Disposed").length)} sub="30-day rule applied" icon={Archive} accent={MUTED} />
      </div>
      <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: BORDER, boxShadow: CARD_SHADOW }}>
        <div className="flex items-center gap-3 px-5 py-3 border-b flex-wrap" style={{ backgroundColor: SURFACE.subtle, borderColor: BORDER }}>
          <div className="relative"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: SUBTLE }} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search item, guest, room…" aria-label="Search item, guest, room" className="pl-7 pr-3 py-1.5 text-xs rounded-lg border bg-white outline-none w-52" style={{ borderColor: BORDER }} /></div>
          <div className="flex gap-1.5">{["All","Held","Claimed","Shipped","Disposed"].map(f => <button key={f} onClick={() => setFilter(f)} className="text-xs px-2.5 py-1.5 rounded-lg border" style={filter===f ? CHIP.on : CHIP.off}>{f}</button>)}</div>
        </div>
        <table className="w-full">
          <thead><tr style={{ backgroundColor: SURFACE.subtle }}>{["Item", "Kept in", "Room", "Guest", "Found", "Logged by", "Status", ""].map((h,i) => <th key={i} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap" style={{ color: MUTED }}>{h}</th>)}</tr></thead>
          <tbody>{visible.map(item => (
            <tr key={item.id} className="border-t hover:bg-[var(--bg-surface-subtle)] transition-colors" style={{ borderColor: BORDER }}>
              <td className="px-4 py-3"><div className="text-sm font-medium" style={{ color: TEXT }}>{item.desc}</div><div className="text-xs mt-0.5" style={{ color: SUBTLE }}>{item.cat} · {item.id}</div></td>
              <td className="px-4 py-3 text-sm" style={{ color: MUTED }}>{item.storage}</td>
              <td className="px-4 py-3 text-sm font-semibold" style={{ color: TEXT }}>{item.room}</td>
              <td className="px-4 py-3"><div className="text-sm whitespace-nowrap" style={{ color: TEXT }}>{item.guest}</div><div className="text-xs" style={{ color: SUBTLE }}>{item.guestRes}</div></td>
              <td className="px-4 py-3 text-sm whitespace-nowrap" style={{ color: TEXT }}>{item.date}</td>
              <td className="px-4 py-3 text-sm whitespace-nowrap" style={{ color: TEXT }}>{item.loggedBy}</td>
              <td className="px-4 py-3"><Badge label={item.status} colors={stC[item.status] ?? { bg: SURFACE.subtle, text: INK.secondary }} /></td>
              <td className="px-4 py-3">
                {item.status === "Held" && (
                  <div className="flex gap-1">
                    <button onClick={() => { setShowClaim(item.id); setClaimant({ name: "", id: "", phone: "" }); }} className="text-xs px-2 py-1.5 rounded border whitespace-nowrap" style={{ color: SUCCESS, borderColor: `${SUCCESS}30` }}>Claim</button>
                    <button onClick={() => { setShowShip(item.id); setShipAddr(""); }} className="text-xs px-2 py-1.5 rounded border whitespace-nowrap" style={{ color: BLUE_INK, borderColor: `${BLUE}30` }}>Ship</button>
                    <button onClick={() => setConfirmDispose(item.id)} className="text-xs px-2 py-1.5 rounded border whitespace-nowrap" style={{ color: MUTED, borderColor: BORDER }}>Dispose</button>
                  </div>
                )}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {showLog && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: SCRIM.dialog }} onClick={() => setShowLog(false)} />
          <div role="dialog" aria-label="Log found item" className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-md" style={{ border: `1px solid ${BORDER}` }}>
            <div className="flex items-center justify-between mb-4"><h3 className="text-base font-semibold" style={{ color: TEXT }}>Log found item</h3><button aria-label="Close" onClick={() => setShowLog(false)} style={{ color: MUTED }}><X size={18} /></button></div>
            <div className="space-y-3">
              <div><label htmlFor="lf-desc" className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>What was found</label><input id="lf-desc" value={draft.desc} onChange={e => setDraft(d => ({ ...d, desc: e.target.value }))} placeholder="For example: black leather wallet" className="w-full h-11 px-3 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label htmlFor="lf-room" className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>Room or area</label><input id="lf-room" value={draft.room} onChange={e => setDraft(d => ({ ...d, room: e.target.value }))} placeholder="202 or Lobby" className="w-full h-11 px-3 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
                <div><label htmlFor="lf-cat" className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>Type</label><select id="lf-cat" value={draft.cat} onChange={e => setDraft(d => ({ ...d, cat: e.target.value }))} className="w-full h-11 px-3 rounded-xl border text-sm outline-none bg-white" style={{ borderColor: BORDER }}>{["Personal", "Electronics", "Valuables", "Jewellery", "Clothing", "Luggage", "Documents"].map(c => <option key={c}>{c}</option>)}</select></div>
              </div>
              <div><label htmlFor="lf-store" className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>Stored in</label><select id="lf-store" value={draft.storage} onChange={e => setDraft(d => ({ ...d, storage: e.target.value }))} className="w-full h-11 px-3 rounded-xl border text-sm outline-none bg-white" style={{ borderColor: BORDER }}>{["Front desk safe B-1", "Front desk safe B-2", "Manager safe", "Housekeeping store A", "Luggage store"].map(c => <option key={c}>{c}</option>)}</select></div>
              {STAYS.some(x => x.room === draft.room.trim()) && <p className="text-sm" style={{ color: MUTED }}>Linked to {STAYS.find(x => x.room === draft.room.trim())!.guest}, the guest in room {draft.room.trim()}.</p>}
            </div>
            <div className="flex gap-3 mt-5"><BtnO label="Cancel" onClick={() => setShowLog(false)} /><button disabled={!draft.desc.trim() || !draft.room.trim()} onClick={saveItem} className="flex-1 h-11 rounded-xl text-sm font-semibold text-white disabled:opacity-40" style={{ backgroundColor: SURFACE.sidebar }}>Log item</button></div>
          </div>
        </>
      )}
      {confirmDispose && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: SCRIM.dialog }} onClick={() => setConfirmDispose(null)} />
          <div role="dialog" aria-label="Dispose of item" className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-sm" style={{ border: `1px solid ${BORDER}` }}>
            <h3 className="text-base font-semibold" style={{ color: TEXT }}>Dispose of {items.find(i => i.id === confirmDispose)?.desc.toLowerCase()}?</h3>
            <p className="text-sm mt-2" style={{ color: MUTED }}>The item is marked disposed and can no longer be claimed or shipped. Do this only after the 30-day hold.</p>
            <div className="flex gap-3 mt-5"><BtnO label="Keep holding" onClick={() => setConfirmDispose(null)} /><button onClick={() => { setStatuses(p => ({ ...p, [confirmDispose]: "Disposed" })); add({ type: "info", title: `${confirmDispose} disposed` }); setConfirmDispose(null); }} className="flex-1 h-11 rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: ERROR }}>Dispose</button></div>
          </div>
        </>
      )}
      {/* Claim modal */}
      {showClaim && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: SCRIM.dialog }} onClick={() => setShowClaim(null)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-md" style={{ border: `1px solid ${BORDER}` }}>
            <div className="flex items-center justify-between mb-4"><h3 className="text-base font-semibold" style={{ color: TEXT }}>Record claim for {showClaim}</h3><button aria-label="Close" onClick={() => setShowClaim(null)} style={{ color: SUBTLE }}><X size={18} /></button></div>
            <div className="space-y-3">
              <div><label className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>Claimant name</label><input value={claimant.name} onChange={e => setClaimant(p=>({...p,name:e.target.value}))} placeholder="Full name" aria-label="Full name" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>ID / NIN</label><input value={claimant.id} onChange={e => setClaimant(p=>({...p,id:e.target.value}))} placeholder="Gov ID number" aria-label="Gov ID number" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
                <div><label className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>Phone</label><input value={claimant.phone} onChange={e => setClaimant(p=>({...p,phone:e.target.value}))} placeholder="+234…" aria-label="Phone" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
              </div>
            </div>
            <div className="flex gap-3 mt-4"><BtnO label="Cancel" onClick={() => setShowClaim(null)} /><button disabled={!claimant.name || !claimant.id} onClick={() => { setStatuses(p=>({...p,[showClaim!]:"Claimed"})); add({ type: "success", title: `${showClaim} claimed by ${claimant.name}` }); setShowClaim(null); }} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40" style={{ backgroundColor: SUCCESS }}>Confirm claim</button></div>
          </div>
        </>
      )}
      {/* Ship modal */}
      {showShip && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: SCRIM.dialog }} onClick={() => setShowShip(null)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-md" style={{ border: `1px solid ${BORDER}` }}>
            <div className="flex items-center justify-between mb-4"><h3 className="text-base font-semibold" style={{ color: TEXT }}>Ship {showShip} to the guest</h3><button aria-label="Close" onClick={() => setShowShip(null)} style={{ color: SUBTLE }}><X size={18} /></button></div>
            <div><label className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>Delivery address</label><textarea value={shipAddr} onChange={e => setShipAddr(e.target.value)} placeholder="Street, City, State, Postal Code" aria-label="Street, City, State, Postal Code" rows={3} className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none resize-none" style={{ borderColor: BORDER }} /></div>
            <div className="mt-3 px-3 py-2.5 rounded-xl text-xs" style={{ backgroundColor: TONE.info.bg, color: BRAND_COLOR.solid }}>Shipping cost will be charged to guest folio. Ensure item is properly packaged and labelled with {showShip} before handover to courier.</div>
            <div className="flex gap-3 mt-4"><BtnO label="Cancel" onClick={() => setShowShip(null)} /><button disabled={!shipAddr.trim()} onClick={() => { setStatuses(p=>({...p,[showShip!]:"Shipped"})); add({ type: "success", title: `${showShip} marked for shipping` }); setShowShip(null); }} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40" style={{ backgroundColor: BLUE_INK }}>Confirm shipment</button></div>
          </div>
        </>
      )}
    </div>
  );
}

export function DNDLog({ add, staffName }: { add: (t: Omit<Toast, "id">) => void; staffName: string }) {
  const THRESHOLD_WARN = 8;
  const THRESHOLD_CRITICAL = 12;
  // Every in-house guest with Do not disturb on, read from the shared record (mock/roomSignals.ts), so this log,
  // the Front Office matrix and Security's welfare checks always agree. Overrides are only kept on this screen.
  const [overridden, setOverridden] = useState<Set<string>>(new Set());
  const [, redraw] = useState(0);
  const rows = STAYS.filter(s => s.dnd).map(s => ({ room: s.room, guest: s.guest, res: s.id, checkout: s.checkout,
    dndStart: fmtWhen(dndSince(s)!), hours: dndHours(s), overridden: overridden.has(s.room),
    wellness: welfareChecks(s.id).slice().reverse().map(c => ({ time: fmtWhen(c.at), by: c.by, outcome: c.outcome })) }));
  type Row = typeof rows[0];
  const [showOverride, setShowOverride] = useState<string | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [mgrUser, setMgrUser] = useState("");
  const [mgrPass, setMgrPass] = useState("");

  const [checkRoom, setCheckRoom] = useState<string | null>(null);
  const OUTCOMES = WELFARE_OUTCOMES;
  const logCheck = (room: string, outcome: WelfareOutcome) => {
    const stay = STAYS.find(x => x.room === room); if (!stay) return;
    const why = recordWelfareCheck(stay.id, staffName, outcome, "Knocked and called through the door.");
    if (why) { add({ type: "error", title: why }); return; }
    setCheckRoom(null); redraw(n => n + 1);
    add({ type: "info", title: `Room ${room}: wellness check recorded`, body: `${stampNow()}. This record cannot be edited.` });
  };

  const confirmOverride = () => {
    if (!overrideReason.trim()) { add({ type: "error", title: "Write down why the room must be entered" }); return; }
    if (!isManagerLogin(mgrUser, mgrPass)) { add({ type: "error", title: "That is not a manager's username and password" }); return; }
    setOverridden(p => new Set(p).add(showOverride!));
    add({ type: "warning", title: `Room ${showOverride}: do not disturb overridden by ${mgrUser.trim()}`, body: overrideReason });
    notify("dnd.overridden", { title: `Do not disturb overridden: room ${showOverride}`, body: `By ${mgrUser.trim()}. ${overrideReason}`, link: { screen: "dnd-log", label: "DND Log" } });
    setShowOverride(null); setOverrideReason(""); setMgrUser(""); setMgrPass("");
  };

  const escalated = rows.filter(r => r.hours >= THRESHOLD_CRITICAL && !r.overridden);
  const warned = rows.filter(r => r.hours >= THRESHOLD_WARN && r.hours < THRESHOLD_CRITICAL && !r.overridden);

  const rowBg = (r: Row) => {
    if (r.hours >= THRESHOLD_CRITICAL && !r.overridden) return TONE.danger.bg;
    if (r.hours >= THRESHOLD_WARN && !r.overridden) return TONE.warning.bg;
    return "white";
  };
  const durationColor = (r: Row) => r.hours >= THRESHOLD_CRITICAL && !r.overridden ? TONE.danger.ink : r.hours >= THRESHOLD_WARN && !r.overridden ? ORANGE : TEXT;

  return (
    <div>
      <PageHeader title="Do Not Disturb Log" sub="Rooms asking not to be disturbed. Long requests need a wellness check; entering the room needs a manager." />
      <div className="mb-5"><WelfareChecks add={add} staffName={staffName} /></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Do not disturb now" value={String(rows.filter(r=>!r.overridden).length)} sub="Rooms" icon={AlertCircle} accent={ERROR} />
        <StatCard label="Over 12 hours" value={String(escalated.length)} sub="Wellness check needed" icon={AlertTriangle} accent={ERROR} />
        <StatCard label="8 to 12 hours" value={String(warned.length)} sub="Keep an eye on" icon={Clock} accent={ORANGE} />
        <StatCard label="Overridden" value={String(rows.filter(r=>r.overridden).length)} sub="Entry approved by a manager" icon={CheckCircle2} accent={SUCCESS} />
      </div>
      {escalated.length > 0 && (
        <div className="mb-4 flex items-start gap-3 px-4 py-3 rounded-xl" style={{ backgroundColor: TONE.danger.bg, border: `1px solid ${TONE.danger.line}` }}>
          <AlertTriangle size={16} style={{ color: ERROR, marginTop: 1, flexShrink: 0 }} />
          <div><div className="text-sm font-semibold" style={{ color: TONE.danger.ink }}>{escalated.length === 1 ? "1 room has" : `${escalated.length} rooms have`} asked not to be disturbed for over {THRESHOLD_CRITICAL} hours</div><div className="text-sm mt-0.5" style={{ color: TONE.danger.ink }}>Check on room{escalated.length > 1 ? "s" : ""} {escalated.map(r=>r.room).join(", ")} now and log what happened.</div></div>
        </div>
      )}
      <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: BORDER, boxShadow: CARD_SHADOW }}>
        <table className="w-full">
          <thead><tr style={{ backgroundColor: SURFACE.subtle }}>{["Room", "Guest", "Since", "For", "Check-out", "Wellness checks", ""].map((h,i) => <th key={i} className="px-4 py-3 text-left text-xs font-semibold whitespace-nowrap" style={{ color: MUTED }}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.room} className="border-t" style={{ borderColor: BORDER, backgroundColor: rowBg(r) }}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-semibold" style={{ color: TEXT }}>{r.room}</span>
                    {r.hours >= THRESHOLD_CRITICAL && !r.overridden && <AlertTriangle size={14} style={{ color: TONE.danger.ink }} />}
                    {r.overridden && <span className="text-xs px-1.5 py-0.5 rounded-md" style={{ backgroundColor: TONE.neutral.bg, color: TEXT }}>Overridden</span>}
                  </div>
                </td>
                <td className="px-4 py-3"><div className="text-sm font-medium" style={{ color: TEXT }}>{r.guest}</div><div className="text-xs" style={{ color: MUTED }}>{r.res}</div></td>
                <td className="px-4 py-3 text-sm whitespace-nowrap" style={{ color: TEXT }}>{r.dndStart}</td>
                <td className="px-4 py-3"><span className="text-sm font-semibold" style={{ color: durationColor(r) }}>{r.hours.toFixed(1)} h</span></td>
                <td className="px-4 py-3 text-xs" style={{ color: MUTED }}>{r.checkout}</td>
                <td className="px-4 py-3">
                  {r.wellness.length === 0 ? <span className="text-sm" style={{ color: MUTED }}>None yet</span> : (
                    <div className="space-y-1">
                      {r.wellness.map((w, i) => (
                        <div key={i} className="text-sm" style={{ color: MUTED }}>
                          {w.time}, {w.by}: <span style={{ color: TEXT }}>{w.outcome}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1.5 flex-col">
                    <button onClick={() => setCheckRoom(r.room)} className="text-sm h-9 px-3 rounded-lg border font-medium whitespace-nowrap" style={{ color: TEXT, borderColor: BORDER }}>Log check</button>
                    {!r.overridden && <button onClick={() => { setShowOverride(r.room); setOverrideReason(""); setMgrUser(""); setMgrPass(""); }} className="text-sm h-9 px-3 rounded-lg border whitespace-nowrap" style={{ color: TONE.danger.ink, borderColor: TONE.danger.line }}>Enter room</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="px-5 py-3 border-t flex items-center gap-2" style={{ borderColor: BORDER, backgroundColor: SURFACE.subtle }}>
          <Info size={13} style={{ color: SUBTLE, flexShrink: 0 }} />
          <span className="text-sm" style={{ color: MUTED }}>Every check is saved with the time and who did it, and cannot be edited. Entering a room needs a written reason and a manager's sign-in.</span>
        </div>
      </div>
      {/* Override modal */}
      {checkRoom && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: SCRIM.dialog }} onClick={() => setCheckRoom(null)} />
          <div role="dialog" aria-label={`Wellness check for room ${checkRoom}`} className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-sm" style={{ border: `1px solid ${BORDER}` }}>
            <h3 className="text-base font-semibold" style={{ color: TEXT }}>Wellness check, room {checkRoom}</h3>
            <p className="text-sm mt-1 mb-4" style={{ color: MUTED }}>Knock and call through the door. What happened?</p>
            <div className="space-y-2">{OUTCOMES.map(o => <button key={o} onClick={() => logCheck(checkRoom, o)} className="w-full h-11 px-4 rounded-xl border text-sm text-left" style={{ color: TEXT, borderColor: BORDER }}>{o}</button>)}</div>
            <button onClick={() => setCheckRoom(null)} className="mt-3 w-full h-10 text-sm" style={{ color: MUTED }}>Cancel</button>
          </div>
        </>
      )}
      {showOverride && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: SCRIM.dialog }} onClick={() => setShowOverride(null)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-md" style={{ border: `1px solid ${BORDER}` }}>
            <div className="flex items-center justify-between mb-1"><h3 className="text-base font-semibold" style={{ color: TEXT }}>Enter room {showOverride}</h3><button aria-label="Close" onClick={() => setShowOverride(null)} style={{ color: SUBTLE }}><X size={18} /></button></div>
            <p className="text-sm mb-4" style={{ color: MUTED }}>The guest asked not to be disturbed. Write down why staff must go in; a manager then signs in to approve. This is recorded.</p>
            <div className="space-y-3">
              <div><label htmlFor="dnd-reason" className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>Reason</label><textarea id="dnd-reason" value={overrideReason} onChange={e => setOverrideReason(e.target.value)} placeholder="For example: no answer after two wellness checks" rows={3} className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none resize-none" style={{ borderColor: BORDER }} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label htmlFor="dnd-mgr-user" className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>Manager username</label><input id="dnd-mgr-user" autoComplete="off" value={mgrUser} onChange={e => setMgrUser(e.target.value)} className="w-full h-11 px-3 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
                <div><label htmlFor="dnd-mgr-pass" className="text-sm font-medium block mb-1.5" style={{ color: TEXT }}>Password</label><input id="dnd-mgr-pass" type="password" autoComplete="off" value={mgrPass} onChange={e => setMgrPass(e.target.value)} className="w-full h-11 px-3 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
              </div>
            </div>
            <div className="flex gap-3 mt-4"><BtnO label="Cancel" onClick={() => setShowOverride(null)} /><button disabled={!overrideReason.trim() || !mgrUser || !mgrPass} onClick={confirmOverride} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40" style={{ backgroundColor: SURFACE.sidebar }}>Approve entry</button></div>
          </div>
        </>
      )}
    </div>
  );
}

// RevenueReports → ReportsScreens.tsx
export { RevenueReports } from "./ReportsScreens";

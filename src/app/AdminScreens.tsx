import { useState, useCallback } from "react";
import { closedOn } from "./mock/roomSignals";
import {
  CalendarDays, KeyRound, ChevronLeft, ChevronRight,
  Bell, LogOut, User, ChevronDown, TrendingUp, AlertTriangle, CheckCircle2, Plus, Search, Filter,
  X, Lock,
  ClipboardList, CalendarCheck, Clock,
  RefreshCw, FileText, CreditCard, Truck, Phone,
  Edit3, Eye, Trash2, Download, Send, MessageSquare, Star,
  Server, MinusCircle, PlusCircle, ShoppingCart, MapPin, Mail,
  UserCheck, BookOpen,
  ArrowDownToLine, ArrowUpFromLine, XCircle, Archive, Info,
  DollarSign, BedDouble, Zap, GripVertical, Users, Layers,
  SlidersHorizontal,
} from "lucide-react";
import {
  BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import {
  type Toast, fmtN, uid,
  mono, PRIMARY, TEAL, ORANGE, SUCCESS, WARNING, ERROR, BORDER, TEXT, MUTED, SUBTLE,
  stC, roomStC, resStC,
  STAFF, BRANCHES, FOLIO_CHARGES,
  INVOICES_DATA, AP_DATA, DEPT_PERMS, ATTEND_DATA, REV_DATA,
  USERS_DATA, DEVICES, RATE_PLANS, PAYROLL_DATA,
  ShiftProposalStore, type ShiftProposal,
stampNow, ORANGE_INK, TEAL_INK, WARNING_INK, propertyLabel, ROOMS, BUSINESS_DATE, fmtDate, display } from "./constants";
import { BRAND_COLOR, CARD_SHADOW, CATEGORY, CHIP, INK, MAIN_FILL, STATUS, SURFACE, TONE, type Status } from "./tokens";
import { CalendarToolbar, DataTable, Drawer, Facts, FilterBar, Legend, MainButton, PlainButton, shortDate } from "./suite/layouts";
import { Initials, NUM, StatusPill, TapeChart } from "./suite/glass";
import { initialsOf, tapeStays } from "./mock/front-officeHome";
import { useIsPhone } from "./ui";
import { Badge, EmptyState, StatCard, PageHeader, BtnP, BtnO, Inp } from "./UIKit";
import { absences, parseDay, today } from "./mock/roster";
import { Card, Dialog, Row, DragArea, DragCard, DropZone, downloadCsv } from "./ui";

// Absences set on department rosters (with the reason the supervisor gave) and leave HR recorded, in one list.
function RosterAbsences() {
  // Today first, then what is coming: the question HR has is who is out now and next.
  const list = absences().filter(a => a.date >= today()).reverse().slice(0, 10);
  return (
    <div className="mb-7"><Card title="Absences from department rosters and leave" sub="Set by a department's supervisor on its roster, or by HR. A department cannot change an absence HR set.">
      {list.length ? list.map(a => (
        <div key={a.staff + a.date} className="flex flex-wrap justify-between gap-2 py-2 text-sm" style={{ borderTop: `1px solid ${BORDER}`, color: TEXT }}>
          <span><b>{a.staff}</b>, {parseDay(a.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</span>
          <span style={{ color: MUTED }}>{a.reason}{a.note ? `: ${a.note}` : ""}. Set by {a.markedBy ?? "unknown"} ({a.source === "HR" ? "HR" : "Maintenance roster"})</span>
        </div>)) : <p className="text-sm" style={{ color: MUTED }}>No absences recorded.</p>}
    </Card></div>
  );
}
import { DateInput } from "./DateInput";
import { ARRIVALS as FO_ARRIVALS, STAYS, reservations } from "./mock/frontOffice";
import { roomTypeNames } from "./mock/property";
import { hkRooms } from "./mock/housekeeping";
import { roomState, ROOM_STATE_COLOR } from "./mock/rooms";
import { assignRoom, roomsForBooking } from "./mock/hotel";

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

export function ShiftScheduler({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  type ShiftType = "Morning"|"Evening"|"Night"|"Off";

  const ROSTER = [
    { id:"EMP-001", name:"John Abubakar",  dept:"Front Desk",  req:5 },
    { id:"EMP-002", name:"Amaka Osei",     dept:"Housekeeping",req:5 },
    { id:"EMP-003", name:"Emeka Obi",    dept:"Restaurant",  req:6 },
    { id:"EMP-004", name:"Fatima Ibrahim", dept:"Front Desk",  req:5 },
    { id:"EMP-005", name:"Chidi Eze",      dept:"Maintenance", req:4 },
    { id:"EMP-006", name:"Ngozi Okonkwo",  dept:"Housekeeping",req:3 },
    { id:"EMP-007", name:"Bello Musa",     dept:"Finance",     req:5 },
    { id:"EMP-008", name:"Ada Okonkwo",    dept:"Front Desk",  req:5 },
  ];

  const DAYS = ["Mon 13","Tue 14","Wed 15","Thu 16","Fri 17","Sat 18","Sun 19"];

  const INIT_SCHEDULE: Record<string, Record<string, ShiftType>> = {
    "EMP-001": { "Mon 13":"Morning","Tue 14":"Morning","Wed 15":"Evening","Thu 16":"Morning","Fri 17":"Morning","Sat 18":"Off","Sun 19":"Off" },
    "EMP-002": { "Mon 13":"Morning","Tue 14":"Morning","Wed 15":"Morning","Thu 16":"Off",    "Fri 17":"Morning","Sat 18":"Morning","Sun 19":"Off" },
    "EMP-003": { "Mon 13":"Morning","Tue 14":"Night",  "Wed 15":"Off",    "Thu 16":"Off",    "Fri 17":"Morning","Sat 18":"Morning","Sun 19":"Morning" },
    "EMP-004": { "Mon 13":"Morning","Tue 14":"Morning","Wed 15":"Morning","Thu 16":"Morning","Fri 17":"Off",    "Sat 18":"Off","Sun 19":"Morning" },
    "EMP-005": { "Mon 13":"Morning","Tue 14":"Morning","Wed 15":"Off",    "Thu 16":"Morning","Fri 17":"Morning","Sat 18":"Off","Sun 19":"Off" },
    "EMP-006": { "Mon 13":"Off",    "Tue 14":"Morning","Wed 15":"Morning","Thu 16":"Morning","Fri 17":"Off",    "Sat 18":"Morning","Sun 19":"Morning" },
    "EMP-007": { "Mon 13":"Morning","Tue 14":"Morning","Wed 15":"Morning","Thu 16":"Morning","Fri 17":"Morning","Sat 18":"Off","Sun 19":"Off" },
    "EMP-008": { "Mon 13":"Evening","Tue 14":"Evening","Wed 15":"Evening","Thu 16":"Evening","Fri 17":"Evening","Sat 18":"Off","Sun 19":"Off" },
  };

  const DEPT_COVERAGE: Record<string, Record<string, number>> = {
    "Front Desk":  { Morning:2, Evening:1, Night:1 },
    "Housekeeping":{ Morning:3, Evening:1, Night:0 },
    "Restaurant":  { Morning:2, Evening:2, Night:0 },
    "Maintenance": { Morning:1, Evening:0, Night:0 },
    "Finance":     { Morning:1, Evening:0, Night:0 },
  };

  const SHIFT_TEMPLATES = [
    { name:"Standard Week",  desc:"Mon–Fri Morning, Sat–Sun Off" },
    { name:"Weekend Cover",  desc:"Tue–Sat Morning, Sun–Mon Off" },
    { name:"Evening Block",  desc:"Mon–Fri Evening, Sat–Sun Off" },
    { name:"Night Rotation", desc:"4 nights on, 3 off, rotating" },
  ];

  const shiftC: Record<ShiftType,{bg:string;text:string}> = {
    Morning: { bg:"#DCFCE7", text:"#166534" },
    Evening: { bg:"#DBEAFE", text:"#1E40AF" },
    Night:   { bg:"#EDE9FE", text:"#6D28D9" },
    Off:     { bg:"#F3F4F6", text:"#52525B" },
  };

  const [schedule, setSchedule] = useState(INIT_SCHEDULE);
  const [published, setPublished] = useState(false);
  const [selected, setSelected] = useState<{emp:string;day:string}|null>(null);
  const [swapReq, setSwapReq]   = useState<{from:string;day:string;to:string}|null>(null);
  const [swapTo, setSwapTo]     = useState("");
  const [driverProposals, setDriverProposals] = useState<ShiftProposal[]>(() => ShiftProposalStore.getPending());
  const [rejectTarget, setRejectTarget] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const setShift = (empId: string, day: string, shift: ShiftType) => {
    setSchedule(prev => ({ ...prev, [empId]: { ...prev[empId], [day]: shift } }));
    setSelected(null);
    setPublished(false);
  };

  // Coverage analysis: count per dept per day for Morning shifts
  const coverage = DAYS.map(day => {
    const depts = Object.keys(DEPT_COVERAGE);
    return {
      day,
      warnings: depts.flatMap(dept => {
        const needed = DEPT_COVERAGE[dept]?.Morning||0;
        const have   = ROSTER.filter(r=>r.dept===dept && schedule[r.id]?.[day]==="Morning").length;
        return have < needed ? [`${dept}: need ${needed}, have ${have}`] : [];
      }),
    };
  });
  const totalWarnings = coverage.reduce((s,c)=>s+c.warnings.length,0);

  const publish = () => {
    setPublished(true);
    add({ type:"success", title:"Schedule published — Week of 23–29 Jun", body:"All staff notified via device" });
  };

  const approveProposal = (id: string) => {
    ShiftProposalStore.approve(id, "HR Manager");
    const p = ShiftProposalStore.getAll().find(x => x.id === id);
    if (p) add({ type:"success", title:"Shift change approved", body:`${p.driverName}: ${p.day} → ${p.proposedShift}` });
    setDriverProposals(ShiftProposalStore.getPending());
  };

  const openReject = (id: string) => { setRejectTarget(id); setRejectReason(""); };

  const confirmReject = () => {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) { add({ type:"error", title:"Rejection reason is required" }); return; }
    ShiftProposalStore.reject(rejectTarget, "HR Manager", rejectReason.trim());
    const p = ShiftProposalStore.getAll().find(x => x.id === rejectTarget);
    if (p) add({ type:"warning", title:"Shift change rejected", body:`${p.driverName}: ${p.day} — ${rejectReason.trim()}` });
    setDriverProposals(ShiftProposalStore.getPending());
    setRejectTarget(null);
    setRejectReason("");
  };

  const shiftPillC: Record<string,{bg:string;text:string}> = {
    Morning: { bg:"#DCFCE7", text:"#166534" },
    Evening: { bg:"#DBEAFE", text:"#1E40AF" },
    Night:   { bg:"#EDE9FE", text:"#6D28D9" },
    Off:     { bg:"#F3F4F6", text:"#52525B" },
  };

  return (
    <div>
      <PageHeader title="Shift Scheduler" sub="Week of 23–29 Jun 2026 · click a cell to change shift · coverage warnings shown" actions={
        <div className="flex gap-2">
          <BtnO label="Clone last week" icon={RefreshCw} onClick={() => add({ type:"info", title:"Last week cloned" })} />
          <BtnO label="Templates" icon={Layers} onClick={() => add({ type:"info", title:"Shift templates" })} />
          <BtnP label={published?"Published ✓":"Publish Schedule"} icon={Send} onClick={publish} />
        </div>
      } />

      {/* Driver Shift Change Requests from Fleet Manager */}
      {(driverProposals.length > 0 || ShiftProposalStore.getAll().filter(p=>p.status!=="pending").length > 0) && (
        <div className="bg-white rounded-xl border mb-5 overflow-hidden" style={{ borderColor:BORDER, boxShadow:"0 1px 3px rgba(13,27,46,0.06)" }}>
          <div className="px-5 py-3 border-b flex items-center gap-2" style={{ borderColor:BORDER, backgroundColor:"#FFFBEB" }}>
            <AlertTriangle size={14} style={{ color:"#92400E" }} />
            <div className="text-sm font-bold" style={{ color:"#92400E" }}>Driver shift change requests</div>
            {driverProposals.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold text-white" style={{ backgroundColor:"#F59E0B" }}>
                {driverProposals.length} pending your review
              </span>
            )}
            {driverProposals.length === 0 && (
              <span className="text-xs" style={{ color:"#92400E" }}>All requests reviewed</span>
            )}
          </div>
          {driverProposals.length === 0 ? (
            <div className="px-5 py-4 text-sm" style={{ color:MUTED }}>No pending driver shift change requests.</div>
          ) : (
            <div>
              {driverProposals.map((p, i) => (
                <div key={p.id} className="px-5 py-3 border-t" style={{ borderColor:i===0?"transparent":BORDER }}>
                  {rejectTarget === p.id ? (
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-xs font-semibold" style={{ color:ERROR }}>Rejection reason for {p.driverName}:</span>
                      <input autoFocus value={rejectReason} onChange={e => setRejectReason(e.target.value)}
                        placeholder="Enter reason…" aria-label="Enter reason"
                        className="flex-1 min-w-[200px] px-3 py-1.5 border rounded-lg text-xs outline-none"
                        style={{ borderColor:ERROR }}
                        onKeyDown={e => e.key==="Enter" && confirmReject()}
                      />
                      <button onClick={confirmReject} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white flex-shrink-0" style={{ backgroundColor:ERROR }}>Confirm reject</button>
                      <button onClick={() => { setRejectTarget(null); setRejectReason(""); }} className="px-3 py-1.5 rounded-lg text-xs flex-shrink-0" style={{ backgroundColor:"#F1F5F9", color:MUTED }}>Cancel</button>
                    </div>
                  ) : (
                    <div className="flex items-start gap-4 flex-wrap">
                      <div className="flex-1 min-w-[240px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold" style={{ color:TEXT }}>{p.driverName}</span>
                          <span className="text-xs" style={{ color:MUTED }}>· Driver ·</span>
                          <span className="text-xs font-medium" style={{ color:MUTED }}>{p.day}</span>
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor:shiftPillC[p.currentShift]?.bg, color:shiftPillC[p.currentShift]?.text }}>{p.currentShift}</span>
                          <span className="text-xs font-bold" style={{ color:MUTED }}>→</span>
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor:shiftPillC[p.proposedShift]?.bg, color:shiftPillC[p.proposedShift]?.text }}>{p.proposedShift}</span>
                        </div>
                        <div className="text-xs mt-1" style={{ color:MUTED }}>{p.reason}</div>
                        <div className="text-xs mt-0.5" style={{ color:SUBTLE }}>Submitted {p.proposedAt} by {p.proposedBy}</div>
                      </div>
                      <div className="flex gap-2 flex-shrink-0 mt-0.5">
                        <button onClick={() => approveProposal(p.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold text-white flex items-center gap-1"
                          style={{ backgroundColor:SUCCESS }}>
                          <CheckCircle2 size={12} /> Approve
                        </button>
                        <button onClick={() => openReject(p.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1"
                          style={{ borderColor:"#FCA5A5", color:ERROR, backgroundColor:"#FFF1F2" }}>
                          <XCircle size={12} /> Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Staff on roster"   value={String(ROSTER.length)}                          sub="This week"          icon={Users}         accent={PRIMARY} />
        <StatCard label="Shifts assigned"   value={String(Object.values(schedule).flatMap(d=>Object.values(d)).filter(s=>s!=="Off").length)} sub="7-day period" icon={CalendarDays}  accent={TEAL}    />
        <StatCard label="Coverage warnings" value={String(totalWarnings)}                           sub="Under-staffed slots" icon={AlertTriangle} accent={totalWarnings>0?WARNING:SUCCESS} />
        <StatCard label="Published"         value={published?"Yes":"Not yet"}                       sub={published?"Staff notified":"Pending publish"} icon={Send} accent={published?SUCCESS:ORANGE} />
      </div>

      {totalWarnings > 0 && (
        <div className="px-4 py-3 rounded-xl mb-4 text-xs" style={{ backgroundColor:"#FFFBEB", border:"1px solid #FDE68A" }}>
          <div className="font-semibold mb-1" style={{ color:"#92400E" }}>Coverage warnings — {totalWarnings} slots understaffed</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {coverage.filter(c=>c.warnings.length).map(c=>c.warnings.map((w,i)=><span key={`${c.day}-${i}`} style={{ color:"#B45309" }}>{c.day}: {w}</span>))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border overflow-auto mb-5" style={{ borderColor: BORDER, boxShadow:"0 1px 4px rgba(13,27,46,0.07)" }}>
        {/* Header */}
        <div className="flex border-b" style={{ borderColor: BORDER, backgroundColor:"#F9FAFB" }}>
          <div className="w-44 flex-shrink-0 px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: MUTED }}>Staff</div>
          {DAYS.map(d => {
            const warn = coverage.find(c=>c.day===d)?.warnings.length||0;
            return (
              <div key={d} className="flex-1 text-center py-3 min-w-[90px]">
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: MUTED }}>{d}</div>
                {warn>0&&<div className="text-xs font-bold" style={{ color: WARNING_INK }}>⚠ {warn}</div>}
              </div>
            );
          })}
        </div>

        {/* Rows */}
        {ROSTER.map(r => (
          <div key={r.id} className="flex items-center border-t hover:bg-[#F8FAFC]" style={{ borderColor: BORDER, minHeight:52 }}>
            <div className="w-44 flex-shrink-0 px-4 py-2">
              <div className="text-sm font-medium" style={{ color: TEXT }}>{r.name.split(" ")[0]} {r.name.split(" ")[1]?.[0]}.</div>
              <div className="text-xs" style={{ color: MUTED }}>{r.dept}</div>
            </div>
            {DAYS.map(day => {
              const shift = schedule[r.id]?.[day] ?? "Off";
              const c     = shiftC[shift];
              const isSel = selected?.emp===r.id && selected?.day===day;
              return (
                <div key={day} className="flex-1 flex justify-center py-2 min-w-[90px] relative">
                  <button onClick={() => setSelected(isSel?null:{emp:r.id,day})} className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all" style={{ backgroundColor: isSel?"#EFF6FF":c.bg, color: isSel?PRIMARY:c.text, borderColor: isSel?PRIMARY:"transparent" }}>
                    {shift}
                  </button>
                  {isSel && (
                    <div className="absolute top-10 z-20 bg-white rounded-xl border shadow-lg p-2 flex flex-col gap-1 min-w-[100px]" style={{ borderColor: BORDER }}>
                      {(["Morning","Evening","Night","Off"] as ShiftType[]).map(s=>(
                        <button key={s} onClick={()=>setShift(r.id,day,s)} className="text-xs px-3 py-1.5 rounded-lg text-left font-semibold" style={{ backgroundColor: shiftC[s].bg, color: shiftC[s].text }}>{s}</button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        <div className="px-5 py-3 border-t flex gap-6 items-center" style={{ borderColor: BORDER, backgroundColor:"#F9FAFB" }}>
          {(Object.entries(shiftC) as [ShiftType,{bg:string;text:string}][]).map(([s,c])=>(
            <span key={s} className="flex items-center gap-1.5 text-xs" style={{ color: MUTED }}>
              <span className="w-3 h-3 rounded inline-block" style={{ backgroundColor: c.bg, border:`1px solid ${c.text}30` }} />{s}
            </span>
          ))}
          <span className="text-xs ml-auto" style={{ color: SUBTLE }}>Click a shift block to change</span>
        </div>
      </div>

      {/* Shift templates */}
      <div className="grid grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border p-5" style={{ borderColor: BORDER, boxShadow:"0 1px 4px rgba(13,27,46,0.07)" }}>
          <h3 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: MUTED }}>Shift templates</h3>
          <div className="space-y-2">
            {SHIFT_TEMPLATES.map(t=>(
              <div key={t.name} className="flex items-center justify-between px-3 py-2.5 rounded-xl border hover:bg-[#F8FAFC] cursor-pointer" style={{ borderColor: BORDER }}>
                <div><div className="text-sm font-medium" style={{ color: TEXT }}>{t.name}</div><div className="text-xs" style={{ color: MUTED }}>{t.desc}</div></div>
                <button onClick={()=>add({type:"info",title:`Template applied: ${t.name}`})} className="text-xs px-2.5 py-1.5 rounded-lg border font-semibold" style={{ color: TEAL_INK, borderColor:`${TEAL}30` }}>Apply</button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border p-5" style={{ borderColor: BORDER, boxShadow:"0 1px 4px rgba(13,27,46,0.07)" }}>
          <h3 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: MUTED }}>Swap requests</h3>
          <div className="space-y-2">
            {[
              { from:"Emeka Obi",   day:"Tue 14", shift:"Night",   to:"Grace Ojo", status:"Pending"  },
              { from:"Ngozi Okonkwo", day:"Mon 13", shift:"Morning", to:"Ada Okonkwo",status:"Approved" },
            ].map((req,i)=>(
              <div key={i} className="px-3 py-2.5 rounded-xl border" style={{ borderColor: BORDER }}>
                <div className="flex items-center justify-between mb-1">
                  <div className="text-xs font-semibold" style={{ color: TEXT }}>{req.from} → {req.to}</div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded" style={{ backgroundColor:req.status==="Approved"?"#DCFCE7":"#FEF3C7", color:req.status==="Approved"?SUCCESS:WARNING }}>{req.status}</span>
                </div>
                <div className="text-xs" style={{ color: MUTED }}>{req.day} · {req.shift} shift</div>
                {req.status==="Pending" && (
                  <div className="flex gap-2 mt-2">
                    <button onClick={()=>add({type:"success",title:"Swap approved"})} className="text-xs px-2.5 py-1.5 rounded border font-semibold" style={{ color:SUCCESS, borderColor:`${SUCCESS}30` }}>Approve</button>
                    <button onClick={()=>add({type:"error",title:"Swap rejected"})} className="text-xs px-2.5 py-1.5 rounded border font-semibold" style={{ color:ERROR, borderColor:`${ERROR}30` }}>Reject</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// CentralSyncStatus → MultibranchSettingsScreens.tsx
export { CentralSyncStatus } from "./MultibranchSettingsScreens";

export function ReservationSearch({ add, nav }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void }) {
  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState("All");
  const [sourceF, setSourceF] = useState("All");
  const [typeF, setTypeF] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const QUICK = [
    { label: "Arrivals", status: "Confirmed" },
    { label: "In-House", status: "Checked In" },
    { label: "Departures", status: "Checked Out" },
    { label: "No Shows", status: "No Show" },
    { label: "Cancelled", status: "Cancelled" },
  ];

  const ALL_RES = reservations();
  const filtered = ALL_RES.filter(r => {
    const ql = q.toLowerCase();
    const matchQ = !q || r.guest.toLowerCase().includes(ql) || r.id.toLowerCase().includes(ql) || r.room.toLowerCase().includes(ql);
    const matchSt = statusF === "All" || r.status === statusF;
    const matchSrc = sourceF === "All" || r.source === sourceF;
    const matchType = typeF === "All" || r.type === typeF;
    const matchDate = (() => {
      if (!dateFrom && !dateTo) return true;
      const rDate = new Date(r.checkin + " 2026");
      if (isNaN(rDate.getTime())) return true;
      if (dateFrom && rDate < new Date(dateFrom)) return false;
      if (dateTo && rDate > new Date(dateTo)) return false;
      return true;
    })();
    return matchQ && matchSt && matchSrc && matchType && matchDate;
  });

  const statuses = ["All", ...Array.from(new Set(ALL_RES.map(r => r.status)))];
  const tone = (st: string): Status => st === "Checked In" ? "checkedIn" : st === "Confirmed" ? "ready" : st === "No Show" ? "vip" : st === "Pending" ? "dirty" : "outOfOrder";
  const hasActiveFilters = q || statusF !== "All" || sourceF !== "All" || typeF !== "All" || dateFrom || dateTo;
  const clear = () => { setQ(""); setStatusF("All"); setSourceF("All"); setTypeF("All"); setDateFrom(""); setDateTo(""); };
  const open = (r: (typeof ALL_RES)[number]) => nav && nav("reservation-detail", r.guest, r.id);
  const sel = (id: string, label: string, value: string, set: (v: string) => void, options: string[]) =>
    <label className="flex items-center gap-2 text-[13px]" style={{ color: INK.secondary }}>{label}
      <select id={id} value={value} onChange={e => set(e.target.value)} className="h-9 rounded-full border bg-white px-3 text-[13px]" style={{ borderColor: SURFACE.line, color: INK.primary }}>{options.map(o => <option key={o}>{o}</option>)}</select></label>;

  return (
    <div>
      <PageHeader title="Reservation lookup" sub="Find any booking by guest, number or room, then open it."
        actions={<><PlainButton onClick={() => downloadCsv("reservations.csv", [["Number", "Guest", "Room", "Type", "Arrives", "Leaves", "Nights", "Source", "Status"], ...filtered.map(r => [r.id, r.guest, r.room, r.type, r.checkin, r.checkout, r.nights, r.source, r.status])])}><Download size={15} />Export</PlainButton>
          <MainButton onClick={() => nav && nav("new-reservation", "New Reservation")}><Plus size={15} />New reservation</MainButton></>} />

      <FilterBar query={q} onQuery={setQ} placeholder="Guest, booking number or room"
        chips={statuses.map(st => ({ id: st, label: st, count: st === "All" ? ALL_RES.length : ALL_RES.filter(r => r.status === st).length }))} chip={statusF} onChip={setStatusF}>
        <PlainButton onClick={() => setShowAdvanced(!showAdvanced)}><SlidersHorizontal size={15} />{showAdvanced ? "Fewer filters" : "More filters"}</PlainButton>
      </FilterBar>
      {showAdvanced && <div className="-mt-1 mb-4 flex flex-wrap items-center gap-3">
        {sel("rs-source", "Source", sourceF, setSourceF, ["All", ...Array.from(new Set(ALL_RES.map(r => r.source)))])}
        {sel("rs-type", "Room type", typeF, setTypeF, ["All", ...Array.from(new Set(ALL_RES.map(r => r.type)))])}
        <label className="flex items-center gap-2 text-[13px]" style={{ color: INK.secondary }}>Arrives from<input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 rounded-full border bg-white px-3 text-[13px]" style={{ borderColor: SURFACE.line }} /></label>
        <label className="flex items-center gap-2 text-[13px]" style={{ color: INK.secondary }}>to<input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 rounded-full border bg-white px-3 text-[13px]" style={{ borderColor: SURFACE.line }} /></label>
        {hasActiveFilters && <button type="button" onClick={clear} className="text-[13px] font-semibold" style={{ color: STATUS.checkedIn.ink }}>Clear all</button>}
      </div>}

      <DataTable rows={filtered} rowKey={r => r.id} rowLabel={r => `${r.guest}, ${r.id}, ${r.status}`} onRow={open}
        empty={{ title: "No bookings match", body: "Try a shorter name, the booking number, or clear the filters.", action: hasActiveFilters ? <PlainButton onClick={clear}>Clear filters</PlainButton> : undefined }}
        columns={[
          { label: "Guest", cell: r => <span><b className="font-semibold">{r.guest}</b><span className="block text-[12px]" style={{ color: INK.caption, ...NUM }}>{r.id}</span></span> },
          { label: "Room", cell: r => r.room ? <span style={NUM}>{r.room} · {r.type}</span> : <span style={{ color: STATUS.dirty.ink }}>Not assigned · {r.type}</span> },
          { label: "Stay", cell: r => <span style={NUM}>{r.checkin} – {r.checkout} · {r.nights} {r.nights === 1 ? "night" : "nights"}</span> },
          { label: "Source", cell: r => r.source },
          { label: "Status", cell: r => <StatusPill status={tone(r.status)} label={r.status} /> },
          { label: "Total", align: "right", cell: r => `₦${(r.rate * r.nights).toLocaleString()}` },
          { label: "", phoneHide: true, cell: r => <span onClick={e => e.stopPropagation()}>
            {FO_ARRIVALS.some(a => a.id === r.id) && <PlainButton onClick={() => nav ? nav("check-in", "Check-In", r.id) : add({ type: "success", title: "Check-in started", body: r.guest })}>Check in</PlainButton>}
            {r.status === "Checked In" && <PlainButton onClick={() => nav ? nav("check-out", "Check-Out", r.id) : add({ type: "info", title: "Check-out started", body: r.guest })}>Check out</PlainButton>}
          </span> },
        ]} />
    </div>
  );
}

export function RoomAssignmentBoard({ add, nav }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void }) {
  // Today's arrivals and every room, from the data. Dragging (or choosing then tapping) assigns through assignRoom,
  // the same rule as the Arrivals screen: the booked room type, free for the whole stay, not out of order.
  const phone = useIsPhone();
  const [, redraw] = useState(0);
  const [selGuest, setSelGuest] = useState<string | null>(null);
  const [floorFilter, setFloorFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [offset, setOffset] = useState(0); // nights from today shown first
  const [detailRoom, setDetailRoom] = useState<string | null>(null);
  const [justSet, setJustSet] = useState<string | null>(null); // the room that just changed, highlighted briefly
  const DAYS = 7;
  const arrivals = FO_ARRIVALS;
  const rooms = hkRooms().map(r => ({ id: r.id, type: r.type, floor: r.floor, status: roomState(r.id), hkSt: r.hkSt as string,
    guest: STAYS.find(x => x.room === r.id)?.guest ?? arrivals.find(a => a.room === r.id)?.guest ?? null }));
  const floors = ["All", ...[...new Set(rooms.map(r => String(r.floor)))]];
  const whyNot = (arrivalId: string, roomId: string) => {
    const a = arrivals.find(x => x.id === arrivalId), r = rooms.find(x => x.id === roomId);
    if (!a || !r) return "That room or arrival is no longer here.";
    if (r.type !== a.type) return `${a.guest} booked a ${a.type}; room ${r.id} is a ${r.type}.`;
    if (r.status === "Out of order") return `Room ${r.id} is out of order.`;
    return `Room ${r.id} is not free for ${a.nights} night${a.nights === 1 ? "" : "s"}${r.guest ? ` (${r.guest})` : ""}.`;
  };
  const place = (arrivalId: string, roomId: string) => {
    const a = arrivals.find(x => x.id === arrivalId);
    if (!a || a.room === roomId) return;
    if (!assignRoom(arrivalId, roomId)) { add({ type: "error", title: "Can't assign that room", body: whyNot(arrivalId, roomId) }); return; }
    const r = rooms.find(x => x.id === roomId);
    add({ type: "success", title: `Room ${roomId} for ${a.guest}`, body: r?.status === "Ready" ? "Ready for check-in." : `Not ready yet (${r?.hkSt}); Housekeeping sees it on the board.` });
    setSelGuest(null); setJustSet(roomId); setTimeout(() => setJustSet(null), 900); redraw(n => n + 1);
  };
  const autoAssign = () => {
    let n = 0;
    arrivals.filter(a => !a.room).forEach(a => { const r = roomsForBooking(a.id).find(id => roomState(id) === "Ready"); if (r && assignRoom(a.id, r)) n++; });
    const left = arrivals.filter(a => !a.room).length;
    add({ type: n ? "success" : "info", title: n ? `${n} arrival${n === 1 ? "" : "s"} given a ready room` : "No ready room of the booked type",
      body: left ? `${left} still need a room of their booked type.` : "Every arrival has a room." });
    redraw(x => x + 1);
  };
  const selected = arrivals.find(a => a.id === selGuest);
  const fits = new Set(selected ? roomsForBooking(selected.id) : []);
  const pick = (id: string | null) => { setSelGuest(id); const a = arrivals.find(x => x.id === id); if (a) setTypeFilter(a.type); };
  const shownRooms = rooms.filter(r => (floorFilter === "All" || String(r.floor) === floorFilter) && (typeFilter === "All" || r.type === typeFilter));
  const inspected = rooms.find(r => r.id === detailRoom);
  const unassigned = arrivals.filter(a => !a.room).length;
  const from = new Date(BUSINESS_DATE); from.setDate(from.getDate() + offset);
  const until = new Date(from); until.setDate(from.getDate() + DAYS - 1);
  // A night can take the chosen arrival when the room fits their booking and the night is one of their stay's.
  const stayNight = (d: Date) => { if (!selected) return false; const n = Math.round((d.getTime() - BUSINESS_DATE.getTime()) / 86400000); return n >= 0 && n < selected.nights; };
  const stateDot = (id: string) => <span aria-hidden="true" className="h-1.5 w-1.5 flex-none rounded-full" style={{ backgroundColor: ROOM_STATE_COLOR[roomState(id)] }} />;
  const roomHead = (r: (typeof rooms)[number]) => (
    <DropZone id={r.id} onClick={() => selected ? place(selected.id, r.id) : setDetailRoom(r.id)}
      className="-mx-2 cursor-pointer rounded-lg px-2 py-1 transition-colors duration-500 motion-reduce:transition-none"
      style={{ backgroundColor: justSet === r.id ? STATUS.ready.pill : fits.has(r.id) ? STATUS.checkedIn.pill : undefined }}>
      <span className="flex items-center gap-1.5 text-[13px] font-semibold leading-[18px]" style={{ color: INK.primary, ...NUM }}>Room {r.id}{fits.has(r.id) && <span className="text-[11px] font-semibold" style={{ color: STATUS.checkedIn.ink }}>Fits</span>}</span>
      <span className="flex items-center gap-1.5 truncate text-[11px] leading-[14px]" style={{ color: INK.caption }}>{stateDot(r.id)}{r.status} · {r.type}</span>
    </DropZone>
  );

  return (
    <div>
      <PageHeader title="Room Assignment" sub="Give today's arrivals a room of the type they booked. Pick an arrival, then a room it fits, or drag the arrival onto the room."
        actions={<MainButton onClick={autoAssign}><Zap size={15} />Auto-assign ready rooms</MainButton>} />
      <DragArea onDrop={(item, target) => place(item, target)}>
        <section aria-label="Today's arrivals" className="mb-5 rounded-2xl border bg-white p-5" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="m-0 text-[15px] font-bold" style={{ color: INK.primary, fontFamily: display }}>Today's arrivals</h2>
            <span className="text-[13px]" style={{ color: INK.secondary }}><b style={{ color: unassigned ? TONE.danger.ink : STATUS.ready.ink, ...NUM }}>{unassigned}</b> still need a room · {arrivals.length - unassigned} of {arrivals.length} have one</span>
          </div>
          {arrivals.length === 0 ? <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Nobody is due today. Bookings for today appear here as soon as they are made.</p> : (
            <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2 2xl:grid-cols-4">
              {arrivals.map(a => {
                const on = selGuest === a.id;
                return (
                  <li key={a.id}>
                    <DragCard id={a.id} label={`${a.guest}, ${a.type}${a.room ? `, room ${a.room}` : ", no room"}`} className="rounded-xl border bg-white"
                      style={{ borderColor: on ? BRAND_COLOR.solid : SURFACE.line, boxShadow: on ? `0 0 0 3px ${STATUS.checkedIn.pill}` : undefined }}>
                      <button type="button" onClick={() => pick(on ? null : a.id)} aria-pressed={on} className="flex w-full items-center gap-2.5 p-3 text-left">
                        <GripVertical size={15} aria-hidden="true" className="flex-none" style={{ color: INK.caption }} />
                        <Initials text={initialsOf(a.guest)} size={32} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5"><b className="truncate text-[13px] font-semibold" style={{ color: INK.primary }}>{a.guest}</b>{a.vip && <StatusPill status="vip" label="VIP" />}</span>
                          <span className="block truncate text-[12px]" style={{ color: INK.caption, ...NUM }}>{a.type} · {a.nights} night{a.nights === 1 ? "" : "s"} · {a.eta || "no time"}</span>
                        </span>
                        {a.room ? <StatusPill status="ready" label={`Room ${a.room}`} /> : <StatusPill status="dirty" label="No room" />}
                      </button>
                    </DragCard>
                  </li>
                );
              })}
            </ul>
          )}
          {selected && <p className="m-0 mt-3 rounded-xl px-4 py-3 text-[13px]" role="status" style={{ backgroundColor: STATUS.checkedIn.pill, color: STATUS.checkedIn.ink }}>
            Now pick a {selected.type} room marked Fits for {selected.guest}, or drag the card onto it. {fits.size} room{fits.size === 1 ? "" : "s"} free for all {selected.nights} night{selected.nights === 1 ? "" : "s"}.
            <button type="button" onClick={() => nav?.("reservation-detail", selected.guest, selected.id)} className="ml-2 font-semibold underline">Open the booking</button></p>}
        </section>

        <section aria-label="Rooms" className="overflow-hidden rounded-2xl border bg-white" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
          {!phone && <CalendarToolbar range={`${shortDate(from)} – ${fmtDate(until)}`} onPrev={() => setOffset(o => o - DAYS)} onNext={() => setOffset(o => o + DAYS)} onToday={() => setOffset(0)} atToday={offset === 0} prevDisabled={offset <= 0}>
            {filters()}
          </CalendarToolbar>}
          {phone && <div className="flex flex-wrap gap-2 px-4 py-3" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>{filters()}</div>}
          {shownRooms.length === 0 ? <div className="px-6 py-10 text-center text-[13px]" style={{ color: INK.secondary }}>No rooms match this type and floor. <button type="button" className="font-semibold" style={{ color: BRAND_COLOR.solid }} onClick={() => { setFloorFilter("All"); setTypeFilter("All"); }}>Show all rooms</button></div>
            : phone ? (
              <ul className="m-0 list-none p-0">{shownRooms.map(r => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3" style={{ borderTop: `1px solid ${SURFACE.line}` }}>
                  <span className="min-w-0 flex-1"><b className="text-[14px]" style={{ color: INK.primary, ...NUM }}>Room {r.id}</b>
                    <span className="flex items-center gap-1.5 text-[12px]" style={{ color: INK.caption }}>{stateDot(r.id)}{r.status} · {r.type}{r.guest ? ` · ${r.guest}` : ""}</span></span>
                  {selected && fits.has(r.id) ? <MainButton onClick={() => place(selected.id, r.id)}>Give room</MainButton> : <PlainButton onClick={() => setDetailRoom(r.id)}>Details</PlainButton>}
                </li>))}</ul>
            ) : (
              <TapeChart rows={shownRooms.map(r => ({ room: r.id, type: r.type, label: roomHead(r) }))} labelWidth={176}
                bars={tapeStays().filter(s => shownRooms.some(r => r.id === s.room))}
                from={from} days={DAYS} today={BUSINESS_DATE} now={new Date()} maxHeight="calc(100vh - 360px)"
                isFree={(room, d) => fits.has(room) && stayNight(d)} onFree={room => selected && place(selected.id, room)}
                freeLabel={room => `Give room ${room} to ${selected?.guest ?? "the arrival"}`}
                blocked={(room, d) => { const c = closedOn(room, d); return c ? `Room ${room} out of order: ${c.job.id}, ${c.job.title}` : undefined; }} />
            )}
          {!phone && <Legend items={[["Ready", "ready"], ["Checked in", "checkedIn"], ["Room not ready", "dirty"], ["VIP", "vip"]].map(([label, st]) => ({ label, swatch: { backgroundImage: STATUS[st as Status].bar } }))}
            note="Pick an arrival, then a free night of a room marked Fits" />}
        </section>
      </DragArea>

      {inspected && (
        <Drawer eyebrow={`Floor ${inspected.floor} · ${inspected.type}`} title={`Room ${inspected.id}`} onClose={() => setDetailRoom(null)}
          footer={<PlainButton full onClick={() => setDetailRoom(null)}>Done</PlainButton>}>
          <Facts rows={[["Room", inspected.status], ["Housekeeping", inspected.hkSt], ["Guest", inspected.guest ?? "Nobody"]]} />
        </Drawer>
      )}
    </div>
  );

  function filters() {
    return <>
      <select aria-label="Room type" value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="h-9 rounded-full border bg-white px-3 text-[13px]" style={{ borderColor: SURFACE.line, color: INK.primary }}>
        <option value="All">All room types</option>{roomTypeNames().map(t => <option key={t}>{t}</option>)}</select>
      <select aria-label="Floor" value={floorFilter} onChange={e => setFloorFilter(e.target.value)} className="h-9 rounded-full border bg-white px-3 text-[13px]" style={{ borderColor: SURFACE.line, color: INK.primary }}>
        {floors.map(f => <option key={f} value={f}>{f === "All" ? "All floors" : `Floor ${f}`}</option>)}</select>
    </>;
  }
}

// ─── Shared Complaint Data ────────────────────────────────────────────────────
// Defined once; both ComplaintManagement and ComplaintDashboard reference it
type CmpSeverity = "Low" | "Medium" | "High" | "Critical";
type CmpStatus   = "Open" | "In Progress" | "Resolved" | "Closed" | "Escalated";
type CmpCategory = "Room Maintenance" | "Food & Beverage" | "Service Quality" | "Noise" | "Billing" | "Staff Conduct" | "Other";

const COMPLAINTS = [
  { id:"CMP-001", guest:"Adaeze Okonkwo",       room:"101", category:"Room Maintenance" as CmpCategory, severity:"High" as CmpSeverity,     channel:"Guest Portal", raised:"24 Jun 09:00", owner:"Tunde Bakare",    dept:"Maintenance",  slaDue:"24 Jun 13:00", slaRemMins:0,    status:"In Progress" as CmpStatus, escalated:false, description:"AC unit has been making loud noise since last night. Room temperature is also not reaching the set level.", compensation:0,   repeat:false },
  { id:"CMP-002", guest:"Emmanuel Adeyemi",      room:"202", category:"Billing" as CmpCategory,          severity:"Medium" as CmpSeverity,   channel:"Front Desk",   raised:"23 Jun 14:20", owner:"Grace Mensah",    dept:"Finance",      slaDue:"24 Jun 14:20", slaRemMins:80,   status:"Open" as CmpStatus,        escalated:false, description:"Guest disputes a minibar charge of ₦3,500 from 22 Jun. States he did not use the minibar.", compensation:0,   repeat:true  },
  { id:"CMP-003", guest:"Dr. Chukwuemeka Bello", room:"501", category:"Service Quality" as CmpCategory,  severity:"Critical" as CmpSeverity, channel:"WhatsApp",     raised:"24 Jun 07:45", owner:"Fatima Ibrahim",  dept:"Front Desk",   slaDue:"24 Jun 09:45", slaRemMins:-120, status:"Escalated" as CmpStatus,   escalated:true,  description:"VIP guest waited 45 minutes for the welcome basket that was confirmed at reservation. Champagne arrived warm.", compensation:15000, repeat:false },
  { id:"CMP-004", guest:"Ngozi Adichie",         room:"306", category:"Noise" as CmpCategory,             severity:"Medium" as CmpSeverity,   channel:"Front Desk",   raised:"23 Jun 22:10", owner:"Kemi Adeyemi",    dept:"Front Desk",   slaDue:"23 Jun 23:10", slaRemMins:-800, status:"Resolved" as CmpStatus,    escalated:false, description:"Noise from guests in Room 307 kept guest awake until midnight. Room was moved.", compensation:5000, repeat:false },
  { id:"CMP-005", guest:"Tunde Bakare",           room:"411", category:"Room Maintenance" as CmpCategory, severity:"High" as CmpSeverity,     channel:"In-App",       raised:"22 Jun 11:00", owner:"Chukwuemeka Obi", dept:"Maintenance",  slaDue:"22 Jun 15:00", slaRemMins:-2000,status:"Closed" as CmpStatus,      escalated:false, description:"Shower drain blocked. Third report of same issue. Maintenance finally resolved after escalation.", compensation:0,   repeat:true  },
  { id:"CMP-006", guest:"Kemi Adeyemi",           room:"210", category:"Food & Beverage" as CmpCategory,  severity:"Low" as CmpSeverity,      channel:"Guest Portal", raised:"24 Jun 12:30", owner:"Ngozi Eze",       dept:"F&B",          slaDue:"24 Jun 16:30", slaRemMins:240,  status:"Open" as CmpStatus,        escalated:false, description:"Room service order arrived 40 minutes late and was cold. Guest requested a refund for the delivery surcharge.", compensation:0,   repeat:false },
];

// ─── ComplaintManagement ──────────────────────────────────────────────────────
export function ComplaintManagement({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  const SEV_COLORS: Record<CmpSeverity, {bg:string;text:string}> = {
    Low:      { bg:"#F1F5F9", text:"#475569" },
    Medium:   { bg:"#FEF3C7", text:"#92400E" },
    High:     { bg:"#FEE2E2", text:"#991B1B" },
    Critical: { bg:"#7F1D1D", text:"#FFFFFF" },
  };
  const ST_COLORS: Record<CmpStatus, {bg:string;text:string}> = {
    Open:        { bg:"#EFF6FF", text:PRIMARY   },
    "In Progress":{ bg:"#FEF3C7", text:"#92400E" },
    Resolved:    { bg:"#DCFCE7", text:"#166534" },
    Closed:      { bg:"#F1F5F9", text:"#475569" },
    Escalated:   { bg:"#FEE2E2", text:"#991B1B" },
  };

  const [sevF, setSevF]     = useState<"All"|CmpSeverity>("All");
  const [stF, setStF]       = useState<"All"|CmpStatus>("All");
  const [selected, setSelected] = useState<typeof COMPLAINTS[number]|null>(null);
  const [noteText, setNoteText] = useState("");
  const [compAmt, setCompAmt]   = useState("");
  const [showComp, setShowComp] = useState(false);

  const filtered = COMPLAINTS.filter(c =>
    (sevF==="All" || c.severity===sevF) && (stF==="All" || c.status===stF)
  );

  const slaLabel = (m: number) => {
    if (m > 0) return <span className="text-xs font-semibold" style={{ color:m<60?WARNING:SUCCESS }}>{m}m remaining</span>;
    return <span className="text-xs font-semibold" style={{ color:ERROR }}>SLA BREACHED {Math.abs(m)}m ago</span>;
  };

  // Row background escalates based on SLA and severity
  const rowBg = (c: typeof COMPLAINTS[number]) => {
    if (c.severity==="Critical") return "#FFF1F2";
    if (c.slaRemMins < 0 && c.status !== "Resolved" && c.status !== "Closed") return "#FEF9C3";
    return "transparent";
  };

  return (
    <div>
      <PageHeader title="Complaint Management" sub="CS-owned · SLA tracking · Compensation recording"
        actions={<BtnP label="New complaint" icon={Plus} onClick={()=>add({type:"info",title:"Complaint log opened"})} />}
      />
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {[
          { label:"Open",       val:COMPLAINTS.filter(c=>c.status==="Open"||c.status==="In Progress").length, color:PRIMARY },
          { label:"SLA Breached",val:COMPLAINTS.filter(c=>c.slaRemMins<0&&c.status!=="Resolved"&&c.status!=="Closed").length, color:ERROR   },
          { label:"Escalated",  val:COMPLAINTS.filter(c=>c.escalated).length,                                 color:WARNING_INK },
          { label:"Resolved Today",val:COMPLAINTS.filter(c=>c.status==="Resolved").length,                   color:SUCCESS },
        ].map(k=>(
          <div key={k.label} className="bg-white rounded-xl border px-4 py-3" style={{ borderColor:BORDER, boxShadow:"0 1px 3px rgba(13,27,46,0.07)" }}>
            <div className="text-xs mb-1" style={{ color:MUTED }}>{k.label}</div>
            <div className="text-2xl font-bold" style={{ color:k.color, fontFamily:mono }}>{k.val}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-5">
        <div className="flex-1">
          {/* Filters */}
          <div className="flex gap-2 mb-3 flex-wrap">
            <div className="flex gap-1">
              {(["All","Low","Medium","High","Critical"] as const).map(s=>(
                <button key={s} onClick={()=>setSevF(s)} className="px-3 py-1.5 rounded-xl text-xs font-medium border" style={{ backgroundColor:sevF===s?PRIMARY:"white", color:sevF===s?"white":MUTED, borderColor:sevF===s?PRIMARY:BORDER }}>{s}</button>
              ))}
            </div>
            <select aria-label="Status" value={stF} onChange={e=>setStF(e.target.value as "All"|CmpStatus)} className="px-3 py-1.5 rounded-xl border text-xs outline-none" style={{ borderColor:BORDER, color:TEXT }}>
              {["All","Open","In Progress","Resolved","Closed","Escalated"].map(s=><option key={s}>{s}</option>)}
            </select>
          </div>

          <table className="w-full">
            <thead><tr style={{ backgroundColor:"#F9FAFB" }}>{["ID","Guest","Category","Severity","Raised","Owner","SLA","Status",""].map((h,i)=><th key={i} className="px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wider" style={{ color:MUTED }}>{h}</th>)}</tr></thead>
            <tbody>
              {filtered.map(c=>(
                <tr key={c.id} className="border-t cursor-pointer" style={{ borderColor:BORDER, backgroundColor:rowBg(c) }} onClick={()=>setSelected(c)}>
                  <td className="px-3 py-2.5 text-xs font-semibold" style={{ color:PRIMARY, fontFamily:mono }}>{c.id}</td>
                  <td className="px-3 py-2.5 text-xs font-medium" style={{ color:TEXT }}>
                    {c.guest}
                    {c.repeat && <span className="ml-1.5 px-1.5 py-0.5 rounded text-xs" style={{ backgroundColor:"#FEE2E2", color:"#991B1B" }}>Repeat</span>}
                  </td>
                  <td className="px-3 py-2.5 text-xs" style={{ color:MUTED }}>{c.category}</td>
                  <td className="px-3 py-2.5"><span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor: SEV_COLORS[c.severity].bg, color: SEV_COLORS[c.severity].text }}>{c.severity}</span></td>
                  <td className="px-3 py-2.5 text-xs" style={{ color:MUTED, fontFamily:mono }}>{c.raised}</td>
                  <td className="px-3 py-2.5 text-xs" style={{ color:TEXT }}>{c.owner}</td>
                  <td className="px-3 py-2.5">{slaLabel(c.slaRemMins)}</td>
                  <td className="px-3 py-2.5"><span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor: ST_COLORS[c.status].bg, color: ST_COLORS[c.status].text }}>{c.status}</span></td>
                  <td className="px-3 py-2.5"><ChevronRight size={14} style={{ color:SUBTLE }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Detail panel */}
        {selected && (
          <div className="w-80 bg-white rounded-xl border p-4 shrink-0 self-start sticky top-4 space-y-4" style={{ borderColor:BORDER, boxShadow:"0 1px 4px rgba(13,27,46,0.08)" }}>
            <div className="flex justify-between items-start">
              <div>
                <div className="text-sm font-bold" style={{ color:TEXT }}>{selected.id}</div>
                <div className="text-xs" style={{ color:MUTED }}>{selected.guest} · Room {selected.room}</div>
              </div>
              <button aria-label="Close" onClick={()=>setSelected(null)}><X size={15} style={{ color:SUBTLE }} /></button>
            </div>

            <div className="flex gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor: SEV_COLORS[selected.severity].bg, color: SEV_COLORS[selected.severity].text }}>{selected.severity}</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor: ST_COLORS[selected.status].bg, color: ST_COLORS[selected.status].text }}>{selected.status}</span>
              {selected.escalated && <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor:"#FEE2E2", color:"#991B1B" }}>Escalated</span>}
            </div>

            <div className="text-xs leading-relaxed p-3 rounded-xl" style={{ backgroundColor:"#F9FAFB", color:TEXT }}>{selected.description}</div>

            <div className="space-y-1.5 text-xs">
              {([["Category",selected.category],["Channel",selected.channel],["Owner",selected.owner],["Dept",selected.dept],["Raised",selected.raised],["SLA Due",selected.slaDue]] as [string,string][]).map(([k,v])=>(
                <div key={k} className="flex justify-between border-b py-1" style={{ borderColor:"#F4F4F5" }}>
                  <span style={{ color:MUTED }}>{k}</span><span className="font-medium" style={{ color:TEXT }}>{v}</span>
                </div>
              ))}
              {selected.compensation > 0 && (
                <div className="flex justify-between border-b py-1" style={{ borderColor:"#F4F4F5" }}>
                  <span style={{ color:MUTED }}>Compensation</span>
                  <span className="font-bold" style={{ color:SUCCESS }}>₦{selected.compensation.toLocaleString()}</span>
                </div>
              )}
            </div>

            {/* Internal note */}
            <div>
              <label className="text-xs font-semibold mb-1 block" style={{ color:MUTED }}>Internal note</label>
              <textarea value={noteText} onChange={e=>setNoteText(e.target.value)} rows={2} placeholder="Add note visible only to staff…" aria-label="Add note visible only to staff" className="w-full px-3 py-2 rounded-xl border text-xs outline-none resize-none" style={{ borderColor:BORDER, color:TEXT }} />
              <button onClick={()=>{ add({type:"info",title:"Note added"}); setNoteText(""); }} className="mt-1 text-xs px-3 py-1.5 rounded-xl border font-semibold" style={{ color:PRIMARY, borderColor:`${PRIMARY}30` }}>Save note</button>
            </div>

            {/* Actions */}
            <div className="space-y-2">
              <button onClick={()=>setShowComp(true)} className="w-full py-2.5 rounded-xl text-xs font-semibold border" style={{ color:TEAL_INK, borderColor:`${TEAL}30` }}>Post compensation to folio</button>
              <button onClick={()=>add({type:"warning",title:`${selected.id} escalated to management`})} className="w-full py-2.5 rounded-xl text-xs font-semibold border" style={{ color:ERROR, borderColor:`${ERROR}30` }}>Escalate</button>
              <button onClick={()=>add({type:"success",title:`${selected.id} resolved`})} className="w-full py-2.5 rounded-xl text-xs font-semibold text-white" style={{ backgroundColor:SUCCESS }}>Mark resolved</button>
            </div>
          </div>
        )}
      </div>

      {/* Compensation modal */}
      {showComp && selected && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor:"rgba(13,27,46,0.45)" }} onClick={()=>setShowComp(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-80" style={{ border:`1px solid ${BORDER}` }}>
            <h3 className="text-sm font-bold mb-1" style={{ color:TEXT }}>Post compensation</h3>
            <p className="text-xs mb-4" style={{ color:MUTED }}>Amount will be posted as a credit to Room {selected.room} folio and deducted from the guest's bill.</p>
            <div className="space-y-3">
              <div><label className="text-xs font-semibold mb-1 block" style={{ color:MUTED }}>Compensation type</label>
                <select aria-label="Compensation type" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor:BORDER, color:TEXT }}>
                  {["Room Rate Discount","F&B Credit","Service Waiver","Full Night Comp","Other Credit"].map(t=><option key={t}>{t}</option>)}
                </select>
              </div>
              <div><label className="text-xs font-semibold mb-1 block" style={{ color:MUTED }}>Amount (₦)</label>
                <input type="number" value={compAmt} onChange={e=>setCompAmt(e.target.value)} placeholder="0" aria-label="0" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor:BORDER, color:TEXT, fontFamily:mono }} />
              </div>
            </div>
            <div className="flex gap-3 mt-4">
              <button onClick={()=>setShowComp(false)} className="flex-1 py-2.5 rounded-xl text-sm border font-semibold" style={{ color:MUTED, borderColor:BORDER }}>Cancel</button>
              <button onClick={()=>{ add({type:"success",title:`₦${Number(compAmt).toLocaleString()} compensation posted to folio`}); setShowComp(false); setCompAmt(""); }} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: TEAL_INK }}>Post credit</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ─── ComplaintDashboard ───────────────────────────────────────────────────────
export function ComplaintDashboard() {
  const byCat = ["Room Maintenance","Food & Beverage","Service Quality","Noise","Billing","Other"].map(cat=>({
    cat, count: COMPLAINTS.filter(c=>c.category===cat||cat==="Other"&&!["Room Maintenance","Food & Beverage","Service Quality","Noise","Billing"].includes(c.category)).length
  })).filter(x=>x.count>0);

  const byDept = ["Maintenance","Front Desk","F&B","Finance","Security"].map(dept=>({
    dept, open: COMPLAINTS.filter(c=>c.dept===dept&&(c.status==="Open"||c.status==="In Progress")).length,
    resolved: COMPLAINTS.filter(c=>c.dept===dept&&(c.status==="Resolved"||c.status==="Closed")).length,
  }));

  const TREND = [
    { month:"Mar", Low:3, Medium:5, High:2, Critical:0 },
    { month:"Apr", Low:4, Medium:6, High:3, Critical:1 },
    { month:"May", Low:2, Medium:4, High:4, Critical:0 },
    { month:"Jun", Low:2, Medium:3, High:2, Critical:1 },
  ];

  const REPEAT_GUESTS = COMPLAINTS.filter(c=>c.repeat).map(c=>({ name:c.guest, room:c.room, count:2 }));

  const totalComp = COMPLAINTS.reduce((s,c)=>s+c.compensation,0);
  const openCount = COMPLAINTS.filter(c=>c.status==="Open"||c.status==="In Progress").length;
  const slaBreached = COMPLAINTS.filter(c=>c.slaRemMins<0&&c.status!=="Resolved"&&c.status!=="Closed").length;
  const avgResolution = 3.4;

  return (
    <div>
      <PageHeader title="Complaint Dashboard" sub="CS manager overview · June 2026" />

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {[
          { label:"Open Complaints",  val:openCount,                           color:PRIMARY, suffix:"" },
          { label:"SLA At Risk / Breached",val:slaBreached,                   color:ERROR,   suffix:"" },
          { label:"Avg. Resolution",  val:avgResolution,                       color:TEAL_INK,    suffix:"h" },
          { label:"Compensation (Jun)",val:`₦${(totalComp/1000).toFixed(0)}K`,color:WARNING_INK, suffix:"" },
        ].map(k=>(
          <div key={k.label} className="bg-white rounded-xl border px-4 py-3" style={{ borderColor:BORDER, boxShadow:"0 1px 3px rgba(13,27,46,0.07)" }}>
            <div className="text-xs mb-1" style={{ color:MUTED }}>{k.label}</div>
            <div className="text-2xl font-bold" style={{ color:k.color, fontFamily:mono }}>{k.val}{k.suffix}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        {/* Trend by severity */}
        <div className="bg-white rounded-xl border p-4" style={{ borderColor:BORDER, boxShadow:"0 1px 3px rgba(13,27,46,0.07)" }}>
          <div className="text-sm font-semibold mb-3" style={{ color:TEXT }}>Complaints by month & severity</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={TREND} barSize={14}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F4F4F5" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill:MUTED }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill:MUTED }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ fontSize:12 }} />
              <Bar dataKey="Low"      stackId="a" fill="#64748B" radius={[0,0,0,0]} />
              <Bar dataKey="Medium"   stackId="a" fill={WARNING}  radius={[0,0,0,0]} />
              <Bar dataKey="High"     stackId="a" fill={ORANGE}   radius={[0,0,0,0]} />
              <Bar dataKey="Critical" stackId="a" fill={ERROR}    radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* By category */}
        <div className="bg-white rounded-xl border p-4" style={{ borderColor:BORDER, boxShadow:"0 1px 3px rgba(13,27,46,0.07)" }}>
          <div className="text-sm font-semibold mb-3" style={{ color:TEXT }}>By category</div>
          <div className="space-y-2">
            {byCat.map(b=>(
              <div key={b.cat} className="flex items-center gap-3">
                <div className="text-xs w-36 truncate" style={{ color:TEXT }}>{b.cat}</div>
                <div className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ backgroundColor:"#F4F4F5" }}>
                  <div className="h-full rounded-full" style={{ width:`${Math.round((b.count/COMPLAINTS.length)*100)}%`, backgroundColor:PRIMARY }} />
                </div>
                <div className="text-xs font-bold w-4 text-right" style={{ color:TEXT }}>{b.count}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* By department */}
        <div className="bg-white rounded-xl border p-4" style={{ borderColor:BORDER, boxShadow:"0 1px 3px rgba(13,27,46,0.07)" }}>
          <div className="text-sm font-semibold mb-3" style={{ color:TEXT }}>Open vs resolved by department</div>
          <div className="space-y-2">
            {byDept.filter(d=>d.open+d.resolved>0).map(d=>(
              <div key={d.dept} className="flex items-center justify-between text-xs py-1.5 border-b" style={{ borderColor:"#F4F4F5" }}>
                <span className="font-medium" style={{ color:TEXT }}>{d.dept}</span>
                <div className="flex items-center gap-3">
                  <span style={{ color:ERROR }}>{d.open} open</span>
                  <span style={{ color:SUCCESS }}>{d.resolved} resolved</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Repeat guests */}
        <div className="bg-white rounded-xl border p-4" style={{ borderColor:BORDER, boxShadow:"0 1px 3px rgba(13,27,46,0.07)" }}>
          <div className="text-sm font-semibold mb-3" style={{ color:TEXT }}>Repeat-complaint guests</div>
          {REPEAT_GUESTS.length === 0
            ? <div className="text-xs text-center mt-6" style={{ color:SUBTLE }}>No repeat complaint guests this period.</div>
            : REPEAT_GUESTS.map((g,i)=>(
              <div key={i} className="flex items-center justify-between py-2.5 border-b text-sm" style={{ borderColor:"#F4F4F5" }}>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ backgroundColor:ERROR }}>
                    {g.name.split(" ").map((n:string)=>n[0]).join("").slice(0,2)}
                  </div>
                  <div><div className="font-medium text-xs" style={{ color:TEXT }}>{g.name}</div><div className="text-xs" style={{ color:MUTED }}>Room {g.room}</div></div>
                </div>
                <span className="text-xs font-bold px-2 py-1 rounded-full" style={{ backgroundColor:"#FEE2E2", color:"#991B1B" }}>{g.count} complaints</span>
              </div>
            ))
          }
        </div>
      </div>
    </div>
  );
}

// All screen components and shared UI primitives.
// Imported by App.tsx — no circular dependencies.
import React, { useState, useEffect, useCallback, useRef } from "react";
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
  ArrowDownToLine, ArrowUpFromLine, XCircle, Camera,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import {
  type Role, type Toast, type ToastType, type AddToast, fmtN, uid, actC, actBg,
  mono, PRIMARY, TEAL, ORANGE, SUCCESS, WARNING, ERROR, BORDER, TEXT, MUTED, SUBTLE,
  hkC, woC, priC, tblC, stC, roomStC, resStC,
  occData, revCat, deptKPIs, recentAct, ROOMS, STAFF, BRANCHES, FOLIO_CHARGES, MENU_ITEMS, MENU_CATS, TABLE_LAYOUT, STOCK, CHAT_MSGS,
  ACCESS_CREDS, KEY_LOG, ACTIVE_PINS, LOST_FOUND, DND_ROOMS,
  INVOICES_DATA, AP_DATA, DEPT_PERMS, ATTEND_DATA, SYNC_BRANCHES, KDS_ORDERS, REV_DATA,
  USERS_DATA, SUPPLIERS_DATA, PRODUCTS_DATA, STOCK_TXN, PO_DATA, DEVICES,
  INV_CONS, STAFF_RPT, RATE_PLANS, WAITLIST_DATA, ROOM_SERVICE_ORDERS,
  DINING_RES, ANNOUNCE_DATA, PAYROLL_DATA, GUEST_ANALYTICS_DATA, NATIONALITY_DATA, ORANGE_INK, TEAL_INK, WARNING_INK } from "./constants";
import { Badge, EmptyState, StatCard, PageHeader, BtnP, BtnO, Inp, Sel } from "./UIKit";
import { DateInput } from "./DateInput";
// RT-07 Guest Room Charges
export function GuestRoomCharges({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  type ChargeStatus = "Posted" | "Pending" | "Failed" | "Disputed" | "Reversed";

  const CHARGES_INIT = [
    { id: "CH-5041", folio: "FO-2848", room: "202", guest: "Emmanuel Adeyemi", cat: "Restaurant", desc: "Room Service RS-0041", amount: 8500, date: "2026-06-24 18:30", by: "Restaurant System", status: "Posted" as ChargeStatus, ref: "RS-0041", disputeNote: "" },
    { id: "CH-5042", folio: "FO-2848", room: "202", guest: "Emmanuel Adeyemi", cat: "Minibar", desc: "Minibar — Water ×2, Juice ×1", amount: 3600, date: "2026-06-24 20:15", by: "System", status: "Posted" as ChargeStatus, ref: "", disputeNote: "" },
    { id: "CH-5043", folio: "FO-2849", room: "501", guest: "Dr. Chukwuemeka Bello", cat: "Restaurant", desc: "Welcome champagne (comp upgrade)", amount: 15000, date: "2026-06-24 14:30", by: "Grace M.", status: "Posted" as ChargeStatus, ref: "", disputeNote: "" },
    { id: "CH-5044", folio: "FO-2847", room: "304", guest: "Chukwuemeka Obi", cat: "Restaurant", desc: "Dinner for 2 — Table T04", amount: 22500, date: "2026-06-23 21:00", by: "Restaurant System", status: "Disputed" as ChargeStatus, ref: "DR003", disputeNote: "Guest claims amount differs from bill presented" },
    { id: "CH-5045", folio: "FO-2851", room: "418", guest: "Fatima Ibrahim", cat: "Restaurant", desc: "Room Service RS-0039", amount: 5200, date: "2026-06-24 11:00", by: "Restaurant System", status: "Failed" as ChargeStatus, ref: "RS-0039", disputeNote: "" },
    { id: "CH-5046", folio: "FO-2852", room: "311", guest: "Bello Abubakar", cat: "Spa", desc: "Spa session — 60 min massage", amount: 18000, date: "2026-06-24 16:00", by: "Spa System", status: "Pending" as ChargeStatus, ref: "", disputeNote: "" },
    { id: "CH-5047", folio: "FO-2848", room: "202", guest: "Emmanuel Adeyemi", cat: "Laundry", desc: "Express laundry — 4 items", amount: 4500, date: "2026-06-24 09:00", by: "Housekeeping", status: "Reversed" as ChargeStatus, ref: "", disputeNote: "Double-posted in error" },
  ];

  const stColors: Record<ChargeStatus,{bg:string;text:string}> = {
    "Posted":   { bg: "#DCFCE7", text: "#166534" },
    "Pending":  { bg: "#F1F5F9", text: "#475569" },
    "Failed":   { bg: "#FEE2E2", text: "#991B1B" },
    "Disputed": { bg: "#FEF3C7", text: "#92400E" },
    "Reversed": { bg: "#F3E8FF", text: "#6B21A8" },
  };

  const catColors: Record<string,{bg:string;text:string}> = {
    Restaurant: { bg: "#EFF6FF", text: PRIMARY },
    Minibar:    { bg: "#F0FDF4", text: "#166534" },
    Spa:        { bg: "#FDF4FF", text: "#7E22CE" },
    Laundry:    { bg: "#FFFBEB", text: "#92400E" },
  };

  const [charges, setCharges] = useState(CHARGES_INIT);
  const [selected, setSelected] = useState<string|null>(null);
  const [statusFilter, setStatusFilter] = useState<ChargeStatus|"All">("All");
  const [showDispute, setShowDispute] = useState(false);
  const [showPost, setShowPost] = useState(false);
  const [disputeNote, setDisputeNote] = useState("");
  const [postRoom, setPostRoom] = useState("202");
  const [postAmt, setPostAmt] = useState("");
  const [postDesc, setPostDesc] = useState("");
  const [postCat, setPostCat] = useState("Restaurant");

  const retry = (id: string) => {
    setCharges(prev => prev.map(c => c.id === id ? { ...c, status: "Pending" } : c));
    setTimeout(() => {
      setCharges(prev => prev.map(c => c.id === id ? { ...c, status: "Posted" } : c));
    }, 1200);
    add({ type: "info", title: `Retrying charge ${id}…` });
  };

  const openDispute = (id: string) => { setSelected(id); setDisputeNote(""); setShowDispute(true); };

  const confirmDispute = () => {
    if (!selected || !disputeNote.trim()) return;
    setCharges(prev => prev.map(c => c.id === selected ? { ...c, status: "Disputed", disputeNote } : c));
    add({ type: "warning", title: `Charge ${selected} — dispute raised`, body: disputeNote });
    setShowDispute(false);
  };

  const resolveDispute = (id: string, action: "Reversed"|"Posted") => {
    setCharges(prev => prev.map(c => c.id === id ? { ...c, status: action } : c));
    add({ type: "success", title: `Dispute ${action === "Reversed" ? "resolved — reversed" : "dismissed — charge reinstated"}` });
    setSelected(null);
  };

  const filtered = statusFilter === "All" ? charges : charges.filter(c=>c.status===statusFilter);
  const sel = charges.find(c=>c.id===selected);

  const total = charges.filter(c=>c.status==="Posted").reduce((s,c)=>s+c.amount,0);

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0">
        <PageHeader title="Guest Room Charges" sub="F&B and ancillary charges posted to room folios — retry, dispute, reverse" actions={<BtnP label="Post charge" icon={Plus} onClick={() => setShowPost(true)} />} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
          <StatCard label="Posted today" value={`₦${total.toLocaleString()}`} sub="Revenue to folios" icon={DollarSign} accent={PRIMARY} />
          <StatCard label="Failed" value={String(charges.filter(c=>c.status==="Failed").length)} sub="Require retry" icon={AlertTriangle} accent={ERROR} />
          <StatCard label="Disputed" value={String(charges.filter(c=>c.status==="Disputed").length)} sub="Awaiting resolution" icon={AlertTriangle} accent={ORANGE} />
          <StatCard label="Active rooms" value={String(new Set(charges.filter(c=>!["Reversed"].includes(c.status)).map(c=>c.room)).size)} sub="With open charges" icon={BedDouble} accent={TEAL} />
        </div>

        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {(["All","Posted","Pending","Failed","Disputed","Reversed"] as (ChargeStatus|"All")[]).map(s => (
            <button key={s} onClick={() => setStatusFilter(s)} className="text-xs px-3 py-1.5 rounded-xl border font-medium" style={{ backgroundColor: statusFilter===s ? PRIMARY : "white", color: statusFilter===s ? "white" : MUTED, borderColor: statusFilter===s ? PRIMARY : BORDER }}>{s}</button>
          ))}
        </div>

        <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: BORDER, boxShadow: "0 1px 4px rgba(13,27,46,0.07)" }}>
          <table className="w-full">
            <thead><tr style={{ backgroundColor: "#F9FAFB" }}>{["Charge ID","Folio","Room / guest","Category","Description","Amount","Posted","Status",""].map((h,i)=><th key={i} className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap" style={{ color: MUTED }}>{h}</th>)}</tr></thead>
            <tbody>
              {filtered.map(c => (
                <tr key={c.id} onClick={() => setSelected(c.id)} className="border-t hover:bg-[#F8FAFC] cursor-pointer transition-colors" style={{ borderColor: BORDER, backgroundColor: selected===c.id ? "#EFF6FF" : c.status==="Failed" ? "#FFF8F8" : c.status==="Disputed" ? "#FFFBEB" : undefined }}>
                  <td className="px-3 py-3 text-xs font-semibold" style={{ color: MUTED, fontFamily: mono }}>{c.id}</td>
                  <td className="px-3 py-3 text-xs" style={{ color: TEAL_INK, fontFamily: mono }}>{c.folio}</td>
                  <td className="px-3 py-3">
                    <div className="text-sm font-bold" style={{ color: PRIMARY }}>{c.room}</div>
                    <div className="text-xs" style={{ color: MUTED }}>{c.guest}</div>
                  </td>
                  <td className="px-3 py-3"><span className="text-xs px-1.5 py-0.5 rounded" style={{ backgroundColor: catColors[c.cat]?.bg ?? "#F4F4F5", color: catColors[c.cat]?.text ?? MUTED }}>{c.cat}</span></td>
                  <td className="px-3 py-3 text-sm max-w-44 truncate" style={{ color: TEXT }}>{c.desc}</td>
                  <td className="px-3 py-3 text-sm font-bold" style={{ color: c.status==="Reversed" ? SUBTLE : PRIMARY, fontFamily: mono, textDecoration: c.status==="Reversed" ? "line-through" : "none" }}>₦{c.amount.toLocaleString()}</td>
                  <td className="px-3 py-3 text-xs" style={{ color: MUTED }}>{c.date.slice(11)}</td>
                  <td className="px-3 py-3"><Badge label={c.status} colors={stColors[c.status]} /></td>
                  <td className="px-3 py-3" onClick={e=>e.stopPropagation()}>
                    <div className="flex gap-1">
                      {c.status === "Failed" && <button onClick={() => retry(c.id)} className="text-xs px-2.5 py-1.5 rounded border font-semibold" style={{ color: ERROR, borderColor: `${ERROR}30` }}>Retry</button>}
                      {c.status === "Posted" && <button onClick={() => openDispute(c.id)} className="text-xs px-2.5 py-1.5 rounded border" style={{ color: MUTED, borderColor: BORDER }}>Dispute</button>}
                      {c.status === "Disputed" && <><button onClick={() => resolveDispute(c.id, "Reversed")} className="text-xs px-2.5 py-1.5 rounded border font-semibold" style={{ color: ORANGE_INK, borderColor: `${ORANGE}30` }}>Reverse</button><button onClick={() => resolveDispute(c.id, "Posted")} className="text-xs px-2.5 py-1.5 rounded border" style={{ color: SUCCESS, borderColor: `${SUCCESS}30` }}>Dismiss</button></>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail panel */}
      {sel && (
        <div className="w-72 flex-shrink-0 bg-white rounded-xl border p-5" style={{ borderColor: BORDER, boxShadow: "0 1px 4px rgba(13,27,46,0.07)" }}>
          <div className="flex items-start justify-between mb-4"><div><div className="text-sm font-bold" style={{ color: TEXT }}>{sel.id}</div><div className="text-xs mt-0.5" style={{ color: TEAL_INK }}>{sel.folio}</div></div><button onClick={() => setSelected(null)} style={{ color: MUTED }}>✕</button></div>
          <div className="space-y-2 text-sm mb-4">
            <div className="flex justify-between"><span style={{ color: MUTED }}>Room</span><span className="font-bold" style={{ color: PRIMARY }}>{sel.room}</span></div>
            <div className="flex justify-between"><span style={{ color: MUTED }}>Guest</span><span style={{ color: TEXT }}>{sel.guest}</span></div>
            <div className="flex justify-between"><span style={{ color: MUTED }}>Category</span><span style={{ color: MUTED }}>{sel.cat}</span></div>
            <div className="flex justify-between items-start"><span style={{ color: MUTED }}>Description</span><span className="text-right max-w-32 text-xs" style={{ color: TEXT }}>{sel.desc}</span></div>
            <div className="flex justify-between font-bold"><span style={{ color: MUTED }}>Amount</span><span style={{ color: PRIMARY, fontFamily: mono }}>₦{sel.amount.toLocaleString()}</span></div>
            <div className="flex justify-between"><span style={{ color: MUTED }}>Date/Time</span><span className="text-xs" style={{ color: MUTED, fontFamily: mono }}>{sel.date}</span></div>
            <div className="flex justify-between"><span style={{ color: MUTED }}>Posted by</span><span style={{ color: TEXT }}>{sel.by}</span></div>
            <div className="flex justify-between items-center"><span style={{ color: MUTED }}>Status</span><Badge label={sel.status} colors={stColors[sel.status]} /></div>
            {sel.ref && <div className="flex justify-between"><span style={{ color: MUTED }}>Reference</span><span style={{ color: TEAL_INK, fontFamily: mono }}>{sel.ref}</span></div>}
          </div>
          {sel.disputeNote && <div className="px-3 py-2 rounded-xl text-xs mb-4" style={{ backgroundColor: "#FFFBEB", color: "#92400E" }}><div className="font-semibold mb-0.5">Dispute note:</div>{sel.disputeNote}</div>}
          <div className="space-y-2">
            {sel.status === "Failed" && <button onClick={() => { retry(sel.id); setSelected(null); }} className="w-full py-2 rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: ERROR }}>Retry posting</button>}
            {sel.status === "Posted" && <button onClick={() => { openDispute(sel.id); }} className="w-full py-2 rounded-xl text-sm font-semibold border" style={{ color: ORANGE_INK, borderColor: `${ORANGE}30` }}>Raise dispute</button>}
            {sel.status === "Disputed" && <>
              <button onClick={() => resolveDispute(sel.id, "Reversed")} className="w-full py-2 rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: ORANGE }}>Reverse charge</button>
              <button onClick={() => resolveDispute(sel.id, "Posted")} className="w-full py-2 rounded-xl text-sm font-semibold border" style={{ color: SUCCESS, borderColor: `${SUCCESS}30` }}>Dismiss dispute</button>
            </>}
          </div>
        </div>
      )}

      {/* Dispute modal */}
      {showDispute && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: "rgba(13,27,46,0.5)" }} onClick={() => setShowDispute(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-sm" style={{ border: `1px solid ${BORDER}` }}>
            <h3 className="text-base font-bold mb-1" style={{ color: TEXT }}>Raise dispute</h3>
            <p className="text-xs mb-4" style={{ color: MUTED }}>Charge {selected} — this will flag for manager review.</p>
            <div><label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Dispute reason</label><textarea value={disputeNote} onChange={e=>setDisputeNote(e.target.value)} rows={3} placeholder="Explain the dispute…" aria-label="Explain the dispute" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none resize-none" style={{ borderColor: BORDER }} /></div>
            <div className="flex gap-3 mt-4"><BtnO label="Cancel" onClick={() => setShowDispute(false)} /><button onClick={confirmDispute} disabled={!disputeNote.trim()} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40" style={{ backgroundColor: ORANGE }}>Submit dispute</button></div>
          </div>
        </>
      )}

      {/* Post charge modal */}
      {showPost && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor: "rgba(13,27,46,0.5)" }} onClick={() => setShowPost(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-sm" style={{ border: `1px solid ${BORDER}` }}>
            <h3 className="text-base font-bold mb-4" style={{ color: TEXT }}>Post room charge</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Room</label><input aria-label="Room" value={postRoom} onChange={e=>setPostRoom(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
                <div><label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Category</label><select aria-label="Category" value={postCat} onChange={e=>setPostCat(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }}><option>Restaurant</option><option>Minibar</option><option>Spa</option><option>Laundry</option><option>Telephone</option></select></div>
              </div>
              <div><label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Description</label><input value={postDesc} onChange={e=>setPostDesc(e.target.value)} placeholder="Charge description…" aria-label="Charge description" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
              <div><label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: MUTED }}>Amount (₦)</label><input type="number" value={postAmt} onChange={e=>setPostAmt(e.target.value)} placeholder="0" aria-label="0" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
            </div>
            <div className="flex gap-3 mt-4"><BtnO label="Cancel" onClick={() => setShowPost(false)} /><button onClick={() => { add({ type: "success", title: `Charge posted to Room ${postRoom}`, body: `₦${Number(postAmt).toLocaleString()} — ${postDesc}` }); setShowPost(false); setPostAmt(""); setPostDesc(""); }} disabled={!postAmt||!postDesc} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40" style={{ backgroundColor: PRIMARY }}>Post to folio</button></div>
          </div>
        </>
      )}
    </div>
  );
}

// IV-02 Products
export function StockTransactions({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  type TxnType = "Receipt"|"Issue"|"Transfer"|"Adjustment"|"Wastage"|"Return"|"Count";

  const INIT_TXN = [
    { id:"TXN-0291", date:"24 Jun 14:22", item:"Bath Towels",         sku:"LIN-001", type:"Issue" as TxnType,      qty:-12, from:"Linen Store",    to:"Room 202",         ref:"HK-TASK-0441",  unitCost:2800, value:33600,  by:"Ada Okonkwo",    reason:"" },
    { id:"TXN-0290", date:"24 Jun 13:05", item:"Mineral Water 50cl",  sku:"FB-001",  type:"Receipt" as TxnType,    qty:500, from:"",               to:"F&B Store",        ref:"PO-0451",       unitCost:120,  value:60000,  by:"Store Mgr",      reason:"" },
    { id:"TXN-0289", date:"24 Jun 11:30", item:"Eggs (Crate)",        sku:"FB-002",  type:"Issue" as TxnType,      qty:-5,  from:"Cold Room",       to:"Main Kitchen",     ref:"KITCHEN-DAILY", unitCost:3800, value:19000,  by:"Chef Emeka",     reason:"" },
    { id:"TXN-0288", date:"24 Jun 09:15", item:"Floor Cleaner 5L",    sku:"CLN-001", type:"Adjustment" as TxnType, qty:-2,  from:"Maintenance",     to:"",                 ref:"BREAKAGE-ADJ",  unitCost:2200, value:4400,   by:"Mgr. Bello",     reason:"2 bottles broken during cleaning shift" },
    { id:"TXN-0287", date:"23 Jun 22:00", item:"Shower Gel 300ml",    sku:"TOI-001", type:"Issue" as TxnType,      qty:-24, from:"Housekeeping",    to:"Room Restocking",  ref:"HK-SHIFT-PM",   unitCost:450,  value:10800,  by:"HK Supervisor",  reason:"" },
    { id:"TXN-0286", date:"23 Jun 16:40", item:"Cooking Gas (12.5kg)",sku:"KIT-001", type:"Receipt" as TxnType,    qty:6,   from:"",               to:"Kitchen",          ref:"PO-0448",       unitCost:12500,value:75000,  by:"Store Mgr",      reason:"" },
    { id:"TXN-0285", date:"23 Jun 10:20", item:"Shampoo 250ml",       sku:"TOI-002", type:"Return" as TxnType,     qty:8,   from:"Room Restocking", to:"Housekeeping",     ref:"HK-RETURN-003", unitCost:380,  value:3040,   by:"Ada Okonkwo",    reason:"Excess returned from floors" },
    { id:"TXN-0284", date:"22 Jun 14:00", item:"Bath Towels",         sku:"LIN-001", type:"Transfer" as TxnType,   qty:20,  from:"Linen Store",     to:"Pool Towel Store", ref:"INTERNAL-TRF",  unitCost:2800, value:56000,  by:"HK Supervisor",  reason:"Pool restocking" },
    { id:"TXN-0283", date:"22 Jun 09:00", item:"Palm Oil (25L)",      sku:"KIT-002", type:"Wastage" as TxnType,    qty:-1,  from:"Kitchen",         to:"",                 ref:"WASTE-OCT12",   unitCost:42000,value:42000,  by:"Chef Emeka",     reason:"Expired — past best-before date" },
    { id:"TXN-0282", date:"21 Jun 18:00", item:"Eggs (Crate)",        sku:"FB-002",  type:"Count" as TxnType,      qty:0,   from:"Cold Room",       to:"",                 ref:"STOCKCOUNT-OCT",unitCost:3800, value:0,      by:"Mgr. Bello",     reason:"Periodic stock count — variance: 0" },
  ];

  const typeColor: Record<TxnType,{bg:string;text:string}> = {
    Receipt:    { bg:"#DCFCE7", text:"#166534" },
    Issue:      { bg:"#FEF3C7", text:"#92400E" },
    Transfer:   { bg:"#DBEAFE", text:"#1E40AF" },
    Adjustment: { bg:"#EDE9FE", text:"#5B21B6" },
    Wastage:    { bg:"#FEE2E2", text:"#991B1B" },
    Return:     { bg:"#F0FDF4", text:"#166534" },
    Count:      { bg:"#F3F4F6", text:"#374151" },
  };

  const ALL_TYPES: (TxnType|"All")[] = ["All","Receipt","Issue","Transfer","Adjustment","Wastage","Return","Count"];

  const [txns, setTxns]           = useState(INIT_TXN);
  const [typeFilter, setTypeFilter] = useState<TxnType|"All">("All");
  const [dateFilter, setDateFilter] = useState("");
  const [showNew, setShowNew]     = useState(false);
  const [showCount, setShowCount] = useState(false);

  // New txn form
  const [newType, setNewType]     = useState<TxnType>("Issue");
  const [newItem, setNewItem]     = useState("");
  const [newQty, setNewQty]       = useState("");
  const [newFrom, setNewFrom]     = useState("");
  const [newTo, setNewTo]         = useState("");
  const [newRef, setNewRef]       = useState("");
  const [newReason, setNewReason] = useState("");
  const [newPin, setNewPin]       = useState("");

  const needsPin   = newType==="Adjustment"||newType==="Wastage";
  const needsReason = newType==="Adjustment"||newType==="Wastage"||newType==="Return";

  const logTxn = () => {
    if (needsPin && newPin!=="1234") { add({ type:"error", title:"Invalid Manager PIN" }); return; }
    if (needsReason && !newReason.trim()) { add({ type:"error", title:"Reason required for this transaction type" }); return; }
    const qty = parseInt(newQty)||0;
    const id  = `TXN-${String(parseInt(txns[0].id.split("-")[1])+1).padStart(4,"0")}`;
    setTxns(prev => [{ id, date:"24 Jun now", item:newItem||"—", sku:"—", type:newType, qty, from:newFrom, to:newTo, ref:newRef||id, unitCost:0, value:0, by:"Current User", reason:newReason },...prev]);
    add({ type:"success", title:`Transaction logged — ${newType}`, body:`${qty>=0?"+":""}${qty} · ${newItem}` });
    setShowNew(false); setNewItem(""); setNewQty(""); setNewFrom(""); setNewTo(""); setNewRef(""); setNewReason(""); setNewPin("");
  };

  // Stock count
  const [countItems, setCountItems] = useState([
    { sku:"LIN-001", name:"Bath Towels",        system:148, counted:0, done:false },
    { sku:"TOI-001", name:"Shower Gel 300ml",   system:62,  counted:0, done:false },
    { sku:"FB-001",  name:"Mineral Water 50cl", system:240, counted:0, done:false },
    { sku:"KIT-001", name:"Cooking Gas",        system:3,   counted:0, done:false },
  ]);

  const filtered = txns.filter(t =>
    (typeFilter==="All"||t.type===typeFilter) &&
    (!dateFilter||t.date.includes(dateFilter))
  );

  return (
    <div>
      <PageHeader title="Stock Transactions" sub="Receipts · issues · transfers · adjustments · wastage · stock counts" actions={
        <div className="flex gap-2">
          <BtnO label="Stock count" icon={ClipboardList} onClick={()=>setShowCount(true)} />
          <BtnO label="Export" icon={Download} onClick={()=>add({type:"info",title:"Exporting transactions"})} />
          <BtnP label="Log movement" icon={Plus} onClick={()=>setShowNew(true)} />
        </div>
      } />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Receipts today"   value={String(txns.filter(t=>t.type==="Receipt"&&t.date.includes("24 Jun")).length)} sub="Items received"     icon={TrendingUp}    accent={SUCCESS} />
        <StatCard label="Issues today"     value={String(txns.filter(t=>t.type==="Issue"&&t.date.includes("24 Jun")).length)}   sub="Items consumed"     icon={TrendingDown}  accent={ORANGE}  />
        <StatCard label="Adjustments"      value={String(txns.filter(t=>t.type==="Adjustment").length)}                         sub="Corrections (need reason)" icon={Edit3}   accent={WARNING} />
        <StatCard label="Wastage value"    value={`₦${txns.filter(t=>t.type==="Wastage").reduce((s,t)=>s+t.value,0).toLocaleString()}`} sub="Written-off" icon={Trash2}  accent={ERROR}   />
      </div>

      <div className="flex items-center gap-2 mb-4 flex-wrap">
        {ALL_TYPES.map(t=>(
          <button key={t} onClick={()=>setTypeFilter(t)} className="text-xs px-3 py-1.5 rounded-xl border" style={{ backgroundColor: typeFilter===t?PRIMARY:"white", color: typeFilter===t?"white":MUTED, borderColor: typeFilter===t?PRIMARY:BORDER }}>{t}</button>
        ))}
        <DateInput type="date" aria-label="Show transactions on this date" value={dateFilter} onChange={e=>setDateFilter(e.target.value)} className="ml-auto px-3 py-1.5 text-xs rounded-xl border bg-white outline-none" style={{ borderColor: BORDER }} />
      </div>

      <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: BORDER, boxShadow:"0 1px 4px rgba(13,27,46,0.07)" }}>
        <table className="w-full">
          <thead><tr style={{ backgroundColor:"#F9FAFB" }}>{["Txn ID","Date","Item","SKU","Type","Qty","From","To","Ref","Unit cost","Value","By",""].map((h,i)=><th key={i} className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap" style={{ color: MUTED }}>{h}</th>)}</tr></thead>
          <tbody>
            {filtered.map(t => (
              <tr key={t.id} className="border-t hover:bg-[#F8FAFC]" style={{ borderColor: BORDER }}>
                <td className="px-3 py-3 text-xs font-bold" style={{ color: PRIMARY, fontFamily: mono }}>{t.id}</td>
                <td className="px-3 py-3 text-xs" style={{ color: MUTED, fontFamily: mono }}>{t.date}</td>
                <td className="px-3 py-3 text-sm font-medium" style={{ color: TEXT }}>{t.item}</td>
                <td className="px-3 py-3 text-xs" style={{ color: SUBTLE, fontFamily: mono }}>{t.sku}</td>
                <td className="px-3 py-3"><Badge label={t.type} colors={typeColor[t.type]} /></td>
                <td className="px-3 py-3 text-sm font-bold" style={{ color: t.qty<0?ERROR:t.qty>0?SUCCESS:SUBTLE, fontFamily: mono }}>{t.qty!==0?(t.qty>0?"+":"")+t.qty:"—"}</td>
                <td className="px-3 py-3 text-xs" style={{ color: MUTED }}>{t.from||"—"}</td>
                <td className="px-3 py-3 text-xs" style={{ color: MUTED }}>{t.to||"—"}</td>
                <td className="px-3 py-3 text-xs" style={{ color: TEAL_INK, fontFamily: mono }}>{t.ref}</td>
                <td className="px-3 py-3 text-xs" style={{ color: MUTED, fontFamily: mono }}>{t.unitCost?`₦${t.unitCost.toLocaleString()}`:"—"}</td>
                <td className="px-3 py-3 text-xs font-semibold" style={{ color: TEXT, fontFamily: mono }}>{t.value?`₦${t.value.toLocaleString()}`:"—"}</td>
                <td className="px-3 py-3 text-xs" style={{ color: MUTED }}>{t.by}</td>
                <td className="px-3 py-3 text-xs" style={{ color: SUBTLE }}>{t.reason&&<span title={t.reason} className="cursor-help underline decoration-dotted">note</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* New transaction modal */}
      {showNew && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor:"rgba(13,27,46,0.5)" }} onClick={()=>setShowNew(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-md" style={{ border:`1px solid ${BORDER}` }}>
            <h3 className="text-base font-bold mb-4" style={{ color: TEXT }}>Log stock movement</h3>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="col-span-2"><label className="text-xs font-medium block mb-1.5" style={{ color: MUTED }}>Movement type</label>
                <div className="flex flex-wrap gap-1.5">
                  {(["Receipt","Issue","Transfer","Adjustment","Wastage","Return"] as TxnType[]).map(t=>(
                    <button key={t} onClick={()=>setNewType(t)} className="text-xs px-2.5 py-1.5 rounded-xl border font-semibold" style={{ backgroundColor: newType===t?PRIMARY:"white", color: newType===t?"white":MUTED, borderColor: newType===t?PRIMARY:BORDER }}>{t}</button>
                  ))}
                </div>
              </div>
              <div><label className="text-xs font-medium block mb-1.5" style={{ color: MUTED }}>Item name</label><input value={newItem} onChange={e=>setNewItem(e.target.value)} placeholder="Item name" aria-label="Item name" className="w-full px-3 py-2 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
              <div><label className="text-xs font-medium block mb-1.5" style={{ color: MUTED }}>Quantity</label><input aria-label="Quantity" type="number" value={newQty} onChange={e=>setNewQty(e.target.value)} placeholder={newType==="Issue"||newType==="Wastage"?"−qty":"+qty"} className="w-full px-3 py-2 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER, fontFamily: mono }} /></div>
              <div><label className="text-xs font-medium block mb-1.5" style={{ color: MUTED }}>From location</label><input value={newFrom} onChange={e=>setNewFrom(e.target.value)} placeholder="Store, supplier…" aria-label="Store, supplier" className="w-full px-3 py-2 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
              <div><label className="text-xs font-medium block mb-1.5" style={{ color: MUTED }}>To location</label><input value={newTo} onChange={e=>setNewTo(e.target.value)} placeholder="Kitchen, room…" aria-label="Kitchen, room" className="w-full px-3 py-2 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER }} /></div>
              <div className="col-span-2"><label className="text-xs font-medium block mb-1.5" style={{ color: MUTED }}>Reference</label><input value={newRef} onChange={e=>setNewRef(e.target.value)} placeholder="PO number, work order…" aria-label="PO number, work order" className="w-full px-3 py-2 rounded-xl border text-sm outline-none" style={{ borderColor: BORDER, fontFamily: mono }} /></div>
              {needsReason && <div className="col-span-2"><label className="text-xs font-medium block mb-1.5" style={{ color: ERROR }}>Reason (required for {newType})</label><input value={newReason} onChange={e=>setNewReason(e.target.value)} placeholder="State reason clearly…" aria-label="State reason clearly" className="w-full px-3 py-2 rounded-xl border text-sm outline-none" style={{ borderColor: ERROR }} /></div>}
              {needsPin && <div className="col-span-2"><label className="text-xs font-medium block mb-1.5" style={{ color: MUTED }}>Manager PIN (required for {newType})</label><input type="password" maxLength={4} value={newPin} onChange={e=>setNewPin(e.target.value)} placeholder="••••" aria-label="••••" className="w-full px-3 py-2 rounded-xl border text-sm outline-none text-center tracking-widest" style={{ borderColor: BORDER, fontFamily: mono }} /></div>}
            </div>
            <div className="flex gap-3">
              <BtnO label="Cancel" onClick={()=>setShowNew(false)} />
              <button onClick={logTxn} disabled={!newItem||!newQty} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40" style={{ backgroundColor: PRIMARY }}>Log movement</button>
            </div>
          </div>
        </>
      )}

      {/* Stock count modal */}
      {showCount && (
        <>
          <div className="fixed inset-0 z-40" style={{ backgroundColor:"rgba(13,27,46,0.5)" }} onClick={()=>setShowCount(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl p-6 w-full max-w-md" style={{ border:`1px solid ${BORDER}` }}>
            <h3 className="text-base font-bold mb-1" style={{ color: TEXT }}>Stock count session</h3>
            <p className="text-xs mb-4" style={{ color: MUTED }}>Enter physical counts. Variance = System − Counted.</p>
            <div className="space-y-2 mb-4">
              {countItems.map((ci,i) => {
                const variance = ci.done ? ci.system - ci.counted : null;
                return (
                  <div key={ci.sku} className="flex items-center gap-3 px-3 py-2.5 rounded-xl border" style={{ borderColor: variance!=null&&variance!==0?WARNING:BORDER }}>
                    <div className="flex-1 text-sm" style={{ color: TEXT }}>{ci.name}</div>
                    <div className="text-xs text-right" style={{ color: MUTED }}><div>System: {ci.system}</div>{ci.done&&<div style={{ color: variance!==0?WARNING:SUCCESS }}>Var: {variance!==0?variance:"✓"}</div>}</div>
                    <input type="number" value={ci.counted||""} onChange={e=>setCountItems(prev=>prev.map((x,j)=>j===i?{...x,counted:parseInt(e.target.value)||0}:x))} placeholder="Count" aria-label="Count" className="w-20 px-2 py-1.5 rounded-lg border text-sm outline-none text-center" style={{ borderColor: BORDER, fontFamily: mono }} />
                    <button onClick={()=>setCountItems(prev=>prev.map((x,j)=>j===i?{...x,done:true}:x))} disabled={ci.done} className="text-xs px-2 py-1.5 rounded-lg border font-semibold disabled:opacity-40" style={{ color: SUCCESS, borderColor:`${SUCCESS}30` }}>✓</button>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between px-1 mb-4 text-xs">
              <span style={{ color: MUTED }}>{countItems.filter(c=>c.done).length}/{countItems.length} items counted</span>
              {countItems.filter(c=>c.done&&c.system!==c.counted).length>0 && <span className="font-semibold" style={{ color: WARNING_INK }}>{countItems.filter(c=>c.done&&c.system!==c.counted).length} variances found</span>}
            </div>
            <div className="flex gap-3">
              <BtnO label="Cancel" onClick={()=>setShowCount(false)} />
              <button onClick={()=>{ add({ type:"success", title:"Stock count saved — variance report generated" }); setShowCount(false); }} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: PRIMARY }}>Save count & report</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

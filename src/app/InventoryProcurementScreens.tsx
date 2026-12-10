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

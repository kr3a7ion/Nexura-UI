// Organization Portal — Super Admin remote access.
// Served from: portal.yourplatform.com (central cloud server)
// Shows aggregated cross-branch data from last sync. Read-heavy.
import { useState } from "react";
import {
  Building2, BarChart3, RefreshCw, LogOut, Bell, Globe,
  TrendingUp, TrendingDown, Users, DollarSign, AlertTriangle,
  ChevronDown, Download, CheckCircle2, X, Wifi, WifiOff,
  Activity, MapPin, Clock, Settings,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import { OrgBranchDirectory, OrgUsers } from "./OrgPortalExtensions";
import { BRAND_COLOR, INK, STATUS, SURFACE, TONE } from "./tokens";
import { sans } from "./constants";


function fmtN(v: number) {
  return v >= 1e6 ? `₦${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `₦${(v / 1e3).toFixed(0)}K` : `₦${v}`;
}

const BRANCHES = [
  { id: "abj", name: "Abuja Branch", location: "Abuja, FCT", occ: 88, rev: 1250000, issues: 9, lastSync: "2m ago", manager: "Grace Mensah", rooms: 100, status: "synced", guests: 94 },
  { id: "lag", name: "Lagos Branch", location: "Lagos, VI", occ: 72, rev: 980000, issues: 4, lastSync: "45m ago", manager: "Tunde Okafor", rooms: 75, status: "pending", guests: 62 },
  { id: "ph", name: "Port Harcourt", location: "Port Harcourt, Rivers", occ: 61, rev: 620000, issues: 2, lastSync: "3h ago", manager: "Amara Eze", rooms: 50, status: "synced", guests: 38 },
];

const revTrend = [
  { month: "Jan", abj: 820, lag: 620, ph: 380 },
  { month: "Feb", abj: 910, lag: 680, ph: 420 },
  { month: "Mar", abj: 880, lag: 710, ph: 390 },
  { month: "Apr", abj: 1050, lag: 750, ph: 450 },
  { month: "May", abj: 1150, lag: 820, ph: 510 },
  { month: "Jun", abj: 1250, lag: 980, ph: 620 },
];

const occTrend = [
  { day: "Mon", abj: 82, lag: 68, ph: 55 },
  { day: "Tue", abj: 79, lag: 72, ph: 60 },
  { day: "Wed", abj: 85, lag: 69, ph: 58 },
  { day: "Thu", abj: 90, lag: 74, ph: 63 },
  { day: "Fri", abj: 95, lag: 78, ph: 67 },
  { day: "Sat", abj: 96, lag: 80, ph: 70 },
  { day: "Sun", abj: 88, lag: 72, ph: 61 },
];

const revCat = [
  { name: "Abuja", value: 50, color: INK.primary },
  { name: "Lagos", value: 35, color: TONE.info.ink },
  { name: "Port Harcourt", value: 15, color: STATUS.dirty.ink },
];

function Badge({ label, colors }: { label: string; colors: { bg: string; text: string } }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium" style={{ backgroundColor: colors.bg, color: colors.text }}>{label}</span>;
}

function Stat({ label, value, sub, delta, deltaPositive, color }: { label: string; value: string; sub?: string; delta?: string; deltaPositive?: boolean; color?: string }) {
  return (
    <div className="bg-white rounded-xl p-5 border" style={{ borderColor: SURFACE.line }}>
      <div className="text-2xl font-bold mb-1" style={{ color: color ?? INK.primary }}>{value}</div>
      <div className="text-xs font-semibold uppercase tracking-wider mb-0.5" style={{ color: INK.secondary }}>{label}</div>
      {sub && <div className="text-xs" style={{ color: INK.caption }}>{sub}</div>}
      {delta && <div className={`flex items-center gap-1 text-xs mt-1 ${deltaPositive ? "text-green-600" : "text-red-500"}`}>{deltaPositive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{delta}</div>}
    </div>
  );
}

export default function OrgPortal({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<"overview" | "comparison" | "reports" | "sync" | "settings" | "directory" | "org-users">("overview");
  const [userMenu, setUserMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const totalRev = BRANCHES.reduce((s, b) => s + b.rev, 0);
  const totalGuests = BRANCHES.reduce((s, b) => s + b.guests, 0);
  const avgOcc = Math.round(BRANCHES.reduce((s, b) => s + b.occ, 0) / BRANCHES.length);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3500); };

  const tabs = [
    { id: "overview", label: "Overview", icon: Building2 },
    { id: "comparison", label: "Branch Comparison", icon: BarChart3 },
    { id: "reports", label: "Reports", icon: TrendingUp },
    { id: "sync", label: "Sync Status", icon: RefreshCw },
    { id: "settings", label: "Settings", icon: Settings },
    { id: "directory", label: "Branch Directory", icon: Building2 },
    { id: "org-users", label: "Org Users", icon: Users },
  ] as const;

  return (
    <div className="min-h-screen flex flex-col" style={{ fontFamily: sans, backgroundColor: SURFACE.subtle }}>

      {/* Header */}
      <header className="h-14 flex items-center px-4 sm:px-6 gap-4 bg-white" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
        <div className="flex items-center gap-3 flex-1">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ backgroundColor: BRAND_COLOR.solid }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M3 21h18M4 21V8l8-5 8 5v13M9 21v-6h6v6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <div>
            <span className="font-semibold text-sm" style={{ color: INK.primary }}>Grand Palms group</span>
            <span className="text-xs ml-2 px-2 py-0.5 rounded-full" style={{ backgroundColor: TONE.info.bg, color: TONE.info.ink }}>Owner portal</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-full" style={{ backgroundColor: TONE.success.bg, color: TONE.success.ink }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: TONE.success.ink }} />portal.yourplatform.com
          </div>
          <button aria-label="Notifications" className="relative w-9 h-9 rounded-lg flex items-center justify-center hover:bg-slate-50">
            <Bell size={16} color={INK.secondary} />
          </button>
          <div className="relative">
            <button onClick={() => setUserMenu(p => !p)} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ backgroundColor: BRAND_COLOR.violet }}>AM</div>
              <span className="text-xs font-medium hidden sm:block" style={{ color: INK.primary }}>Alhaji Musa</span>
              <ChevronDown size={11} color={INK.caption} />
            </button>
            {userMenu && (
              <div className="absolute right-0 top-full mt-1 w-52 rounded-xl shadow-2xl border overflow-hidden z-50" style={{ backgroundColor: "white", borderColor: SURFACE.line }}>
                <div className="px-3 py-2.5 border-b" style={{ borderColor: TONE.neutral.bg }}>
                  <div className="text-xs font-semibold" style={{ color: INK.primary }}>Alhaji Musa Ibrahim</div>
                  <div className="text-xs mt-0.5" style={{ color: INK.secondary }}>owner@grandpalms.ng · ORG</div>
                </div>
                <button onClick={() => { setUserMenu(false); showToast("Live branch access requires VPN connection to hotel LAN"); }}
                  className="flex items-center gap-2 w-full px-3 py-2.5 text-sm hover:bg-slate-50" style={{ color: INK.primary }}>
                  <Globe size={14} style={{ color: INK.secondary }} />Access Branch App (VPN)
                </button>
                <button onClick={() => { setUserMenu(false); onLogout(); }}
                  className="flex items-center gap-2 w-full px-3 py-2.5 text-sm hover:bg-slate-50" style={{ color: TONE.danger.ink }}>
                  <LogOut size={14} />Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Portal notice */}
      <div className="flex items-center gap-2 px-6 py-2 text-xs" style={{ backgroundColor: TONE.info.bg, borderBottom: `1px solid ${SURFACE.line}` }}>
        <Wifi size={12} style={{ color: INK.primary }} />
        <span style={{ color: INK.primary }}>Showing aggregated data from last branch sync · Last updated: Abuja 2m ago, Lagos 45m ago, Port Harcourt 3h ago</span>
        <span className="ml-auto" style={{ color: INK.caption }}>This portal shows synced snapshots, not live data · Live access requires VPN</span>
      </div>

      {/* Tabs */}
      <div className="flex border-b bg-white" style={{ borderColor: SURFACE.line }}>
        <div className="flex overflow-x-auto px-2 sm:px-6">
          {tabs.map(t => {
            const Icon = t.icon;
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className="flex items-center gap-2 px-4 py-3.5 text-sm font-medium whitespace-nowrap"
                style={{ color: tab === t.id ? INK.primary : INK.secondary, borderBottom: tab === t.id ? `2px solid ${INK.primary}` : "2px solid transparent" }}>
                <Icon size={15} />{t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <main className="flex-1 p-6 max-w-7xl mx-auto w-full">

        {tab === "overview" && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <Stat label="Total revenue today" value={fmtN(totalRev)} sub="Across 3 branches" delta="+12.4% vs yesterday" deltaPositive color={TONE.success.ink} />
              <Stat label="Avg occupancy" value={`${avgOcc}%`} sub="Weighted across all rooms" delta="+3% vs last week" deltaPositive color={INK.primary} />
              <Stat label="Active Guests" value={totalGuests.toString()} sub="Checked in right now" />
              <Stat label="Open Issues" value={BRANCHES.reduce((s, b) => s + b.issues, 0).toString()} sub="Across all branches" color={TONE.warning.ink} />
            </div>

            {/* Branch cards */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
              {BRANCHES.map(b => (
                <div key={b.id} className="bg-white rounded-xl border p-5 hover:shadow-md transition-shadow" style={{ borderColor: SURFACE.line }}>
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <div className="text-base font-bold" style={{ color: INK.primary }}>{b.name}</div>
                      <div className="flex items-center gap-1 text-xs mt-0.5" style={{ color: INK.secondary }}><MapPin size={11} />{b.location}</div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: b.status === "synced" ? TONE.success.ink : TONE.warning.ink }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: b.status === "synced" ? TONE.success.ink : TONE.warning.ink }} />
                      {b.status === "synced" ? "Synced" : "Pending"}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    {[
                      { l: "Occupancy", v: `${b.occ}%`, c: b.occ > 80 ? TONE.success.ink : b.occ > 60 ? TONE.warning.ink : TONE.danger.ink },
                      { l: "Revenue Today", v: fmtN(b.rev), c: INK.primary },
                      { l: "Active Guests", v: b.guests.toString(), c: INK.primary },
                      { l: "Open Issues", v: b.issues.toString(), c: b.issues > 5 ? TONE.danger.ink : b.issues > 2 ? TONE.warning.ink : TONE.success.ink },
                    ].map(s => (
                      <div key={s.l} className="rounded-xl p-3 text-center" style={{ backgroundColor: SURFACE.subtle }}>
                        <div className="text-lg font-bold" style={{ color: s.c }}>{s.v}</div>
                        <div className="text-xs" style={{ color: INK.secondary }}>{s.l}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs pt-3 border-t" style={{ borderColor: TONE.neutral.bg }}>
                    <span style={{ color: INK.secondary }}>Manager: <strong style={{ color: INK.primary }}>{b.manager}</strong></span>
                    <span style={{ color: INK.caption }}>Synced {b.lastSync}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Revenue trend */}
            <div className="bg-white rounded-xl border p-5" style={{ borderColor: SURFACE.line }}>
              <h3 className="text-sm font-semibold mb-4" style={{ color: INK.primary }}>Revenue Trend — All Branches (₦K)</h3>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={revTrend} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={TONE.neutral.bg} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: INK.caption }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: INK.caption }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ border: `1px solid ${SURFACE.line}`, borderRadius: 8, fontSize: 12 }} formatter={(v: any, n: string) => [`₦${v}K`, n]} />
                  <Area key="area-abj" type="monotone" dataKey="abj" name="Abuja" stroke={INK.primary} strokeWidth={2} fill={INK.primary + "15"} dot={false} />
                  <Area key="area-lag" type="monotone" dataKey="lag" name="Lagos" stroke={BRAND_COLOR.solid} strokeWidth={2} fill={BRAND_COLOR.solid + "15"} dot={false} />
                  <Area key="area-ph" type="monotone" dataKey="ph" name="Port Harcourt" stroke={BRAND_COLOR.violet} strokeWidth={2} fill={BRAND_COLOR.violet + "15"} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {tab === "comparison" && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
              <div className="bg-white rounded-xl border p-5" style={{ borderColor: SURFACE.line }}>
                <h3 className="text-sm font-semibold mb-4" style={{ color: INK.primary }}>Occupancy % by Branch — This Week</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={occTrend} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={TONE.neutral.bg} />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: INK.caption }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: INK.caption }} axisLine={false} tickLine={false} domain={[0, 100]} />
                    <Tooltip contentStyle={{ border: `1px solid ${SURFACE.line}`, borderRadius: 8, fontSize: 12 }} formatter={(v: any) => [`${v}%`]} />
                    <Bar key="occ-abj" dataKey="abj" name="Abuja" fill={INK.primary} radius={[3, 3, 0, 0]} />
                    <Bar key="occ-lag" dataKey="lag" name="Lagos" fill={BRAND_COLOR.solid} radius={[3, 3, 0, 0]} />
                    <Bar key="occ-ph" dataKey="ph" name="Port Harcourt" fill={BRAND_COLOR.violet} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-white rounded-xl border p-5" style={{ borderColor: SURFACE.line }}>
                <h3 className="text-sm font-semibold mb-4" style={{ color: INK.primary }}>Revenue share by branch</h3>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie key="portal-pie" data={revCat} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={3} dataKey="value" stroke="none">
                      {revCat.map((e, i) => <Cell key={`cell-${i}`} fill={e.color} />)}
                    </Pie>
                    <Tooltip formatter={(v: any) => [`${v}%`]} contentStyle={{ border: `1px solid ${SURFACE.line}`, borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2 mt-2">
                  {revCat.map(c => (
                    <div key={c.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm" style={{ backgroundColor: c.color }} /><span className="text-xs" style={{ color: INK.secondary }}>{c.name}</span></div>
                      <span className="text-xs font-semibold" style={{ color: INK.primary }}>{c.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: SURFACE.line }}>
              <div className="px-5 py-4 border-b" style={{ borderColor: TONE.neutral.bg }}><h3 className="text-sm font-semibold" style={{ color: INK.primary }}>KPI comparison table</h3></div>
              <table className="w-full">
                <thead><tr style={{ backgroundColor: SURFACE.subtle }}><th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: INK.secondary }}>Metric</th>{BRANCHES.map(b => <th key={b.id} className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: INK.secondary }}>{b.name}</th>)}</tr></thead>
                <tbody>
                  {[
                    { metric: "Occupancy %", vals: BRANCHES.map(b => `${b.occ}%`) },
                    { metric: "Revenue Today", vals: BRANCHES.map(b => fmtN(b.rev)) },
                    { metric: "Active Guests", vals: BRANCHES.map(b => b.guests.toString()) },
                    { metric: "Open Issues", vals: BRANCHES.map(b => b.issues.toString()) },
                    { metric: "Total Rooms", vals: BRANCHES.map(b => b.rooms.toString()) },
                    { metric: "Manager", vals: BRANCHES.map(b => b.manager) },
                  ].map(r => (
                    <tr key={r.metric} className="border-t hover:bg-slate-50" style={{ borderColor: TONE.neutral.bg }}>
                      <td className="px-5 py-3 text-sm font-medium" style={{ color: INK.primary }}>{r.metric}</td>
                      {r.vals.map((v, i) => <td key={i} className="px-5 py-3 text-sm font-semibold" style={{ color: INK.primary }}>{v}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === "reports" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {[
              { title: "Occupancy Report — All Branches", desc: "Monthly occupancy %, ADR, RevPAR" },
              { title: "Revenue Report — Consolidated", desc: "Revenue by category and branch" },
              { title: "Guest Analytics", desc: "Repeat rate, nationality, average stay" },
              { title: "Staff Attendance Report", desc: "Attendance rates across all branches" },
            ].map(r => (
              <div key={r.title} className="bg-white rounded-xl border p-5" style={{ borderColor: SURFACE.line }}>
                <h3 className="text-sm font-semibold mb-1" style={{ color: INK.primary }}>{r.title}</h3>
                <p className="text-xs mb-4" style={{ color: INK.secondary }}>{r.desc}</p>
                <div className="flex gap-2">
                  <button onClick={() => showToast(`${r.title} — generating PDF…`)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border" style={{ color: INK.primary, borderColor: `${INK.primary}30` }}><Download size={12} />Export PDF</button>
                  <button onClick={() => showToast(`${r.title} — CSV downloaded`)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border" style={{ color: INK.secondary, borderColor: SURFACE.line }}><Download size={12} />Export CSV</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "sync" && (
          <div>
            <div className="grid grid-cols-3 gap-4 mb-5">
              <div className="bg-white rounded-xl p-5 border text-center" style={{ borderColor: SURFACE.line }}>
                <div className="text-2xl font-bold mb-1" style={{ color: TONE.success.ink }}>2/3</div>
                <div className="text-xs uppercase tracking-wider" style={{ color: INK.secondary }}>Fully synced</div>
              </div>
              <div className="bg-white rounded-xl p-5 border text-center" style={{ borderColor: SURFACE.line }}>
                <div className="text-2xl font-bold mb-1" style={{ color: TONE.warning.ink }}>1</div>
                <div className="text-xs uppercase tracking-wider" style={{ color: INK.secondary }}>Pending items</div>
              </div>
              <div className="bg-white rounded-xl p-5 border text-center" style={{ borderColor: SURFACE.line }}>
                <div className="text-2xl font-bold mb-1" style={{ color: INK.primary }}>45m</div>
                <div className="text-xs uppercase tracking-wider" style={{ color: INK.secondary }}>Max sync lag</div>
              </div>
            </div>
            <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: SURFACE.line }}>
              <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: TONE.neutral.bg }}>
                <h3 className="text-sm font-semibold" style={{ color: INK.primary }}>Branch sync status</h3>
                <button onClick={() => showToast("Force sync triggered for all branches")} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm border" style={{ color: TONE.info.ink, borderColor: `${BRAND_COLOR.solid}30` }}><RefreshCw size={13} />Force sync all</button>
              </div>
              {BRANCHES.map(b => (
                <div key={b.id} className="flex items-center gap-4 px-5 py-4 border-b hover:bg-slate-50" style={{ borderColor: SURFACE.subtle }}>
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: b.status === "synced" ? TONE.success.bg : TONE.warning.bg }}>
                    <RefreshCw size={16} style={{ color: b.status === "synced" ? TONE.success.ink : TONE.warning.ink }} />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-semibold" style={{ color: INK.primary }}>{b.name}</div>
                    <div className="text-xs mt-0.5" style={{ color: INK.caption }}>{b.location} · Manager: {b.manager}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold" style={{ color: b.status === "synced" ? TONE.success.ink : TONE.warning.ink }}>
                      {b.status === "synced" ? "All synced" : "5 items pending"}
                    </div>
                    <div className="text-xs" style={{ color: INK.caption }}>Last sync: {b.lastSync}</div>
                  </div>
                  <Badge label={b.status === "synced" ? "Synced" : "Pending"} colors={b.status === "synced" ? { bg: TONE.success.bg, text: TONE.success.ink } : { bg: TONE.warning.bg, text: TONE.warning.ink }} />
                  <button onClick={() => showToast(`Force sync — ${b.name}`)} className="text-xs px-3 py-1.5 rounded-lg border" style={{ color: INK.secondary, borderColor: SURFACE.line }}>Force sync</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "settings" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border p-5" style={{ borderColor: SURFACE.line }}>
              <h3 className="text-sm font-semibold mb-4" style={{ color: INK.primary }}>Organization profile</h3>
              <div className="space-y-3">
                {[["Organization Name", "Grand Palms Group"], ["Owner", "Alhaji Musa Ibrahim"], ["Email", "owner@grandpalms.ng"], ["Subscription", "Business Plan · 3 branches"]].map(([k, v]) => (
                  <div key={k}><label className="text-xs font-medium uppercase tracking-wider block mb-1" style={{ color: INK.secondary }}>{k}</label><div className="px-3 py-2.5 rounded-xl border text-sm" style={{ borderColor: SURFACE.line, color: INK.primary }}>{v}</div></div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-xl border p-5" style={{ borderColor: SURFACE.line }}>
              <h3 className="text-sm font-semibold mb-4" style={{ color: INK.primary }}>Remote access</h3>
              <div className="p-4 rounded-xl mb-4" style={{ backgroundColor: STATUS.dirty.pill, border: "1px solid ${TONE.warning.line}" }}>
                <div className="text-sm font-semibold mb-1" style={{ color: TONE.warning.ink }}>Live branch access</div>
                <p className="text-xs" style={{ color: TONE.warning.ink }}>This portal shows synced data only. For live operational access (real-time reservation grid, live check-ins), connect via VPN to the hotel LAN and navigate to http://hms.local</p>
              </div>
              <button onClick={() => showToast("VPN configuration guide sent to owner@grandpalms.ng")} className="w-full py-2.5 rounded-xl text-sm font-medium border" style={{ color: INK.primary, borderColor: `${INK.primary}30` }}>
                Request VPN Configuration Guide
              </button>
            </div>
          </div>
        )}
        {tab === "directory" && <OrgBranchDirectory />}
        {tab === "org-users" && <OrgUsers />}
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border" style={{ backgroundColor: TONE.success.bg, borderColor: TONE.success.line, minWidth: 280 }}>
          <CheckCircle2 size={16} style={{ color: TONE.success.ink }} />
          <span className="text-sm font-medium" style={{ color: INK.primary }}>{toast}</span>
        </div>
      )}
    </div>
  );
}

// Properties & Settings: the head-office screens (branch overview, comparison and sync health) and the hotel's own
// settings (sync timing, printers, my preferences). Door Lock Settings lives in AccessScreens.tsx.
// The branch figures are a demo of a hotel group until head-office sync is built; the settings save for real.
import { useState } from "react";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Download, Eye, EyeOff, MapPin, RefreshCw, WifiOff } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { type Toast, EMPTY_HOTEL, display, mono } from "./constants";
import { accountOf, changePassword } from "./mock/accounts";
import { DATE_FORMATS, NOTICE_EVENTS, PRINT_TEMPLATES, PRINTER_TRIGGER, SYNC_INTERVALS, SYNC_RETRIES, TIME_FORMATS, prefsOf, printers, savePrefs, savePrinters, saveSync, syncSetup, type Prefs, type Printer as PrinterSetup, type SyncSetup } from "./mock/hotelPrefs";
import { applyPrefs } from "./when";
import { SettingRow, SettingsShell, Switch } from "./suite/settingsPage";
import { DataTable, DetailCard, MainButton, PlainButton } from "./suite/layouts";
import { Figure, PageHead } from "./suite/kit";
import { StatusPill, NUM } from "./suite/glass";
import { BRAND_COLOR, CARD_SHADOW, INK, STATUS, SURFACE } from "./tokens";
import { controlClass, controlStyle, downloadCsv } from "./ui";

// ─── Shared branch data (demo until head-office sync is built) ─────────────────

const BRANCHES = [
  {
    id: "ABJ", name: "Grand Palms Abuja",    location: "Wuse 2, Abuja",      rooms: 68, occ: 88, rev: 4820000, staff: 34, lastSync: "2 min ago",  syncOk: true,  schema: "schema_v42", appVer: "v2.14.1", drift: "+0.3s",  queueDepth: 0, pending: 0,  alerts: [],
  },
  {
    id: "LOS", name: "Grand Palms Lagos",    location: "Victoria Island, Lagos", rooms: 94, occ: 91, rev: 7140000, staff: 48, lastSync: "4 min ago",  syncOk: true,  schema: "schema_v42", appVer: "v2.14.1", drift: "+0.8s",  queueDepth: 2, pending: 0,  alerts: [],
  },
  {
    id: "PHC", name: "Grand Palms Port Harcourt", location: "GRA Phase 2, PH",   rooms: 52, occ: 79, rev: 3290000, staff: 28, lastSync: "18 min ago", syncOk: true,  schema: "schema_v41", appVer: "v2.13.2", drift: "+2.1s",  queueDepth: 5, pending: 2,  alerts: ["Schema behind — pending migration"],
  },
  {
    id: "KAN", name: "Grand Palms Kano",     location: "Nassarawa, Kano",     rooms: 40, occ: 72, rev: 1850000, staff: 22, lastSync: "3 hrs ago",  syncOk: false, schema: "schema_v40", appVer: "v2.12.0", drift: "unknown", queueDepth: 18, pending: 4, alerts: ["Sync offline — 3 hrs", "Schema 2 versions behind", "App update required"],
  },
];

type Branch = (typeof BRANCHES)[number];

const KPI_TREND = [
  { month: "Mar", abj: 88, los: 90, phc: 75, kan: 68 },
  { month: "Apr", abj: 90, los: 92, phc: 78, kan: 71 },
  { month: "May", abj: 85, los: 89, phc: 76, kan: 69 },
  { month: "Jun", abj: 88, los: 91, phc: 79, kan: 72 },
];

/** One colour per branch on the charts, from the status palette so they stay readable side by side. */
const BRANCH_COLORS: Record<string, string> = { ABJ: STATUS.checkedIn.ink, LOS: STATUS.ready.ink, PHC: STATUS.inspect.ink, KAN: STATUS.dirty.ink };
const millions = (n: number) => `₦${(n / 1_000_000).toFixed(2)}M`;
const AXIS = { fontSize: 12, fill: INK.caption };

/** A hotel on its own, or not joined to its group yet: these screens say so rather than show figures. */
const NoHeadOffice = ({ title, message }: { title: string; message: string }) => (
  <div>
    <PageHead title={title} sub="Head office" />
    <div className="flex flex-col items-center rounded-2xl border bg-white px-6 py-12 text-center" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
      <WifiOff size={22} aria-hidden="true" style={{ color: INK.caption }} />
      <p className="m-0 mt-3 max-w-[420px] text-[14px]" style={{ color: INK.secondary }}>{message}</p>
    </div>
  </div>
);

const SyncPill = ({ b }: { b: Branch }) => <StatusPill status={b.syncOk ? "ready" : "vip"} label={b.syncOk ? `Synced ${b.lastSync}` : `Not reached for ${b.lastSync.replace(" ago", "")}`} />;

/** Asks a branch to send its figures now. A branch that can't be reached sends once it is back online. */
function useSyncRequest(add: (t: Omit<Toast, "id">) => void) {
  return (list: Branch[]) => {
    const off = list.filter(b => !b.syncOk), on = list.length - off.length;
    add(off.length
      ? { type: "warning", title: `${on} branch${on === 1 ? "" : "es"} asked to sync`, body: `${off.map(b => b.name).join(", ")} can't be reached. It sends everything once it is back online.` }
      : { type: "success", title: `${on} branch${on === 1 ? "" : "es"} asked to sync`, body: "Figures update when each one answers." });
  };
}

// ─── 1. BranchOverview ───────────────────────────────────────────────────────

export function BranchOverview(p: Parameters<typeof BranchOverviewConnected>[0]) {
  return EMPTY_HOTEL ? <NoHeadOffice title="Branch overview" message="This hotel has no other branches yet. They show here once a head office adds them." /> : <BranchOverviewConnected {...p} />;
}
function BranchOverviewConnected({ add, nav }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string) => void }) {
  const sync = useSyncRequest(add);
  const rooms = BRANCHES.reduce((s, b) => s + b.rooms, 0);
  const occ = Math.round(BRANCHES.reduce((s, b) => s + b.occ * b.rooms, 0) / rooms);
  const rev = BRANCHES.reduce((s, b) => s + b.rev, 0);
  const off = BRANCHES.filter(b => !b.syncOk).length;
  return (
    <div>
      <PageHead title="Branch overview" sub="Every hotel in the group, as of each one's last sync."
        actions={<PlainButton onClick={() => sync(BRANCHES)}><RefreshCw size={15} aria-hidden="true" />Sync all</PlainButton>} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Rooms" value={String(rooms)} note={`${BRANCHES.length} hotels`} tone="checkedIn" />
        <Figure label="Occupancy" value={`${occ}%`} note="Weighted by rooms" tone="ready" />
        <Figure label="Revenue today" value={millions(rev)} note="All hotels" tone="ready" />
        <Figure label="Not syncing" value={String(off)} note={off ? "Needs a look" : "All up to date"} tone={off ? "vip" : "ready"} onClick={() => nav?.("sync-status", "Central Sync Status")} />
      </div>
      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {BRANCHES.map(b => (
          <button key={b.id} type="button" onClick={() => nav?.("sync-status", "Central Sync Status")}
            className="rounded-2xl border bg-white p-5 text-left transition-transform duration-150 hover:-translate-y-px motion-reduce:transition-none"
            style={{ borderColor: b.syncOk ? SURFACE.line : STATUS.vip.ink, boxShadow: CARD_SHADOW }}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="m-0 text-[15px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{b.name}</p>
                <p className="m-0 mt-0.5 flex items-center gap-1 text-[13px]" style={{ color: INK.secondary }}><MapPin size={13} aria-hidden="true" />{b.location}</p>
              </div>
              <SyncPill b={b} />
            </div>
            <dl className="m-0 mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([["Rooms", String(b.rooms)], ["Occupancy", `${b.occ}%`], ["Revenue", millions(b.rev)], ["Staff on duty", String(b.staff)]] as const).map(([k, v]) => (
                <div key={k}><dt className="text-[12px]" style={{ color: INK.caption }}>{k}</dt><dd className="m-0 text-[18px] font-bold" style={{ color: INK.primary, ...NUM }}>{v}</dd></div>
              ))}
            </dl>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: SURFACE.subtle }} aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: `${b.occ}%`, backgroundColor: b.occ >= 85 ? STATUS.ready.ink : b.occ >= 70 ? STATUS.checkedIn.ink : STATUS.dirty.ink }} />
            </div>
            {b.alerts.map(a => (
              <p key={a} className="m-0 mt-2 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px]" style={{ backgroundColor: STATUS.dirty.pill, color: STATUS.dirty.ink }}><AlertTriangle size={13} aria-hidden="true" />{a}</p>
            ))}
          </button>
        ))}
      </div>
      <DetailCard title="Occupancy by month (%)">
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={KPI_TREND} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={SURFACE.line} />
            <XAxis dataKey="month" tick={AXIS} axisLine={false} tickLine={false} />
            <YAxis tick={AXIS} axisLine={false} tickLine={false} domain={[60, 100]} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={(v: number) => [`${v}%`]} />
            {BRANCHES.map(b => <Line key={b.id} type="monotone" dataKey={b.id.toLowerCase()} name={b.name.split(" ").pop()} stroke={BRANCH_COLORS[b.id]} strokeWidth={2} dot={{ r: 3 }} />)}
          </LineChart>
        </ResponsiveContainer>
        <div className="mt-2 flex flex-wrap gap-4">
          {BRANCHES.map(b => <span key={b.id} className="flex items-center gap-1.5 text-[12px]" style={{ color: INK.secondary }}><span className="inline-block h-0.5 w-3 rounded-full" style={{ backgroundColor: BRANCH_COLORS[b.id] }} />{b.name.split(" ").pop()}</span>)}
        </div>
      </DetailCard>
    </div>
  );
}

// ─── 2. BranchComparison ─────────────────────────────────────────────────────

const CMP_KPIS = [
  { key: "occ",      label: "Occupancy (%)",     fmt: (v: number) => `${v}%`,                  higherBetter: true  },
  { key: "adr",      label: "ADR (₦)",            fmt: (v: number) => `₦${v.toLocaleString()}`, higherBetter: true  },
  { key: "revpar",   label: "RevPAR (₦)",         fmt: (v: number) => `₦${v.toLocaleString()}`, higherBetter: true  },
  { key: "rev",      label: "Revenue Today (₦)",  fmt: (v: number) => `₦${(v/1000000).toFixed(2)}M`, higherBetter: true },
  { key: "alos",     label: "Avg LOS (nights)",   fmt: (v: number) => `${v}n`,                  higherBetter: true  },
  { key: "staff",    label: "Staff on Duty",      fmt: (v: number) => String(v),                higherBetter: false },
  { key: "complaints", label: "Complaints Open",  fmt: (v: number) => String(v),                higherBetter: false },
  { key: "wos",      label: "Open Work Orders",   fmt: (v: number) => String(v),                higherBetter: false },
];

const CMP_DATA: Record<string, Record<string, number>> = {
  ABJ: { occ:88, adr:55417, revpar:48767, rev:4820000, alos:2.8, staff:34, complaints:2, wos:3  },
  LOS: { occ:91, adr:62000, revpar:56420, rev:7140000, alos:3.1, staff:48, complaints:1, wos:5  },
  PHC: { occ:79, adr:48000, revpar:37920, rev:3290000, alos:2.4, staff:28, complaints:4, wos:7  },
  KAN: { occ:72, adr:41000, revpar:29520, rev:1850000, alos:2.1, staff:22, complaints:3, wos:12 },
};

export function BranchComparison(p: Parameters<typeof BranchComparisonConnected>[0]) {
  return EMPTY_HOTEL ? <NoHeadOffice title="Branch comparison" message="There is nothing to compare yet: this hotel has no other branches." /> : <BranchComparisonConnected {...p} />;
}
function BranchComparisonConnected({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  const ranked = [...BRANCHES].sort((a, b) => b.occ - a.occ);
  const exportCsv = () => {
    downloadCsv("branch-comparison.csv", [["Measure", ...BRANCHES.map(b => b.name)], ...CMP_KPIS.map(k => [k.label, ...BRANCHES.map(b => CMP_DATA[b.id][k.key])]), ["Last sync", ...BRANCHES.map(b => b.lastSync)]]);
    add({ type: "success", title: "Branch comparison downloaded", body: "branch-comparison.csv" });
  };
  type Row = (typeof CMP_KPIS)[number];
  const cell = (k: Row, b: Branch) => {
    const vals = BRANCHES.map(x => CMP_DATA[x.id][k.key]);
    const best = k.higherBetter ? Math.max(...vals) : Math.min(...vals), worst = k.higherBetter ? Math.min(...vals) : Math.max(...vals);
    const v = CMP_DATA[b.id][k.key];
    const tone = v === best ? STATUS.ready.ink : v === worst ? STATUS.vip.ink : INK.primary;
    return (
      <span className="flex items-center gap-1 font-semibold" style={{ color: tone, ...NUM }}>
        {k.fmt(v)}
        {v === best && <ArrowUpRight size={13} aria-label="Best" />}
        {v === worst && v !== best && <ArrowDownRight size={13} aria-label="Lowest" />}
      </span>
    );
  };
  return (
    <div>
      <PageHead title="Branch comparison" sub="Side by side, as of each hotel's last sync. Green is the best figure, red the weakest."
        actions={<PlainButton onClick={exportCsv}><Download size={15} aria-hidden="true" />Download CSV</PlainButton>} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ranked.map((b, i) => <Figure key={b.id} label={`#${i + 1} ${b.name.replace("Grand Palms ", "")}`} value={`${b.occ}%`} note={b.syncOk ? `As of ${b.lastSync}` : `Old: ${b.lastSync}`} tone={b.syncOk ? "ready" : "vip"} />)}
      </div>
      <div className="mb-5">
        <DataTable rows={CMP_KPIS} rowKey={k => k.key} rowLabel={k => k.label}
          columns={[
            { label: "Measure", cell: k => <span className="font-semibold" style={{ color: INK.primary }}>{k.label}</span> },
            ...BRANCHES.map(b => ({ label: b.name.replace("Grand Palms ", ""), cell: (k: Row) => cell(k, b) })),
          ]}
          empty={{ title: "Nothing to compare", body: "Branches show here once they sync." }} />
      </div>
      <DetailCard title="Revenue today by hotel (₦M)">
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={BRANCHES.map(b => ({ name: b.id, rev: +(b.rev / 1_000_000).toFixed(2) }))} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={SURFACE.line} />
            <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
            <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={v => `₦${v}M`} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={(v: number) => [`₦${v}M`]} />
            <Bar dataKey="rev" radius={[4, 4, 0, 0]}>{BRANCHES.map(b => <Cell key={b.id} fill={BRANCH_COLORS[b.id]} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
      </DetailCard>
    </div>
  );
}

// ─── 3. CentralSyncStatus ────────────────────────────────────────────────────

const LATEST = { schema: "schema_v42", app: "v2.14.1" };

export function CentralSyncStatus(p: Parameters<typeof CentralSyncStatusConnected>[0]) {
  return EMPTY_HOTEL ? <NoHeadOffice title="Central sync status" message="Not connected to a head office. Everything is kept on this hotel's own server." /> : <CentralSyncStatusConnected {...p} />;
}
function CentralSyncStatusConnected({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  const sync = useSyncRequest(add);
  const warn = (on: boolean, text: string) => <span className="font-semibold" style={{ color: on ? STATUS.dirty.ink : INK.primary, fontFamily: mono }}>{text}</span>;
  return (
    <div>
      <PageHead title="Central sync status" sub={`How each hotel's server is keeping up with the head office. This hotel is set to sync ${syncSetup().interval.toLowerCase()}. If a sync fails: ${syncSetup().retry.toLowerCase()}.`}
        actions={<PlainButton onClick={() => sync(BRANCHES)}><RefreshCw size={15} aria-hidden="true" />Sync all</PlainButton>} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Hotels reached" value={`${BRANCHES.filter(b => b.syncOk).length} of ${BRANCHES.length}`} note={BRANCHES.every(b => b.syncOk) ? "All answering" : `${BRANCHES.filter(b => !b.syncOk).length} not answering`} tone={BRANCHES.every(b => b.syncOk) ? "ready" : "vip"} />
        <Figure label="Waiting to send" value={String(BRANCHES.reduce((s, b) => s + b.queueDepth, 0))} note="Snapshots queued" tone="checkedIn" />
        <Figure label="Old data layout" value={String(BRANCHES.filter(b => b.schema !== LATEST.schema).length)} note={`Behind ${LATEST.schema}`} tone="dirty" />
        <Figure label="Old app version" value={String(BRANCHES.filter(b => b.appVer !== LATEST.app).length)} note={`Behind ${LATEST.app}`} tone="dirty" />
      </div>
      <div className="mb-5">
        <DataTable rows={BRANCHES} rowKey={b => b.id} rowLabel={b => b.name}
          columns={[
            { label: "Hotel", cell: b => <span className="font-semibold" style={{ color: INK.primary }}>{b.name}</span> },
            { label: "Sync", cell: b => <SyncPill b={b} /> },
            { label: "Queued", align: "right", cell: b => warn(b.queueDepth > 5, String(b.queueDepth)) },
            { label: "Clock drift", cell: b => warn(b.drift === "unknown" || parseFloat(b.drift) > 2, b.drift), phoneHide: true },
            { label: "Data layout", cell: b => warn(b.schema !== LATEST.schema, b.schema), phoneHide: true },
            { label: "App", cell: b => warn(b.appVer !== LATEST.app, b.appVer) },
            { label: "Needs a look", cell: b => b.alerts.length ? <span className="text-[13px]" style={{ color: STATUS.vip.ink }}>{b.alerts.join("; ")}</span> : <span style={{ color: INK.caption }}>Nothing</span> },
          ]}
          empty={{ title: "No hotels yet", body: "Hotels show here once they join the head office." }} />
      </div>
      <DetailCard title="How long the head office keeps figures">
        <dl className="m-0 grid grid-cols-1 gap-3 lg:grid-cols-3">
          {([["Snapshots", "90 days, rolled up to one a day after 30 days"], ["Figures", "Hourly for 7 days, then daily for 30, then monthly"], ["Shortest sync gap", "5 minutes"]] as const).map(([k, v]) => (
            <div key={k} className="rounded-xl px-4 py-3" style={{ backgroundColor: SURFACE.subtle }}><dt className="text-[12px]" style={{ color: INK.caption }}>{k}</dt><dd className="m-0 mt-0.5 text-[13px] font-semibold" style={{ color: INK.primary }}>{v}</dd></div>
          ))}
        </dl>
      </DetailCard>
    </div>
  );
}

// ─── 5. SyncSettings ─────────────────────────────────────────────────────────

export function SyncSettings(p: Parameters<typeof SyncSettingsConnected>[0]) {
  return EMPTY_HOTEL ? <NoHeadOffice title="Sync Settings" message="Not connected to a head office. HadaDesk support gives the hotel its branch ID and sync key when it joins one." /> : <SyncSettingsConnected {...p} />;
}
function SyncSettingsConnected({ add, staffName, role }: { add: (t: Omit<Toast, "id">) => void; staffName: string; role: string }) {
  const by = { name: staffName, role }, can = role === "IT" || role === "MGT";
  const [saved, setSaved] = useState(syncSetup);
  const [draft, setDraft] = useState(saved);
  const [timeout, setTimeoutText] = useState(String(saved.timeoutSec));
  const [err, setErr] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const next = { ...draft, timeoutSec: Number(timeout) };
  const changed = (Object.keys(saved) as (keyof SyncSetup)[]).filter(k => next[k] !== saved[k]);
  const set = (v: Partial<SyncSetup>) => { setDraft(d => ({ ...d, ...v })); setErr(null); };
  const save = () => { const why = saveSync(by, next); if (why) return setErr(why); const now = syncSetup(); setSaved(now); setDraft(now); setTimeoutText(String(now.timeoutSec)); add({ type: "success", title: "Sync settings saved" }); };
  const isHttp = draft.url.trim().startsWith("http://");
  return (
    <SettingsShell title="Sync settings" sub="How this hotel's server talks to the head office. The sync pill and Central Sync Status show them; the hotel server starts syncing on them once the head office is connected. Guest personal details never leave the hotel."
      lockedNote={can ? undefined : "Only IT or a manager changes these. You can read them."}
      changed={changed.length} err={err} onDiscard={() => { setDraft(saved); setTimeoutText(String(saved.timeoutSec)); setErr(null); }} onSave={save}
      sections={[
        { title: "Connection", sub: "HadaDesk support gives the hotel its branch code and sync key when it joins a head office.", body: <>
          <SettingRow id="sync-url" label="Head office address" hint={isHttp ? "Plain http:// is refused: sync carries money totals and keys, so it must use https://." : "Must start with https://."} dirty={draft.url !== saved.url} stacked>
            <input id="sync-url" value={draft.url} disabled={!can} onChange={e => set({ url: e.target.value })} className={`${controlClass} h-10`} style={{ ...controlStyle(isHttp), fontFamily: mono }} />
          </SettingRow>
          <SettingRow label="Branch code" hint="Set by the head office." small><span className="text-[13px] font-semibold" style={{ color: INK.primary, fontFamily: mono }}>GRND-PALMS-ABJ-001</span></SettingRow>
          <SettingRow label="Sync key" hint="Changed by HadaDesk support, on the hotel server." small>
            <span className="flex items-center gap-2 text-[13px]" style={{ color: INK.primary, fontFamily: mono }}>{showKey ? "sk_live_gp_abj_7x4m2qnr9c" : "sk_live_••••••••••••"}
              <button type="button" aria-label={showKey ? "Hide the key" : "Show the key"} onClick={() => setShowKey(v => !v)} style={{ color: INK.caption }}>{showKey ? <EyeOff size={14} /> : <Eye size={14} />}</button></span>
          </SettingRow>
        </> },
        { title: "Timing", sub: "When the head office can't be reached, the hotel keeps working and sends everything once it can.", body: <>
          <SettingRow id="sync-interval" label="How often to sync" dirty={draft.interval !== saved.interval}>
            <select id="sync-interval" value={draft.interval} disabled={!can} onChange={e => set({ interval: e.target.value as SyncSetup["interval"] })} className={`${controlClass} h-10`} style={controlStyle()}>{SYNC_INTERVALS.map(o => <option key={o}>{o}</option>)}</select>
          </SettingRow>
          <SettingRow id="sync-retry" label="When a sync fails" dirty={draft.retry !== saved.retry}>
            <select id="sync-retry" value={draft.retry} disabled={!can} onChange={e => set({ retry: e.target.value as SyncSetup["retry"] })} className={`${controlClass} h-10`} style={controlStyle()}>{SYNC_RETRIES.map(o => <option key={o}>{o}</option>)}</select>
          </SettingRow>
          <SettingRow id="sync-timeout" label="Time to wait for an answer" hint="5 to 120 seconds." dirty={Number(timeout) !== saved.timeoutSec}>
            <span className="flex items-center gap-2"><input id="sync-timeout" inputMode="numeric" value={timeout} disabled={!can} onChange={e => { setTimeoutText(e.target.value.replace(/[^\d]/g, "")); setErr(null); }} className={`${controlClass} h-10 text-right`} style={{ ...controlStyle(), ...NUM }} /><span className="text-[13px]" style={{ color: INK.secondary }}>seconds</span></span>
          </SettingRow>
        </> },
        { title: "What is sent", sub: "Totals and counts only. These are fixed, so a setting can never send guest details by mistake.", body: <>
          {SYNC_SCOPE.map(x => <SettingRow key={x.label} label={x.label} hint={x.note} small><StatusPill status={x.syncs ? "ready" : "outOfOrder"} label={x.syncs ? "Sent" : "Stays at the hotel"} /></SettingRow>)}
        </> },
      ]} />
  );
}

const SYNC_SCOPE = [
  { label: "Occupancy and revenue per room", syncs: true, note: "Totals, no room-by-room guest details" },
  { label: "Revenue by category", syncs: true, note: "Totals only, no bill lines" },
  { label: "Work orders and housekeeping counts", syncs: true, note: "Counts by department" },
  { label: "Staff in and absent", syncs: true, note: "Counts by department, no names" },
  { label: "Stock levels", syncs: true, note: "Quantities and values" },
  { label: "Guest profiles and personal details", syncs: false, note: "Never sent" },
  { label: "Full bills", syncs: false, note: "Never sent" },
  { label: "Activity log", syncs: false, note: "Never sent" },
];

// ─── 7. MyPreferences ────────────────────────────────────────────────────────

export function MyPreferences({ add, staffName }: { add: (t: Omit<Toast, "id">) => void; staffName: string }) {
  const username = accountOf(staffName)?.username ?? "";
  const [saved, setSaved] = useState(() => prefsOf(username));
  const [draft, setDraft] = useState(saved);
  const [err, setErr] = useState<string | null>(null);
  const [pw, setPw] = useState({ current: "", next: "", again: "" });
  const [pwErr, setPwErr] = useState<string | null>(null);
  const keys = Object.keys(saved) as (keyof Prefs)[];
  const changed = keys.filter(k => JSON.stringify(draft[k]) !== JSON.stringify(saved[k]));
  const set = (v: Partial<Prefs>) => { setDraft(d => ({ ...d, ...v })); setErr(null); };
  const save = () => { const why = savePrefs(username, draft); if (why) return setErr(why); const now = prefsOf(username); setSaved(now); setDraft(now); applyPrefs(username); add({ type: "success", title: "Your preferences are saved" }); };
  const changePw = () => {
    if (pw.next !== pw.again) return setPwErr("The two new passwords don't match.");
    const why = changePassword(username, pw.current, pw.next);
    if (why) return setPwErr(`${why}.`);
    setPw({ current: "", next: "", again: "" }); setPwErr(null);
    add({ type: "success", title: "Password changed", body: "Use the new one next time you sign in." });
  };
  const choice = (id: string, value: string, options: readonly string[], on: (v: string) => void) =>
    <select id={id} value={value} onChange={e => on(e.target.value)} className={`${controlClass} h-10`} style={controlStyle()}>{options.map(o => <option key={o}>{o}</option>)}</select>;
  const pwInput = (id: keyof typeof pw, label: string) => (
    <SettingRow key={id} id={`pw-${id}`} label={label}>
      <input id={`pw-${id}`} type="password" autoComplete={id === "current" ? "current-password" : "new-password"} value={pw[id]} onChange={e => { setPw(p => ({ ...p, [id]: e.target.value })); setPwErr(null); }} className={`${controlClass} h-10`} style={controlStyle()} />
    </SettingRow>
  );
  return (
    <SettingsShell title="My preferences" sub={`Your own settings${username ? `, for ${username}` : ""}. They follow your sign-in, and every screen follows them as soon as you save.`}
      changed={changed.length} err={err} onDiscard={() => { setDraft(saved); setErr(null); }} onSave={save}
      sections={[
        { title: "Dates and times", sub: "How every screen shows them to you. Papers for guests, downloads and drop-down lists keep the hotel's own format.", body: <>
          <SettingRow id="pf-date" label="Date format" dirty={draft.dateFormat !== saved.dateFormat}>{choice("pf-date", draft.dateFormat, DATE_FORMATS, v => set({ dateFormat: v }))}</SettingRow>
          <SettingRow id="pf-time" label="Time format" dirty={draft.timeFormat !== saved.timeFormat}>{choice("pf-time", draft.timeFormat, TIME_FORMATS, v => set({ timeFormat: v }))}</SettingRow>
          <SettingRow label="Spacing" hint="Compact fits more rows on a screen." dirty={draft.density !== saved.density}>
            <span className="flex gap-2">{(["comfortable", "compact"] as const).map(d => (
              <button key={d} type="button" aria-pressed={draft.density === d} onClick={() => set({ density: d })} className="rounded-full border px-3 py-1.5 text-[13px] font-semibold capitalize"
                style={{ borderColor: draft.density === d ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: draft.density === d ? STATUS.checkedIn.pill : "white", color: draft.density === d ? STATUS.checkedIn.ink : INK.secondary }}>{d}</button>))}</span>
          </SettingRow>
        </> },
        { title: "Notices", sub: "What reaches you. Urgent notices always do.", body: <>
          <SettingRow id="pf-inapp" label="In the app" hint="Off: notices wait in the inbox, with no pop-up and no number on the bell." dirty={draft.inApp !== saved.inApp} small><Switch id="pf-inapp" label="Notices in the app" on={draft.inApp} onChange={v => set({ inApp: v })} /></SettingRow>
          <SettingRow id="pf-push" label="On my phone" hint="Comes with the Android app." dirty={draft.push !== saved.push} small><Switch id="pf-push" label="Notices on my phone" on={draft.push} onChange={v => set({ push: v })} /></SettingRow>
          {Object.keys(NOTICE_EVENTS).map(e => { const on = !draft.muted.includes(e); return (
            <SettingRow key={e} id={`pf-ev-${e}`} label={e} dirty={on !== !saved.muted.includes(e)} small>
              <Switch id={`pf-ev-${e}`} label={`Tell me: ${e}`} on={on} onChange={v => set({ muted: v ? draft.muted.filter(x => x !== e) : [...draft.muted, e] })} />
            </SettingRow>); })}
        </> },
        { title: "Password", sub: "At least 8 characters with a number. This changes it straight away; it isn't part of Save changes.", body: <>
          {pwInput("current", "Current password")}{pwInput("next", "New password")}{pwInput("again", "New password again")}
          <div className="flex flex-wrap items-center gap-3 pt-3">
            <MainButton onClick={changePw} disabled={!pw.current || !pw.next || !username}>Change password</MainButton>
            {pwErr && <span role="alert" className="text-[13px]" style={{ color: STATUS.vip.ink }}>{pwErr}</span>}
            {!username && <span className="text-[13px]" style={{ color: INK.caption }}>You have no sign-in of your own to change.</span>}
          </div>
        </> },
      ]} />
  );
}

// ─── 8. PrintSettings ────────────────────────────────────────────────────────

export function PrintSettings({ add, staffName, role }: { add: (t: Omit<Toast, "id">) => void; staffName: string; role: string }) {
  const by = { name: staffName, role }, can = role === "IT" || role === "MGT";
  const [saved, setSaved] = useState(printers);
  const [draft, setDraft] = useState(saved);
  const [copies, setCopies] = useState(() => Object.fromEntries(saved.map(p => [p.id, String(p.copies)])));
  const [err, setErr] = useState<string | null>(null);
  const next = draft.map(p => ({ ...p, copies: Number(copies[p.id]) }));
  const changed = next.filter((p, i) => JSON.stringify(p) !== JSON.stringify(saved[i])).length;
  const edit = (id: PrinterSetup["id"], v: Partial<PrinterSetup>) => { setDraft(list => list.map(p => p.id === id ? { ...p, ...v } : p)); setErr(null); };
  const reset = (list: PrinterSetup[]) => { setDraft(list); setCopies(Object.fromEntries(list.map(p => [p.id, String(p.copies)]))); setErr(null); };
  const save = () => { const why = savePrinters(by, next); if (why) return setErr(why); const now = printers(); setSaved(now); reset(now); add({ type: "success", title: "Print settings saved" }); };
  return (
    <SettingsShell title="Print settings" sub="Which printer each kind of paper goes to, and what prints by itself. Size, copies and template apply to the next paper you print. Papers that print by themselves come up ready, and one press prints them on this computer's own printer; they go straight to the address below once the hotel server is in place."
      lockedNote={can ? undefined : "Only IT or a manager changes these. You can read them."}
      changed={changed} err={err} onDiscard={() => reset(saved)} onSave={save}
      sections={draft.map((p, i) => ({ title: p.label, body: <>
        <SettingRow id={`pr-${p.id}-addr`} label="Printer address" hint="Its network address, such as 192.168.1.45." dirty={p.address !== saved[i].address}>
          <input id={`pr-${p.id}-addr`} value={p.address} disabled={!can} onChange={e => edit(p.id, { address: e.target.value })} className={`${controlClass} h-10`} style={{ ...controlStyle(), fontFamily: mono }} />
        </SettingRow>
        <SettingRow id={`pr-${p.id}-paper`} label="Paper" dirty={p.paper !== saved[i].paper}>
          <select id={`pr-${p.id}-paper`} value={p.paper} disabled={!can || p.papers.length < 2} onChange={e => edit(p.id, { paper: e.target.value })} className={`${controlClass} h-10`} style={controlStyle()}>{p.papers.map(x => <option key={x}>{x}</option>)}</select>
        </SettingRow>
        <SettingRow id={`pr-${p.id}-tpl`} label="Template" dirty={p.template !== saved[i].template}>
          <select id={`pr-${p.id}-tpl`} value={p.template} disabled={!can} onChange={e => edit(p.id, { template: e.target.value })} className={`${controlClass} h-10`} style={controlStyle()}>{PRINT_TEMPLATES.map(x => <option key={x}>{x}</option>)}</select>
        </SettingRow>
        <SettingRow id={`pr-${p.id}-copies`} label="Copies" hint="1 to 5." dirty={Number(copies[p.id]) !== saved[i].copies}>
          <input id={`pr-${p.id}-copies`} inputMode="numeric" value={copies[p.id]} disabled={!can} onChange={e => { setCopies(c => ({ ...c, [p.id]: e.target.value.replace(/[^\d]/g, "") })); setErr(null); }} className={`${controlClass} h-10 text-right`} style={{ ...controlStyle(), ...NUM }} />
        </SettingRow>
        <SettingRow id={`pr-${p.id}-auto`} label={PRINTER_TRIGGER[p.id]} hint="On: it comes up ready to print by itself." dirty={JSON.stringify(p.triggers) !== JSON.stringify(saved[i].triggers)} small>
          <Switch id={`pr-${p.id}-auto`} label={PRINTER_TRIGGER[p.id]} on={p.triggers.includes(PRINTER_TRIGGER[p.id])} disabled={!can} onChange={on => edit(p.id, { triggers: on ? [PRINTER_TRIGGER[p.id]] : [] })} />
        </SettingRow>
      </> }))} />
  );
}

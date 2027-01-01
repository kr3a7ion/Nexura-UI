// Schema & App Updates (decision 4 of the IT & System plan): kept as it was, with its migration lists, until updates
// run through the hotel server. Moved here from ITAdminScreens.tsx when the rest of IT went on the data.
import { APP_NAME } from "./brand/name";
import { SURFACE, TONE, CARD_SHADOW } from "./tokens";
import { useState } from "react";
import { CheckCircle2, RotateCcw, Upload, ChevronUp, ChevronDown } from "lucide-react";
import { type Toast, mono, PRIMARY, SUCCESS, ERROR, BORDER, TEXT, MUTED, SUBTLE } from "./constants";
import { PageHeader, BtnP, EmptyState } from "./UIKit";
import { EMPTY_HOTEL } from "./constants";
import { server } from "./mock/system";

function TH({ cols }: { cols: string[] }) {
  return (
    <tr style={{ backgroundColor: SURFACE.subtle }}>
      {cols.map((c, i) => <th key={i} className="px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: MUTED }}>{c}</th>)}
    </tr>
  );
}

const MIGRATIONS = [
  { id: "m_20251001_001", desc: "Add complaint_category index",          applied: "11 Jun 2026 02:14", status: "applied", snapshot: "snap_20251001_0200" },
  { id: "m_20250915_002", desc: "Add leave_requests table",              applied: "26 May 2026 02:11", status: "applied", snapshot: "snap_20250915_0200" },
  { id: "m_20250901_001", desc: "Add folio_void_reason column",          applied: "12 May 2026 02:09", status: "applied", snapshot: "snap_20250901_0200" },
  { id: "m_20250815_001", desc: "Extend audit_log with device_id",       applied: "25 Apr 2026 02:07", status: "applied", snapshot: "snap_20250815_0200" },
];
const PENDING_MIGS = [
  { id: "m_20251101_001", desc: "Add fleet_vehicles table",   eta: "Next maintenance window" },
  { id: "m_20251101_002", desc: "Add guest_portal_tokens",    eta: "Next maintenance window" },
];
const UPDATE_HISTORY = [
  { version: "v2.14.1", date: "11 Jun 2026", ring: "Stable", result: "ok",   note: "Routine patch" },
  { version: "v2.14.0", date: "26 May 2026", ring: "Stable", result: "ok",   note: "Leave management module" },
  { version: "v2.13.2", date: "13 May 2026", ring: "Stable", result: "ok",   note: "Complaint dashboard" },
  { version: "v2.12.0", date: "11 Apr 2026", ring: "Beta",   result: "rolled-back", note: "Rolled back — printer regression" },
];

/** A new server came with the current version: no history, and nothing waiting to install. */
export function SchemaUpdateStatus(p: Parameters<typeof SchemaHistory>[0]) {
  return EMPTY_HOTEL
    ? <div><PageHeader title="Schema & App Update Status" /><div className="rounded-2xl border bg-white" style={{ borderColor: BORDER }}><EmptyState icon={CheckCircle2} message={`This server is on version ${server().version}. No updates have been installed since it was set up.`} /></div></div>
    : <SchemaHistory {...p} />;
}
function SchemaHistory({ add }: { add: (t: Omit<Toast, "id">) => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const applyUpdate = () => {
    setApplying(true);
    setTimeout(() => { setApplying(false); add({ type: "success", title: "Update applied", body: "v2.15.0 installed. Pre-migration snapshot saved." }); }, 2200);
  };

  return (
    <div>
      <PageHeader title="Schema & App Update Status" sub="Database migrations, application version, and rollout management" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        {/* Schema status */}
        <div className="bg-white rounded-xl border p-4" style={{ borderColor: BORDER, boxShadow: CARD_SHADOW }}>
          <div className="text-sm font-semibold mb-4" style={{ color: TEXT }}>Database schema</div>
          <div className="flex items-center gap-3 mb-4 p-3 rounded-xl" style={{ backgroundColor: TONE.success.bg }}>
            <CheckCircle2 size={20} style={{ color: SUCCESS }} />
            <div><div className="text-xs font-semibold" style={{ color: SUCCESS }}>Schema up to date</div><div className="text-xs" style={{ color: MUTED }}>Version: <span style={{ fontFamily: mono }}>schema_v42</span></div></div>
          </div>
          {PENDING_MIGS.length > 0 && (
            <div className="mb-4 p-3 rounded-xl border" style={{ backgroundColor: TONE.warning.bg, borderColor: TONE.warning.line }}>
              <div className="text-xs font-semibold mb-2" style={{ color: TONE.warning.ink }}>Pending migrations ({PENDING_MIGS.length})</div>
              {PENDING_MIGS.map(m => (
                <div key={m.id} className="text-xs mb-1" style={{ color: TONE.warning.ink }}>
                  <span style={{ fontFamily: mono }}>{m.id}</span> — {m.desc} <span style={{ color: MUTED }}>({m.eta})</span>
                </div>
              ))}
            </div>
          )}
          <div className="text-xs font-semibold mb-2" style={{ color: TEXT }}>Applied migrations</div>
          {MIGRATIONS.map(m => (
            <div key={m.id} className="flex items-start justify-between py-2 border-b last:border-b-0 cursor-pointer" style={{ borderColor: BORDER }} onClick={() => setExpanded(expanded === m.id ? null : m.id)}>
              <div>
                <div className="text-xs font-semibold" style={{ color: PRIMARY, fontFamily: mono }}>{m.id}</div>
                <div className="text-xs" style={{ color: MUTED }}>{m.desc}</div>
                {expanded === m.id && <div className="mt-1 text-xs" style={{ color: SUBTLE }}>Applied: {m.applied} · Snapshot: <span style={{ fontFamily: mono }}>{m.snapshot}</span></div>}
              </div>
              <span className="text-xs" style={{ color: SUBTLE }}>{expanded === m.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
            </div>
          ))}
        </div>

        {/* App version */}
        <div className="bg-white rounded-xl border p-4" style={{ borderColor: BORDER, boxShadow: CARD_SHADOW }}>
          <div className="text-sm font-semibold mb-4" style={{ color: TEXT }}>Application version</div>
          <div className="space-y-2.5 mb-4">
            {[
              ["Current version",       "v2.14.1"],
              ["Image digest",          "sha256:a3f8c…d42e"],
              ["Signature verified",    `Valid, ${APP_NAME} Systems`],
              ["Available update",      "v2.15.0"],
              ["Rollout ring",          "Stable"],
              ["Last health-check",     "10:09 — PASSED"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between text-xs">
                <span style={{ color: MUTED }}>{k}</span>
                <span className="font-semibold" style={{ color: TEXT, fontFamily: mono }}>{v}</span>
              </div>
            ))}
          </div>
          <div className="p-3 rounded-xl border mb-4" style={{ backgroundColor: TONE.info.bg, borderColor: TONE.info.line }}>
            <div className="text-xs font-semibold mb-1" style={{ color: PRIMARY }}>Update available: v2.15.0</div>
            <div className="text-xs mb-2" style={{ color: MUTED }}>Fleet operations module (Batch 19). Pre-migration snapshot will be created automatically before applying.</div>
            <BtnP label={applying ? "Applying…" : "Apply Update"} icon={Upload} onClick={applyUpdate} />
          </div>

          <div className="text-xs font-semibold mb-2" style={{ color: TEXT }}>Update history</div>
          <table className="w-full">
            <thead><TH cols={["Version", "Date", "Ring", "Result"]} /></thead>
            <tbody>
              {UPDATE_HISTORY.map(h => (
                <tr key={h.version} className="border-t" style={{ borderColor: BORDER }}>
                  <td className="px-3 py-2 text-xs font-bold" style={{ color: PRIMARY, fontFamily: mono }}>{h.version}</td>
                  <td className="px-3 py-2 text-xs" style={{ color: MUTED }}>{h.date}</td>
                  <td className="px-3 py-2 text-xs" style={{ color: MUTED }}>{h.ring}</td>
                  <td className="px-3 py-2">
                    {h.result === "ok"
                      ? <span className="text-xs font-semibold" style={{ color: SUCCESS }}>OK</span>
                      : <span className="flex items-center gap-1 text-xs font-semibold" style={{ color: ERROR }}><RotateCcw size={11} /> Rolled back</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

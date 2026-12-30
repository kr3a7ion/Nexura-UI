// The hotel's connection, as guide v2.1 draws it (1.4, 3 and 6): a pill in the top bar, an amber strip while the
// internet is down, and a red banner for Urgent alerts that must not be missed.
import { useSyncExternalStore } from "react";
import { CloudUpload, ServerCrash, Siren, WifiOff } from "lucide-react";
import { onSaveProblem, saveProblem } from "../saved";
import { syncSetup } from "../mock/hotelPrefs";
import { DANGER, NET, type NetState, TONE, SHADOW, ON_DARK } from "../tokens";

const NUM = { fontVariantNumeric: "tabular-nums" } as const;

/** Top-bar pill. In the demo, clicking it switches the internet off and on. */
export function NetPill({ state, syncing, onToggle }: { state: NetState; syncing: number; onToggle: () => void }) {
  const t = NET[state];
  const label = state === "syncing" ? `${t.label} (${syncing})…` : t.label;
  return (
    <button onClick={onToggle} title={`Set to sync ${syncSetup().interval.toLowerCase()}. Press to see what working offline looks like (demo).`}
      className="hidden h-9 items-center gap-2 whitespace-nowrap rounded-full border px-3 text-[12px] font-semibold sm:flex"
      style={{ backgroundColor: t.bg, color: t.ink, borderColor: ON_DARK.glass, boxShadow: SHADOW.edge, ...NUM }}>
      <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: t.dot }} />
      <span role="status">{label}</span>
    </button>
  );
}

/** The amber strip under the top bar while the internet is down. It never blocks work. */
export function OfflineStrip({ queued, onReconnect }: { queued: number; onReconnect: () => void }) {
  const t = NET.offline;
  return (
    <div role="status" className="flex flex-shrink-0 items-center gap-2.5 border-b px-4 py-2 text-[13px] font-medium lg:px-6" style={{ backgroundColor: t.bg, color: t.ink, borderColor: TONE.warning.line }}>
      <WifiOff size={15} className="flex-none" aria-hidden="true" />
      <span className="min-w-0">Offline — working locally on the hotel server. {queued
        ? <><b style={NUM}>{queued}</b> {queued === 1 ? "change" : "changes"} queued for cloud backup.</>
        : "Nothing is waiting for cloud backup yet."}</span>
      <button onClick={onReconnect} className="ml-auto flex-none rounded-[10px] border bg-white px-3 py-1 text-[12px] font-semibold" style={{ color: t.ink, borderColor: TONE.warning.line }}>
        <CloudUpload size={13} className="mr-1 inline" aria-hidden="true" />Reconnect
      </button>
    </div>
  );
}

/** The red strip for a hotel server nobody can reach: the one state where work stops. */
export function ServerDownStrip() {
  const t = NET.lanError;
  return (
    <div role="alert" className="flex flex-shrink-0 items-center gap-2.5 border-b px-4 py-2 text-[13px] font-semibold lg:px-6" style={{ backgroundColor: t.bg, color: t.ink, borderColor: TONE.danger.line }}>
      <ServerCrash size={15} className="flex-none" aria-hidden="true" />Local server unreachable. Call IT now; changes can't be saved until it is back.
    </div>
  );
}

/** Shown over every screen when this browser has stopped keeping the hotel's records (saved.ts). */
export function SaveProblemStrip() {
  const problem = useSyncExternalStore(onSaveProblem, saveProblem);
  if (!problem) return null;
  const t = NET.lanError;
  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-[70] flex items-center gap-2.5 border-b px-4 py-2 text-[13px] font-semibold lg:px-6" style={{ backgroundColor: t.bg, color: t.ink, borderColor: TONE.danger.line }}>
      <ServerCrash size={15} className="flex-none" aria-hidden="true" />
      <span className="min-w-0">{problem === "other-tab" ? "This hotel is open in another tab, so nothing you do here is kept. Work in the other tab, or reload to carry on here." : "This browser has no room left to keep the hotel's records. Changes will be lost when the page is closed."}</span>
      {problem === "other-tab" && <button onClick={() => window.location.reload()} className="ml-auto flex-none rounded-[10px] border bg-white px-3 py-1 text-[12px] font-semibold" style={{ color: t.ink, borderColor: TONE.danger.line }}>Reload</button>}
    </div>
  );
}

/** Urgent alerts that stay on every screen until someone deals with them (guide v2.1, 6). */
export function UrgentBanner({ items, onOpen }: { items: { id: string; text: string }[]; onOpen?: () => void }) {
  if (!items.length) return null;
  const [first, ...rest] = items;
  return (
    <div role="alert" className="flex flex-shrink-0 items-center gap-2.5 px-4 py-2 text-[13px] font-semibold text-white lg:px-6" style={{ backgroundColor: DANGER.solid }}>
      <Siren size={15} className="flex-none" aria-hidden="true" />
      <span className="min-w-0 truncate">Urgent: {first.text}{rest.length ? ` and ${rest.length} more` : ""}</span>
      {onOpen && <button onClick={onOpen} className="ml-auto flex-none rounded-[10px] bg-white px-3 py-1 text-[12px] font-semibold" style={{ color: DANGER.hover }}>Open Locks & Doors</button>}
    </div>
  );
}

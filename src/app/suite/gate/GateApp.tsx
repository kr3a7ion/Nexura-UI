// What a gate officer signs in to: the gate, their own shifts, the handover and the store. There is no hotel menu, search or bell, so a guest's name,
// room or bill can't be reached from here (mock/posts.ts, gateOnly). It is drawn for a tablet and also fits a phone.
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CarFront, Clock, LogOut, Package, type LucideIcon } from "lucide-react";
import { Mark } from "../../brand/Brand";
import { PROPERTY_PROFILE, display, sans, type Toast } from "../../constants";
import { accountOf } from "../../mock/accounts";
import { businessDay } from "../../mock/day";
import { checkGate } from "../../mock/gate";
import { now } from "../../mock/maintenance";
import { canStandAt } from "../../mock/posts";
import { checkPlaces } from "../../mock/securityRoster";
import { waitingFor } from "../../mock/teamHandover";
import { setCurrentUser } from "../../mock/notify";
import { CHIP, BRAND_COLOR, GRADIENT, INK, SURFACE, TONE } from "../../tokens";
import { ToastC } from "../../UIKit";
import { NUM } from "../glass";
import { dayShort } from "../stayPass";
import { GatePage } from "./GatePage";
import { AskStore, GateHandOver, MyShifts } from "./GateTeam";
import { hhmm, useGateLive } from "./parts";

type Tab = "cars" | "shifts" | "hand" | "store";
const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [{ id: "cars", label: "Cars", icon: CarFront }, { id: "shifts", label: "My shifts", icon: Clock }, { id: "hand", label: "Hand over", icon: ArrowRight }, { id: "store", label: "Ask the store", icon: Package }];
let toastId = 0;
export function GateApp({ staffName, onLogout }: { staffName: string; onLogout: () => void }) {
  const [toasts, setToasts] = useState<Toast[]>([]), [, tick] = useState(0), [tab, setTab] = useState<Tab>("cars");
  useGateLive();
  const waiting = waitingFor("access-security", staffName, "Main gate"), page = { add: (t: Omit<Toast, "id">) => add(t), staffName, go: setTab };
  const add = useCallback((t: Omit<Toast, "id">) => { const id = `gate-${++toastId}`; setToasts(p => [...p, { ...t, id }]); setTimeout(() => setToasts(p => p.filter(x => x.id !== id)), 4000); }, []);
  useEffect(() => setCurrentUser(staffName, "SEC"), [staffName]);
  useEffect(() => { const run = () => { checkGate(); checkPlaces(); if (accountOf(staffName)?.closed) onLogout(); tick(n => n + 1); }; run(); const t = setInterval(run, 60000); return () => clearInterval(t); }, []);
  return <div className="flex h-screen flex-col overflow-hidden" style={{ fontFamily: sans, backgroundColor: SURFACE.canvas, WebkitFontSmoothing: "antialiased" }}>
    <header className="flex flex-none flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 md:px-6" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}>
      <Mark size={30} /><h1 className="m-0 text-[19px] font-bold" style={{ fontFamily: display }}>Main gate</h1><span className="hidden text-[13px] sm:inline" style={{ color: INK.onDarkSoft }}>{PROPERTY_PROFILE.name}</span>
      <span className="ml-auto text-[14px] font-semibold" style={NUM}>{dayShort(businessDay())}, {hhmm(now())}</span><span className="hidden text-[13px] md:inline" style={{ color: INK.onDarkSoft }}>{staffName}, gate officer</span>
      <button type="button" onClick={onLogout} aria-label="Sign out" title="Sign out" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-[var(--bg-sidebar-hover)]"><LogOut size={18} /></button>
    </header>
    <nav aria-label="Gate pages" className="flex flex-none gap-2 overflow-x-auto border-b bg-white px-4 py-2.5 md:px-6" style={{ borderColor: SURFACE.line }}>{TABS.filter(t => t.id !== "hand" || canStandAt(staffName, "Main gate")).map(t => <button key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)} className="inline-flex h-11 flex-none items-center gap-2 rounded-xl border px-4 text-[14px] font-semibold"
      style={tab === t.id ? { ...CHIP.on, borderColor: BRAND_COLOR.solid } : { ...CHIP.off, color: INK.primary }}><t.icon size={17} />{t.label}{t.id === "hand" && waiting && <span className="rounded-full px-2 py-0.5 text-[12px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>Accept</span>}</button>)}</nav>
    <main data-suite-content className="flex-1 overflow-y-auto p-4 md:p-6"><div className="mx-auto max-w-[1400px]">{tab === "shifts" ? <MyShifts {...page} /> : tab === "hand" ? <GateHandOver {...page} /> : tab === "store" ? <AskStore {...page} /> : <GatePage add={add} staffName={staffName} role="SEC" />}</div></main>
    <ToastC toasts={toasts} dismiss={id => setToasts(p => p.filter(x => x.id !== id))} />
  </div>;
}

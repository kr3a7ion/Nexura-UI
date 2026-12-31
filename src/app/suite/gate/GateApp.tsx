// What a gate officer signs in to: the gate and nothing around it. There is no menu, search or bell, so a guest's name,
// room or bill can't be reached from here (mock/posts.ts, gateOnly). It is drawn for a tablet and also fits a phone.
import { useCallback, useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { Mark } from "../../brand/Brand";
import { PROPERTY_PROFILE, display, sans, type Toast } from "../../constants";
import { accountOf } from "../../mock/accounts";
import { businessDay } from "../../mock/day";
import { checkGate } from "../../mock/gate";
import { now } from "../../mock/maintenance";
import { setCurrentUser } from "../../mock/notify";
import { GRADIENT, INK, SURFACE } from "../../tokens";
import { ToastC } from "../../UIKit";
import { NUM } from "../glass";
import { dayShort } from "../stayPass";
import { GatePage } from "./GatePage";
import { hhmm } from "./parts";

let toastId = 0;
export function GateApp({ staffName, onLogout }: { staffName: string; onLogout: () => void }) {
  const [toasts, setToasts] = useState<Toast[]>([]), [, tick] = useState(0);
  const add = useCallback((t: Omit<Toast, "id">) => { const id = `gate-${++toastId}`; setToasts(p => [...p, { ...t, id }]); setTimeout(() => setToasts(p => p.filter(x => x.id !== id)), 4000); }, []);
  useEffect(() => setCurrentUser(staffName, "SEC"), [staffName]);
  useEffect(() => { const run = () => { checkGate(); if (accountOf(staffName)?.closed) onLogout(); tick(n => n + 1); }; run(); const t = setInterval(run, 60000); return () => clearInterval(t); }, []);
  return <div className="flex h-screen flex-col overflow-hidden" style={{ fontFamily: sans, backgroundColor: SURFACE.canvas, WebkitFontSmoothing: "antialiased" }}>
    <header className="flex flex-none flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 md:px-6" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}>
      <Mark size={30} /><h1 className="m-0 text-[19px] font-bold" style={{ fontFamily: display }}>Main gate</h1><span className="hidden text-[13px] sm:inline" style={{ color: INK.onDarkSoft }}>{PROPERTY_PROFILE.name}</span>
      <span className="ml-auto text-[14px] font-semibold" style={NUM}>{dayShort(businessDay())}, {hhmm(now())}</span><span className="hidden text-[13px] md:inline" style={{ color: INK.onDarkSoft }}>{staffName}, gate officer</span>
      <button type="button" onClick={onLogout} aria-label="Sign out" title="Sign out" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-[var(--bg-sidebar-hover)]"><LogOut size={18} /></button>
    </header>
    <main data-suite-content className="flex-1 overflow-y-auto p-4 md:p-6"><div className="mx-auto max-w-[1400px]"><GatePage add={add} staffName={staffName} role="SEC" /></div></main>
    <ToastC toasts={toasts} dismiss={id => setToasts(p => p.filter(x => x.id !== id))} />
  </div>;
}

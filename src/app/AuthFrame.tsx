import { type ReactNode, useEffect, useState } from "react";
import { BORDER, BG, TEXT, MUTED, TEAL, WARNING, sans, display } from "./constants";
import { BRAND, BrandMark } from "./brand/Brand";
import type { LoginKind } from "./mock/staffLogin";

const VERSION = "0.0.1";

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);
  return online;
}

/** The window every screen before the suite sits in: a top bar, a work area and a status bar. */
export function AuthChrome({ kind, label, children, status }: { kind: LoginKind; label?: string; children: ReactNode; status?: ReactNode }) {
  const online = useOnline();
  return (
    <div className="flex h-screen flex-col" style={{ fontFamily: sans, backgroundColor: BG }}>
      <header className="flex h-12 shrink-0 items-center justify-between border-b bg-white px-5" style={{ borderColor: BORDER }}>
        <div className="flex items-center gap-2.5">
          <BrandMark size={24} />
          <span className="text-[15px] font-bold" style={{ color: TEXT, fontFamily: display }}>{BRAND.name}</span>
          <span className="text-[13px]" style={{ color: MUTED }}>{BRAND.product}</span>
        </div>
        <span className="text-[13px] font-medium" style={{ color: MUTED }}>{label ?? (kind === "staff" ? "Hotel terminal" : "Owner sign-in")}</span>
      </header>
      <main className="flex min-h-0 flex-1 overflow-auto">{children}</main>
      <footer className="flex h-8 shrink-0 items-center justify-between border-t bg-white px-5 text-[12px]" style={{ borderColor: BORDER, color: MUTED }}>
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: online ? TEAL : WARNING }} />
          {online ? "Internet connected" : "No internet. The hotel keeps working; the cloud copy updates later."}
        </span>
        <span className="flex items-center gap-4">{status}<span>{BRAND.name} {VERSION}</span></span>
      </footer>
    </div>
  );
}

/** A single centred form panel inside the window. */
export function AuthFrame({ kind, title, sub, children, status }: { kind: LoginKind; title: string; sub: string; children: ReactNode; status?: ReactNode }) {
  return (
    <AuthChrome kind={kind} status={status}>
      <div className="m-auto w-full max-w-[400px] px-4 py-10">
        <section className="rounded-2xl border bg-white p-7" style={{ borderColor: BORDER }}>
          <h1 className="text-[22px] font-semibold leading-tight" style={{ color: TEXT, fontFamily: display }}>{title}</h1>
          <p className="mt-1 text-sm leading-relaxed" style={{ color: MUTED }}>{sub}</p>
          <div className="mt-6">{children}</div>
        </section>
      </div>
    </AuthChrome>
  );
}

// What a guest sees at the Guest Portal's address without a working link: no link, a link that was replaced, or a stay
// that has ended. Nothing here leads to the staff sign-in (gap 27). A working link opens GuestPortal.tsx.
import { Phone } from "lucide-react";
import { display, sans } from "./constants";
import { hotelDetails } from "./mock/settings";
import { CARD_SHADOW, INK, MAIN_FILL, SURFACE } from "./tokens";

export function GuestPortalClosed({ ended = false }: { ended?: boolean }) {
  const { name, phone } = hotelDetails();
  return <main className="flex min-h-screen items-center justify-center p-5" style={{ backgroundColor: SURFACE.canvas, fontFamily: sans }}>
    <section className="w-full max-w-md rounded-2xl border bg-white p-8 text-center" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
      <h1 className="m-0 text-[22px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{name}</h1>
      <p className="m-0 mt-3 text-[15px] leading-relaxed" style={{ color: INK.secondary }}>{ended ? "This link has ended. It stops working at check-out, or when the front desk gives you a new one. For anything you need, please call or visit the front desk." : "Open the guest link the front desk gave you. For anything you need during your stay, please call or visit the front desk."}</p>
      {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl px-6 text-[15px] font-semibold text-white no-underline" style={MAIN_FILL}><Phone size={18} aria-hidden="true" />Call {phone}</a>}
    </section>
  </main>;
}

// What a guest sees at the Guest Portal's address. The portal is closed until it runs on the hotel's own records: it
// used to tell guests their requests were sent when nobody received them. GuestPortal.tsx holds the screens to rebuild
// from. When it opens, each stay gets its own private link that ends at check-out, and nothing here leads to the staff
// sign-in.
import { Phone } from "lucide-react";
import { display, sans } from "./constants";
import { hotelDetails } from "./mock/settings";
import { CARD_SHADOW, INK, MAIN_FILL, SURFACE } from "./tokens";

export function GuestPortalClosed() {
  const { name, phone } = hotelDetails();
  return <main className="flex min-h-screen items-center justify-center p-5" style={{ backgroundColor: SURFACE.canvas, fontFamily: sans }}>
    <section className="w-full max-w-md rounded-2xl border bg-white p-8 text-center" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
      <h1 className="m-0 text-[22px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{name}</h1>
      <p className="m-0 mt-3 text-[15px] leading-relaxed" style={{ color: INK.secondary }}>Online guest services are not open yet. For anything you need during your stay, please call or visit the front desk.</p>
      {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl px-6 text-[15px] font-semibold text-white no-underline" style={MAIN_FILL}><Phone size={18} aria-hidden="true" />Call {phone}</a>}
    </section>
  </main>;
}

// The desk gives a guest their private Guest Portal link (mock/guestLinks.ts): pick the guest, make the link, copy it or
// read it out. Making a new one ends the old one, for a link that went to the wrong person.
import { useState } from "react";
import { Copy, Link2 } from "lucide-react";
import type { Toast } from "../constants";
import { STAYS } from "../mock/frontOffice";
import { guestLinkPath, issueGuestLink, linkOf } from "../mock/guestLinks";
import { INK, SURFACE } from "../tokens";
import { Dialog, Field, controlClass, controlStyle } from "../ui";
import { MainButton, PlainButton } from "./kit";

export function GuestLinkDialog({ add, staffName, role, onClose }: { add: (t: Omit<Toast, "id">) => void; staffName: string; role: string; onClose: () => void }) {
  const [stayId, setStayId] = useState(STAYS[0]?.id ?? "");
  const [, redraw] = useState(0);
  const link = stayId ? linkOf(stayId) : undefined;
  const url = link ? `${window.location.origin}${window.location.pathname}${guestLinkPath(link.token)}` : "";
  const make = () => {
    const r = issueGuestLink({ name: staffName, role }, stayId);
    if (typeof r === "string") { add({ type: "error", title: r }); return; }
    add({ type: "success", title: link ? "New link made. The old one no longer works" : "Guest link made" });
    redraw(n => n + 1);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); add({ type: "success", title: "Link copied" }); }
    catch { add({ type: "info", title: "Copy didn't work here", body: "Select the link and copy it by hand." }); }
  };
  return (
    <Dialog title="Guest portal link" sub="Each guest gets their own link. It opens only their stay and stops working at check-out." onClose={onClose}
      footer={<><PlainButton onClick={onClose}>Close</PlainButton><MainButton onClick={make} disabled={!stayId}><Link2 size={16} aria-hidden="true" />{link ? "Make a new link" : "Make link"}</MainButton></>}>
      {STAYS.length === 0 ? <p className="m-0 text-[14px]" style={{ color: INK.secondary }}>No guests are in the hotel.</p> : <>
        <Field label="Guest" htmlFor="gl-stay">
          <select id="gl-stay" value={stayId} onChange={e => setStayId(e.target.value)} className={`${controlClass} h-11`} style={controlStyle()}>
            {STAYS.map(s => <option key={s.id} value={s.id}>Room {s.room}, {s.guest}</option>)}
          </select>
        </Field>
        {link ? (
          <div className="mt-4 rounded-xl border p-3" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.subtle }}>
            <p className="m-0 break-all text-[13px] font-semibold" style={{ color: INK.primary }}>{url}</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px]" style={{ color: INK.caption }}>Made by {link.by}. Making a new one ends this one.</span>
              <PlainButton onClick={copy}><Copy size={14} aria-hidden="true" />Copy</PlainButton>
            </div>
          </div>
        ) : <p className="m-0 mt-4 text-[14px]" style={{ color: INK.secondary }}>This guest has no link yet.</p>}
      </>}
    </Dialog>
  );
}

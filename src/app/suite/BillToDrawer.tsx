// Who the bill is made out to: the guest, or a company that needs its own name and tax number on the invoice.
import { useState } from "react";
import { Field, controlClass, controlStyle } from "../ui";
import { Drawer, MainButton, PlainButton } from "./layouts";
import { setBookingDetails, type BookingDetails } from "../mock/frontOffice";

export function BillToDrawer({ booking, guest, details, onClose, onSaved }: { booking: string; guest: string; details?: BookingDetails; onClose: () => void; onSaved: (billTo: string) => void }) {
  const [f, setF] = useState({ company: details?.company ?? "", companyAddress: details?.companyAddress ?? "", companyTin: details?.companyTin ?? "" });
  const input = (k: keyof typeof f, label: string, hint?: string) => (
    <Field label={label} htmlFor={`bt-${k}`} hint={hint}><input id={`bt-${k}`} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} className={controlClass} style={controlStyle()} /></Field>
  );
  const save = () => {
    const company = f.company.trim();
    setBookingDetails(booking, company ? { company, companyAddress: f.companyAddress.trim(), companyTin: f.companyTin.trim() } : { company: "", companyAddress: "", companyTin: "" });
    onSaved(company || guest); onClose();
  };
  return (
    <Drawer eyebrow={`${booking} · ${guest}`} title="Bill to a company" onClose={onClose}
      footer={<><MainButton full onClick={save}>Save</MainButton><PlainButton onClick={onClose}>Cancel</PlainButton></>}>
      <div className="space-y-4">
        {input("company", "Company name", `Leave this empty to make the bill out to ${guest}.`)}
        {input("companyAddress", "Company address")}
        {input("companyTin", "Company tax number (TIN)")}
      </div>
    </Drawer>
  );
}

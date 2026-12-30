// Ways to reach a guest that work today: each opens the person's own phone, WhatsApp or mail app. Only what is on record
// is offered, and nothing claims a message was sent.
import { Mail, MessageSquare, Phone } from "lucide-react";
import { INK, SURFACE } from "../tokens";

/** 0803… and +234 803… as 234803…, the form WhatsApp needs. */
export const whatsappNumber = (phone: string) => phone.replace(/\D/g, "").replace(/^0(?=\d{10}$)/, "234");

const link = "inline-flex h-10 items-center gap-1.5 rounded-[10px] border bg-white px-3.5 text-[13px] font-semibold no-underline hover:bg-slate-50";
export function ContactLinks({ phone, email }: { phone?: string; email?: string }) {
  const style = { borderColor: SURFACE.line, color: INK.primary };
  if (!phone && !email) return <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>No phone number or email is saved for this guest.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {phone && <a className={link} style={style} href={`tel:${phone.replace(/[^\d+]/g, "")}`}><Phone size={15} />Call</a>}
      {phone && <a className={link} style={style} href={`https://wa.me/${whatsappNumber(phone)}`} target="_blank" rel="noreferrer"><MessageSquare size={15} />WhatsApp</a>}
      {email && <a className={link} style={style} href={`mailto:${email}`}><Mail size={15} />Email</a>}
    </div>
  );
}

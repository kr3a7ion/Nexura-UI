// The registration card as a guest reads it before signing: on the tablet, or on the desk's screen beside a signature pad.
import type { ReactNode } from "react";
import { BedDouble, Check } from "lucide-react";
import { display, fmtDate } from "../../constants";
import type { SignCard } from "../../mock/signLink";
import { GRADIENT, INK, ON_DARK, STATUS, SURFACE } from "../../tokens";
import { NUM } from "../glass";
import { dayShort } from "../stayPass";

const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const Line = ({ label, children, large = false }: { label: string; children: ReactNode; large?: boolean }) =>
  <div className="min-w-0"><div className="text-[13px] leading-5" style={{ color: INK.secondary }}>{label}</div><div className={`break-words font-semibold ${large ? "text-[22px] leading-8" : "text-[17px] leading-6"}`} style={NUM}>{children}</div></div>;
const End = ({ word, day, right = false }: { word: string; day: Date; right?: boolean }) =>
  <div className={right ? "text-right" : ""}><div className="text-[13px] leading-[18px]" style={{ color: INK.onDarkSoft }}>{word}</div><div className="whitespace-nowrap text-[19px] font-extrabold leading-7 sm:text-[23px]" style={{ fontFamily: display, ...NUM }}>{dayShort(day)}</div></div>;
const Dash = () => <i aria-hidden="true" className="min-w-0 flex-1" style={{ borderTop: `2px dashed ${ON_DARK.mark}` }} />;

export function CardFace({ card }: { card: SignCard }) {
  return <section aria-label="Registration card" data-as-written className="overflow-hidden rounded-[20px] border bg-white" style={{ borderColor: SURFACE.lineStrong, color: INK.primary }}>
    <div className="flex flex-wrap items-center gap-x-7 gap-y-3 px-[26px] py-5" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}>
      <div><div className="text-[13px] leading-[18px]" style={{ color: INK.onDarkSoft }}>Room</div><div className="text-[54px] font-extrabold leading-[58px]" style={{ fontFamily: display, ...NUM }}>{card.room}</div>
        <div className="text-[13px] leading-[18px]" style={{ color: INK.onDarkSoft }}>{card.type}{card.floor !== undefined && `, floor ${card.floor}`}</div></div>
      <div className="flex min-w-[270px] flex-1 items-center gap-3"><End word="Arrives" day={card.from} />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1"><span className="whitespace-nowrap text-[13px] font-semibold">{many(card.nights, "night")}</span>
          <div className="flex w-full items-center gap-1.5"><Dash /><BedDouble size={18} aria-hidden="true" className="flex-none" style={{ color: ON_DARK.mark }} /><Dash /></div></div>
        <End word="Leaves" day={card.to} right /></div>
    </div>
    <div className="px-[26px] pb-6 pt-[22px]">
      <div className="grid grid-cols-2 gap-x-6 gap-y-4"><Line label="Guest">{card.guest}</Line><Line label="ID">{card.idType} {card.idNumber}</Line><Line label="Phone">{card.phone || "Not given"}</Line>
        <Line label="Guests">{many(card.adults, "adult")}{card.children > 0 && `, ${many(card.children, "child", "children")}`}</Line></div>
      <div className="mt-[18px] grid grid-cols-2 gap-x-6 border-t pt-4" style={{ borderColor: SURFACE.line }}><Line label="A night, before VAT">{naira(card.nightly)}</Line><Line label="Whole stay, with VAT" large>{naira(card.total)}</Line></div>
    </div>
  </section>;
}

export const Agree = ({ terms, wide = false }: { terms: string[]; wide?: boolean }) =>
  <ul data-as-written className={`m-0 grid list-none gap-x-5 p-0 ${wide ? "sm:grid-cols-2" : ""}`}>{terms.map(t => <li key={t} className="flex gap-2.5 py-[5px] text-[15px] leading-[22px]" style={{ color: INK.primary }}><Check size={20} aria-hidden="true" className="mt-px flex-none" style={{ color: STATUS.ready.ink }} />{t}</li>)}</ul>;
/** "Aisha Mohammed, 24 Jun 2026, 15:38". */
export const signedLine = (guest: string, at: Date) => `${guest}, ${fmtDate(at)}, ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;

/** The bar at the top of a page turned to the guest. */
export const GuestBar = ({ hotel, children }: { hotel: string; children?: ReactNode }) =>
  <header className="flex min-h-[72px] flex-none items-center justify-between gap-4 border-b bg-white px-5 sm:px-9" style={{ borderColor: SURFACE.line }}><span className="text-[20px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{hotel}</span>{children}</header>;
export const GuestHeading = ({ children, large = false }: { children: ReactNode; large?: boolean }) =>
  <h2 className={`m-0 font-bold ${large ? "text-[26px] leading-9" : "text-[20px] leading-7"}`} style={{ color: INK.primary, fontFamily: display }}>{children}</h2>;

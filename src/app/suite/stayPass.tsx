// The stay pass: a stay drawn like a boarding pass, with a large room number and one line from arrival to departure.
// The finished check-in and check-out show it as a card with a tear-off part; every paper prints the same line.
import type { ReactNode } from "react";
import { BedDouble } from "lucide-react";
import { display, fmtDate } from "../constants";
import { ACCENT_LINE, CARD_SHADOW, BRAND_COLOR, GRADIENT, INK, PAPER, SURFACE } from "../tokens";
import { NUM } from "./glass";
import type { StayLeg } from "../mock/papers";

/** "Wed 24 Jun". */
export const dayShort = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
const nightsWord = (n: number) => `${n} night${n === 1 ? "" : "s"}`;

/** Arrival, the nights between, departure. `print` is black on white; `small` fits a phone, a side column or a till roll. */
export function StayLine({ leg, small = false, print = false }: { leg: StayLeg; small?: boolean; print?: boolean }) {
  const soft = print ? PAPER.ink : INK.secondary, dot = print ? PAPER.ink : BRAND_COLOR.solid, dash = { borderTop: `2px dashed ${print ? PAPER.soft : ACCENT_LINE}` };
  const end = (e: StayLeg["from"], right = false) => <div className={`flex-none ${right ? "text-right" : ""}`}>
    <div className="text-[12px] leading-4" style={{ color: soft }}>{e.word}</div>
    <div className={`whitespace-nowrap font-bold ${small ? "text-[17px] leading-6" : print ? "text-[18px] leading-7" : "text-[24px] leading-8"}`} style={{ fontFamily: display, ...NUM }}>{small ? fmtDate(e.day).slice(0, -5) : dayShort(e.day)}</div>
    <div className="text-[12px] leading-4" style={{ color: soft, ...NUM }}>{e.note}</div>
  </div>;
  return <div className={`flex items-center ${small ? "gap-2.5" : "gap-4"}`} style={{ color: print ? PAPER.ink : INK.primary }}>
    {end(leg.from)}
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 pb-4">
      <span className="whitespace-nowrap text-[12px] font-semibold leading-4" style={{ color: soft }}>{nightsWord(leg.nights)}</span>
      <div className="flex w-full items-center" aria-hidden="true">
        <i className="h-2 w-2 flex-none rounded-full" style={{ border: `2px solid ${dot}` }} /><i className="min-w-0 flex-1" style={dash} />
        <BedDouble size={small ? 15 : 18} strokeWidth={1.75} className="mx-1.5 flex-none" style={{ color: dot }} />
        <i className="min-w-0 flex-1" style={dash} /><i className="h-2 w-2 flex-none rounded-full" style={{ border: `4px solid ${dot}` }} />
      </div>
    </div>
    {end(leg.to, true)}
  </div>;
}

export const Fact = ({ label, children }: { label: string; children: ReactNode }) =>
  <div className="min-w-0"><div className="text-[12px] leading-4" style={{ color: INK.caption }}>{label}</div><div className="mt-0.5 break-words text-[14px] font-semibold leading-5" style={NUM}>{children}</div></div>;

/** The pass on screen. `stub` is the tear-off part: beside the pass on a desk screen, under it on a phone. */
export function StayPass({ hotel, strip, leg, facts, stub }: { hotel: string; strip: string; leg: StayLeg; facts: [string, ReactNode][]; stub: ReactNode }) {
  const where = <>{leg.type}{leg.floor !== undefined && `, floor ${leg.floor}`}</>;
  const notch = { backgroundColor: SURFACE.canvas, border: `1px solid ${SURFACE.line}` };
  return <section aria-label={`${strip}, room ${leg.room}`} className="relative overflow-hidden rounded-[20px] border bg-white xl:flex" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW, color: INK.primary }}>
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 px-5 py-3.5 md:px-7" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}>
        <span className="text-[15px] font-semibold" style={{ fontFamily: display }}>{hotel}</span><span className="text-[12px] font-semibold" style={{ color: INK.onDarkSoft, ...NUM }}>{strip}</span>
      </div>
      <div className="flex flex-col gap-5 p-5 md:flex-row md:gap-8 md:px-7 md:py-6">
        <div className="flex flex-none items-end justify-between gap-4 md:block md:w-[170px]">
          <div><div className="text-[12px]" style={{ color: INK.caption }}>Room</div>
            <div className="text-[56px] font-extrabold leading-[60px] md:text-[76px] md:leading-[80px]" style={{ fontFamily: display, letterSpacing: "-0.03em", ...NUM }}>{leg.room}</div></div>
          <div className="pb-1 text-[14px] font-semibold md:pb-0">{where}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="hidden md:block"><StayLine leg={leg} /></div><div className="md:hidden"><StayLine leg={leg} small /></div>
          <div className="mt-3 grid grid-cols-2 gap-4 border-t pt-4 lg:grid-cols-4" style={{ borderColor: SURFACE.line }}>{facts.map(([k, v]) => <Fact key={k} label={k}>{v}</Fact>)}</div>
        </div>
      </div>
    </div>
    <div className="relative flex-none border-t-2 border-dashed px-5 py-5 xl:w-[300px] xl:border-l-2 xl:border-t-0 xl:px-6" style={{ borderColor: SURFACE.lineStrong, backgroundColor: SURFACE.subtle }}>
      {/* The two half circles where the pass tears: at the sides on a phone, top and bottom on a desk screen. */}
      <i aria-hidden="true" className="absolute -left-[11px] -top-[12px] h-[22px] w-[22px] rounded-full xl:-left-[12px] xl:-top-[11px]" style={notch} />
      <i aria-hidden="true" className="absolute -right-[11px] -top-[12px] h-[22px] w-[22px] rounded-full xl:-bottom-[11px] xl:-left-[12px] xl:right-auto xl:top-auto" style={notch} />
      {stub}
    </div>
  </section>;
}

/** The same pass standing up, beside the work: it fills in as the desk chooses the room and the guest gives details. */
export function StayCard({ strip, id, leg, facts, children }: { strip: string; id: string; leg: StayLeg; facts: [string, ReactNode][]; children: ReactNode }) {
  return <section aria-label={strip} className="overflow-hidden rounded-[20px] bg-white" style={{ boxShadow: CARD_SHADOW, border: `1px solid ${SURFACE.line}`, color: INK.primary }}>
    <div className="px-5 pb-4 pt-3.5" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}>
      <div className="flex justify-between gap-3 text-[12px]" style={{ color: INK.onDarkSoft }}><span>{strip}</span><span style={NUM}>{id}</span></div>
      <div className="mt-2 flex items-end justify-between gap-3"><div className={`font-extrabold leading-[54px] ${leg.room ? "text-[52px]" : "text-[22px]"}`} style={{ fontFamily: display, ...NUM }}>{leg.room || "No room yet"}</div>
        <div className="pb-1.5 text-right text-[13px] font-semibold">{leg.type}{leg.floor !== undefined && <span className="block text-[12px] font-normal" style={{ color: INK.onDarkSoft }}>Floor {leg.floor}</span>}</div></div>
    </div>
    <div className="px-5 py-5"><StayLine leg={leg} small /><div className="mt-4 grid grid-cols-2 gap-3.5">{facts.map(([k, v], i) => <div key={k} className={i === facts.length - 1 && i % 2 === 0 ? "col-span-2" : "min-w-0"}><Fact label={k}>{v}</Fact></div>)}</div></div>
    <div className="relative border-t-2 border-dashed px-5 py-4" style={{ borderColor: SURFACE.lineStrong }}>
      <i aria-hidden="true" className="absolute -left-[11px] -top-[11px] h-5 w-5 rounded-full" style={{ backgroundColor: SURFACE.canvas }} /><i aria-hidden="true" className="absolute -right-[11px] -top-[11px] h-5 w-5 rounded-full" style={{ backgroundColor: SURFACE.canvas }} />
      {children}
    </div>
  </section>;
}
export const SumRow = ({ label, children }: { label: string; children: ReactNode }) =>
  <div className="flex justify-between gap-3 py-1.5 text-[13px]"><span style={{ color: INK.secondary }}>{label}</span><span className="text-right font-semibold" style={NUM}>{children}</span></div>;
export const SumTotal = ({ label, children }: { label: string; children: ReactNode }) =>
  <div className="mt-1 flex items-center justify-between gap-3 border-t pt-2.5 text-[13px] font-semibold" style={{ borderColor: SURFACE.line }}><span>{label}</span><span className="text-[20px] font-extrabold leading-7" style={{ fontFamily: display, ...NUM }}>{children}</span></div>;

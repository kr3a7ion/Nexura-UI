// The payment receipt, drawn like a boarding pass (Gideon, 31 Dec 2026; Figma page "2 Printed papers", 08 and 09).
// The hotel picks one of four styles and writes its own header (mock/receiptLook.ts): the boarding pass with a solid header,
// the same pass outlined, a classic centred slip, and a short one. ReceiptSheet draws the right one.
// A till roll or a card terminal is black and white only. A4 and email carry the header colour the hotel chose.
import type { CSSProperties, ReactNode } from "react";
import { BedDouble } from "lucide-react";
import { display } from "../constants";
import { Logo } from "../brand/Brand";
import { ACCENT_LINE, GRADIENT, INK, PAPER, RECEIPT_COLOR, STATUS, SURFACE } from "../tokens";
import type { Paper, StayLeg } from "../mock/papers";
import type { ReceiptHead } from "../mock/receiptLook";
import { nairaInWords } from "../mock/words";
import { Barcode } from "./codes";
import { dayShort } from "./stayPass";

const naira = (n: number) => `${n < 0 ? "−" : ""}₦${Math.abs(n).toLocaleString("en-NG")}`;
const nights = (n: number) => `${n} night${n === 1 ? "" : "s"}`;
const BIG: CSSProperties = { fontFamily: display, fontWeight: 800, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" };
/** Browsers leave backgrounds off a print. The dark band and the white tear holes must stay. */
const KEEP: CSSProperties = { printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" };

/** The hotel's picture, or its initials in a circle. On a dark header it sits on white, so any picture shows. */
const HotelLogo = ({ logo, size, onDark, color, mono }: { logo: NonNullable<ReceiptHead["logo"]>; size: number; onDark?: boolean; color: string; mono?: boolean }) => logo.picture
  ? <img src={logo.picture} alt="" className="flex-none rounded-[6px] object-contain" style={{ height: size, maxWidth: size * 2, padding: onDark ? 2 : 0, backgroundColor: onDark ? SURFACE.card : undefined, filter: mono ? "grayscale(1)" : undefined }} />
  : <span aria-hidden="true" className="inline-flex flex-none items-center justify-center rounded-full font-extrabold leading-none" style={{ width: size, height: size, fontSize: size * 0.4, fontFamily: display, backgroundColor: onDark ? SURFACE.card : undefined, border: onDark ? undefined : `1.5px solid ${color}`, color }}>{logo.initials}</span>;
/** The name, with the logo before it and the hotel's own line under it. */
const Name = ({ head, size, className, onDark, color, mono }: { head: ReceiptHead; size: number; className: string; onDark?: boolean; color: string; mono?: boolean }) => <span className="flex min-w-0 items-center gap-2">
  {head.logo && <HotelLogo logo={head.logo} size={size} onDark={onDark} color={color} mono={mono} />}
  <span className="min-w-0 break-words"><span className={`block font-extrabold ${className}`} style={{ fontFamily: display }}>{head.name}</span>{head.under && <span className="block text-[11px] leading-[14px]">{head.under}</span>}</span></span>;
const notesOf = (doc: Paper, head: ReceiptHead) => (head.message ? [head.message] : doc.notes);

/** What both sizes show, taken from the paper once. A company's payment has no stay, so it has no room and no dates. */
const partsOf = (doc: Paper) => {
  const placed = ["From", "Booking", ...(doc.stay ? ["Room", "Stay"] : [])], fact = (k: string) => doc.facts.find(([key]) => key === k)?.[1];
  const [date, time] = doc.date.split(", ");
  return { leg: doc.stay, from: fact("From"), date, time, codeLabel: fact("Booking") ? "Booking" : "Bill", facts: doc.facts.filter(([k]) => !placed.includes(k)), sums: (doc.totals ?? []).slice(1) };
};

const Dashes = ({ color, icon }: { color: string; icon: number }) => <span className="flex w-full items-center" aria-hidden="true">
  <i className="flex-1" style={{ borderTop: `1.5px dashed ${color}` }} /><BedDouble size={icon} className="mx-1 flex-none" style={{ color }} /><i className="flex-1" style={{ borderTop: `1.5px dashed ${color}` }} /></span>;
const MadeWith = ({ color }: { color: string }) => <span className="flex items-center justify-center gap-1.5 text-[11px]" style={{ color }}>Made with <Logo size={14} color={color === PAPER.ink ? PAPER.ink : INK.primary} /></span>;

/** The hotel's thanks and contacts under a slip. The short one leaves the thanks out. */
const SlipEnd = ({ doc, head }: { doc: Paper; head: ReceiptHead }) => <footer className="mt-2 text-center">{head.style !== "short" && notesOf(doc, head).map(n => <div key={n} className="text-[13px] font-bold" style={{ fontFamily: display }}>{n}</div>)}{head.lines.flatMap(l => l.split(" · ")).map(l => <div key={l} className="text-[11px] leading-[15px]">{l}</div>)}<div className="mt-1.5"><MadeWith color={PAPER.ink} /></div></footer>;

const Hole = ({ side }: { side: "left" | "right" }) => <><i className="absolute -top-[9px] h-[18px] w-[18px] rounded-full bg-white" style={{ [side]: -10, border: `1.5px solid ${PAPER.ink}` }} /><i className="absolute -top-[8px] h-[16px] w-[2px] bg-white" style={{ [side]: -2 }} /></>;
const TillEnd = ({ end, right }: { end: StayLeg["from"]; right?: boolean }) => <div className={`flex-none ${right ? "text-right" : ""}`}>
  <div className="whitespace-nowrap text-[18px] leading-6 @[15rem]:text-[22px] @[15rem]:leading-7" style={BIG}>{dayShort(end.day).replace(/^\w+ /, "")}</div><div className="text-[11px]">{end.word} {dayShort(end.day).split(" ")[0]}</div></div>;

/** Its white is pure white: a till printer turns off-white into specks. 80 mm roll, or the 58 mm roll of a card terminal, where the details become one line each. */
function TillReceipt({ doc, head }: { doc: Paper; head: ReceiptHead }) {
  const { leg, from, date, time, codeLabel, facts, sums } = partsOf(doc);
  const solid = head.style === "pass", onHead = solid ? SURFACE.card : PAPER.ink, filled: CSSProperties = solid ? { backgroundColor: PAPER.ink, color: SURFACE.card } : {};
  const line = `1.5px solid ${PAPER.ink}`, pad = "px-2 @[15rem]:px-3.5";
  const boxes = [...(leg ? [["Room type", leg.type]] : []), ["Date", date], ...(time ? [["Time", time]] : [])];
  // A 58 mm roll has no width for a third box, so there the time joins the lines below.
  const details = [...(time ? [["Time", time, "@[15rem]:hidden"]] : []), ...facts, ["Receipt", doc.number]];
  // Clipped, because anything past the paper's edge makes the browser shrink the whole print to fit it.
  return <div className="overflow-x-clip px-px" style={{ ...KEEP, color: PAPER.ink }}>
    <div className="rounded-[14px]" style={{ border: line }}>
      <header className={`rounded-t-[12px] pb-2 pt-2.5 ${pad}`} style={solid ? filled : { borderBottom: line }}>
        <div className="flex items-center justify-between gap-2"><Name head={head} size={28} className="text-[14px] leading-5 @[15rem]:text-[15px]" onDark={solid} color={PAPER.ink} mono /><span className="text-[12px] font-bold" style={{ fontFamily: display }}>{doc.title}</span></div>
        {leg && <div className="mt-1.5 flex items-center gap-2"><TillEnd end={leg.from} /><div className="flex min-w-0 flex-1 flex-col items-center pb-2.5"><span className="whitespace-nowrap text-[11px] font-semibold">{nights(leg.nights)}</span><Dashes color={onHead} icon={15} /></div><TillEnd end={leg.to} right /></div>}
      </header>
      <div className={`pb-3 pt-2 ${pad}`}>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0"><div className="text-[11px]">{leg ? "Guest" : "From"}</div><div className="break-words text-[14px] font-bold leading-5 @[15rem]:text-[15px]">{from}</div></div>
          {leg && <div className="flex-none text-right"><div className="text-[11px]">Room</div>{leg.room ? <div className="text-[30px] leading-[34px]" style={BIG}>{leg.room}</div> : <div className="font-bold">At check-in</div>}</div>}
        </div>
        <div className="mt-2 flex rounded-[9px]" style={{ border: line }}>{boxes.map(([k, v], i) => <div key={k} className={`px-1.5 py-1 @[15rem]:px-2 ${i ? "flex-none" : "min-w-0 flex-1"} ${k === "Time" ? "hidden @[15rem]:block" : ""}`} style={i ? { borderLeft: line } : undefined}><div className="text-[11px] leading-[14px]">{k}</div><div className={`${i ? "whitespace-nowrap" : "break-words"} text-[11px] font-bold tabular-nums @[15rem]:text-[13px]`}>{v}</div></div>)}</div>
        <div className="mt-2.5 flex items-center justify-between gap-2"><span>Amount received</span><span className="rounded-[7px] px-2.5 text-[12px] font-extrabold leading-5" style={{ ...filled, border: line, fontFamily: display }}>Paid</span></div>
        <div className="text-[28px] leading-9 @[15rem]:text-[34px] @[15rem]:leading-10" style={BIG}>{naira(doc.amount ?? 0)}</div>
        {head.words && <div className="text-[11px]">{nairaInWords(doc.amount ?? 0)}</div>}
        <dl className="m-0 mt-2 grid gap-y-0.5 @[15rem]:grid-cols-2 @[15rem]:gap-x-2.5 @[15rem]:gap-y-1.5">{details.map(([k, v, only = "@[15rem]:block"]) => <div key={k} className={`flex min-w-0 justify-between gap-2 ${only}`}><dt className="flex-none text-[11px] leading-4 @[15rem]:leading-[14px]">{k}</dt><dd className="m-0 min-w-0 break-words text-right font-bold leading-4 tabular-nums @[15rem]:text-left @[15rem]:text-[13px]">{v}</dd></div>)}</dl>
      </div>
      <div className="relative" aria-hidden="true"><div className="mx-3" style={{ borderTop: `1.5px dashed ${PAPER.ink}` }} /><Hole side="left" /><Hole side="right" /></div>
      <div className={`pb-2.5 pt-3 ${pad}`}>
        {sums.length > 0 && <dl className="m-0 mb-2">{sums.map(t => <div key={t.label} className={`flex justify-between gap-2 ${t.strong ? "pt-1 text-[13px] font-extrabold @[15rem]:text-[15px]" : "py-0.5"}`} style={t.strong ? { fontFamily: display } : undefined}><dt>{t.label}</dt><dd className={`m-0 tabular-nums ${t.strong ? "" : "font-semibold"}`}>{naira(t.amount)}</dd></div>)}</dl>}
        {doc.code && <><Barcode text={doc.code} height={30} color={PAPER.ink} /><div className="mt-1 flex justify-between gap-2 text-[11px]"><span>{codeLabel}</span><span className="font-semibold tabular-nums">{doc.code}</span></div></>}
      </div>
    </div>
    <SlipEnd doc={doc} head={head} />
  </div>;
}

const STUB = "@[34rem]:w-[200px] @[34rem]:flex-none";
const Detail = ({ k, children }: { k: string; children: ReactNode }) => <div className="min-w-0"><dt className="text-[12px] leading-4" style={{ color: INK.secondary }}>{k}</dt><dd className="m-0 break-words font-bold tabular-nums">{children}</dd></div>;
const PageEnd = ({ day, note, soft, right }: { day: Date; note: string; soft: string; right?: boolean }) => <div className={`flex-none ${right ? "text-right" : ""}`}><div className="whitespace-nowrap text-[20px] leading-7 @[42rem]:text-[28px] @[42rem]:leading-8" style={BIG}>{dayShort(day)}</div><div className="text-[12px]" style={{ color: soft }}>{note}</div></div>;

/** A4 and email: the pass lying flat, with the tear-off part on the right. In a narrow window the parts stack. */
function PageReceipt({ doc, head }: { doc: Paper; head: ReceiptHead }) {
  const { leg, from, date, time, codeLabel, facts, sums } = partsOf(doc);
  const solid = head.style === "pass", night = solid && head.color === "night", color = RECEIPT_COLOR[head.color];
  // Grey reads on the dark blue only; on the other colours the small words are white too.
  const soft = night ? INK.onDarkSoft : solid ? INK.onDark : INK.secondary;
  const top: CSSProperties = night ? { backgroundImage: GRADIENT.guestCard, color: INK.onDark } : solid ? { backgroundColor: color, color: INK.onDark } : { color, borderBottom: `1.5px solid ${color}` };
  return <div style={{ ...KEEP, color: INK.primary }}>
    <div className="relative rounded-[20px]" style={{ border: `1px solid ${SURFACE.lineStrong}` }}>
      <div className="rounded-t-[19px] @[34rem]:flex" style={top}>
        <header className="min-w-0 flex-1 px-6 pb-4 pt-5">
          <div className="flex items-baseline justify-between gap-3"><Name head={head} size={36} className="text-[18px] leading-6" onDark={solid} color={color} /><span className="text-[14px] font-bold" style={{ color: soft, fontFamily: display }}>{doc.title}</span></div>
          {leg && <div className="mt-3 flex items-center gap-3"><PageEnd soft={soft} day={leg.from.day} note={leg.from.note} /><div className="flex min-w-0 flex-1 flex-col items-center gap-0.5 pb-4"><span className="whitespace-nowrap text-[12px] font-semibold">{nights(leg.nights)}</span><Dashes color={night ? ACCENT_LINE : solid ? INK.onDark : color} icon={18} /></div><PageEnd soft={soft} day={leg.to.day} note={`${leg.to.word === "Left" ? "Left" : "Leave"} ${leg.to.note.toLowerCase()}`} right /></div>}
        </header>
        {leg && <div className={`px-6 pb-4 @[34rem]:pt-5 ${STUB}`}><div className="text-[12px]" style={{ color: soft }}>Room</div>{leg.room ? <div className="text-[48px] leading-[52px]" style={BIG}>{leg.room}</div> : <div className="py-2 text-[18px] font-bold">Given at check-in</div>}<div style={{ color: soft }}>{leg.type}{leg.room && leg.floor !== undefined && `, floor ${leg.floor}`}</div></div>}
      </div>
      <div className="@[34rem]:flex">
        <div className="min-w-0 flex-1 px-6 py-5">
          <div className="flex items-center gap-2.5"><span className="text-[12px]" style={{ color: INK.secondary }}>Amount received</span><span className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold" style={{ backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }}>Paid</span></div>
          <div className="text-[42px] leading-[50px]" style={BIG}>{naira(doc.amount ?? 0)}</div>{head.words && <div className="text-[12px]" style={{ color: INK.secondary }}>{nairaInWords(doc.amount ?? 0)}</div>}
          <dl className="m-0 mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 @[42rem]:grid-cols-3" style={{ borderColor: SURFACE.line }}><Detail k={leg ? "Guest" : "From"}>{from}</Detail>{facts.map(([k, v]) => <Detail key={k} k={k}>{v}</Detail>)}</dl>
        </div>
        <div className={`border-t-2 border-dashed px-6 py-5 @[34rem]:border-t-0 ${STUB}`} style={{ borderColor: SURFACE.lineStrong }}>
          <dl className="m-0"><Detail k="Receipt">{doc.number}</Detail></dl><div className="text-[12px] tabular-nums" style={{ color: INK.secondary }}>{[date, time].filter(Boolean).join(", ")}</div>
          {sums.length > 0 && <dl className="m-0 mt-3">{sums.map(t => <div key={t.label} className={`flex justify-between gap-2 ${t.strong ? "mt-1 pt-1.5 text-[15px] font-extrabold" : "py-0.5"}`} style={t.strong ? { borderTop: `1.5px solid ${INK.primary}`, fontFamily: display } : undefined}><dt>{t.label}</dt><dd className={`m-0 tabular-nums ${t.strong ? "" : "font-semibold"}`}>{naira(t.amount)}</dd></div>)}</dl>}
          {doc.code && <div className="mt-3"><Barcode text={doc.code} /><div className="mt-1 flex justify-between gap-2 text-[12px]"><span style={{ color: INK.secondary }}>{codeLabel}</span><span className="font-semibold tabular-nums">{doc.code}</span></div></div>}
        </div>
      </div>
      {/* Where the guest's part tears off. */}
      <div className="absolute inset-y-0 right-[200px] hidden @[34rem]:block" aria-hidden="true"><i className="absolute inset-y-4 border-l-2 border-dashed" style={{ borderColor: SURFACE.lineStrong }} /><i className="absolute -left-[11px] -top-[12px] h-6 w-6 rounded-full bg-white" />
        <i className="absolute -bottom-[12px] -left-[11px] h-6 w-6 rounded-full bg-white" style={{ border: `1px solid ${SURFACE.lineStrong}` }} /><i className="absolute -bottom-[14px] -left-[13px] h-[13px] w-7 bg-white" /></div>
    </div>
    <footer className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div>{notesOf(doc, head).map(n => <div key={n} className="text-[14px] font-bold" style={{ fontFamily: display }}>{n}</div>)}{head.lines.map(l => <div key={l} className="text-[12px]" style={{ color: INK.secondary }}>{l}</div>)}</div><MadeWith color={INK.secondary} /></footer>
  </div>;
}

const CUT: CSSProperties = { borderTop: `1.5px dashed ${PAPER.ink}` };
const Line = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => <div className={`flex justify-between gap-3 ${strong ? "pt-1 text-[1.2em] font-extrabold" : "py-0.5"}`} style={strong ? { fontFamily: display } : undefined}><dt className="flex-none">{k}</dt><dd className={`m-0 min-w-0 break-words text-right tabular-nums ${strong ? "" : "font-semibold"}`}>{v}</dd></div>;

/** Centred, one line for each detail. The same slip on a till roll and, a little larger, on A4. */
function ClassicReceipt({ doc, head, color }: { doc: Paper; head: ReceiptHead; color: string }) {
  const { leg, codeLabel, sums } = partsOf(doc);
  return <div style={{ ...KEEP, color: PAPER.ink }}>
    <header className="flex flex-col items-center gap-1 text-center" style={{ color }}>{head.logo && <HotelLogo logo={head.logo} size={40} color={color} mono={color === PAPER.ink} />}
      <div className="text-[1.45em] font-extrabold leading-6" style={{ fontFamily: display }}>{head.name}</div>{head.under && <div>{head.under}</div>}<div className="text-black">Payment receipt</div></header>
    <div className="my-2" style={CUT} />
    <dl className="m-0"><Line k="Receipt" v={doc.number} /><Line k="Date" v={doc.date} />{doc.facts.map(([k, v]) => <Line key={k} k={k === "From" && leg ? "Guest" : k} v={v} />)}</dl>
    <div className="my-2" style={CUT} />
    <div className="text-center"><div>Amount received</div><div className="text-[2.2em] leading-tight" style={{ ...BIG, color }}>{naira(doc.amount ?? 0)}</div>{head.words && <div className="text-[11px]">{nairaInWords(doc.amount ?? 0)}</div>}</div>
    <div className="my-2" style={CUT} />
    {sums.length > 0 && <dl className="m-0 mb-2.5">{sums.map(t => <Line key={t.label} k={t.label} v={naira(t.amount)} strong={t.strong} />)}</dl>}
    {doc.code && <><Barcode text={doc.code} height={30} color={PAPER.ink} /><div className="mt-1 flex justify-between gap-2 text-[11px]"><span>{codeLabel}</span><span className="font-semibold tabular-nums">{doc.code}</span></div></>}
    <SlipEnd doc={doc} head={head} />
  </div>;
}

/** The least paper: who paid what, what for, how, what is left, and the number that finds the rest. */
function ShortReceipt({ doc, head, color }: { doc: Paper; head: ReceiptHead; color: string }) {
  const { leg, from, facts, sums } = partsOf(doc), left = sums.at(-1), fact = (key: string) => facts.find(([k]) => k === key)?.[1], paidBy = fact("Paid by"), what = fact("For");
  return <div style={{ ...KEEP, color: PAPER.ink }}>
    <header className="flex items-center justify-between gap-2" style={{ color }}><Name head={head} size={26} className="text-[1.2em] leading-5" color={color} mono={color === PAPER.ink} /><span className="font-bold" style={{ fontFamily: display }}>{doc.title}</span></header>
    <div className="my-1.5" style={CUT} />
    <div className="flex items-baseline justify-between gap-2"><span className="text-[1.9em] leading-tight" style={{ ...BIG, color }}>{naira(doc.amount ?? 0)}</span>{leg?.room && <span className="text-[1.2em] font-extrabold" style={{ fontFamily: display }}>Room {leg.room}</span>}</div>
    <dl className="m-0"><Line k={from ?? "Paid by"} v={[paidBy, doc.date].filter(Boolean).join(", ")} />{what && <Line k="For" v={what} />}{left && <Line k={left.label} v={naira(left.amount)} />}<Line k="Receipt" v={doc.number} /></dl>
    <div className="mt-1.5" style={CUT} /><SlipEnd doc={doc} head={head} />
  </div>;
}

/** A receipt in the hotel's chosen style. `narrow` is a till roll. */
export function ReceiptSheet({ doc, head, narrow }: { doc: Paper; head: ReceiptHead; narrow: boolean }) {
  const color = narrow ? PAPER.ink : RECEIPT_COLOR[head.color], Slip = head.style === "classic" ? ClassicReceipt : head.style === "short" ? ShortReceipt : undefined;
  return <article data-as-written className={`@container leading-snug text-black ${narrow ? "text-[12px]" : "text-[13px]"}`}>
    {Slip ? <div className={narrow ? "" : "mx-auto max-w-[400px] text-[14px]"}><Slip doc={doc} head={head} color={color} /></div>
      : narrow ? <TillReceipt doc={doc} head={head} /> : <PageReceipt doc={doc} head={head} />}
  </article>;
}

// Shows a paper (mock/papers.ts) and prints or emails it. Any screen calls openPaper("bill", bookingId); PaperHost, once
// in App, does the rest. There is no mail server yet, so Email opens the person's own mail app with the text written:
// nothing here says "sent".
import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Mail, Printer, Scissors } from "lucide-react";
import { PROPERTY_PROFILE, display } from "../constants";
import { BRAND_COLOR, INK, SURFACE, PAPER } from "../tokens";
import { Drawer, MainButton, PlainButton } from "./layouts";
import { hotelHeader, lastReceipt, paper, paperText, type Paper, type PaperKind } from "../mock/papers";
import { Barcode, QrCode } from "./codes";
import { receiptHead } from "../mock/receiptLook";
import { ReceiptSheet } from "./ReceiptPass";
import { SignatureMark } from "./Signature";
import { StayLine, dayShort } from "./stayPass";
import { printers, printsItself, type Printer as PrinterSetup, type PrintTrigger } from "../mock/hotelPrefs";

type Open = { kind: PaperKind; id: string };
/** The paper on screen and any waiting behind it. */
let current: Open[] = [];
const listeners = new Set<() => void>();
const show = (next: Open[]) => { current = next; listeners.forEach(f => f()); };
export const openPaper = (kind: PaperKind, id: string) => show([{ kind, id }]);
/** Several papers, one after another. */
export const openPapers = (list: Open[]) => { if (list.length) show(list); };

/** Papers sent to the printer or to the mail app since the page opened, so a finished check-in can tick them off. */
let handled: ReadonlySet<string> = new Set();
const handle = (o: Open, how: "print" | "email") => { handled = new Set(handled).add(`${how}/${o.kind}/${o.id}`); listeners.forEach(f => f()); };
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const usePapersDone = () => {
  const done = useSyncExternalStore(listen, () => handled);
  return (kind: PaperKind, id: string) => ({ printed: done.has(`print/${kind}/${id}`), emailed: done.has(`email/${kind}/${id}`) });
};

const TRIGGER_PAPER: Record<PrintTrigger, PaperKind> = {
  "Receipt on payment": "receipt", "Bill on check-out": "bill", "Registration card on check-in": "registration", "Kitchen ticket when an order is sent": "kitchen",
};
type Happened = readonly [PrintTrigger, string];
/** What a check-in prints: the registration card, and the receipt if money was taken. */
export const arrivalPapers = (booking: string, paid: boolean): Happened[] =>
  [["Registration card on check-in", booking], ...(paid ? [["Receipt on payment", booking] as const] : [])];
/** Brings up the papers Print settings says print by themselves, one after another. A browser can't send to a network
 *  printer unasked, so each comes up ready and one press prints it; the hotel server will send them straight through. */
export const papersFor = (...happened: Happened[]) => {
  const next = happened.flatMap(([t, id]) => {
    const kind = TRIGGER_PAPER[t], paperId = kind === "receipt" ? lastReceipt(id) : id;
    return printsItself(t) && paperId ? [{ kind, id: paperId }] : [];
  });
  if (next.length) show(next);
};

const PRINTER_FOR: Record<PaperKind, PrinterSetup["id"]> = { bill: "folio", confirmation: "folio", receipt: "receipt", registration: "regcard", kitchen: "kitchen", pass: "receipt" };
/** The printer Print settings gives this kind of paper: its size, copies and template. */
const setupFor = (kind: PaperKind) => printers().find(p => p.id === PRINTER_FOR[kind])!;

/** The paper as this printer lays it out: a receipt goes on a till roll or on A4, whichever Print settings names. */
const sized = (doc: Paper): Paper => doc.kind === "receipt" ? { ...doc, narrow: setupFor("receipt").paper.endsWith("roll") } : doc;

/** A roll is cut to the length of what is printed on it, so no blank paper feeds out after a short receipt. */
export const ROLLS: Record<string, { page: string; width: number; side: number }> = { "80mm roll": { page: "roll80", width: 80, side: 4 }, "58mm roll": { page: "roll58", width: 58, side: 5 } };
const ROLL_END = 4, MM = 96 / 25.4;
/** Prints what the page's PrintSheets holds. */
export const printPaper = () => {
  const copy = document.querySelector<HTMLElement>(".print-copy"), roll = ROLLS[copy?.dataset.paper ?? ""];
  if (!copy || !roll) return printWith("printing-paper");
  copy.style.cssText = `display:block;position:absolute;visibility:hidden;width:${roll.width - roll.side * 2}mm`;
  const tallest = Math.max(...[...copy.children].map(c => c.getBoundingClientRect().height));
  copy.style.cssText = "";
  const rule = document.createElement("style");
  // 2 mm to spare: a rounded-up line must not spill onto a second cut.
  rule.textContent = `@page ${roll.page} { size: ${roll.width}mm ${Math.ceil(tallest / MM) + ROLL_END * 2 + 2}mm; margin: ${ROLL_END}mm ${roll.side}mm; }`;
  document.head.append(rule);
  printWith("printing-paper");
  rule.remove();
};

/** Prints one part of the page: `className` on <body> tells styles/index.css which. */
export const printWith = (className: string) => {
  document.body.classList.add(className);
  window.print();
  document.body.classList.remove(className);
};

const naira = (n: number) => `${n < 0 ? "−" : ""}₦${Math.abs(n).toLocaleString("en-NG")}`;

const Row = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) =>
  <div className={`flex justify-between gap-4 ${strong ? "py-1.5 text-[1.15em] font-bold" : "py-0.5"}`}><dt className="flex-shrink-0">{k}</dt><dd className="m-0 min-w-0 break-words text-right font-semibold tabular-nums">{v}</dd></div>;
const Cell = ({ k, v }: { k: string; v: string }) => <div className="min-w-0"><div className="text-[11px] leading-4">{k}</div><div className="break-words font-semibold tabular-nums">{v}</div></div>;
const Heading = ({ children }: { children: string }) => <h2 className="m-0 mb-2 mt-5 text-[13px] font-bold" style={{ fontFamily: display }}>{children}</h2>;
const CodeBox = ({ code, className = "" }: { code: string; className?: string }) => <div className={className}><Barcode text={code} /><div className="mt-1 text-center text-[11px] tabular-nums">{code}</div></div>;
const DASH: CSSProperties = { borderTop: `1.5px dashed ${PAPER.ink}` };

/** One paper. It lays itself out by the width it is given, so the preview in a drawer, A4, A5 and a till roll all read well.
 *  `narrow` is the till roll's own layout: centred, one column, no table. */
export function PaperSheet({ doc }: { doc: Paper }) {
  if (doc.kind === "receipt") return <ReceiptSheet doc={doc} head={receiptHead()} narrow={!!doc.narrow} />;
  const template = setupFor(doc.kind).template, h = hotelHeader(), brand = template === "Branded" ? BRAND_COLOR.solid : PAPER.ink;
  // Minimal keeps the tax number, which an invoice must show.
  const letterhead = { name: h.name, lines: template === "Minimal" ? h.lines.filter(l => l.startsWith("TIN ")) : h.lines };
  return <article data-as-written className={`@container leading-snug text-black ${doc.narrow ? "text-[12px]" : "text-[13px]"}`}>
    {doc.narrow ? <RollSheet doc={doc} letterhead={letterhead} brand={brand} /> : <PageSheet doc={doc} letterhead={letterhead} brand={brand} monogram={template !== "Minimal"} />}
  </article>;
}
type Look = { doc: Paper; letterhead: { name: string; lines: string[] }; brand: string };

function RollSheet({ doc, letterhead, brand }: Look) {
  const leg = doc.kind === "pass" ? doc.stay : undefined;
  return <>
    <header className="text-center"><div className="text-[17px] font-extrabold" style={{ color: brand, fontFamily: display }}>{letterhead.name}</div>{letterhead.lines.map(l => <div key={l} className="text-[11px]">{l}</div>)}</header>
    <div className="my-3" style={DASH} />
    {doc.kind === "pass" ? <div className="rounded-lg py-1.5 text-center text-[15px] font-extrabold" style={{ border: `2px solid ${PAPER.ink}`, fontFamily: display }}>{doc.title}</div>
      : <div><div className="text-[15px] font-extrabold" style={{ fontFamily: display }}>{doc.title}</div><div className="tabular-nums">{doc.number}</div><div className="tabular-nums">{doc.date}</div></div>}
    {doc.to.length > 0 && <div className="mt-3">{doc.to.map((l, i) => <div key={l} className={i ? "" : "text-[16px] font-extrabold"}>{l}</div>)}</div>}
    {leg && <div className="mt-3"><StayLine leg={leg} small print /></div>}
    <div className="my-3" style={DASH} />
    <dl className="m-0">{doc.facts.map(([k, v]) => <Row key={k} k={k} v={v} />)}</dl>
    {doc.dishes && <ul className="m-0 mt-2 list-none p-0">{doc.dishes.map(d => <li key={d} className="py-2 text-[18px] font-bold" style={{ borderTop: `1px solid ${PAPER.line}` }}>{d}</li>)}</ul>}
    {doc.lines && <dl className="m-0 mt-3">{doc.lines.map((l, i) => <Row key={i} k={l.desc} v={naira(l.amount)} />)}</dl>}
    {doc.totals && <><div className="my-3" style={DASH} /><dl className="m-0">{doc.totals.map(t => <Row key={t.label} k={t.label} v={naira(t.amount)} strong={t.strong} />)}</dl></>}
    {doc.link && <><div className="my-3" style={DASH} /><div className="flex items-center gap-3"><QrCode text={doc.link} size={104} label="Opens the guest's own page" /><div><div className="font-bold">Scan for your stay</div><div className="mt-0.5 text-[11px]">See your bill, ask for towels or cleaning, or stay longer.</div></div></div></>}
    {doc.code && <><div className="my-3" style={DASH} /><CodeBox code={doc.code} /></>}
    {doc.notes.map(n => <p key={n} className="m-0 mt-3 text-center">{n}</p>)}
  </>;
}

function PageSheet({ doc, letterhead, brand, monogram }: Look & { monogram: boolean }) {
  const leg = doc.stay, sums = (doc.totals ?? []).filter(t => !t.payment), payments = (doc.totals ?? []).filter(t => t.payment), balance = sums.at(-1);
  // The band and the name above already say these.
  const facts = doc.facts.filter(([k, v]) => !(leg && ["Room", "Stay", "Arriving", "Leaving"].includes(k)) && !(k === "Guest" && v === doc.to[0]));
  const taxed = doc.lines?.some(l => l.tax !== undefined);
  const money = (n: number, strong = false) => <td className={`whitespace-nowrap py-2 pl-3 text-right tabular-nums ${strong ? "font-semibold" : ""}`}>{naira(n)}</td>;
  return <>
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 gap-3">
        {monogram && <span aria-hidden="true" className="hidden h-11 w-11 flex-none items-center justify-center rounded-xl text-[16px] font-extrabold @[30rem]:flex" style={{ border: `2px solid ${brand}`, color: brand, fontFamily: display }}>{letterhead.name.split(/\s+/).slice(0, 2).map(w => w[0]).join("")}</span>}
        <div className="min-w-0"><div className="text-[18px] font-extrabold leading-6" style={{ color: brand, fontFamily: display }}>{letterhead.name}</div>{letterhead.lines.map(l => <div key={l} className="text-[12px]">{l}</div>)}</div>
      </div>
      <div className="@[30rem]:text-right"><div className="text-[18px] font-extrabold leading-6" style={{ fontFamily: display }}>{doc.title}</div><div className="font-semibold tabular-nums">{doc.number}</div><div className="text-[12px]">{doc.date}</div></div>
    </header>

    {leg && <section aria-label="The stay" className="my-4 overflow-hidden rounded-[14px] @[34rem]:flex" style={{ border: `1.5px solid ${brand}` }}>
      {/* An outline, not a black block: browsers leave backgrounds off a print unless the person turns them on. */}
      <div className="flex flex-none items-center justify-between gap-4 border-b px-5 py-2.5 @[34rem]:block @[34rem]:w-[150px] @[34rem]:border-b-0 @[34rem]:border-r" style={{ borderColor: brand, color: brand }}>
        <div><div className="text-[11px]">Room</div><div className="text-[40px] font-extrabold leading-[44px] tabular-nums" style={{ fontFamily: display }}>{leg.room || "To come"}</div></div>
        <div className="text-[12px] font-semibold">{leg.type}{leg.floor !== undefined && `, floor ${leg.floor}`}</div>
      </div>
      <div className="min-w-0 flex-1 px-5 pb-1 pt-3"><div className="hidden @[34rem]:block"><StayLine leg={leg} print /></div><div className="@[34rem]:hidden"><StayLine leg={leg} small print /></div></div>
    </section>}

    {doc.fields ? <><Heading>Guest</Heading>
      <div className="grid grid-cols-3 gap-x-4 gap-y-3">{doc.fields.map(f => <div key={f.label} className={`flex min-h-[42px] flex-col justify-between pb-1 ${f.span === 3 ? "col-span-3" : f.span === 2 ? "col-span-3 @[30rem]:col-span-2" : "col-span-3 @[30rem]:col-span-1"}`} style={{ borderBottom: `1px solid ${PAPER.soft}` }}><span className="text-[11px]">{f.label}</span><span className="min-h-[18px] break-words font-semibold">{f.value}</span></div>)}</div>
      {doc.fields.some(f => !f.value) && <p className="m-0 mt-2 text-[12px]">Empty lines are details the hotel does not have yet. Please fill them in by hand.</p>}
    </> : <div className="mb-4 mt-4 grid gap-x-8 gap-y-3 @[30rem]:grid-cols-2">
      <div><div className="text-[12px]">{doc.kind === "bill" ? "Billed to" : "Guest"}</div>{doc.to.map((l, i) => <div key={l} className={i ? "" : "text-[16px] font-bold"} style={i ? undefined : { fontFamily: display }}>{l}</div>)}</div>
      <div>{doc.kind === "bill" && balance && <div className="mb-2 rounded-xl px-4 py-2 @[30rem]:ml-auto @[30rem]:w-fit @[30rem]:text-right" style={{ border: `1.5px solid ${PAPER.ink}` }}><div className="text-[12px]">{balance.label}</div><div className="text-[24px] font-extrabold leading-8 tabular-nums" style={{ fontFamily: display }}>{naira(balance.amount)}</div>{balance.amount === 0 && <div className="text-[11px] font-bold">Paid in full</div>}</div>}
        <dl className="m-0">{facts.map(([k, v]) => <Row key={k} k={k} v={v} />)}</dl></div>
    </div>}

    {doc.lines && <table className="w-full border-collapse">
      <thead><tr className="text-[12px]" style={{ borderTop: `1.5px solid ${PAPER.ink}`, borderBottom: `1.5px solid ${PAPER.ink}` }}><th className="py-1.5 text-left">For</th><th className="py-1.5 pl-3 text-right">Amount</th>{taxed && <><th className="hidden py-1.5 pl-3 text-right @[30rem]:table-cell">VAT</th><th className="hidden py-1.5 pl-3 text-right @[30rem]:table-cell">With VAT</th></>}</tr></thead>
      <tbody>{doc.lines.map((l, i) => <tr key={i} className="align-top" style={{ borderBottom: `1px solid ${PAPER.line}`, breakInside: "avoid" }}>
        <td className="py-2"><span className="font-semibold">{l.desc}</span>{(l.date || l.detail) && <span className="block text-[12px]">{[l.date, l.detail].filter(Boolean).join(" · ")}</span>}</td>
        {money(l.amount, !taxed)}{taxed && <><td className="hidden whitespace-nowrap py-2 pl-3 text-right tabular-nums @[30rem]:table-cell">{naira(l.tax ?? 0)}</td><td className="hidden whitespace-nowrap py-2 pl-3 text-right font-semibold tabular-nums @[30rem]:table-cell">{naira(l.amount + (l.tax ?? 0))}</td></>}
      </tr>)}</tbody>
    </table>}
    {doc.totals && <div className="mt-4 grid gap-x-10 gap-y-3 @[34rem]:grid-cols-[1fr_290px]" style={{ breakInside: "avoid" }}>
      <div>{payments.length > 0 && <><div className="mb-1 font-bold" style={{ fontFamily: display }}>Payments</div><dl className="m-0">{payments.map((t, i) => <div key={i} style={{ borderBottom: `1px solid ${PAPER.line}` }}><Row k={t.label} v={naira(Math.abs(t.amount))} /></div>)}</dl></>}</div>
      <dl className="m-0">{sums.slice(0, -1).map((t, i) => <Row key={i} k={t.label} v={naira(t.amount)} />)}
        {payments.length > 0 && <Row k="Paid" v={naira(payments.reduce((n, t) => n + t.amount, 0))} />}
        {balance && <div className="mt-1" style={{ borderTop: `1.5px solid ${PAPER.ink}`, borderBottom: `1.5px solid ${PAPER.ink}` }}><Row k={balance.label} v={naira(balance.amount)} strong /></div>}</dl>
    </div>}

    {doc.agreed && <><Heading>What was agreed</Heading><div className="grid grid-cols-2 gap-3 rounded-xl px-4 py-3 @[34rem]:grid-cols-4" style={{ border: `1px solid ${PAPER.soft}` }}>{doc.agreed.map(([k, v]) => <Cell key={k} k={k} v={v || "Not set"} />)}</div></>}
    {doc.terms && <><Heading>I agree to</Heading><ol className="m-0 grid list-inside list-decimal gap-x-7 gap-y-1.5 p-0 text-[12px] @[34rem]:grid-cols-2">{doc.terms.map(t => <li key={t}>{t}</li>)}</ol></>}
    {doc.notes.map(n => <p key={n} className="m-0 mt-4">{n}</p>)}
    {doc.sign && <div className="mt-4 grid grid-cols-2 gap-10" style={{ breakInside: "avoid" }}>{doc.sign.map(s => <div key={s.label}><div className="flex h-12 items-end pb-1 font-semibold">{s.drawing ? <SignatureMark drawing={s.drawing} color={PAPER.ink} /> : s.name}</div><div className="pt-1 text-[12px]" style={{ borderTop: `1.5px solid ${PAPER.ink}` }}>{s.label}</div></div>)}</div>}

    {doc.kind === "registration" && leg ? <div className="mt-7" style={{ breakInside: "avoid" }}>
      <div className="mb-3 flex items-center gap-2.5 text-[12px]"><i className="flex-1" style={DASH} /><Scissors size={13} />Guest's part<i className="flex-1" style={DASH} /></div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><Cell k={letterhead.name} v={doc.to[0]} /><Cell k="Leave by" v={`${dayShort(leg.to.day)}, ${leg.to.note.replace("By ", "")}`} />{PROPERTY_PROFILE.phone && <Cell k="Front desk" v={PROPERTY_PROFILE.phone} />}{doc.code && <CodeBox code={doc.code} className="w-[160px]" />}</div>
    </div> : doc.code && <div className="mt-6 flex items-end justify-between gap-6 pt-4" style={{ borderTop: `1px solid ${PAPER.line}`, breakInside: "avoid" }}>
      <div>{doc.kind === "bill" && doc.title === "Invoice" && <><div className="font-bold" style={{ fontFamily: display }}>Thank you for staying with us.</div><div className="text-[12px]">Keep this invoice for your records.</div></>}</div><CodeBox code={doc.code} className="w-[170px] flex-none" />
    </div>}
  </>;
}

/** Opens the person's mail app with the paper written in the message. */
export const mailPaper = (doc: Paper) =>
  `mailto:${encodeURIComponent(doc.email ?? "")}?subject=${encodeURIComponent(`${doc.title} ${doc.number}, ${hotelHeader().name}`)}&body=${encodeURIComponent(paperText(doc))}`;

/** Starts the email for one paper and ticks it off. */
export const emailPaper = (kind: PaperKind, id: string) => { const doc = paper(kind, id); if (doc) { window.location.href = mailPaper(doc); handle({ kind, id }, "email"); } };

/** What the printer gets: kept outside the app, hidden on screen (styles/index.css). */
export const PrintSheets = ({ size, copies = 1, children }: { size: string; copies?: number; children: ReactNode }) =>
  createPortal(<div className="print-copy" data-paper={size}>{Array.from({ length: copies }, (_, i) => <div key={i} className="print-sheet">{children}</div>)}</div>, document.body);
export const PrintCopy = ({ doc }: { doc: Paper }) => {
  const { paper: size, copies } = setupFor(doc.kind);
  return <PrintSheets size={size} copies={copies}><PaperSheet doc={doc} /></PrintSheets>;
};

export function PaperHost() {
  const queue = useSyncExternalStore(listen, () => current);
  const open = queue[0], found = open && paper(open.kind, open.id);
  if (!open || !found) return null;
  const doc = sized(found);
  const { label, copies, paper: size } = setupFor(open.kind);
  return (
    <>
      <Drawer eyebrow={doc.number} title={doc.title} onClose={() => show(queue.slice(1))}
        footer={<><MainButton onClick={() => { printPaper(); handle(open, "print"); }}><Printer size={15} />{copies > 1 ? `Print ${copies} copies` : "Print"}</MainButton>
          {open.kind !== "kitchen" && <PlainButton onClick={() => emailPaper(open.kind, open.id)}><Mail size={15} />Write an email</PlainButton>}</>}>
        <div className="mx-auto rounded-lg border bg-white p-4" style={{ borderColor: SURFACE.lineStrong, maxWidth: size in ROLLS ? `${ROLLS[size].width}mm` : undefined }}><PaperSheet doc={doc} /></div>
        <p className="m-0 mt-3 text-[12px]" style={{ color: INK.caption }}>{label} print on {size}.{queue.length > 1 ? ` ${queue.length - 1} more ${queue.length === 2 ? "paper comes" : "papers come"} up when you close this one.` : ""}</p>
        {open.kind !== "kitchen" && <p className="m-0 mt-1 text-[12px]" style={{ color: INK.caption }}>{doc.email ? `The email opens in your mail app, addressed to ${doc.email}.` : "No email address is saved for this guest. The email opens in your mail app for you to address."} You send it from there.</p>}
      </Drawer>
      <PrintCopy doc={doc} />
    </>
  );
}

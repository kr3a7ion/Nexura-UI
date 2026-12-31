// Shows a paper (mock/papers.ts) and prints or emails it. Any screen calls openPaper("bill", bookingId); PaperHost, once
// in App, does the rest. There is no mail server yet, so Email opens the person's own mail app with the text written:
// nothing here says "sent".
import { useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Mail, Printer } from "lucide-react";
import { BRAND_COLOR, INK, SURFACE, PAPER } from "../tokens";
import { Drawer, MainButton, PlainButton } from "./layouts";
import { hotelHeader, lastReceipt, paper, paperText, type Paper, type PaperKind } from "../mock/papers";
import { printers, printsItself, type Printer as PrinterSetup, type PrintTrigger } from "../mock/hotelPrefs";

type Open = { kind: PaperKind; id: string };
/** The paper on screen and any waiting behind it. */
let current: Open[] = [];
const listeners = new Set<() => void>();
const show = (next: Open[]) => { current = next; listeners.forEach(f => f()); };
export const openPaper = (kind: PaperKind, id: string) => show([{ kind, id }]);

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

const PRINTER_FOR: Record<PaperKind, PrinterSetup["id"]> = { bill: "folio", confirmation: "folio", receipt: "receipt", registration: "regcard", kitchen: "kitchen" };
/** The printer Print settings gives this kind of paper: its size, copies and template. */
const setupFor = (kind: PaperKind) => printers().find(p => p.id === PRINTER_FOR[kind])!;

/** Prints one part of the page: `className` on <body> tells styles/index.css which. */
export const printWith = (className: string) => {
  document.body.classList.add(className);
  window.print();
  document.body.classList.remove(className);
};

const naira = (n: number) => `${n < 0 ? "−" : ""}₦${Math.abs(n).toLocaleString("en-NG")}`;
const RULE: CSSProperties = { borderBottom: `1px solid ${PAPER.ink}` };

export function PaperSheet({ doc }: { doc: Paper }) {
  const h = hotelHeader(), template = setupFor(doc.kind).template, branded = template === "Branded" ? BRAND_COLOR.solid : undefined;
  // Minimal keeps the tax number, which an invoice must show.
  const lines = template === "Minimal" ? h.lines.filter(l => l.startsWith("TIN ")) : h.lines;
  const size = doc.narrow ? "text-[12px]" : "text-[13px]";
  return (
    <article data-as-written className={`${size} leading-snug text-black`}>
      <header className={doc.narrow ? "pb-3 text-center" : "flex items-start justify-between gap-6 pb-4"} style={branded ? { borderBottom: `3px solid ${branded}` } : RULE}>
        <div><div className={doc.narrow ? "text-[16px] font-bold" : "text-[22px] font-bold"} style={{ color: branded }}>{h.name}</div>{lines.map(l => <div key={l}>{l}</div>)}</div>
        <div className={doc.narrow ? "mt-3" : "text-right"}><div className="text-[18px] font-bold">{doc.title}</div><div>{doc.number}</div><div>{doc.date}</div></div>
      </header>
      <div className={doc.narrow ? "py-3" : "grid grid-cols-2 gap-8 py-4"}>
        <div className={doc.narrow ? "mb-2" : ""}>{doc.to.map((l, i) => <div key={l} className={i ? "" : "font-bold"}>{l}</div>)}</div>
        <dl className="m-0">{doc.facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-0.5"><dt className="flex-shrink-0">{k}</dt><dd className="m-0 text-right font-semibold">{v}</dd></div>)}</dl>
      </div>
      {doc.dishes && <ul className="m-0 list-none p-0">{doc.dishes.map(d => <li key={d} className="py-2 text-[18px] font-bold" style={{ borderBottom: `1px solid ${PAPER.line}` }}>{d}</li>)}</ul>}
      {doc.lines && <table className="w-full border-collapse">
        <thead><tr style={{ ...RULE, borderTop: `1px solid ${PAPER.ink}` }}><th className="py-1.5 text-left">Item</th><th className="py-1.5 text-right">Amount</th></tr></thead>
        <tbody>{doc.lines.map((l, i) => <tr key={i} style={{ borderBottom: `1px solid ${PAPER.line}` }}><td className="py-1.5 pr-4">{l.date && <span className="mr-3 inline-block w-14 whitespace-nowrap">{l.date}</span>}{l.desc}</td><td className="py-1.5 text-right tabular-nums">{naira(l.amount)}</td></tr>)}</tbody>
      </table>}
      {doc.totals && <dl className={`m-0 mt-3 ${doc.narrow ? "" : "ml-auto w-[320px] max-w-full"}`}>{doc.totals.map((t, i) =>
        <div key={i} className={`flex justify-between gap-4 py-1 ${t.strong ? "mt-1 text-[15px] font-bold" : ""}`} style={t.strong ? { ...RULE, borderTop: `1px solid ${PAPER.ink}` } : undefined}><dt>{t.label}</dt><dd className="m-0 tabular-nums">{naira(t.amount)}</dd></div>)}</dl>}
      {doc.notes.map(n => <p key={n} className="m-0 mt-4">{n}</p>)}
      {doc.sign && <div className="mt-16 grid grid-cols-2 gap-12">{doc.sign.map(s => <div key={s} className="pt-1.5" style={{ borderTop: `1px solid ${PAPER.ink}` }}>{s}</div>)}</div>}
    </article>
  );
}

/** Opens the person's mail app with the paper written in the message. */
export const mailPaper = (doc: Paper) =>
  `mailto:${encodeURIComponent(doc.email ?? "")}?subject=${encodeURIComponent(`${doc.title} ${doc.number}, ${hotelHeader().name}`)}&body=${encodeURIComponent(paperText(doc))}`;

/** What the printer gets: kept outside the app, hidden on screen (styles/index.css). */
export const PrintCopy = ({ doc }: { doc: Paper }) => {
  const { paper: size, copies } = setupFor(doc.kind);
  return createPortal(<div className="print-copy" data-paper={size}>{Array.from({ length: copies }, (_, i) => <div key={i} className="print-sheet"><PaperSheet doc={doc} /></div>)}</div>, document.body);
};

export function PaperHost() {
  const queue = useSyncExternalStore(f => { listeners.add(f); return () => listeners.delete(f); }, () => current);
  const open = queue[0], doc = open && paper(open.kind, open.id);
  if (!open || !doc) return null;
  const { label, copies, paper: size } = setupFor(open.kind);
  return (
    <>
      <Drawer eyebrow={doc.number} title={doc.title} onClose={() => show(queue.slice(1))}
        footer={<><MainButton onClick={() => printWith("printing-paper")}><Printer size={15} />{copies > 1 ? `Print ${copies} copies` : "Print"}</MainButton>
          {open.kind !== "kitchen" && <PlainButton onClick={() => { window.location.href = mailPaper(doc); }}><Mail size={15} />Write an email</PlainButton>}</>}>
        <div className="rounded-lg border bg-white p-4" style={{ borderColor: SURFACE.lineStrong }}><PaperSheet doc={{ ...doc, narrow: true }} /></div>
        <p className="m-0 mt-3 text-[12px]" style={{ color: INK.caption }}>{label} print on {size}.{queue.length > 1 ? ` ${queue.length - 1} more ${queue.length === 2 ? "paper comes" : "papers come"} up when you close this one.` : ""}</p>
        {open.kind !== "kitchen" && <p className="m-0 mt-1 text-[12px]" style={{ color: INK.caption }}>{doc.email ? `The email opens in your mail app, addressed to ${doc.email}.` : "No email address is saved for this guest. The email opens in your mail app for you to address."} You send it from there.</p>}
      </Drawer>
      <PrintCopy doc={doc} />
    </>
  );
}

// Shows a paper (mock/papers.ts) and prints or emails it. Any screen calls openPaper("bill", bookingId); PaperHost, once
// in App, does the rest. There is no mail server yet, so Email opens the person's own mail app with the text written:
// nothing here says "sent".
import { useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Mail, Printer } from "lucide-react";
import { INK, SURFACE, PAPER } from "../tokens";
import { Drawer, MainButton, PlainButton } from "./layouts";
import { hotelHeader, paper, paperText, type Paper, type PaperKind } from "../mock/papers";

type Open = { kind: PaperKind; id: string } | null;
let current: Open = null;
const listeners = new Set<() => void>();
const show = (next: Open) => { current = next; listeners.forEach(f => f()); };
export const openPaper = (kind: PaperKind, id: string) => show({ kind, id });

/** Prints one part of the page: `className` on <body> tells styles/index.css which. */
export const printWith = (className: string) => {
  document.body.classList.add(className);
  window.print();
  document.body.classList.remove(className);
};

const naira = (n: number) => `${n < 0 ? "−" : ""}₦${Math.abs(n).toLocaleString("en-NG")}`;
const RULE: CSSProperties = { borderBottom: `1px solid ${PAPER.ink}` };

export function PaperSheet({ doc }: { doc: Paper }) {
  const h = hotelHeader(), size = doc.narrow ? "text-[12px]" : "text-[13px]";
  return (
    <article className={`${size} leading-snug text-black`}>
      <header className={doc.narrow ? "pb-3 text-center" : "flex items-start justify-between gap-6 pb-4"} style={RULE}>
        <div><div className={doc.narrow ? "text-[16px] font-bold" : "text-[22px] font-bold"}>{h.name}</div>{h.lines.map(l => <div key={l}>{l}</div>)}</div>
        <div className={doc.narrow ? "mt-3" : "text-right"}><div className="text-[18px] font-bold">{doc.title}</div><div>{doc.number}</div><div>{doc.date}</div></div>
      </header>
      <div className={doc.narrow ? "py-3" : "grid grid-cols-2 gap-8 py-4"}>
        <div className={doc.narrow ? "mb-2" : ""}>{doc.to.map((l, i) => <div key={l} className={i ? "" : "font-bold"}>{l}</div>)}</div>
        <dl className="m-0">{doc.facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-0.5"><dt className="flex-shrink-0">{k}</dt><dd className="m-0 text-right font-semibold">{v}</dd></div>)}</dl>
      </div>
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
export const PrintCopy = ({ doc }: { doc: Paper }) => createPortal(<div className={`print-copy ${doc.narrow ? "print-roll" : ""}`}><PaperSheet doc={doc} /></div>, document.body);

export function PaperHost() {
  const open = useSyncExternalStore(f => { listeners.add(f); return () => listeners.delete(f); }, () => current);
  const doc = open && paper(open.kind, open.id);
  if (!open || !doc) return null;
  return (
    <>
      <Drawer eyebrow={doc.number} title={doc.title} onClose={() => show(null)}
        footer={<><MainButton onClick={() => printWith("printing-paper")}><Printer size={15} />Print</MainButton>
          <PlainButton onClick={() => { window.location.href = mailPaper(doc); }}><Mail size={15} />Write an email</PlainButton></>}>
        <div className="rounded-lg border bg-white p-4" style={{ borderColor: SURFACE.lineStrong }}><PaperSheet doc={{ ...doc, narrow: true }} /></div>
        <p className="m-0 mt-3 text-[12px]" style={{ color: INK.caption }}>{doc.email ? `The email opens in your mail app, addressed to ${doc.email}.` : "No email address is saved for this guest. The email opens in your mail app for you to address."} You send it from there.</p>
      </Drawer>
      <PrintCopy doc={doc} />
    </>
  );
}

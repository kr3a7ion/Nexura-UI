// Taking the deposit at the desk: how the guest pays, and the proof each way needs. Check-In and Walk-In share it.
import { CHIP, INK, SURFACE, TONE } from "../tokens";
import { Field, controlClass, controlStyle } from "../ui";
import { accounts } from "../mock/finance";
import { NUM } from "./glass";

export type PayDraft = { method: string; cash: string; ref: string; account: string; order: string };
export const newPayDraft = (): PayDraft => ({ method: "Cash", cash: "", ref: "", account: accounts()[0]?.name ?? "", order: "" });
const cashOf = (p: PayDraft) => parseInt(p.cash.replace(/\D/g, ""), 10) || 0;
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
export const payProblem = (p: PayDraft, due: number) => due <= 0 ? ""
  : p.method === "Cash" ? cashOf(p) < due ? `Collect ${naira(due)} in cash.` : ""
  : p.method === "Corporate Account" ? !p.order.trim() ? "Enter the company's purchase order number." : ""
  : !p.ref.trim() ? `Enter the ${p.method === "POS / Card" ? "card slip" : "transfer"} number.` : "";

const WAYS = [["Cash", "Cash"], ["POS / Card", "Card (POS)"], ["Bank Transfer", "Bank transfer"], ["Corporate Account", "Company account"]] as const;

export function PayNow({ due, value: p, onChange, company = true }: { due: number; value: PayDraft; onChange: (p: PayDraft) => void; company?: boolean }) {
  const cash = cashOf(p), set = (patch: Partial<PayDraft>) => onChange({ ...p, ...patch });
  const text = (id: string, label: string, k: "cash" | "ref" | "order", placeholder: string) =>
    <Field label={label} htmlFor={id} required><input id={id} inputMode={k === "cash" ? "numeric" : undefined} value={p[k]} onChange={e => set({ [k]: e.target.value })} placeholder={placeholder} className={controlClass} style={{ ...controlStyle(), ...NUM }} /></Field>;
  return <>
    <div role="radiogroup" aria-label="Paid by" className="flex flex-wrap gap-2">{WAYS.filter(([w]) => w !== "Corporate Account" || (company && accounts().length > 0)).map(([w, label]) =>
      <button key={w} type="button" role="radio" aria-checked={p.method === w} onClick={() => set({ method: w, ref: "" })} className="h-10 rounded-[10px] border px-3.5 text-[13px] font-semibold" style={p.method === w ? CHIP.on : CHIP.off}>{label}</button>)}</div>
    <div className="mt-4 grid items-start gap-4 sm:grid-cols-2">
      {p.method === "Cash" ? text("pay-cash", "Cash received (₦)", "cash", due.toLocaleString("en-NG"))
        : p.method === "Corporate Account" ? <><Field label="Company account" htmlFor="pay-account"><select id="pay-account" value={p.account} onChange={e => set({ account: e.target.value })} className={controlClass} style={controlStyle()}>{accounts().map(a => <option key={a.id}>{a.name}</option>)}</select></Field>{text("pay-order", "Purchase order number", "order", "PO-2026-0042")}</>
        : text("pay-ref", p.method === "POS / Card" ? "Card slip number" : "Transfer reference", "ref", p.method === "POS / Card" ? "POS-00124381" : "NGBT-20260624-0042")}
      {p.method === "Cash" && cash > 0 && <p className="m-0 flex h-11 items-center justify-between rounded-[10px] px-4 text-[13px] font-semibold sm:mt-7" style={{ backgroundColor: cash >= due ? SURFACE.subtle : TONE.danger.bg, color: cash >= due ? INK.primary : TONE.danger.ink }}><span>{cash >= due ? "Change to give" : "Still short"}</span><span style={NUM}>{naira(Math.abs(cash - due))}</span></p>}
    </div>
  </>;
}

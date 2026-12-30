// Approved refunds still to hand back: how the money went and its reference. Check-Out shows the guest's own; Finance
// shows them all. The bill changes only once the refund is recorded here (mock/finance.ts payRefund).
import { useState } from "react";
import type { AddToast } from "../constants";
import { INK, SURFACE } from "../tokens";
import { Field, controlClass, controlStyle } from "../ui";
import { refundsToPay, type RefundDue } from "../mock/frontOffice";
import { payRefund } from "../mock/finance";
import { NUM } from "./glass";
import { MainButton } from "./kit";

const WAYS = [["Cash", "Cash"], ["Bank Transfer", "Bank transfer"], ["POS / Card", "Back to the card"]] as const;

function PayRefund({ refund, staffName, role, add, onPaid }: { refund: RefundDue; staffName: string; role: string; add: AddToast; onPaid: () => void }) {
  const [method, setMethod] = useState("Cash"), [ref, setRef] = useState("");
  const amount = `₦${refund.amount.toLocaleString()}`;
  const pay = () => {
    const why = payRefund(staffName, role, refund.id, method, ref);
    if (why) { add({ type: "error", title: why }); return; }
    add({ type: "success", title: `${amount} paid back to ${refund.guest}` }); onPaid();
  };
  return (
    <li className="rounded-xl border px-4 py-3" style={{ borderColor: SURFACE.line }}>
      <p className="m-0 text-[13px]" style={{ color: INK.secondary }}><b style={{ color: INK.primary, ...NUM }}>{amount} to pay back to {refund.guest}</b> · {refund.booking} · {refund.why}. Approved by {refund.approvedBy}, {refund.at}.</p>
      <div className="mt-3 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="Paid back by" htmlFor={`${refund.id}-way`}><select id={`${refund.id}-way`} value={method} onChange={e => setMethod(e.target.value)} className={controlClass} style={controlStyle()}>
          {WAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label={method === "Cash" ? "Reference (optional)" : "Reference"} htmlFor={`${refund.id}-ref`} required={method !== "Cash"}>
          <input id={`${refund.id}-ref`} value={ref} onChange={e => setRef(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
        <MainButton disabled={method !== "Cash" && !ref.trim()} onClick={pay}>Mark as paid</MainButton>
      </div>
    </li>
  );
}

/** Nothing is drawn when no refund is waiting to be paid. */
export function RefundsToPay({ booking, ...rest }: { booking?: string; staffName: string; role: string; add: AddToast; onPaid: () => void }) {
  const due = refundsToPay(booking);
  return due.length ? <ul className="m-0 list-none space-y-3 p-0">{due.map(r => <PayRefund key={r.id} refund={r} {...rest} />)}</ul> : null;
}

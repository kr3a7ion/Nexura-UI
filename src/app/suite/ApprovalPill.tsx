// The requester's view of a money approval (guide v2.1, 3 and 6): "Waiting for approval", then "Approved by …"
// or "Declined: <reason>", updated the moment the approver decides, without a refresh.
import { useEffect, useState } from "react";
import { Check, Clock, X } from "lucide-react";
import { onApprovalsChange, type Approval } from "../mock/approvals";
import { STATUS } from "../tokens";

/** Re-render whenever any approval is asked for or decided. */
export function useApprovalsLive() {
  const [, tick] = useState(0);
  useEffect(() => onApprovalsChange(() => tick(n => n + 1)), []);
}

export function ApprovalPill({ approval: a, compact = false }: { approval: Approval; compact?: boolean }) {
  const tone = a.status === "Approved" ? STATUS.ready : a.status === "Declined" ? STATUS.vip : STATUS.dirty;
  const Icon = a.status === "Approved" ? Check : a.status === "Declined" ? X : Clock;
  const text = a.status === "Waiting" ? `${a.kind} waiting for approval`
    : a.status === "Approved" ? `${a.kind} approved${a.decidedBy && !compact ? ` by ${a.decidedBy}` : ""}`
    : `${a.kind} declined${a.note ? `: ${a.note}` : ""}`;
  return (
    <span role="status" className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-[14px]"
      style={{ backgroundColor: tone.pill, color: tone.ink }} title={text}>
      <Icon size={12} aria-hidden="true" className="flex-none" />
      <span className={compact ? "truncate" : "break-words"}>{text}</span>
    </span>
  );
}

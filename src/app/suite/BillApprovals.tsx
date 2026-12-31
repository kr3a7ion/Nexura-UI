import { INK } from "../tokens";
import { approvalsForStay } from "../mock/approvals";
import { ApprovalPill, useApprovalsLive } from "./ApprovalPill";
import { DetailCard } from "./layouts";

/** Money requests about this bill and where each stands, so the desk sees the answer without asking the manager. */
export function BillApprovals({ stayId }: { stayId: string }) {
  useApprovalsLive();
  const list = approvalsForStay(stayId);
  if (!list.length) return null;
  return (
    <DetailCard label="Approvals on this bill">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-semibold" style={{ color: INK.secondary }}>Approvals</span>
        {list.map(a => <ApprovalPill key={a.id} approval={a} />)}
      </div>
    </DetailCard>
  );
}

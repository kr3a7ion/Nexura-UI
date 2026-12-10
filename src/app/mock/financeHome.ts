// The Finance home reads the day itself (PRD B5): what blocks tonight's audit, the day's totals, who owes money,
// who overpaid, and the refunds and write-offs waiting on a manager.
import { STAYS, balanceOf } from "./frontOffice";
import { auditBlockers, dayTotals } from "./finance";
import { approvalsOf } from "./approvals";

export const financeToday = () => {
  const withBalance = STAYS.map(s => ({ stayId: s.id, room: s.room, guest: s.guest, due: balanceOf(s) }));
  return {
    blockers: auditBlockers(),
    totals: dayTotals(),
    owing: withBalance.filter(x => x.due > 0).sort((a, b) => b.due - a.due),
    overpaid: withBalance.filter(x => x.due < 0),
    waiting: approvalsOf(["Refund", "Write-off"]).filter(a => a.status === "Waiting").length,
  };
};

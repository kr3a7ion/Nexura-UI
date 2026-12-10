// Finance home (PRD B5): opens on the day's position. What blocks tonight's audit, the day's totals, who owes the
// most, who overpaid, and the refunds and write-offs waiting on a manager. Read from the data.
import { useOpens } from "../opens";
import type { Screen } from "../../constants";
import { BORDER, MUTED, TEXT, TEAL_INK, WARNING_INK, ERROR, display } from "../../constants";
import { BtnO, BtnP, PageHeader } from "../../UIKit";
import { Totals } from "../../FinanceScreens";
import { businessDay } from "../../mock/day";
import { financeToday } from "../../mock/financeHome";

type Nav = (screen: Screen, label: string, param?: string) => void;
const naira = (n: number) => `₦${n.toLocaleString()}`;
const Box = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) =>
  <section className="rounded-2xl border bg-white p-5" style={{ borderColor: BORDER }}>
    <div className="mb-2 flex items-baseline justify-between"><h2 className="text-[15px] font-semibold" style={{ color: TEXT, fontFamily: display }}>{title}</h2>{action}</div>{children}</section>;

export default function FinanceHome({ nav }: { nav: Nav }) {
  const opens = useOpens();
  const f = financeToday();
  const link = (screen: Screen, label: string, text: string) => opens(screen) && <button onClick={() => nav(screen, label)} className="text-sm font-medium" style={{ color: TEAL_INK }}>{text}</button>;
  return <div>
    <PageHeader title="Finance" sub={`Where ${businessDay().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} stands.`}
      actions={<div className="flex gap-2">{opens("finance-folio") && <BtnO label="Folios" onClick={() => nav("finance-folio", "Folios")} />}{opens("night-audit") && <BtnP label="Night audit" onClick={() => nav("night-audit", "Night audit")} />}</div>} />
    <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
      <Box title="The day so far" action={link("daily-summary", "Payments", "See payments")}><Totals t={f.totals} /></Box>
      <div className="space-y-5">
        <Box title="Tonight's audit">
          {f.blockers.length ? f.blockers.map(b => <button key={b.text} onClick={() => opens(b.screen) && nav(b.screen, b.label)} className="block py-1 text-left text-sm font-medium underline-offset-4 hover:underline" style={{ color: WARNING_INK }}>{b.text}</button>)
            : <p className="text-sm" style={{ color: TEAL_INK }}>Nothing left. The day can be closed.</p>}
        </Box>
        <Box title="Waiting on a manager" action={link("refund-processing", "Refunds and write-offs", "See all")}>
          <p className="text-sm" style={{ color: f.waiting ? WARNING_INK : MUTED }}>{f.waiting ? `${f.waiting} ${f.waiting === 1 ? "refund or write-off" : "refunds and write-offs"} waiting` : "No refunds or write-offs waiting."}</p>
        </Box>
      </div>
    </div>
    <div className="mt-5 grid gap-5 xl:grid-cols-2">
      <Box title="Owing the most" action={link("finance-folio", "Folios", "All folios")}>
        {f.owing.slice(0, 6).map(x => <div key={x.stayId} className="flex justify-between py-1.5 text-sm" style={{ borderTop: `1px solid ${BORDER}` }}><span style={{ color: TEXT }}>Room {x.room}, {x.guest}</span><span style={{ color: WARNING_INK }}>{naira(x.due)}</span></div>)}
        {!f.owing.length && <p className="text-sm" style={{ color: MUTED }}>Every guest is paid up.</p>}
      </Box>
      <Box title="Paid more than they owe">
        {f.overpaid.map(x => <div key={x.stayId} className="flex justify-between py-1.5 text-sm" style={{ borderTop: `1px solid ${BORDER}` }}><span style={{ color: TEXT }}>Room {x.room}, {x.guest}</span><span style={{ color: ERROR }}>{naira(-x.due)} over</span></div>)}
        {!f.overpaid.length && <p className="text-sm" style={{ color: MUTED }}>Nobody has paid more than they owe.</p>}
      </Box>
    </div>
  </div>;
}

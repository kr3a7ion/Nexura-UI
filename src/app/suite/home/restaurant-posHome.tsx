// Restaurant & POS home (PRD B5): opens on the floor, with what needs doing and today's takings beside it.
// Everything is read from the bills, tickets and approvals.
import { useOpens } from "../opens";
import type { Screen } from "../../constants";
import { BORDER, MUTED, TEXT, TEAL_INK, WARNING_INK, display } from "../../constants";
import { BtnO, BtnP, PageHeader } from "../../UIKit";
import { Floor } from "../../RestaurantScreens";
import { restaurantToday } from "../../mock/restaurant-posHome";

type Nav = (screen: Screen, label: string, param?: string) => void;
const naira = (n: number) => `₦${n.toLocaleString()}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function RestaurantPosHome({ nav }: { nav: Nav }) {
  const opens = useOpens();
  const t = restaurantToday(), sum = t.takings.Cash + t.takings.Card + t.takings.Transfer + t.takings.Room;
  const tasks: { text: string; screen: Screen; label: string; color: string }[] = [
    ...(t.ticketsWaiting ? [{ text: `${plural(t.ticketsWaiting, "ticket", "tickets")} with the kitchen`, screen: "kitchen-display" as Screen, label: "Kitchen Display", color: TEXT }] : []),
    ...(t.readyToServe ? [{ text: `${plural(t.readyToServe, "dish", "dishes")} ready to serve`, screen: "kitchen-display" as Screen, label: "Kitchen Display", color: TEAL_INK }] : []),
    ...(t.waitingApprovals ? [{ text: `${plural(t.waitingApprovals, "bill", "bills")} waiting for a manager`, screen: "pos-terminal" as Screen, label: "POS Terminal", color: WARNING_INK }] : []),
  ].filter(x => opens(x.screen));
  return <div>
    <PageHeader title="Restaurant & POS" sub={`${plural(t.openBills, "bill", "bills")} open, ${plural(t.covers, "guest", "guests")} seated. Click a table to open it on the till.`}
      actions={<div className="flex gap-2">
        {opens("kitchen-display") && <BtnO label="Kitchen" onClick={() => nav("kitchen-display", "Kitchen Display")} />}
        {opens("pos-terminal") && <BtnP label="Open the till" onClick={() => nav("pos-terminal", "POS Terminal")} />}
      </div>} />
    <div className="flex flex-wrap items-start gap-5">
      <section aria-label="Floor" className="w-[420px] max-w-full rounded-2xl border bg-white p-4" style={{ borderColor: BORDER }}>
        <h2 className="mb-3 text-[15px] font-semibold" style={{ color: TEXT, fontFamily: display }}>Floor</h2>
        <Floor onPick={id => opens("pos-terminal") && nav("pos-terminal", "POS Terminal", id)} />
      </section>
      <div className="min-w-[300px] flex-1 space-y-5">
        <section className="rounded-2xl border bg-white p-5" style={{ borderColor: BORDER }}>
          <h2 className="text-[15px] font-semibold" style={{ color: TEXT, fontFamily: display }}>Needs doing</h2>
          <div className="mt-2 space-y-1.5">{tasks.length ? tasks.map(x => <button key={x.text} onClick={() => nav(x.screen, x.label)} className="block text-left text-sm font-medium underline-offset-4 hover:underline" style={{ color: x.color }}>{x.text}</button>)
            : <p className="text-sm" style={{ color: TEAL_INK }}>Nothing waiting on the kitchen or a manager.</p>}</div>
        </section>
        <section className="rounded-2xl border bg-white p-5" style={{ borderColor: BORDER }}>
          <div className="flex items-baseline justify-between"><h2 className="text-[15px] font-semibold" style={{ color: TEXT, fontFamily: display }}>Takings</h2>
            {opens("cash-drawer") && <button onClick={() => nav("cash-drawer", "Takings")} className="text-sm font-medium" style={{ color: TEAL_INK }}>See the bills</button>}</div>
          {([["Cash", t.takings.Cash], ["Card", t.takings.Card], ["Transfer", t.takings.Transfer], ["Charged to rooms", t.takings.Room]] as const).map(([k, v]) =>
            <div key={k} className="flex justify-between py-1.5 text-sm" style={{ borderTop: `1px solid ${BORDER}` }}><span style={{ color: MUTED }}>{k}</span><span style={{ color: TEXT }}>{naira(v)}</span></div>)}
          <div className="flex justify-between pt-2 text-sm font-semibold" style={{ borderTop: `1px solid ${BORDER}`, color: TEXT }}><span>Total</span><span>{naira(sum)}</span></div>
        </section>
      </div>
    </div>
  </div>;
}

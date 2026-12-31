// Vehicle requests (mock/fleet.ts): any department asks Fleet for a vehicle. Its supervisor or manager signs it off,
// then Fleet approves it. One screen for everyone: what you asked for, what waits for you to sign off, what waits for Fleet.
import { originOfGuestTrip } from "./mock/handshake";
import { HandshakeChip } from "./suite/handshake";
import { useState } from "react";
import type { Toast, Role } from "./constants";
import { MainButton as Main, PlainButton as Plain, PageHead as Head, Figure } from "./suite/kit";
import { DataTable, DetailCard, Drawer, Facts, FilterBar } from "./suite/layouts";
import { StatusPill } from "./suite/glass";
import { INK, STATUS } from "./tokens";
import { Field, Dialog, controlClass, controlStyle, useShortcuts } from "./ui";
import { trips, canSignOff, canFleetApprove, signOff, fleetDecide, type Trip } from "./mock/fleet";
import { cancelTrip } from "./mock/dispatch";
import { isOut } from "./mock/vehicles";

type Step = "dept" | "fleet" | "mine";
const STATE: Record<string, [string, keyof typeof STATUS]> = {
  "waiting-department": ["Waiting for department sign-off", "inspect"], "waiting-fleet": ["Waiting for Fleet", "inspect"], "turned-down": ["Turned down", "vip"],
  requested: ["Approved, vehicle to be assigned", "group"], assigned: ["Vehicle assigned", "group"], dispatched: ["On its way", "checkedIn"], "en-route": ["On its way", "checkedIn"],
  "in-transit": ["On its way", "checkedIn"], completed: ["Done", "ready"], cancelled: ["Cancelled", "outOfOrder"],
};
const stateOf = (t: Trip) => STATE[t.status] ?? [t.status, "group"];
const forWho = (t: Trip) => t.guest ? `Guest: ${t.guest}` : `${t.dept}, ${t.requestedBy}`;

/** One screen for everyone: what waits for you to sign off, what waits for Fleet, and what you asked for yourself. */
export function VehicleRequests({ add, nav, role, staffName }: { add: (t: Omit<Toast, "id">) => void; nav: (s: string, label: string) => void; role: Role; staffName: string }) {
  const [, redraw] = useState(0);
  const [turning, setTurning] = useState<{ t: Trip; step: Step } | null>(null);
  const [why, setWhy] = useState("");
  const [picked, setPicked] = useState<string>();
  const [q, setQ] = useState("");
  const all = trips();
  const lists: Record<Step, Trip[]> = {
    dept: all.filter(t => canSignOff(t, staffName, role)),
    fleet: all.filter(t => canFleetApprove(t, staffName, role)),
    mine: all.filter(t => t.requestedBy === staffName),
  };
  const [chip, setChip] = useState<Step>(lists.dept.length ? "dept" : lists.fleet.length ? "fleet" : "mine");
  const done = (r: string | null, ok: string) => { add(r ? { type: "error", title: r } : { type: "success", title: ok }); if (!r) setPicked(undefined); redraw(n => n + 1); };
  useShortcuts({ n: () => nav("new-trip", "Request a vehicle") });

  // Your own request can be cancelled until it goes out.
  const canCancel = (t: Trip) => !isOut(t) && !["completed", "cancelled", "turned-down"].includes(t.status);
  const rows = lists[chip].filter(t => !q.trim() || `${t.id} ${forWho(t)} ${t.pickup} ${t.dropoff}`.toLowerCase().includes(q.trim().toLowerCase()));
  const sel = lists[chip].find(t => t.id === picked);
  const chips = [
    { id: "dept", label: "To sign off for your department", count: lists.dept.length },
    { id: "fleet", label: "Waiting for Fleet's approval", count: lists.fleet.length },
    { id: "mine", label: "Your requests", count: lists.mine.length },
  ].filter(c => c.id === "mine" || c.count > 0);
  const hint = { dept: "Nobody signs off their own request.", fleet: "Whoever signed it off for the department can't also approve it here.", mine: "You can cancel a request until the vehicle goes out." }[chip];

  return <div>
    <Head title="Vehicle requests" sub="Ask Fleet for a vehicle. Your department's supervisor or manager signs it off, then Fleet approves it. Guest trips go straight to Fleet."
      actions={<Main onClick={() => nav("new-trip", "Request a vehicle")}>Request a vehicle</Main>} />
    {(lists.dept.length > 0 || lists.fleet.length > 0) && <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {lists.dept.length > 0 && <Figure label="To sign off" value={String(lists.dept.length)} note="For your department" tone="inspect" onClick={() => setChip("dept")} />}
      {lists.fleet.length > 0 && <Figure label="Waiting for Fleet" value={String(lists.fleet.length)} note="Signed off, needs approval" tone="inspect" onClick={() => setChip("fleet")} />}
    </div>}
    <FilterBar query={q} onQuery={setQ} placeholder="Search by request, person or place" chips={chips} chip={chip} onChip={c => { setChip(c as Step); setPicked(undefined); }} />
    <p className="mb-3 mt-0 text-[13px]" style={{ color: INK.caption }}>{hint}</p>
    <DataTable rows={rows} rowKey={t => t.id} rowLabel={t => `${t.id}, ${t.pickup} to ${t.dropoff}`} onRow={t => setPicked(t.id)}
      empty={{ title: chip === "mine" ? "You have not asked for a vehicle yet" : "Nothing waiting", body: chip === "mine" ? "Use Request a vehicle to ask Fleet for one." : "New requests show here." }}
      columns={[
        { label: "Request", cell: t => <span className="min-w-0"><b style={{ color: INK.primary }}>{t.id}</b>{t.priority !== "Normal" && <span className="block text-[12px] font-semibold" style={{ color: STATUS.dirty.ink }}>{t.priority}</span>}</span> },
        { label: "For", cell: t => <span className="min-w-0">{forWho(t)}{originOfGuestTrip(t) && <span className="mt-1 block"><HandshakeChip origin={originOfGuestTrip(t)!} /></span>}</span>, phoneHide: true },
        { label: "Trip", cell: t => <span className="min-w-0">{t.pickup} to {t.dropoff}<span className="block text-[12px]" style={{ color: INK.caption }}>{t.pax} passenger{t.pax === 1 ? "" : "s"}, {t.scheduledTime}</span></span> },
        { label: "State", cell: t => <StatusPill status={stateOf(t)[1]} label={stateOf(t)[0]} /> },
      ]} />
    {sel && <Drawer eyebrow={`${sel.pickup} to ${sel.dropoff}`} title={sel.id} onClose={() => setPicked(undefined)}
      footer={chip === "mine" ? (canCancel(sel) ? <Plain danger onClick={() => { setWhy(""); setTurning({ t: sel, step: "mine" }); }}>Cancel the request</Plain> : undefined)
        : <><Plain onClick={() => { setWhy(""); setTurning({ t: sel, step: chip }); }}>Turn down</Plain>
          <Main onClick={() => done(chip === "dept" ? signOff(sel.id, staffName, role, true) : fleetDecide(sel.id, staffName, role, true), chip === "dept" ? `${sel.id} signed off and sent to Fleet` : `${sel.id} approved; Fleet can assign a vehicle`)}>{chip === "dept" ? "Sign off" : "Approve"}</Main></>}>
      <div className="space-y-4">
        <DetailCard title="The request">
          <Facts rows={[["For", forWho(sel)], ["When", sel.scheduledTime], ["Passengers", String(sel.pax)], ["Priority", sel.priority], ...(sel.notes ? [["Notes", sel.notes] as [string, string]] : [])]} />
          {originOfGuestTrip(sel) && <div className="mt-2"><HandshakeChip origin={originOfGuestTrip(sel)!} /></div>}
        </DetailCard>
        <DetailCard title="Where it is">
          <StatusPill status={stateOf(sel)[1]} label={stateOf(sel)[0]} />
          {sel.signedOffBy && sel.status !== "turned-down" && <p className="mb-0 mt-2 text-[13px]" style={{ color: INK.secondary }}>Signed off by {sel.signedOffBy}.</p>}
          {sel.turnDownReason && <p className="mb-0 mt-2 text-[13px]" style={{ color: INK.secondary }}>{sel.turnedDownBy}: {sel.turnDownReason}</p>}
        </DetailCard>
      </div>
    </Drawer>}
    {turning && <Dialog title={`${turning.step === "mine" ? "Cancel" : "Turn down"} ${turning.t.id}`} sub={turning.step === "mine" ? "Fleet is told, and any vehicle given to it is free again." : "The person who asked is told why."} danger onClose={() => setTurning(null)}
      footer={<><Plain onClick={() => setTurning(null)}>Back</Plain><Main onClick={() => {
        const r = turning.step === "mine" ? cancelTrip(turning.t.id, why, { name: staffName, role }) : turning.step === "dept" ? signOff(turning.t.id, staffName, role, false, why) : fleetDecide(turning.t.id, staffName, role, false, why);
        done(r, `${turning.t.id} ${turning.step === "mine" ? "cancelled" : "turned down"}`); if (!r) setTurning(null); }}>{turning.step === "mine" ? "Cancel the request" : "Turn it down"}</Main></>}>
      <Field label="Why" htmlFor="vr-why"><input id="vr-why" value={why} onChange={e => setWhy(e.target.value)} className={controlClass} style={controlStyle()} /></Field>
    </Dialog>}
  </div>;
}

// Fleet on the data (PRD E5, B): the yard (concept A, the Fleet home), Dispatch in three columns (concept C),
// and Trips, Vehicles and Fuel with real exports. Every change goes through mock/dispatch, vehicles and fuel.
import { useMemo, useState } from "react";
import type { Role, Screen, Toast } from "./constants";
import { TEXT, display } from "./constants";
import { NEXURA_DEEP, NEXURA_INK } from "./AuthFrame";
import { Dialog, DragArea, DragCard, DropZone, Field, SplitView, controlClass, controlStyle, downloadText, useShortcuts } from "./ui";
import { assignTrip, cancelTrip, completeTrip, dispatchTrip, distanceKm, today, tripsCsv } from "./mock/dispatch";
import { trips, type Trip } from "./mock/fleet";
import { costPerKm, fills, fuelCsv, logFuel } from "./mock/fuel";
import { toCsv } from "./mock/csv";
import { driversToday, isOut, papersDue, sendToWorkshop, tripOn, vehicle, vehicleState, vehicles, workshopJob, type DriverState, type Vehicle, type VehicleState } from "./mock/vehicles";

type Add = (t: Omit<Toast, "id">) => void;
type Props = { add: Add; staffName: string; role: Role; nav?: (screen: Screen, label: string, param?: string) => void };
type Ask = { kind: "assign"; trip: Trip; vehicle?: string } | { kind: "out" | "back" | "cancel"; trip: Trip } | { kind: "workshop"; vehicle: Vehicle };
const LINE = "#E1EAE8";
const naira = (n: number) => `₦${n.toLocaleString()}`;
const PILL: Record<VehicleState | DriverState, React.CSSProperties> = {
  Available: { backgroundColor: "#E8F3F2", color: NEXURA_DEEP }, Out: { backgroundColor: NEXURA_DEEP, color: "white" },
  Assigned: { backgroundColor: "#FFF4E0", color: "#8A4B00" }, Maintenance: { backgroundColor: "#F1F4F4", color: "#52625F" },
  Free: { backgroundColor: "#E8F3F2", color: NEXURA_DEEP }, Booked: { backgroundColor: "#FFF4E0", color: "#8A4B00" }, "On a trip": { backgroundColor: NEXURA_DEEP, color: "white" }, "Not in": { backgroundColor: "white", color: "#52625F", boxShadow: "inset 0 0 0 1px #C9D6D4" },
  "Can't drive": { backgroundColor: "#FDECEC", color: "#9B1C1C" },
};
const Pill = ({ s }: { s: keyof typeof PILL }) => <span className="whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold" style={PILL[s]}>{s}</span>;
const Main = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...p} className={`h-10 shrink-0 rounded-[10px] px-4 text-sm font-semibold text-white disabled:opacity-50 ${p.className ?? ""}`} style={{ backgroundColor: NEXURA_DEEP }} />;
const Plain = (p: React.ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) => { const { danger, ...rest } = p;
  return <button {...rest} className={`h-9 rounded-[10px] border bg-white px-3 text-[13px] font-semibold ${p.className ?? ""}`} style={{ borderColor: "#C9D6D4", color: danger ? "#9B1C1C" : NEXURA_DEEP }} />; };
const Head = ({ title, sub, actions }: { title: string; sub: string; actions?: React.ReactNode }) => <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div>
  <h1 className="m-0 text-[30px] font-extrabold leading-tight" style={{ fontFamily: display, letterSpacing: "-0.03em", color: TEXT }}>{title}</h1><p className="mt-1 text-sm" style={{ color: NEXURA_INK }}>{sub}</p></div>{actions}</div>;
const route = (t: Trip) => `${t.pickup} to ${t.dropoff}`;
const who = (t: Trip) => t.guest ? `Guest ${t.guest}, ${t.pax} ${t.pax === 1 ? "person" : "people"}` : `${t.dept ?? "Staff"}, ${t.requestedBy}`;
const isFleet = (role: Role) => role === "FLT" || role === "MGT";

/** One dialog for every step: give a vehicle and driver, send off, back, cancel, or send a vehicle to the workshop. */
function StepDialog({ ask, by, add, onDone, onClose }: { ask: Ask; by: { name: string; role: Role }; add: Add; onDone: () => void; onClose: () => void }) {
  const t = ask.kind === "workshop" ? undefined : ask.trip;
  // Only vehicles that are free and seat everyone, so the one picked for you is never refused.
  const free = vehicles().filter(v => vehicleState(v.id) === "Available" && v.seats >= (t?.pax ?? 0));
  const [veh, setVeh] = useState(ask.kind === "assign" ? ask.vehicle ?? free[0]?.id ?? "" : "");
  const [driver, setDriver] = useState(driversToday().find(d => !d.why)?.name ?? "");
  const v = vehicle(t?.vehicle);
  const [km, setKm] = useState(String(ask.kind === "out" ? v?.odometer ?? "" : ask.kind === "back" ? t?.odomStart ?? "" : ""));
  const [text, setText] = useState("");
  const run = (why: string | null, ok: string) => { if (why) add({ type: "error", title: why }); else { add({ type: "success", title: ok }); onDone(); } };
  const go = () => {
    if (ask.kind === "assign") return run(assignTrip(ask.trip.id, veh, driver, by), `${ask.trip.id} given to ${vehicle(veh)?.plate} and ${driver}`);
    if (ask.kind === "out") return run(dispatchTrip(ask.trip.id, Number(km), by), `${ask.trip.id} is out`);
    if (ask.kind === "back") return run(completeTrip(ask.trip.id, Number(km), by), `${ask.trip.id} is back`);
    if (ask.kind === "cancel") return run(cancelTrip(ask.trip.id, text, by), `${ask.trip.id} cancelled`);
    if (ask.kind === "workshop") run(sendToWorkshop(ask.vehicle.id, text, by), `${ask.vehicle.plate} sent to the workshop. Maintenance has the job.`);
  };
  const title = { assign: `Give ${t?.id} a vehicle and driver`, out: `Send ${t?.id} off`, back: `${t?.id} is back`, cancel: `Cancel ${t?.id}`, workshop: `Send ${ask.kind === "workshop" ? ask.vehicle.plate : ""} to the workshop` }[ask.kind];
  const button = { assign: "Give vehicle and driver", out: "Send off", back: "Close the trip", cancel: "Cancel the trip", workshop: "Raise the job" }[ask.kind];
  return (
    <Dialog title={title} danger={ask.kind === "cancel"} onClose={onClose} sub={t ? `${route(t)} at ${t.scheduledTime}. ${who(t)}.` : "Maintenance gets a job on this vehicle. It stays off the road until the job is done."}
      footer={<><Plain onClick={onClose}>Back</Plain><Main onClick={go}>{button}</Main></>}>
      {ask.kind === "assign" && <>
        <Field label="Vehicle" htmlFor="step-veh"><select id="step-veh" value={veh} onChange={e => setVeh(e.target.value)} className={`${controlClass} h-10`} style={controlStyle()}>
          {!free.length && <option value="">No free vehicle seats {t?.pax}</option>}{free.map(x => <option key={x.id} value={x.id}>{x.plate}, {x.make} {x.model}, {x.seats} seats</option>)}</select></Field>
        <Field label="Driver" htmlFor="step-drv"><select id="step-drv" value={driver} onChange={e => setDriver(e.target.value)} className={`${controlClass} h-10`} style={controlStyle()}>
          {driversToday().map(d => <option key={d.name} value={d.name} disabled={!!d.why}>{d.name}{d.why ? ` (${d.why.replace(`${d.name} `, "").replace(/\.$/, "")})` : ""}</option>)}</select></Field>
      </>}
      {(ask.kind === "out" || ask.kind === "back") && <Field label={ask.kind === "out" ? `Start reading on ${v?.plate} (km)` : "End reading (km)"} htmlFor="step-km">
        <input id="step-km" inputMode="numeric" value={km} onChange={e => setKm(e.target.value.replace(/[^\d]/g, ""))} className={`${controlClass} h-10`} style={controlStyle()} /></Field>}
      {(ask.kind === "cancel" || ask.kind === "workshop") && <Field label={ask.kind === "cancel" ? "Why is it cancelled?" : "What is wrong with it?"} htmlFor="step-text">
        <input id="step-text" value={text} onChange={e => setText(e.target.value)} placeholder={ask.kind === "cancel" ? "Guest's flight was changed" : "Brakes squeal"} className={`${controlClass} h-10`} style={controlStyle()} /></Field>}
    </Dialog>
  );
}

// ─── Fleet home, concept A: the yard ─────────────────────────────────────────────────────────────────────────
export function FleetYard({ add, staffName, role, nav }: Props) {
  const [, redraw] = useState(0);
  const [ask, setAsk] = useState<Ask>();
  const by = { name: staffName, role };
  // A driver sees only their own trips (and none of the waiting requests).
  const mine = (t?: Trip) => !!t && (role !== "DRV" || t.driver === staffName);
  const waiting = role === "DRV" ? [] : trips().filter(t => t.status === "requested");
  const free = vehicles().filter(v => vehicleState(v.id) === "Available").length;
  const freeDrivers = driversToday().filter(d => !d.why).length;
  const drop = (tripId: string, vehicleId: string) => {
    const t = trips().find(x => x.id === tripId); if (!t || !isFleet(role)) return;
    if (vehicleState(vehicleId) !== "Available") return add({ type: "error", title: `${vehicle(vehicleId)?.plate} is not free. Drop the request on a free vehicle.` });
    setAsk({ kind: "assign", trip: t, vehicle: vehicleId });
  };
  return (
    <div>
      <Head title={`${free} ${free === 1 ? "vehicle" : "vehicles"} free, ${freeDrivers} ${freeDrivers === 1 ? "driver" : "drivers"} free`}
        sub={role === "DRV" ? "The yard and your trips. Fleet gives out the vehicles." : "Drag a waiting request onto a free vehicle, or use its button. Vehicles with a Maintenance job stay in the workshop until it's done."}
        actions={nav && <Main onClick={() => nav("dispatch-board", "Dispatch")}>Open dispatch</Main>} />
      <DragArea onDrop={drop}>
        <div className="flex flex-col gap-5 lg:flex-row">
          <section aria-label="Waiting to go" className="lg:w-[300px] lg:shrink-0">
            {role !== "DRV" && <h2 className="mb-2 text-base font-bold" style={{ fontFamily: display, color: TEXT }}>{waiting.length ? `${waiting.length} waiting to go` : "Nothing waiting"}</h2>}
            <div className="space-y-2.5">{waiting.map(t => (
              <DragCard key={t.id} id={t.id} label={`${t.id}, ${route(t)} at ${t.scheduledTime}`} className="rounded-[14px] border bg-white px-3.5 py-3" style={{ borderColor: LINE }}>
                <div className="flex justify-between text-xs" style={{ color: "#52625F" }}><span>{t.id}</span><b style={{ color: NEXURA_DEEP }}>{t.scheduledTime}</b></div>
                <p className="mt-1.5 text-sm font-semibold" style={{ color: TEXT }}>{route(t)}</p>
                <p className="text-xs" style={{ color: NEXURA_INK }}>{who(t)}</p>
                {isFleet(role) && <Plain className="mt-2.5 w-full" onPointerDown={e => e.stopPropagation()} onClick={() => setAsk({ kind: "assign", trip: t })}>Give a vehicle and driver</Plain>}
              </DragCard>))}</div>
            <h2 className="mb-1 mt-5 text-[15px] font-bold" style={{ fontFamily: display, color: TEXT }}>Drivers today</h2>
            {driversToday().map(d => <div key={d.name} className="flex items-center justify-between py-1.5 text-[13px]" style={{ borderTop: "1px solid #E6EEEC", color: TEXT }} title={d.why ?? undefined}>{d.name}<Pill s={d.state} /></div>)}
          </section>
          <section aria-label="The yard" className="grid min-w-0 flex-1 content-start gap-3.5 md:grid-cols-2">
            {vehicles().map(v => { const s = vehicleState(v.id), on = tripOn(v.id), t = mine(on) ? on : undefined, job = workshopJob(v.id), due = papersDue(v); return (
              <DropZone key={v.id} id={v.id} className="rounded-2xl bg-white px-5 py-4" style={{ border: s === "Available" ? "2px dashed #1BA39C" : `1px solid ${LINE}` }}>
                <div className="flex items-start justify-between gap-3"><div><b className="text-xl" style={{ fontFamily: display, letterSpacing: "-0.02em", color: TEXT }}>{v.plate}</b>
                  <p className="text-[13px]" style={{ color: NEXURA_INK }}>{v.make} {v.model}, {v.type.toLowerCase()}, {v.seats} seats</p></div><Pill s={s} /></div>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: "#2C403D" }}>
                  {job ? `In the workshop: ${job.title.split(": ").slice(1).join(": ")} (${job.id}, ${job.status.toLowerCase()}).` : t ? `${t.id} with ${t.driver}: ${route(t)}${isOut(t) ? `, out since the start reading ${t.odomStart?.toLocaleString()} km` : ` at ${t.scheduledTime}`}.` : on ? (isOut(on) ? "Out on a trip." : "Given to a trip.") : isFleet(role) ? "Free now. Drop a request here." : "Free now."}</p>
                <div className="mt-3 flex items-center justify-between gap-2 text-xs" style={{ color: "#52625F" }}>
                  <span>{v.odometer.toLocaleString()} km</span>
                  <span style={{ color: due.some(d => d.expired) ? "#9B1C1C" : undefined }}>{due.length ? due.map(d => `${d.what} ${d.expired ? "expired" : "due"} ${d.date}`).join(", ") : "Papers fine"}</span>
                </div>
                {isFleet(role) && s === "Available" && <Plain className="mt-3" onClick={() => setAsk({ kind: "workshop", vehicle: v })}>Send to the workshop</Plain>}
              </DropZone>); })}
            {!vehicles().length && <p className="text-sm" style={{ color: NEXURA_INK }}>No vehicles yet. Add them in Vehicles.</p>}
          </section>
        </div>
      </DragArea>
      {ask && <StepDialog ask={ask} by={by} add={add} onClose={() => setAsk(undefined)} onDone={() => { setAsk(undefined); redraw(n => n + 1); }} />}
    </div>
  );
}

// ─── Dispatch, concept C: waiting, out now, back today ───────────────────────────────────────────────────────
export function DispatchColumns({ add, staffName, role }: Props) {
  const [, redraw] = useState(0);
  const [ask, setAsk] = useState<Ask>();
  const by = { name: staffName, role };
  const mine = (t: Trip) => role !== "DRV" || t.driver === staffName;
  const all = trips().filter(mine);
  const cols: { title: string; list: Trip[] }[] = [
    { title: "Waiting to go", list: all.filter(t => t.status === "requested" || t.status === "assigned") },
    { title: "Out now", list: all.filter(isOut) },
    { title: "Back today", list: all.filter(t => t.day === today() && (t.status === "completed" || (t.status === "cancelled" && t.vehicle))) },
  ];
  const action = (t: Trip): { label: string; ask: Ask } | null =>
    t.status === "requested" ? (isFleet(role) ? { label: "Give a vehicle and driver", ask: { kind: "assign", trip: t } } : null)
      : t.status === "assigned" ? { label: "Send off with the start reading", ask: { kind: "out", trip: t } }
      : isOut(t) ? { label: "Back, with the end reading", ask: { kind: "back", trip: t } } : null;
  return (
    <div>
      <Head title="Dispatch" sub={role === "DRV" ? "Your trips today. Send yours off and close it when you are back." : "Give each waiting request a vehicle and a driver, send it off, and close it when it is back."}
        actions={isFleet(role) && <Main onClick={() => { downloadText(`trips-${today()}.csv`, tripsCsv()); add({ type: "success", title: "Trips exported" }); }}>Export trips</Main>} />
      <div className="grid items-start gap-4 lg:grid-cols-3">{cols.map(c => (
        <section key={c.title} aria-label={c.title} className="rounded-2xl p-3.5" style={{ backgroundColor: "#EEF4F3" }}>
          <div className="flex items-baseline justify-between px-1 pb-2.5"><h2 className="m-0 text-base font-bold" style={{ fontFamily: display, color: TEXT }}>{c.title}</h2><b className="text-[22px]" style={{ fontFamily: display, color: NEXURA_DEEP }}>{c.list.length}</b></div>
          {!c.list.length && <p className="px-1 pb-1 text-[13px]" style={{ color: NEXURA_INK }}>Nothing here.</p>}
          <div className="space-y-2">{c.list.map(t => { const a = action(t), v = vehicle(t.vehicle); return (
            <article key={t.id} className="rounded-xl border bg-white px-3.5 py-3" style={{ borderColor: LINE }}>
              <div className="flex justify-between text-xs" style={{ color: "#52625F" }}><span>{t.id}</span><b style={{ color: NEXURA_DEEP }}>{t.status === "cancelled" ? "Cancelled" : t.scheduledTime}</b></div>
              <p className="mt-1 text-sm font-semibold" style={{ color: TEXT }}>{route(t)}</p>
              <p className="text-xs" style={{ color: NEXURA_INK }}>{v ? `${v.plate} with ${t.driver}` : who(t)}{t.odomStart !== undefined ? `, start ${t.odomStart.toLocaleString()} km` : ""}{distanceKm(t) !== undefined ? `, ${distanceKm(t)} km` : ""}{t.status === "cancelled" ? `. ${t.cancelNote}` : ""}</p>
              {(a || (isFleet(role) && c.title !== "Back today")) && <div className="mt-2.5 flex gap-2">
                {a && <Plain className="flex-1" onClick={() => setAsk(a.ask)}>{a.label}</Plain>}
                {isFleet(role) && c.title !== "Back today" && <Plain danger onClick={() => setAsk({ kind: "cancel", trip: t })}>Cancel</Plain>}
              </div>}
            </article>); })}</div>
        </section>))}</div>
      {ask && <StepDialog ask={ask} by={by} add={add} onClose={() => setAsk(undefined)} onDone={() => { setAsk(undefined); redraw(n => n + 1); }} />}
    </div>
  );
}

// ─── Trips: every trip that got a vehicle, with the PRD's export ─────────────────────────────────────────────
export function TripsScreen({ add, role, staffName }: Props) {
  const [picked, setPicked] = useState<string>();
  const [q, setQ] = useState("");
  const rows = trips().filter(t => t.vehicle && (role !== "DRV" || t.driver === staffName) && (!q || `${t.id} ${route(t)} ${t.driver} ${vehicle(t.vehicle)?.plate}`.toLowerCase().includes(q.toLowerCase())));
  const sel = rows.find(t => t.id === picked);
  useShortcuts({ Escape: () => setPicked(undefined) });
  return (
    <div>
      <Head title="Trips" sub={`${rows.length} trips with a vehicle. Select one to see its steps.`}
        actions={<Main onClick={() => { downloadText(`trips-${today()}.csv`, tripsCsv(rows)); add({ type: "success", title: `${rows.length} trips exported` }); }}>Export to CSV</Main>} />
      <SplitView rows={rows} rowKey={t => t.id} selected={picked} onSelect={setPicked} rowLabel={t => `${t.id}, ${route(t)}`} empty="No trips match."
        toolbar={<input aria-label="Search trips" value={q} onChange={e => setQ(e.target.value)} placeholder="Search by trip, place, driver or plate" className={`${controlClass} h-9 max-w-sm`} style={controlStyle()} />}
        columns={[
          { label: "Trip", cell: t => <span className="font-semibold">{t.id}</span> }, { label: "Route", cell: route }, { label: "Vehicle", cell: t => vehicle(t.vehicle)?.plate ?? t.vehicle },
          { label: "Driver", cell: t => t.driver }, { label: "Status", cell: t => t.status.replace("-", " ") }, { label: "Km", cell: t => distanceKm(t) ?? "" },
        ]}
        detail={sel && <div className="p-5">
          <h2 className="m-0 text-lg font-bold" style={{ fontFamily: display, color: TEXT }}>{sel.id}</h2><p className="text-sm" style={{ color: NEXURA_INK }}>{route(sel)} at {sel.scheduledTime}. {who(sel)}.</p>
          <ol className="mt-4 space-y-2 text-sm">{sel.events.map((e, i) => <li key={i} style={{ color: TEXT }}><b>{e.time}</b> {e.event}, {e.actor}{e.note ? `. ${e.note}` : ""}</li>)}</ol>
        </div>} />
    </div>
  );
}

// ─── Vehicles: the register ──────────────────────────────────────────────────────────────────────────────────
export function VehiclesScreen({ add, staffName, role }: Props) {
  const [, redraw] = useState(0);
  const [picked, setPicked] = useState<string>();
  const [ask, setAsk] = useState<Ask>();
  const sel = vehicles().find(v => v.id === picked);
  useShortcuts({ Escape: () => setPicked(undefined) });
  const exportRows = () => toCsv([["Plate", "Vehicle", "Seats", "State", "Odometer km", "Licence", "Insurance", "Roadworthiness", "Fuel per km"],
    ...vehicles().map(v => [v.plate, `${v.make} ${v.model}`, v.seats, vehicleState(v.id), v.odometer, v.papers.licence, v.papers.insurance, v.papers.roadworthiness, costPerKm(v.id) ?? ""])]);
  return (
    <div>
      <Head title="Vehicles" sub="The hotel's vehicles, their state, papers and running cost."
        actions={<Main onClick={() => { downloadText(`vehicles-${today()}.csv`, exportRows()); add({ type: "success", title: "Vehicles exported" }); }}>Export to CSV</Main>} />
      <SplitView rows={vehicles()} rowKey={v => v.id} selected={picked} onSelect={setPicked} rowLabel={v => `${v.plate}, ${v.make} ${v.model}`} empty="No vehicles yet."
        columns={[
          { label: "Plate", cell: v => <span className="font-semibold">{v.plate}</span> }, { label: "Vehicle", cell: v => `${v.make} ${v.model}` },
          { label: "State", cell: v => <Pill s={vehicleState(v.id)} /> }, { label: "Odometer", cell: v => `${v.odometer.toLocaleString()} km` },
          { label: "Papers", cell: v => { const d = papersDue(v); return d.length ? <span style={{ color: d.some(x => x.expired) ? "#9B1C1C" : "#8A4B00" }}>{d.map(x => x.what).join(", ")}</span> : "Fine"; } },
        ]}
        detail={sel && <div className="p-5">
          <div className="flex items-start justify-between gap-3"><div><h2 className="m-0 text-lg font-bold" style={{ fontFamily: display, color: TEXT }}>{sel.plate}</h2>
            <p className="text-sm" style={{ color: NEXURA_INK }}>{sel.make} {sel.model}, {sel.type.toLowerCase()}, {sel.seats} seats</p></div><Pill s={vehicleState(sel.id)} /></div>
          {[["Odometer", `${sel.odometer.toLocaleString()} km`], ["Licence until", sel.papers.licence], ["Insurance until", sel.papers.insurance], ["Roadworthiness until", sel.papers.roadworthiness],
            ["Fuel per km", costPerKm(sel.id) !== null ? naira(costPerKm(sel.id)!) : "No finished trips yet"], ["Workshop", workshopJob(sel.id) ? `${workshopJob(sel.id)!.id}, ${workshopJob(sel.id)!.status.toLowerCase()}` : "Not in the workshop"]]
            .map(([k, val]) => <div key={k} className="flex justify-between gap-3 py-2 text-sm" style={{ borderTop: "1px solid #EEF3F2" }}><span style={{ color: NEXURA_INK }}>{k}</span><span style={{ color: TEXT }}>{val}</span></div>)}
          {isFleet(role) && vehicleState(sel.id) === "Available" && <Plain className="mt-4" onClick={() => setAsk({ kind: "workshop", vehicle: sel })}>Send to the workshop</Plain>}
        </div>} />
      {ask && <StepDialog ask={ask} by={{ name: staffName, role }} add={add} onClose={() => setAsk(undefined)} onDone={() => { setAsk(undefined); redraw(n => n + 1); }} />}
    </div>
  );
}

// ─── Fuel ────────────────────────────────────────────────────────────────────────────────────────────────────
export function FuelScreen({ add, staffName, role }: Props) {
  const [, redraw] = useState(0);
  const first = vehicles()[0];
  const [f, setF] = useState({ vehicle: first?.id ?? "", litres: "", price: "", odometer: String(first?.odometer ?? ""), station: "" });
  const list = fills();
  const spent = useMemo(() => list.reduce((s, x) => s + x.total, 0), [list.length]);
  const pick = (id: string) => setF(p => ({ ...p, vehicle: id, odometer: String(vehicle(id)?.odometer ?? "") }));
  const save = () => {
    const r = logFuel({ name: staffName, role }, { vehicle: f.vehicle, litres: Number(f.litres), pricePerLitre: Number(f.price), odometer: Number(f.odometer), station: f.station });
    if (typeof r === "string") add({ type: "error", title: r }); else { add({ type: "success", title: `Fill recorded: ${naira(r.total)}` }); setF(p => ({ ...p, litres: "", price: "", station: "", odometer: String(vehicle(p.vehicle)?.odometer ?? "") })); redraw(n => n + 1); }
  };
  const num = (k: "litres" | "price" | "odometer") => (e: React.ChangeEvent<HTMLInputElement>) => setF(p => ({ ...p, [k]: e.target.value.replace(/[^\d.]/g, "") }));
  return (
    <div>
      <Head title="Fuel" sub={`${list.length} ${list.length === 1 ? "fill" : "fills"} recorded, ${naira(spent)} in all. Cost per km counts only finished trips.`}
        actions={<Main onClick={() => { downloadText(`fuel-${today()}.csv`, fuelCsv()); add({ type: "success", title: "Fuel exported" }); }}>Export to CSV</Main>} />
      <section aria-label="Record a fill" className="mb-5 rounded-2xl border bg-white p-5" style={{ borderColor: LINE }}>
        <div className="grid gap-4 md:grid-cols-5">
          <Field label="Vehicle" htmlFor="fuel-veh"><select id="fuel-veh" value={f.vehicle} onChange={e => pick(e.target.value)} className={`${controlClass} h-10`} style={controlStyle()}>{vehicles().map(v => <option key={v.id} value={v.id}>{v.plate}</option>)}</select></Field>
          <Field label="Litres" htmlFor="fuel-l"><input id="fuel-l" inputMode="decimal" value={f.litres} onChange={num("litres")} className={`${controlClass} h-10`} style={controlStyle()} /></Field>
          <Field label="Price per litre (₦)" htmlFor="fuel-p"><input id="fuel-p" inputMode="decimal" value={f.price} onChange={num("price")} className={`${controlClass} h-10`} style={controlStyle()} /></Field>
          <Field label="Odometer (km)" htmlFor="fuel-o"><input id="fuel-o" inputMode="numeric" value={f.odometer} onChange={num("odometer")} className={`${controlClass} h-10`} style={controlStyle()} /></Field>
          <Field label="Station (optional)" htmlFor="fuel-s"><input id="fuel-s" value={f.station} onChange={e => setF(p => ({ ...p, station: e.target.value }))} className={`${controlClass} h-10`} style={controlStyle()} /></Field>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 text-sm" style={{ color: NEXURA_INK }}><span>{Number(f.litres) > 0 && Number(f.price) > 0 ? `Total ${naira(Math.round(Number(f.litres) * Number(f.price)))}` : "Total shows here"}</span><Main onClick={save}>Record the fill</Main></div>
      </section>
      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <section aria-label="Fills" className="overflow-x-auto rounded-2xl border bg-white" style={{ borderColor: LINE }}>
          <table className="w-full text-left text-sm"><thead><tr style={{ color: NEXURA_INK }}>{["Day", "Vehicle", "Litres", "Per litre", "Total", "Odometer", "By"].map(h => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
            <tbody>{list.map(x => <tr key={x.id} style={{ borderTop: "1px solid #EEF3F2", color: TEXT }}><td className="px-4 py-2.5">{x.day}</td><td className="px-4">{vehicle(x.vehicle)?.plate}</td><td className="px-4">{x.litres}</td><td className="px-4">{naira(x.pricePerLitre)}</td><td className="px-4 font-semibold">{naira(x.total)}</td><td className="px-4">{x.odometer.toLocaleString()}</td><td className="px-4">{x.by}</td></tr>)}
              {!list.length && <tr><td colSpan={7} className="px-4 py-6" style={{ color: NEXURA_INK }}>No fills yet. Record the first one above.</td></tr>}</tbody></table>
        </section>
        <section aria-label="Cost per km" className="self-start rounded-2xl border bg-white px-5 py-4" style={{ borderColor: LINE }}>
          <h2 className="m-0 mb-1 text-base font-bold" style={{ fontFamily: display, color: TEXT }}>Fuel per km</h2>
          {vehicles().map(v => <div key={v.id} className="flex justify-between py-2 text-sm" style={{ borderTop: "1px solid #EEF3F2", color: TEXT }}><span>{v.plate}</span><span>{costPerKm(v.id) !== null ? naira(costPerKm(v.id)!) : "—"}</span></div>)}
        </section>
      </div>
    </div>
  );
}

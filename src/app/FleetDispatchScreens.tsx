// Fleet on the data (PRD E5, B): the yard (concept A, the Fleet home), Dispatch in three columns (concept C),
// and Trips, Vehicles and Fuel with real exports. Every change goes through mock/dispatch, vehicles and fuel.
import { useMemo, useState } from "react";
import type { Role, Screen, Toast } from "./constants";
import { display } from "./constants";
import { NEXURA_DEEP } from "./AuthFrame";
import { MainButton as Main, PlainButton as Plain, PageHead as Head, LINE, Figure } from "./suite/kit";
import { DataTable, DetailCard, Drawer, Facts, FilterBar } from "./suite/layouts";
import { NUM, StatusPill } from "./suite/glass";
import { BRAND_COLOR, INK, STATUS, SURFACE } from "./tokens";
import { Dialog, DragArea, DragCard, DropZone, Field, controlClass, controlStyle, downloadText } from "./ui";
import { assignTrip, cancelTrip, completeTrip, dispatchTrip, distanceKm, today, tripsCsv } from "./mock/dispatch";
import { trips, type Trip } from "./mock/fleet";
import { costPerKm, fills, fuelCsv, logFuel } from "./mock/fuel";
import { addVehicle, fleetDrivers, licenceOf, setLicence, updatePapers, type NewVehicle } from "./mock/vehicles";
import { toCsv } from "./mock/csv";
import { driversToday, isOut, papersDue, sendToWorkshop, tripOn, vehicle, vehicleState, vehicles, workshopJob, type DriverState, type Vehicle, type VehicleState } from "./mock/vehicles";

type Add = (t: Omit<Toast, "id">) => void;
type Props = { add: Add; staffName: string; role: Role; nav?: (screen: Screen, label: string, param?: string) => void };
type Ask = { kind: "assign"; trip: Trip; vehicle?: string } | { kind: "out" | "back" | "cancel"; trip: Trip } | { kind: "workshop"; vehicle: Vehicle };
const naira = (n: number) => `₦${n.toLocaleString()}`;
type Tone = keyof typeof STATUS;
const PILL: Record<VehicleState | DriverState, Tone> = {
  Available: "ready", Out: "checkedIn", Assigned: "inspect", Maintenance: "outOfOrder",
  Free: "ready", Booked: "inspect", "On a trip": "checkedIn", "Not in": "outOfOrder", "Can't drive": "vip",
};
const Pill = ({ s }: { s: keyof typeof PILL }) => <StatusPill status={PILL[s]} label={s} />;
const TRIP_TONE: Record<string, Tone> = { requested: "inspect", assigned: "group", "in-progress": "checkedIn", completed: "ready", cancelled: "vip" };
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

// ─── Register dialogs: add a vehicle, renew its papers, record a driver's licence ───────────────────────────
const input = (id: string, value: string, set: (v: string) => void, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
  <input id={id} value={value} onChange={e => set(e.target.value)} className={`${controlClass} h-10`} style={controlStyle()} {...extra} />;
const PAPER_LABEL = { licence: "Vehicle licence until", insurance: "Insurance until", roadworthiness: "Roadworthiness until" } as const;
function PapersFields({ papers, set }: { papers: Vehicle["papers"]; set: (p: Vehicle["papers"]) => void }) {
  return <div className="grid gap-4 sm:grid-cols-3">{(Object.keys(PAPER_LABEL) as (keyof Vehicle["papers"])[]).map(k =>
    <Field key={k} label={PAPER_LABEL[k]} htmlFor={`pp-${k}`}>{input(`pp-${k}`, papers[k], v => set({ ...papers, [k]: v }), { type: "date" })}</Field>)}</div>;
}
function VehicleDialog({ by, add, onDone, onClose }: { by: { name: string; role: Role }; add: Add; onDone: (id: string) => void; onClose: () => void }) {
  const [f, setF] = useState({ plate: "", make: "", model: "", type: "Saloon", seats: "4", odometer: "" });
  const [papers, setPapers] = useState<Vehicle["papers"]>({ licence: "", insurance: "", roadworthiness: "" });
  const set = (k: keyof typeof f) => (v: string) => setF(p => ({ ...p, [k]: k === "seats" || k === "odometer" ? v.replace(/[^\d]/g, "") : v }));
  const save = () => {
    const v: NewVehicle = { ...f, seats: Number(f.seats), odometer: f.odometer === "" ? NaN : Number(f.odometer), papers };
    const r = addVehicle(by, v);
    if (typeof r === "string") add({ type: "error", title: r }); else { add({ type: "success", title: `${r.plate} added to the register` }); onDone(r.id); }
  };
  return <Dialog title="Add a vehicle" wide sub="It goes on the register as free. Papers due within 30 days show in amber." onClose={onClose}
    footer={<><Plain onClick={onClose}>Cancel</Plain><Main onClick={save}>Add the vehicle</Main></>}>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Plate number" htmlFor="nv-plate">{input("nv-plate", f.plate, set("plate"), { placeholder: "ABJ 123 XA" })}</Field>
      <Field label="Type" htmlFor="nv-type"><select id="nv-type" value={f.type} onChange={e => set("type")(e.target.value)} className={`${controlClass} h-10`} style={controlStyle()}>
        {["Saloon", "SUV", "Van", "Bus", "Pickup"].map(t => <option key={t}>{t}</option>)}</select></Field>
      <Field label="Make" htmlFor="nv-make">{input("nv-make", f.make, set("make"), { placeholder: "Toyota" })}</Field>
      <Field label="Model" htmlFor="nv-model">{input("nv-model", f.model, set("model"), { placeholder: "Camry" })}</Field>
      <Field label="Seats" htmlFor="nv-seats">{input("nv-seats", f.seats, set("seats"), { inputMode: "numeric" })}</Field>
      <Field label="Odometer now (km)" htmlFor="nv-odo">{input("nv-odo", f.odometer, set("odometer"), { inputMode: "numeric" })}</Field>
    </div>
    <div className="mt-4"><PapersFields papers={papers} set={setPapers} /></div>
  </Dialog>;
}
function PapersDialog({ v, by, add, onDone, onClose }: { v: Vehicle; by: { name: string; role: Role }; add: Add; onDone: () => void; onClose: () => void }) {
  const [papers, setPapers] = useState<Vehicle["papers"]>({ ...v.papers });
  const save = () => { const r = updatePapers(by, v.id, papers); if (r) add({ type: "error", title: r }); else { add({ type: "success", title: `${v.plate}'s papers updated` }); onDone(); } };
  return <Dialog title={`Renew ${v.plate}'s papers`} wide sub="Put in the new dates from the renewed papers." onClose={onClose}
    footer={<><Plain onClick={onClose}>Cancel</Plain><Main onClick={save}>Save the dates</Main></>}><PapersFields papers={papers} set={setPapers} /></Dialog>;
}
function LicenceDialog({ name, by, add, onDone, onClose }: { name: string; by: { name: string; role: Role }; add: Add; onDone: () => void; onClose: () => void }) {
  const l = licenceOf(name);
  const [no, setNo] = useState(l?.no ?? ""), [exp, setExp] = useState(l?.expires ?? "");
  const save = () => { const r = setLicence(by, name, no, exp); if (r) add({ type: "error", title: r }); else { add({ type: "success", title: `${name}'s driving licence saved` }); onDone(); } };
  return <Dialog title={`${l ? "Renew" : "Record"} ${name}'s driving licence`} sub="A driver can only be given a trip while their licence is in date." onClose={onClose}
    footer={<><Plain onClick={onClose}>Cancel</Plain><Main onClick={save}>Save the licence</Main></>}>
    <Field label="Licence number" htmlFor="dl-no">{input("dl-no", no, setNo, { placeholder: "FCT/DL/2026/00001" })}</Field>
    <Field label="Runs out on" htmlFor="dl-exp">{input("dl-exp", exp, setExp, { type: "date" })}</Field>
  </Dialog>;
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
            {role !== "DRV" && <h2 className="mb-2 text-base font-bold" style={{ fontFamily: display, color: INK.primary }}>{waiting.length ? `${waiting.length} waiting to go` : "Nothing waiting"}</h2>}
            <div className="space-y-2.5">{waiting.map(t => (
              <DragCard key={t.id} id={t.id} label={`${t.id}, ${route(t)} at ${t.scheduledTime}`} className="rounded-[14px] border bg-white px-3.5 py-3" style={{ borderColor: LINE }}>
                <div className="flex justify-between text-xs" style={{ color: INK.caption }}><span>{t.id}</span><b style={{ color: NEXURA_DEEP }}>{t.scheduledTime}</b></div>
                <p className="mt-1.5 text-sm font-semibold" style={{ color: INK.primary }}>{route(t)}</p>
                <p className="text-xs" style={{ color: INK.caption }}>{who(t)}</p>
                {isFleet(role) && <Plain className="mt-2.5 w-full" onPointerDown={e => e.stopPropagation()} onClick={() => setAsk({ kind: "assign", trip: t })}>Give a vehicle and driver</Plain>}
              </DragCard>))}</div>
            <h2 className="mb-1 mt-5 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>Drivers today</h2>
            {driversToday().map(d => <div key={d.name} className="flex items-center justify-between py-1.5 text-[13px]" style={{ borderTop: `1px solid ${SURFACE.line}`, color: INK.primary }} title={d.why ?? undefined}>{d.name}<Pill s={d.state} /></div>)}
          </section>
          <section aria-label="The yard" className="grid min-w-0 flex-1 content-start gap-3.5 md:grid-cols-2">
            {vehicles().map(v => { const s = vehicleState(v.id), on = tripOn(v.id), t = mine(on) ? on : undefined, job = workshopJob(v.id), due = papersDue(v); return (
              <DropZone key={v.id} id={v.id} className="rounded-2xl bg-white px-5 py-4" style={{ border: s === "Available" ? `2px dashed ${BRAND_COLOR.solid}` : `1px solid ${LINE}` }}>
                <div className="flex items-start justify-between gap-3"><div><b className="text-xl" style={{ fontFamily: display, letterSpacing: "-0.02em", color: INK.primary }}>{v.plate}</b>
                  <p className="text-[13px]" style={{ color: INK.caption }}>{v.make} {v.model}, {v.type.toLowerCase()}, {v.seats} seats</p></div><Pill s={s} /></div>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: INK.secondary }}>
                  {job ? `In the workshop: ${job.title.split(": ").slice(1).join(": ")} (${job.id}, ${job.status.toLowerCase()}).` : t ? `${t.id} with ${t.driver}: ${route(t)}${isOut(t) ? `, out since the start reading ${t.odomStart?.toLocaleString()} km` : ` at ${t.scheduledTime}`}.` : on ? (isOut(on) ? "Out on a trip." : "Given to a trip.") : isFleet(role) ? "Free now. Drop a request here." : "Free now."}</p>
                <div className="mt-3 flex items-center justify-between gap-2 text-xs" style={{ color: INK.caption }}>
                  <span>{v.odometer.toLocaleString()} km</span>
                  <span style={{ color: due.some(d => d.expired) ? STATUS.vip.ink : undefined }}>{due.length ? due.map(d => `${d.what} ${d.expired ? "expired" : "due"} ${d.date}`).join(", ") : "Papers fine"}</span>
                </div>
                {isFleet(role) && s === "Available" && <Plain className="mt-3" onClick={() => setAsk({ kind: "workshop", vehicle: v })}>Send to the workshop</Plain>}
              </DropZone>); })}
            {!vehicles().length && <p className="text-sm" style={{ color: INK.caption }}>No vehicles yet. Add them in Vehicles.</p>}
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
        <section key={c.title} aria-label={c.title} className="rounded-2xl p-3.5" style={{ backgroundColor: SURFACE.subtle }}>
          <div className="flex items-baseline justify-between px-1 pb-2.5"><h2 className="m-0 text-base font-bold" style={{ fontFamily: display, color: INK.primary }}>{c.title}</h2><b className="text-[22px]" style={{ fontFamily: display, color: NEXURA_DEEP }}>{c.list.length}</b></div>
          {!c.list.length && <p className="px-1 pb-1 text-[13px]" style={{ color: INK.caption }}>Nothing here.</p>}
          <div className="space-y-2">{c.list.map(t => { const a = action(t), v = vehicle(t.vehicle); return (
            <article key={t.id} className="rounded-xl border bg-white px-3.5 py-3" style={{ borderColor: LINE }}>
              <div className="flex justify-between text-xs" style={{ color: INK.caption }}><span>{t.id}</span><b style={{ color: NEXURA_DEEP }}>{t.status === "cancelled" ? "Cancelled" : t.scheduledTime}</b></div>
              <p className="mt-1 text-sm font-semibold" style={{ color: INK.primary }}>{route(t)}</p>
              <p className="text-xs" style={{ color: INK.caption }}>{v ? `${v.plate} with ${t.driver}` : who(t)}{t.odomStart !== undefined ? `, start ${t.odomStart.toLocaleString()} km` : ""}{distanceKm(t) !== undefined ? `, ${distanceKm(t)} km` : ""}{t.status === "cancelled" ? `. ${t.cancelNote}` : ""}</p>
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
  const [chip, setChip] = useState("All");
  const all = trips().filter(t => t.vehicle && (role !== "DRV" || t.driver === staffName));
  const rows = all.filter(t => (chip === "All" || t.status === chip) && (!q.trim() || `${t.id} ${route(t)} ${t.driver} ${vehicle(t.vehicle)?.plate}`.toLowerCase().includes(q.trim().toLowerCase())));
  const sel = all.find(t => t.id === picked);
  const states = ["All", ...[...new Set(all.map(t => t.status))]];
  return (
    <div>
      <Head title="Trips" sub={`${all.length} trips with a vehicle. Select one to see its steps.`}
        actions={<Main onClick={() => { downloadText(`trips-${today()}.csv`, tripsCsv(rows)); add({ type: "success", title: `${rows.length} trips exported` }); }}>Export to CSV</Main>} />
      <FilterBar query={q} onQuery={setQ} placeholder="Search by trip, place, driver or plate"
        chips={states.map(c => ({ id: c, label: c === "All" ? "All" : c.replace("-", " ").replace(/^./, x => x.toUpperCase()), count: c === "All" ? all.length : all.filter(t => t.status === c).length }))} chip={chip} onChip={setChip} />
      <DataTable rows={rows} rowKey={t => t.id} rowLabel={t => `${t.id}, ${route(t)}`} onRow={t => setPicked(t.id)}
        empty={{ title: "No trips match", body: "Try another search or status." }}
        columns={[
          { label: "Trip", cell: t => <span className="min-w-0"><b style={{ color: INK.primary }}>{t.id}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{t.day} {t.scheduledTime}</span></span> },
          { label: "Route", cell: route },
          { label: "Vehicle", cell: t => vehicle(t.vehicle)?.plate ?? t.vehicle, phoneHide: true },
          { label: "Driver", cell: t => t.driver, phoneHide: true },
          { label: "Km", cell: t => <span style={NUM}>{distanceKm(t) ?? ""}</span>, align: "right", phoneHide: true },
          { label: "Status", cell: t => <StatusPill status={TRIP_TONE[t.status] ?? "group"} label={t.status.replace("-", " ").replace(/^./, x => x.toUpperCase())} /> },
        ]} />
      {sel && <Drawer eyebrow={`${route(sel)} at ${sel.scheduledTime}`} title={sel.id} onClose={() => setPicked(undefined)}>
        <div className="space-y-4">
          <DetailCard title="The trip">
            <Facts rows={[["For", who(sel)], ["Vehicle", vehicle(sel.vehicle)?.plate ?? "Not given"], ["Driver", sel.driver ?? "Not given"], ["Distance", distanceKm(sel) !== undefined ? `${distanceKm(sel)} km` : "Not back yet"],
              ["Status", <StatusPill status={TRIP_TONE[sel.status] ?? "group"} label={sel.status.replace("-", " ")} />]]} />
          </DetailCard>
          <DetailCard title="Steps">
            <ol className="m-0 list-none space-y-2 p-0 text-[13px]">{sel.events.map((e, i) => <li key={i} style={{ color: INK.primary }}><b style={NUM}>{e.time}</b> {e.event}, {e.actor}{e.note ? `. ${e.note}` : ""}</li>)}</ol>
          </DetailCard>
        </div>
      </Drawer>}
    </div>
  );
}

// ─── Vehicles: the register ──────────────────────────────────────────────────────────────────────────────────
export function VehiclesScreen({ add, staffName, role }: Props) {
  const [, redraw] = useState(0);
  const [picked, setPicked] = useState<string>();
  const [ask, setAsk] = useState<Ask>();
  const [form, setForm] = useState<{ kind: "vehicle" } | { kind: "papers"; v: Vehicle } | { kind: "licence"; name: string }>();
  const [q, setQ] = useState("");
  const all = vehicles();
  const by = { name: staffName, role };
  const closeForm = () => { setForm(undefined); redraw(n => n + 1); };
  const rows = all.filter(v => !q.trim() || `${v.plate} ${v.make} ${v.model} ${v.type}`.toLowerCase().includes(q.trim().toLowerCase()));
  const sel = all.find(v => v.id === picked);
  const exportRows = () => toCsv([["Plate", "Vehicle", "Seats", "State", "Odometer km", "Licence", "Insurance", "Roadworthiness", "Fuel per km"],
    ...all.map(v => [v.plate, `${v.make} ${v.model}`, v.seats, vehicleState(v.id), v.odometer, v.papers.licence, v.papers.insurance, v.papers.roadworthiness, costPerKm(v.id) ?? ""])]);
  const papersCell = (v: Vehicle) => { const d = papersDue(v); return d.length ? <StatusPill status={d.some(x => x.expired) ? "vip" : "dirty"} label={`${d.map(x => x.what).join(", ").replace(/^./, c => c.toUpperCase())} ${d.some(x => x.expired) ? "expired" : "due"}`} /> : <StatusPill status="ready" label="Papers fine" />; };
  return (
    <div>
      <Head title="Vehicles" sub="The hotel's vehicles, their state, papers and running cost."
        actions={<>{all.length > 0 && <Plain onClick={() => { downloadText(`vehicles-${today()}.csv`, exportRows()); add({ type: "success", title: "Vehicles exported" }); }}>Export to CSV</Plain>}
          {isFleet(role) && <Main onClick={() => setForm({ kind: "vehicle" })}>Add a vehicle</Main>}</>} />
      {all.length > 0 && <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Free now" value={String(all.filter(v => vehicleState(v.id) === "Available").length)} note={`Of ${all.length} vehicles`} tone="ready" />
        <Figure label="Out or booked" value={String(all.filter(v => ["Out", "Assigned"].includes(vehicleState(v.id))).length)} note="On trips today" tone="checkedIn" />
        <Figure label="Papers due" value={String(all.filter(v => papersDue(v).length).length)} note="Licence, insurance, roadworthiness" tone={all.some(v => papersDue(v).some(d => d.expired)) ? "vip" : "dirty"} />
      </div>}
      <FilterBar query={q} onQuery={setQ} placeholder="Search plate, make or type" />
      <DataTable rows={rows} rowKey={v => v.id} rowLabel={v => `${v.plate}, ${v.make} ${v.model}`} onRow={v => setPicked(v.id)}
        empty={{ title: all.length ? "No vehicles match" : "No vehicles yet", body: all.length ? "Try another search." : isFleet(role) ? "Add the hotel's first vehicle with Add a vehicle." : "Fleet adds the hotel's vehicles here." }}
        columns={[
          { label: "Plate", cell: v => <span className="min-w-0"><b style={{ color: INK.primary }}>{v.plate}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{v.make} {v.model}, {v.seats} seats</span></span> },
          { label: "State", cell: v => <Pill s={vehicleState(v.id)} /> },
          { label: "Odometer", cell: v => <span style={NUM}>{v.odometer.toLocaleString()} km</span>, align: "right", phoneHide: true },
          { label: "Papers", cell: papersCell, phoneHide: true },
        ]} />
      {sel && <Drawer eyebrow={`${sel.make} ${sel.model}, ${sel.type.toLowerCase()}, ${sel.seats} seats`} title={sel.plate} onClose={() => setPicked(undefined)}
        footer={isFleet(role) ? <><Plain onClick={() => setForm({ kind: "papers", v: sel })}>Renew papers</Plain>
          {vehicleState(sel.id) === "Available" && <Plain onClick={() => setAsk({ kind: "workshop", vehicle: sel })}>Send to the workshop</Plain>}</> : undefined}>
        <div className="space-y-4">
          <DetailCard title="Now"><Facts rows={[["State", <Pill s={vehicleState(sel.id)} />], ["Odometer", `${sel.odometer.toLocaleString()} km`],
            ["Workshop", workshopJob(sel.id) ? `${workshopJob(sel.id)!.id}, ${workshopJob(sel.id)!.status.toLowerCase()}` : "Not in the workshop"],
            ["Fuel per km", costPerKm(sel.id) !== null ? naira(costPerKm(sel.id)!) : "No finished trips yet"]]} /></DetailCard>
          <DetailCard title="Papers"><Facts rows={[["Licence until", sel.papers.licence], ["Insurance until", sel.papers.insurance], ["Roadworthiness until", sel.papers.roadworthiness]]} />
            <div className="mt-2">{papersCell(sel)}</div></DetailCard>
        </div>
      </Drawer>}
      <div className="mt-5"><DetailCard title="Drivers and licences">
        <p className="mb-2 mt-0 text-[13px]" style={{ color: INK.caption }}>Drivers come from HR's staff list (Fleet department). A driver can only be given a trip while their licence is in date.</p>
        {fleetDrivers().length ? fleetDrivers().map(name => { const l = licenceOf(name), out = !!l && l.expires < today(); return (
          <div key={name} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]" style={{ borderTop: `1px solid ${SURFACE.line}`, color: INK.primary }}>
            <span className="min-w-0"><b>{name}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{l ? `${l.no}, runs out ${l.expires}` : "No licence on file"}</span></span>
            <span className="flex items-center gap-2"><StatusPill status={!l ? "dirty" : out ? "vip" : "ready"} label={!l ? "No licence" : out ? "Expired" : "In date"} />
              {isFleet(role) && <Plain onClick={() => setForm({ kind: "licence", name })}>{l ? "Renew" : "Record licence"}</Plain>}</span>
          </div>); })
          : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>No drivers yet. HR adds them to the staff list in the Fleet department with a job title such as Driver.</p>}
      </DetailCard></div>
      {ask && <StepDialog ask={ask} by={by} add={add} onClose={() => setAsk(undefined)} onDone={() => { setAsk(undefined); setPicked(undefined); redraw(n => n + 1); }} />}
      {form?.kind === "vehicle" && <VehicleDialog by={by} add={add} onClose={() => setForm(undefined)} onDone={id => { closeForm(); setPicked(id); }} />}
      {form?.kind === "papers" && <PapersDialog v={form.v} by={by} add={add} onClose={() => setForm(undefined)} onDone={closeForm} />}
      {form?.kind === "licence" && <LicenceDialog name={form.name} by={by} add={add} onClose={() => setForm(undefined)} onDone={closeForm} />}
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
        <div className="mt-3 flex items-center justify-between gap-3 text-sm" style={{ color: INK.caption }}><span>{Number(f.litres) > 0 && Number(f.price) > 0 ? `Total ${naira(Math.round(Number(f.litres) * Number(f.price)))}` : "Total shows here"}</span><Main onClick={save}>Record the fill</Main></div>
      </section>
      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className="min-w-0"><DataTable rows={list} rowKey={x => String(x.id)} rowLabel={x => `${x.day}, ${vehicle(x.vehicle)?.plate}, ${naira(x.total)}`}
          empty={{ title: "No fills yet", body: "Record the first one above." }}
          columns={[
            { label: "Day", cell: x => x.day },
            { label: "Vehicle", cell: x => <b style={{ color: INK.primary }}>{vehicle(x.vehicle)?.plate}</b> },
            { label: "Litres", cell: x => <span style={NUM}>{x.litres}</span>, align: "right", phoneHide: true },
            { label: "Per litre", cell: x => <span style={NUM}>{naira(x.pricePerLitre)}</span>, align: "right", phoneHide: true },
            { label: "Total", cell: x => <b style={NUM}>{naira(x.total)}</b>, align: "right" },
            { label: "Odometer", cell: x => <span style={NUM}>{x.odometer.toLocaleString()} km</span>, align: "right", phoneHide: true },
            { label: "By", cell: x => x.by, phoneHide: true },
          ]} /></div>
        <section aria-label="Cost per km" className="self-start rounded-2xl border bg-white px-5 py-4" style={{ borderColor: LINE }}>
          <h2 className="m-0 mb-1 text-base font-bold" style={{ fontFamily: display, color: INK.primary }}>Fuel per km</h2>
          {vehicles().map(v => <div key={v.id} className="flex justify-between py-2 text-sm" style={{ borderTop: `1px solid ${SURFACE.line}`, color: INK.primary }}><span>{v.plate}</span><span>{costPerKm(v.id) !== null ? naira(costPerKm(v.id)!) : "Not yet"}</span></div>)}
        </section>
      </div>
    </div>
  );
}

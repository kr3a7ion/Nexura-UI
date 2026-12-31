// Request a vehicle. A department trip goes to its supervisor or manager first; a guest trip goes straight to Fleet.
// Every field here is saved on the trip, so what the requester types is what Fleet and the driver read.
import { useState } from "react";
import { fmtDate, BUSINESS_DATE, PROPERTY_PROFILE, type Role, type Toast } from "./constants";
import { DateInput } from "./DateInput";
import { airports } from "./mock/extras";
import { requestTrip, type ChargeType, type Trip, type TripPriority } from "./mock/fleet";
import { ARRIVALS, STAYS } from "./mock/frontOffice";
import { PICKUP_MAX, bookPickup, pickupFare, whyNotPickup } from "./mock/guestServices";
import { levelOf, staffRecord } from "./mock/staff";
import { MainButton, PageHead, PlainButton } from "./suite/kit";
import { FormCard, FormFooter, isoDay } from "./suite/layouts";
import { NUM } from "./suite/glass";
import { INK } from "./tokens";
import { Field, Segmented, controlClass, controlStyle } from "./ui";

const FOR = ["My department", "A guest"] as const;
const GUEST_TRIPS = ["Airport transfer", "Car with driver"] as const;
const DIRECTIONS = ["To the hotel", "To the airport"] as const;
const PRIORITIES: readonly TripPriority[] = ["Normal", "Urgent", "Emergency"];
const ERRANDS = ["Procurement run", "Staff transport", "Bank or cash run", "Maintenance run", "Laundry and linen", "Event support", "Official errand"];
const USUAL_ERRAND: Record<string, string> = { Housekeeping: "Laundry and linen", Maintenance: "Maintenance run", Finance: "Bank or cash run", Restaurant: "Procurement run" };
/** The choice for a guest or client with no booking. */
const NO_BOOKING = "none";
const PAYS: [ChargeType, string][] = [["folio", "The guest's bill"], ["cash", "Cash to the driver"], ["complimentary", "Free, the hotel pays"]];

const blank = {
  // guest trip
  booking: "", name: "", airport: "", flight: "", fare: "", pays: "folio" as ChargeType,
  // department trip
  errand: "", from: "", costCentre: "", load: "",
  // both
  date: "", time: "", to: "", pax: "1", notes: "",
};
type Key = keyof typeof blank;

export function VehicleRequestForm({ add, nav, role, staffName }: {
  add: (t: Omit<Toast, "id">) => void; nav: (s: string, label: string) => void; role: Role; staffName: string;
}) {
  const dept = staffRecord(staffName)?.dept ?? "Management";
  const leads = role === "MGT" || levelOf(staffName) !== "Staff";
  const [whose, setWhose] = useState<(typeof FOR)[number]>("My department");
  const [kind, setKind] = useState<(typeof GUEST_TRIPS)[number]>("Airport transfer");
  const [direction, setDirection] = useState<(typeof DIRECTIONS)[number]>("To the hotel");
  const [priority, setPriority] = useState<TripPriority>("Normal");
  const [tried, setTried] = useState(false);
  const [f, setF] = useState({ ...blank, errand: USUAL_ERRAND[dept] ?? "Official errand", from: PROPERTY_PROFILE.name, date: isoDay(BUSINESS_DATE), airport: airports()[0]?.item ?? "" });
  const set = (k: Key) => (e: { target: { value: string } }) => setF(p => ({ ...p, [k]: e.target.value }));

  const forGuest = whose === "A guest", airport = forGuest && kind === "Airport transfer";
  const booked = !!f.booking && f.booking !== NO_BOOKING;
  const guests = [...STAYS.map(s => ({ id: s.id, label: `${s.guest}, room ${s.room}`, name: s.guest })), ...ARRIVALS.map(a => ({ id: a.id, label: `${a.guest}, arriving today`, name: a.guest }))];
  const guest = booked ? guests.find(g => g.id === f.booking)?.name ?? "" : f.name.trim();
  // Only someone with a booking has a bill to put it on.
  const pays = !booked && f.pays === "folio" ? "cash" : f.pays;
  const fare = pays === "complimentary" ? 0 : airport ? pickupFare(f.airport) : Number(f.fare.replace(/,/g, ""));
  // An airport trip for a booking has bookPickup's own limit, one van.
  const pax = Number(f.pax), mostPax = airport && booked ? PICKUP_MAX : 60;

  const errors: Partial<Record<Key, string>> = {
    ...(!f.time && { time: "Enter the time." }),
    ...(!airport && !f.date && { date: "Choose the day." }),
    ...(!airport && !f.to.trim() && { to: "Enter where it is going." }),
    ...(!(Number.isInteger(pax) && pax >= 1 && pax <= mostPax) && { pax: `Enter how many are travelling, 1 to ${mostPax}.` }),
    ...(!forGuest && !f.from.trim() && { from: "Enter where it leaves from." }),
    ...(forGuest && !f.booking && { booking: "Choose the guest." }),
    ...(forGuest && f.booking === NO_BOOKING && !guest && { name: "Enter the guest's or client's name." }),
    ...(airport && !pickupFare(f.airport) && { airport: "No airport fare is set yet. A manager adds it in Front Office Setup." }),
    ...(airport && !f.flight.trim() && { flight: "Enter the flight number." }),
    ...(forGuest && !airport && pays !== "complimentary" && !(fare > 0) && { fare: "Enter the price agreed with the guest." }),
  };
  const err = (k: Key) => (tried ? errors[k] : undefined);

  const send = () => {
    setTried(true);
    if (Object.keys(errors).length) return add({ type: "error", title: "Some details are missing", body: Object.values(errors)[0] });
    let trip: Trip | string;
    const notes = f.notes.trim() || undefined;
    if (airport && booked) {
      const p = { booking: f.booking, airport: f.airport, direction, time: f.time, flight: f.flight, pax, chargeType: pays, priority, notes };
      trip = whyNotPickup(p) ?? bookPickup(p, staffName, role);
    } else if (forGuest) trip = requestTrip({
      serviceL: airport ? "Airport Transfer" : "Charter", priority, guest, reservationRef: booked ? f.booking : undefined,
      pickup: airport && direction === "To the hotel" ? f.airport : PROPERTY_PROFILE.name,
      dropoff: !airport ? f.to.trim() : direction === "To the hotel" ? PROPERTY_PROFILE.name : f.airport,
      scheduledTime: airport ? f.time : `${fmtDate(f.date)} ${f.time}`, pax, flight: airport ? f.flight.trim().toUpperCase() : undefined,
      tripMode: airport ? "one-way" : "round-trip", chargeType: pays, quotedFare: fare, notes,
    }, staffName, role);
    else trip = requestTrip({
      serviceL: "Staff & Logistics", priority, pickup: f.from.trim(), dropoff: f.to.trim(), scheduledTime: `${fmtDate(f.date)} ${f.time}`, pax,
      tripMode: "round-trip", chargeType: "cost-centre", quotedFare: 0, costCentre: f.costCentre.trim() || undefined,
      notes: [f.errand, f.load.trim(), notes].filter(Boolean).join(". "),
    }, staffName, role);
    if (typeof trip === "string") return add({ type: "error", title: trip });
    add({ type: "success", title: `Request ${trip.id} sent`, body: trip.status === "waiting-department" ? `A ${dept} supervisor or manager signs it off, then Fleet approves it.` : "Fleet approves it, then gives it a vehicle and driver." });
    nav("vehicle-requests", "Vehicle Requests");
  };

  const input = (k: Key, placeholder?: string, p: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <input id={`vr-${k}`} value={f[k]} onChange={set(k)} placeholder={placeholder} aria-invalid={!!err(k) || undefined} className={controlClass} style={controlStyle(!!err(k))} {...p} />;
  const select = (k: Key, options: [string, string][], empty?: string, value: string = f[k]) =>
    <select id={`vr-${k}`} value={value} onChange={set(k)} aria-invalid={!!err(k) || undefined} className={controlClass} style={controlStyle(!!err(k))}>
      {empty && <option value="">{empty}</option>}{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>;
  const field = (k: Key, label: string, control: React.ReactNode, hint?: string, required = true) =>
    <Field label={label} htmlFor={`vr-${k}`} required={required} error={err(k)} hint={hint}>{control}</Field>;
  const pair = "grid gap-4 sm:grid-cols-2";

  const when = <>
    {!airport && field("date", "Day", <DateInput id="vr-date" value={f.date} onChange={set("date")} aria-invalid={!!err("date") || undefined} className={controlClass} style={controlStyle(!!err("date"))} />)}
    {field("time", airport ? (direction === "To the hotel" ? "Landing time" : "Leave the hotel at") : "Time", input("time", undefined, { type: "time" }))}
  </>;
  const people = field("pax", "People travelling", input("pax", undefined, { inputMode: "numeric" }));

  return (
    <div>
      <PageHead title="Request a vehicle" sub={forGuest ? "A guest trip goes straight to Fleet." : leads ? "You lead your department, so this goes straight to Fleet." : `A ${dept} supervisor or manager signs it off, then Fleet approves it.`} />
      <div className="max-w-[640px] space-y-5">
        <FormCard title="Who it is for">
          <div><Segmented label="Who it is for" options={FOR} value={whose} onChange={setWhose} /></div>
          {forGuest && <>
            <div>
              <div className="mb-1.5 text-sm font-medium" style={{ color: INK.primary }}>Kind of trip</div>
              <Segmented label="Kind of trip" options={GUEST_TRIPS} value={kind} onChange={setKind} />
            </div>
            {field("booking", "Guest", select("booking", [...guests.map(g => [g.id, g.label] as [string, string]), [NO_BOOKING, "Someone without a booking"]], "Choose a guest"))}
            {f.booking === NO_BOOKING && field("name", "Name", input("name", "Guest or client"))}
          </>}
          {!forGuest && <div className={pair}>
            {field("errand", "What it is for", select("errand", ERRANDS.map(e => [e, e])))}
            {field("costCentre", "Cost centre", input("costCentre", "For example HK-OPS-001"), undefined, false)}
          </div>}
        </FormCard>

        <FormCard title="The trip">
          {airport ? <>
            <Segmented label="Direction" options={DIRECTIONS} value={direction} onChange={setDirection} />
            <div className={pair}>
              {field("airport", "Airport", select("airport", airports().map(a => [a.item, a.item])))}
              {field("flight", "Flight", input("flight", "For example ET902"))}
              {when}{people}
            </div>
          </> : <div className={pair}>
            {when}
            {!forGuest && field("from", "Leaves from", input("from"))}
            {field("to", "Going to", input("to", forGuest ? "Places the guest wants to visit" : "Name and area"))}
            {people}
            {!forGuest && field("load", "What it carries", input("load", "For example 20 bags of linen"), undefined, false)}
          </div>}
          {field("notes", "Notes for the driver", <textarea id="vr-notes" rows={3} value={f.notes} onChange={set("notes")} placeholder="Who to meet, extra stops, help with luggage" className={`${controlClass} h-auto py-2.5`} style={controlStyle()} />, undefined, false)}
          <div>
            <div className="mb-1.5 text-sm font-medium" style={{ color: INK.primary }}>How soon</div>
            <Segmented label="How soon" options={PRIORITIES} value={priority} onChange={setPriority} />
          </div>
        </FormCard>

        {forGuest && <FormCard title="Who pays">
          <div className={pair}>
            {field("pays", "Paid by", select("pays", PAYS.filter(([v]) => v !== "folio" || booked), undefined, pays), pays === "folio" ? "It goes on the bill when the trip ends." : undefined)}
            {!airport && pays !== "complimentary" && field("fare", "Price agreed (₦)", input("fare", undefined, { inputMode: "numeric" }))}
          </div>
        </FormCard>}

        <FormFooter summary={forGuest && fare > 0 ? <><b className="text-[15px]" style={{ color: INK.primary, ...NUM }}>₦{fare.toLocaleString()}</b> {pays === "folio" ? "on the guest's bill" : "in cash"}</> : undefined}>
          <PlainButton onClick={() => nav("vehicle-requests", "Vehicle Requests")}>Cancel</PlainButton>
          <MainButton onClick={send}>Send request</MainButton>
        </FormFooter>
      </div>
    </div>
  );
}

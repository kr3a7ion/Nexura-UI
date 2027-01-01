// Walk-In Registration: a guest with no booking. One page asks for the stay, a room free for all of it, the guest, and
// then the signed registration card, the payment and the key, in the same order as Check-In. The stay pass beside it
// fills in, and the finished page shows the same pass complete.
import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, CalendarDays, ChevronDown, Lock, Plus } from "lucide-react";
import { BUSINESS_DATE, PROPERTY_PROFILE, fmtDate, type Toast } from "../constants";
import { CHIP, INK, STATUS, SURFACE, TONE } from "../tokens";
import { Field, controlClass, controlStyle } from "../ui";
import { TextOrDate } from "../DateInput";
import { requestApproval } from "../mock/approvals";
import { bookingPolicy } from "../mock/bookingPolicy";
import type { BookingDetails } from "../mock/frontOffice";
import { ID_TYPES, NATIONALITIES, NO_EXPIRY } from "../mock/guests";
import { rateChange, roomFree, typeAvailable, walkIn } from "../mock/hotel";
import { hkRooms } from "../mock/housekeeping";
import { isOutOfOrder } from "../mock/maintenance";
import { clock, guestsWord, signedWhere, stayTerms } from "../mock/papers";
import { ROOM_TYPES, roomPrice } from "../mock/property";
import { paymentAtCheckIn } from "../mock/quickCheckIn";
import { vatLabel, vatOf, withVat } from "../mock/tax";
import { settleCar } from "../mock/gate";
import type { SignCard } from "../mock/signLink";
import { cancelSigning } from "../mock/signing";
import { GuestCar, newCarDraft, plateOf, type CarDraft } from "./gate/GuestCar";
import { FinishedCheckIn } from "./finished";
import { NUM, StatusPill } from "./glass";
import { MainButton, PageHead, Panel, PlainButton } from "./kit";
import { CountField, KeyMaker, keyChoice, keyProblem, newKeyDraft } from "./KeyMaker";
import { FormFooter, isoDay } from "./layouts";
import { arrivalPapers, papersFor } from "./Paper";
import { PayNow, newPayDraft, payProblem } from "./PayNow";
import { RoomTiles } from "./RoomTiles";
import { GuestSigns, newSignDraft, signProblem } from "./signing/GuestSigns";
import { StayCard, SumRow, SumTotal, dayShort } from "./stayPass";

const DAY = 86400000, MOST_NIGHTS = 60;
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const nightsWord = (n: number) => `${n} night${n === 1 ? "" : "s"}`;
const whole = (s: string) => parseInt(s.replace(/\D/g, ""), 10) || 0;
const blankGuest = () => ({ firstName: "", lastName: "", phone: "", email: "", nationality: NATIONALITIES[0], idType: ID_TYPES[0], idNumber: "", idExpiry: "", address: "", company: "", requests: "" });
type Guest = ReturnType<typeof blankGuest>;

export function WalkInReg({ add, nav, staffName }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; staffName: string }) {
  const [nights, setNights] = useState(1), [adults, setAdults] = useState(1), [children, setChildren] = useState(0);
  const [typeName, setTypeName] = useState(""), [roomId, setRoomId] = useState("");
  const [guest, setGuest] = useState(blankGuest), [more, setMore] = useState(false);
  const [nextOpen, setNextOpen] = useState(false), [sign, setSign] = useState(newSignDraft), [ownDeposit, setOwnDeposit] = useState(""), [pay, setPay] = useState(newPayDraft), [key, setKey] = useState(newKeyDraft);
  const [askRate, setAskRate] = useState(false), [newRate, setNewRate] = useState(""), [why, setWhy] = useState("");
  const [doneId, setDoneId] = useState(""), [car, setCar] = useState<CarDraft>(newCarDraft);
  const reset = () => { setNights(1); setAdults(1); setChildren(0); setTypeName(""); setRoomId(""); setGuest(blankGuest()); setMore(false); setNextOpen(false); setSign(newSignDraft()); setOwnDeposit(""); setPay(newPayDraft()); setKey(newKeyDraft()); setAskRate(false); setNewRate(""); setWhy(""); setDoneId(""); setCar(newCarDraft()); };

  const leaves = new Date(BUSINESS_DATE.getFullYear(), BUSINESS_DATE.getMonth(), BUSINESS_DATE.getDate() + nights), people = adults + children;
  // Only rooms Housekeeping has cleaned, that nobody holds on any night of this stay and that take this many guests.
  // A type can be sold out while a room looks empty: guests who booked it have no room number yet.
  const sellable = new Set(ROOM_TYPES.map(t => t.name).filter(t => typeAvailable(t, BUSINESS_DATE, nights) > 0));
  const rooms = hkRooms().filter(r => r.guestState === "Vacant" && (r.hkSt === "Clean" || r.hkSt === "Inspected") && !isOutOfOrder(r.id) && people <= (ROOM_TYPES.find(t => t.name === r.type)?.maxOcc ?? people) && sellable.has(r.type) && roomFree(r.id, BUSINESS_DATE, nights))
    .sort((x, y) => Number(y.hkSt === "Inspected") - Number(x.hkSt === "Inspected") || x.id.localeCompare(y.id));
  const types = ROOM_TYPES.map(t => t.name).filter(t => rooms.some(r => r.type === t)), type = types.includes(typeName) ? typeName : types[0] ?? "";
  // A longer stay or more guests can rule the chosen room out, and then it is no longer chosen.
  const room = rooms.find(r => r.id === roomId), rate = roomPrice(room?.type ?? type);
  const net = room ? rate * nights : 0, total = net + vatOf(net), policy = bookingPolicy();
  const standard = policy.walkInFull ? total : withVat(room ? rate * Math.min(nights, policy.depositNights) : 0), deposit = ownDeposit.trim() ? whole(ownDeposit) : standard;
  const name = `${guest.firstName.trim()} ${guest.lastName.trim()}`.trim(), wanted = whole(newRate), asks = askRate && wanted > 0 && wanted !== rate;
  const expires = !NO_EXPIRY.includes(guest.idType), expired = expires && !!guest.idExpiry && guest.idExpiry < isoDay(BUSINESS_DATE);

  const needs = [!room && "a room", !guest.firstName.trim() && "first name", !guest.lastName.trim() && "last name", !guest.phone.trim() && !guest.email.trim() && "phone or email", !guest.idNumber.trim() && "ID number"].filter((x): x is string => !!x);
  const guestProblem = needs.length ? `Still needed: ${needs.join(", ")}.` : expired ? "This ID has expired. Ask the guest for another one." : "";
  const open = nextOpen && !guestProblem;
  // What the guest reads and signs. If any of it changes afterwards, they sign again.
  const card: SignCard | undefined = room && !guestProblem ? { guest: name, idType: guest.idType, idNumber: guest.idNumber.trim(), phone: guest.phone.trim(), adults, children,
    room: room.id, type: room.type, floor: room.floor, from: BUSINESS_DATE, to: leaves, nights, nightly: rate, total, terms: stayTerms(leaves) } : undefined;
  const unsigned = signProblem(sign, card), signedNow = sign.way !== "paper" && !unsigned ? sign.signed : undefined;
  // Clearing a detail the card needs, or leaving the page, takes this guest's card off the tablet.
  useEffect(() => { if (!open) cancelSigning(); return cancelSigning; }, [open]);
  if (doneId) return <FinishedCheckIn key={doneId} stayId={doneId} nextLabel="Next walk-in" onNext={id => id ? nav?.("check-in", "Check-In", id) : reset()} />;
  const problem = guestProblem || (open ? unsigned || (deposit > total ? "The deposit can't be more than the stay costs." : "") || payProblem(pay, deposit) || (askRate && !wanted ? "Enter the new rate, or keep the standard one." : asks && !why.trim() ? "Say why the rate should change." : "") || keyProblem(key) : "");

  const pickRoom = (id: string) => { if (id !== roomId) { setRoomId(id); setKey(newKeyDraft()); } };
  const patch = (p: Partial<Guest>) => setGuest(g => ({ ...g, ...p }));
  const finish = () => {
    if (problem || !room) return;
    const { firstName: _f, lastName: _l, idExpiry, ...rest } = guest;
    const details: BookingDetails = { ...Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v.trim()])), idExpiry: expires ? idExpiry : "", vehicle: plateOf(car), adults, children, signature: signedNow };
    const stay = walkIn({ guest: name, room: room.id, type: room.type, nights, rate, source: "Walk-in", details }, paymentAtCheckIn(deposit, pay.method, pay.method === "Cash" ? undefined : pay.ref.trim()), staffName, keyChoice(key));
    if (!stay) { add({ type: "error", title: `Room ${room.id} was just taken`, body: "Choose another room." }); setRoomId(""); return; }
    if (asks) requestApproval({ kind: "Rate override", dept: "Front Office", ref: stay.id, title: `${name}, room ${room.id}`, detail: `${naira(rate)} to ${naira(wanted)} a night for ${nightsWord(nights)}`, reason: why.trim(), requestedBy: staffName, change: rateChange(stay.id, wanted) });
    add({ type: "success", title: "Walk-in checked in", body: `${name} is in room ${room.id}.${asks ? " The new rate is waiting for approval." : ""}` });
    const carProblem = settleCar(stay.id, car); if (carProblem) add({ type: "error", title: carProblem, body: "Check the plate with the guest." });
    setDoneId(stay.id); papersFor(...arrivalPapers(stay.id, deposit > 0));
  };

  const field = (k: keyof Guest, label: string, placeholder = "", extra: { required?: boolean; type?: string; error?: string } = {}) =>
    <Field label={label} htmlFor={`wi-${k}`} required={extra.required} error={extra.error}><TextOrDate id={`wi-${k}`} type={extra.type ?? "text"} value={guest[k]} onChange={e => patch({ [k]: e.target.value })} placeholder={placeholder} className={controlClass} style={controlStyle(!!extra.error)} /></Field>;
  const select = (k: "nationality" | "idType", label: string, options: string[]) =>
    <Field label={label} htmlFor={`wi-${k}`}><select id={`wi-${k}`} value={guest[k]} onChange={e => patch({ [k]: e.target.value })} className={controlClass} style={controlStyle()}>{options.map(o => <option key={o}>{o}</option>)}</select></Field>;
  const count = (label: string, body: ReactNode) => <div><p className="m-0 mb-1.5 text-sm font-medium" style={{ color: INK.primary }}>{label}</p>{body}</div>;

  return <div>
    <PageHead title="Walk-in registration" sub="A guest with no booking. The stay pass fills in as you go." />
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <Panel title="1. The stay"><div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {count("Nights", <CountField label="Nights" value={nights} min={1} max={MOST_NIGHTS} onChange={setNights} word={nightsWord} />)}
          <Field label="Leaves" htmlFor="wi-leaves"><TextOrDate id="wi-leaves" type="date" value={isoDay(leaves)} onChange={e => { const n = Math.round((new Date(`${e.target.value}T00:00`).getTime() - new Date(`${isoDay(BUSINESS_DATE)}T00:00`).getTime()) / DAY); if (n >= 1 && n <= MOST_NIGHTS) setNights(n); }} className={controlClass} style={controlStyle()} /></Field>
          {count("Adults", <CountField label="Adults" value={adults} min={1} max={6} onChange={setAdults} />)}{count("Children", <CountField label="Children" value={children} min={0} max={6} onChange={setChildren} />)}
        </div></Panel>

        <Panel title={nights === 1 ? "2. A room that is free tonight" : `2. A room that is free for all ${nights} nights`}>
          {!rooms.length ? <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}><span>No clean room is free for {nightsWord(nights)} and {people} guest{people === 1 ? "" : "s"}. Try fewer nights, or put the guest on the waitlist.</span>{nav && <PlainButton onClick={() => nav("waitlist", "Waitlist")}>Open the waitlist</PlainButton>}</div> : <>
            <div role="group" aria-label="Room type" className="mt-1 flex flex-wrap gap-1.5">{types.map(t => <button key={t} type="button" aria-pressed={t === type} onClick={() => setTypeName(t)} className="h-8 rounded-[10px] border px-3 text-[12px] font-semibold" style={t === type ? CHIP.on : CHIP.off}>{t} <span style={NUM}>{rooms.filter(r => r.type === t).length}</span></button>)}</div>
            <RoomTiles label={`${type} rooms`} rooms={rooms.filter(r => r.type === type)} chosen={roomId} onChoose={pickRoom} />
            <p className="m-0 mt-3 text-[12px]" style={{ color: INK.caption }}>{type} is {naira(roomPrice(type))} a night. {nightsWord(nights)} with VAT come{nights === 1 ? "s" : ""} to {naira(withVat(roomPrice(type) * nights))}.</p></>}
        </Panel>

        <Panel title="3. The guest"><div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {field("firstName", "First name", "", { required: true })}{field("lastName", "Last name", "", { required: true })}{field("phone", "Phone", "+234", { required: !guest.email.trim() })}
          {select("idType", "Type of ID", ID_TYPES)}{field("idNumber", "ID number", "As on the document", { required: true })}{select("nationality", "Nationality", NATIONALITIES)}</div>
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold" style={{ color: STATUS.checkedIn.ink }}>{more ? <ChevronDown size={15} className="rotate-180" /> : <Plus size={15} />}{more ? "Show fewer details" : "Email, address, company or requests"}</button>
          {more && <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{field("email", "Email", "guest@email.com")}{field("address", "Home address", "Street and city")}{field("company", "Company on the bill", "Only if a company pays")}{expires && field("idExpiry", "ID expires", "", { type: "date", error: expired ? "This ID has expired." : undefined })}{field("requests", "Special requests", "Food, access or room wishes")}</div>}
        </Panel>

        <GuestCar value={car} onChange={setCar} by={staffName} />

        {open && room && card ? <>
          <GuestSigns card={card} value={sign} onChange={setSign} title="4. The guest agrees and signs" waitNote="The signature shows here by itself. Take the payment while you wait." />
          <Panel title="5. Payment">
            <div className="mb-4 mt-2 max-w-[320px]"><Field label="Deposit (₦)" htmlFor="wi-deposit" hint={policy.walkInFull ? "The hotel asks walk-ins for the whole stay, with VAT." : `The hotel asks for ${nightsWord(policy.depositNights)}, with VAT.`} error={deposit > total ? "More than the stay costs." : undefined}>
              <input id="wi-deposit" inputMode="numeric" value={ownDeposit} onChange={e => setOwnDeposit(e.target.value)} placeholder={standard.toLocaleString("en-NG")} className={controlClass} style={{ ...controlStyle(deposit > total), ...NUM }} /></Field></div>
            {deposit > 0 && <PayNow due={deposit} value={pay} onChange={setPay} company={false} />}
            <div className="mt-4 border-t pt-3" style={{ borderColor: SURFACE.line }}><button type="button" aria-expanded={askRate} onClick={() => setAskRate(!askRate)} className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold" style={{ color: askRate ? TONE.warning.ink : STATUS.checkedIn.ink }}><AlertTriangle size={14} />{askRate ? "Keep the standard rate" : "Ask for a different rate"}</button>
              {askRate && <div className="mt-2 rounded-xl px-4 py-4" style={{ backgroundColor: TONE.warning.bg }}><p className="m-0 mb-3 text-[13px]" style={{ color: TONE.warning.ink }}>The guest checks in at {naira(rate)} a night now. The new rate goes on the bill once a manager approves it.</p>
                <div className="grid gap-4 sm:grid-cols-2"><Field label="New rate (₦ a night)" htmlFor="wi-rate"><input id="wi-rate" inputMode="numeric" value={newRate} onChange={e => setNewRate(e.target.value)} placeholder={String(rate)} className={controlClass} style={controlStyle()} /></Field><Field label="Why the rate should change" htmlFor="wi-reason" required><input id="wi-reason" value={why} onChange={e => setWhy(e.target.value)} placeholder="For example, a company agreement" className={controlClass} style={controlStyle()} /></Field></div></div>}</div>
          </Panel>
          <Panel title={`6. The key for room ${room.id}`}><div className="mt-2"><KeyMaker room={room.id} stops={`${dayShort(leaves)}, ${PROPERTY_PROFILE.checkOutTime}`} value={key} onChange={setKey} /></div></Panel>
        </> : <section aria-label="Card, payment and key, not open yet" className="flex items-center justify-between gap-3 rounded-2xl border bg-white px-5 py-4" style={{ borderColor: SURFACE.line, color: INK.secondary }}><div><h2 className="m-0 text-[15px] font-semibold">4. Card, payment and key</h2><p className="m-0 mt-0.5 text-[12px]" style={{ color: INK.caption }}>Opens when the room, the guest's name, contact and ID number are in.</p></div><Lock size={17} className="flex-none" /></section>}

        <FormFooter summary={problem || (open ? (room?.hkSt === "Clean" ? `Housekeeping has not checked room ${room.id} yet. Ask them before you hand over the key.` : "Finishing opens the bill and starts the key.") : "Next, the guest signs the card. Then take the payment and make the key.")}>
          {open ? <MainButton disabled={!!problem} onClick={finish}>Finish check-in</MainButton> : <MainButton disabled={!!problem} onClick={() => setNextOpen(true)}>Continue to the card</MainButton>}
        </FormFooter>
      </div>
      <div className="xl:sticky xl:top-0"><StayCard strip="Stay pass" id="New booking" leg={{ room: room?.id ?? "", type: room?.type ?? type, floor: room?.floor, nights, from: { word: "Arrives", day: BUSINESS_DATE, note: "Today" }, to: { word: "Leaves", day: leaves, note: `By ${PROPERTY_PROFILE.checkOutTime}` } }}
        facts={[["Guest", name || "Not yet"], ["Guests", guestsWord({ adults, children })], ["Phone", guest.phone.trim() || "Not yet"], ["ID", guest.idNumber.trim() || "Not yet"], ...(open ? [["Registration card", sign.way === "paper" ? "To sign on paper" : signedNow ? `Signed ${signedWhere(signedNow.method)}, ${clock(signedNow.at)}` : "Not signed yet"] as [string, string]] : [])]}>
        <SumRow label={`Room, ${nightsWord(nights)}`}>{naira(net)}</SumRow><SumRow label={vatLabel()}>{naira(vatOf(net))}</SumRow><SumRow label="Total">{naira(total)}</SumRow><SumTotal label="Deposit now">{naira(deposit)}</SumTotal>
      </StayCard></div>
    </div>
  </div>;
}

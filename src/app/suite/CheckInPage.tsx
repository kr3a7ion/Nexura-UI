// Check-In, in six steps: reservation, identity, room, registration, payment, key and finish. The stay pass beside the
// steps fills in as the desk works, and the finished page (finished.tsx) shows the same pass complete.
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, Bell, Check, ChevronDown, ChevronLeft, CircleCheck, Search, Star } from "lucide-react";
import { BUSINESS_DATE, PROPERTY_PROFILE, fmtDate, stampNow, type Toast } from "../constants";
import { BRAND_COLOR, INK, STATUS, SURFACE, TONE, WASH } from "../tokens";
import { Field, Segmented, Stepper, controlClass, controlStyle } from "../ui";
import { TextOrDate } from "../DateInput";
import { ARRIVALS, STAYS, addArrivalNote, bookingTotal, setBookingDetails } from "../mock/frontOffice";
import { hkRooms } from "../mock/housekeeping";
import { ID_TYPES, NATIONALITIES, NO_EXPIRY } from "../mock/guests";
import { planOf } from "../mock/guestServices";
import { checkIn, roomFree } from "../mock/hotel";
import { isOutOfOrder, now } from "../mock/maintenance";
import { byMethod, clock, guestsWord } from "../mock/papers";
import { roomPrice } from "../mock/property";
import { lowerThanBooked, paymentAtCheckIn, quote } from "../mock/quickCheckIn";
import { requestRush, rushOf } from "../mock/roomSignals";
import { vatLabel } from "../mock/tax";
import { settleCar } from "../mock/gate";
import { GuestCar, newCarDraft, plateOf, type CarDraft } from "./gate/GuestCar";
import { FinishedCheckIn } from "./finished";
import { NUM } from "./glass";
import { GuestCell } from "./guest";
import { MainButton, PageHead, Panel, PlainButton } from "./kit";
import { CountField, KeyMaker, keyChoice, keyProblem, newKeyDraft } from "./KeyMaker";
import { FormFooter } from "./layouts";
import { arrivalPapers, papersFor } from "./Paper";
import { PayNow, newPayDraft, payProblem } from "./PayNow";
import { ReadyPill, RoomTiles } from "./RoomTiles";
import { RoomTop } from "./RoomCard";
import { SignaturePad } from "./Signature";
import { StayCard, SumRow, SumTotal, dayShort } from "./stayPass";

const STEPS = ["Reservation", "Identity", "Room", "Registration", "Payment", "Key and finish"];
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const nightsWord = (n: number) => `${n} night${n === 1 ? "" : "s"}`;
const FEW = 4;

const blankGuest = () => ({ nationality: "Nigerian", idType: ID_TYPES[0], idNumber: "", idExpiry: "", seen: false, phone: "", email: "", address: "", adults: 1, children: 0 });
const SIGN = ["Sign on screen", "Sign on paper"] as const;

/** A guest's price group: its heading, a quiet line, and the rooms. */
const Group = ({ title, note, children }: { title: string; note: string; children: ReactNode }) =>
  <div className="mt-[18px] border-t pt-4" style={{ borderColor: SURFACE.line }}><div className="flex flex-wrap items-baseline justify-between gap-x-4"><h3 className="m-0 text-[13px] font-semibold" style={{ color: INK.primary }}>{title}</h3><span className="text-[12px]" style={{ color: INK.caption }}>{note}</span></div>{children}</div>;

export function CheckInWizard({ add, initialReservationId = "", staffName }: { add: (t: Omit<Toast, "id">) => void; initialReservationId?: string; staffName: string }) {
  const [step, setStep] = useState(1), [bookingId, setBookingId] = useState(""), [doneId, setDoneId] = useState(""), [search, setSearch] = useState("");
  const [guest, setGuest] = useState(blankGuest), [roomId, setRoomId] = useState(""), [lowerWhy, setLowerWhy] = useState("");
  const [allUp, setAllUp] = useState(false), [showLower, setShowLower] = useState(false);
  const [signOn, setSignOn] = useState<(typeof SIGN)[number]>(SIGN[0]), [drawing, setDrawing] = useState(""), [signedAt, setSignedAt] = useState<Date>();
  const [pay, setPay] = useState(newPayDraft), [key, setKey] = useState(newKeyDraft), [car, setCar] = useState<CarDraft>(newCarDraft);
  const patch = (p: Partial<ReturnType<typeof blankGuest>>) => setGuest(g => ({ ...g, ...p }));

  const a = ARRIVALS.find(x => x.id === bookingId);
  // Only rooms nobody else holds on any night of this stay, so check-in can never double-book.
  const free = a ? hkRooms().filter(r => (r.guestState === "Vacant" || r.id === a.room) && !isOutOfOrder(r.id) && roomFree(r.id, BUSINESS_DATE, a.nights, a.id)) : [];
  const givable = free.filter(r => r.hkSt === "Inspected" || r.hkSt === "Clean").sort((x, y) => Number(y.hkSt === "Inspected") - Number(x.hkSt === "Inspected") || x.id.localeCompare(y.id));

  const choose = (id: string) => {
    const x = ARRIVALS.find(v => v.id === id), d = x?.details; if (!x) return;
    const kept = hkRooms().find(r => r.id === x.room);
    setBookingId(id);
    // What the guest gave when booking is filled in; the desk checks it against the document.
    setGuest({ ...blankGuest(), nationality: NATIONALITIES.find(n => n === d?.nationality) ?? (d?.nationality ? "Other" : "Nigerian"), idType: ID_TYPES.find(t => t === d?.idType) ?? ID_TYPES[0], idNumber: d?.idNumber ?? "", idExpiry: d?.idExpiry ?? "",
      phone: d?.phone ?? "", email: d?.email ?? "", address: d?.address ?? "", adults: d?.adults || 1, children: d?.children ?? 0 });
    setRoomId(kept && !isOutOfOrder(kept.id) && ["Clean", "Inspected"].includes(kept.hkSt) && roomFree(kept.id, BUSINESS_DATE, x.nights, x.id) ? kept.id : "");
    setLowerWhy(""); setAllUp(false); setShowLower(false); setDrawing(""); setSignedAt(undefined); setSignOn(SIGN[0]); setPay(newPayDraft()); setKey(newKeyDraft()); setCar(newCarDraft(d?.vehicle));
  };
  useEffect(() => { if (initialReservationId) choose(initialReservationId); }, [initialReservationId]);
  // Each step starts at its top, not where the last one was left.
  useEffect(() => { document.querySelector("[data-suite-content]")?.scrollTo(0, 0); }, [step]);

  if (STAYS.some(x => x.id === doneId)) return <FinishedCheckIn key={doneId} stayId={doneId} onNext={id => { setDoneId(""); setStep(1); setBookingId(""); if (id) choose(id); }} />;

  const room = givable.find(r => r.id === roomId), kept = a?.room ? free.find(r => r.id === a.room) : undefined;
  const q = a ? quote(a, room?.type) : null, due = q?.deposit ?? 0, lower = !!a && lowerThanBooked(a, room?.type);
  const leaves = new Date(BUSINESS_DATE.getFullYear(), BUSINESS_DATE.getMonth(), BUSINESS_DATE.getDate() + (a?.nights ?? 0)), stops = `${dayShort(leaves)}, ${PROPERTY_PROFILE.checkOutTime}`;
  // A key belongs to one lock, so another room means a new one.
  const pickRoom = (id: string) => { if (id !== roomId) { setRoomId(id); setKey(newKeyDraft()); setLowerWhy(""); } };
  const expires = !NO_EXPIRY.includes(guest.idType), today = `${BUSINESS_DATE.getFullYear()}-${String(BUSINESS_DATE.getMonth() + 1).padStart(2, "0")}-${String(BUSINESS_DATE.getDate()).padStart(2, "0")}`, expired = expires && !!guest.idExpiry && guest.idExpiry < today;
  const missing = [
    !a ? "Choose the guest's reservation." : "",
    !guest.idNumber.trim() ? "Enter the ID number." : expires && !guest.idExpiry ? "Add the date the ID expires." : expired ? "This ID has expired. Ask the guest for another one." : !guest.seen ? "Tick that you have seen the ID." : "",
    !room ? "Choose a room." : lower && !lowerWhy.trim() ? "Say why the guest is moving to a lower room." : "",
    signOn === SIGN[0] && !drawing ? "Ask the guest to sign, or choose Sign on paper." : "",
    payProblem(pay, due), keyProblem(key)];
  const problem = missing[step - 1];
  // Going back can undo a later step, so finishing looks at all of them again.
  const stopped = missing.findIndex(Boolean) + 1;
  const helpful = step === 3 && room?.hkSt === "Clean" ? `Housekeeping has not checked room ${room.id} yet. Ask them before you hand over the key.` : step === 4 ? (signOn === SIGN[0] ? "The signature prints on the registration card." : "The card comes up to print when you finish. The guest signs it then.") : step === 6 ? "Finishing opens the bill and starts the key." : "";

  const finish = () => {
    if (!a || !room) return;
    const paid = paymentAtCheckIn(due, pay.method, pay.method === "Cash" ? undefined : pay.ref.trim());
    // The room is asked for again first: another desk may have given it out since it was chosen.
    if (!roomFree(room.id, BUSINESS_DATE, a.nights, a.id)) { add({ type: "error", title: `Room ${room.id} was just taken`, body: "Choose another room." }); setRoomId(""); setStep(3); return; }
    setBookingDetails(a.id, { nationality: guest.nationality, idType: guest.idType, idNumber: guest.idNumber.trim(), idExpiry: expires ? guest.idExpiry : "", phone: guest.phone.trim(), email: guest.email.trim(), address: guest.address.trim(), vehicle: plateOf(car),
      adults: guest.adults, children: guest.children, signature: signOn === SIGN[0] ? { drawing, at: signedAt ?? now() } : undefined });
    const note = (kind: string, text: string) => addArrivalNote(a.id, { kind, text, by: staffName, at: stampNow() });
    if (lower) note("Lower room", `${a.type} booked, given ${room.type} ${room.id} at ${naira(q!.nightly)} a night. ${lowerWhy.trim()}`);
    if (due > 0 && pay.method === "Corporate Account") note("Company pays", `${pay.account}, purchase order ${pay.order.trim()}`);
    const stay = checkIn(a.id, room.id, q!.nightly, paid, staffName, keyChoice(key));
    if (!stay) { add({ type: "error", title: `Room ${room.id} can't be given now`, body: "Go back and choose another room." }); setStep(3); return; }
    add({ type: "success", title: "Check-in complete", body: `${stay.guest} is in room ${stay.room}.` });
    const carProblem = settleCar(stay.id, car); if (carProblem) add({ type: "error", title: carProblem, body: "Check the plate with the guest." });
    setDoneId(stay.id); papersFor(...arrivalPapers(stay.id, !!paid));
  };

  const field = (k: "idNumber" | "phone" | "email" | "address", label: string, placeholder: string, required = false) =>
    <Field label={label} htmlFor={`ci-${k}`} required={required}><input id={`ci-${k}`} value={guest[k]} onChange={e => patch({ [k]: e.target.value })} placeholder={placeholder} className={controlClass} style={controlStyle()} /></Field>;
  const select = (k: "nationality" | "idType", label: string, options: string[]) =>
    <Field label={label} htmlFor={`ci-${k}`}><select id={`ci-${k}`} value={guest[k]} onChange={e => patch({ [k]: e.target.value })} className={controlClass} style={controlStyle()}>{options.map(o => <option key={o}>{o}</option>)}</select></Field>;
  const found = ARRIVALS.filter(x => `${x.guest} ${x.id}`.toLowerCase().includes(search.trim().toLowerCase()));

  const roomStep = () => {
    if (!a) return null;
    const others = givable.filter(r => r.id !== kept?.id), price = roomPrice(a.type);
    const same = others.filter(r => r.type === a.type), up = others.filter(r => roomPrice(r.type) > price).sort((x, y) => roomPrice(x.type) - roomPrice(y.type)), down = others.filter(r => lowerThanBooked(a, r.type));
    const cleaning = free.filter(r => r.type === a.type && r.id !== kept?.id && !givable.includes(r)).length, more = (t: string) => quote(a, t).nightly - a.rate, asked = kept && rushOf(kept.id), keptOk = !!kept && givable.includes(kept);
    const upShown = allUp ? up : up.slice(0, FEW).concat(up.slice(FEW).filter(r => r.id === roomId));
    return <Panel title="Choose the room">
      {kept && <div className="mt-2 overflow-hidden rounded-2xl border" style={{ borderColor: roomId === kept.id ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: roomId === kept.id ? WASH.picked : SURFACE.card, boxShadow: roomId === kept.id ? `0 0 0 1px ${BRAND_COLOR.solid}` : undefined }}>
        <RoomTop title={kept.id} type={kept.type} floor={kept.floor} large />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5"><div className="min-w-[200px] flex-1"><p className="m-0 flex flex-wrap items-center gap-2 text-[13px] font-semibold" style={{ color: INK.primary }}>Already kept for this guest <ReadyPill hkSt={kept.hkSt} /></p>
          {(!keptOk || a.requests) && <p className="m-0 mt-1 text-[13px]" style={{ color: INK.secondary }}>{!keptOk ? "It can't be given out until it is clean." : `They asked for: ${a.requests}.`}</p>}</div>
        <div className="flex flex-wrap gap-2">{kept.hkSt !== "Inspected" && (asked ? <span className="inline-flex h-10 items-center gap-1.5 text-[13px] font-semibold" style={{ color: STATUS.ready.ink }}><Check size={15} />Housekeeping was asked</span>
          : <PlainButton onClick={() => { const why = requestRush(kept.id, a.id, staffName); add(why ? { type: "error", title: why } : { type: "success", title: `Housekeeping was asked to do room ${kept.id} first` }); }}><Bell size={15} />{kept.hkSt === "Clean" ? "Ask for inspection" : "Ask to clean it first"}</PlainButton>)}
          {keptOk && roomId !== kept.id && <PlainButton onClick={() => pickRoom(kept.id)}>Give this room</PlainButton>}</div></div>
      </div>}
      <Group title={`${a.type}, as booked`} note={`Same price, ${naira(a.rate)} a night`}>{same.length ? <RoomTiles label={`${a.type} rooms`} rooms={same} chosen={roomId} onChoose={pickRoom} /> : <p className="m-0 mt-2 text-[13px]" style={{ color: INK.secondary }}>No other {a.type} room is clean and free for all {nightsWord(a.nights)}.</p>}
        {cleaning > 0 && <p className="m-0 mt-2 text-[12px]" style={{ color: INK.caption }}>{cleaning} more {a.type} room{cleaning === 1 ? " is" : "s are"} still being cleaned.</p>}</Group>
      {up.length > 0 && <Group title={`Upgrade${up.length > FEW && !allUp ? `, ${upShown.length} of ${up.length} shown` : ""}`} note="The guest pays the room's own price"><RoomTiles label="Upgrades" chosen={roomId} onChoose={pickRoom} rooms={upShown.map(r => ({ ...r, note: more(r.type) > 0 ? `+${naira(more(r.type))} a night` : "Same price" }))} />
        {up.length > FEW && !allUp && <PlainButton className="mt-2.5" onClick={() => setAllUp(true)}>Show all {up.length}</PlainButton>}</Group>}
      {down.length > 0 && <div className="mt-[18px] border-t pt-4" style={{ borderColor: SURFACE.line }}>
        <div className="flex flex-wrap items-center gap-3"><span className="flex h-9 w-9 flex-none items-center justify-center rounded-[10px]" style={{ backgroundColor: STATUS.dirty.pill, color: STATUS.dirty.ink }}><ArrowDown size={18} /></span>
          <div className="min-w-[200px] flex-1"><p className="m-0 text-[13px] font-semibold" style={{ color: INK.primary }}>Lower than booked: {down.length} room{down.length === 1 ? "" : "s"}</p><p className="m-0 mt-0.5 text-[12px]" style={{ color: INK.caption }}>Choosing one drops the price to that room's and asks why the guest is moving down.</p></div>
          <PlainButton aria-expanded={showLower || lower} onClick={() => setShowLower(!showLower)}>{showLower || lower ? "Hide them" : "Show them"}<ChevronDown size={15} /></PlainButton></div>
        {(showLower || lower) && <RoomTiles label="Lower rooms" chosen={roomId} onChoose={pickRoom} rooms={down.map(r => ({ ...r, note: `${naira(quote(a, r.type).nightly)} a night` }))} />}
        {lower && <div className="mt-4 max-w-[520px]"><Field label="Why is the guest moving to a lower room?" htmlFor="ci-lower" required hint="Kept as a note on the stay."><input id="ci-lower" value={lowerWhy} onChange={e => setLowerWhy(e.target.value)} placeholder="For example, no Deluxe room is ready" className={controlClass} style={controlStyle()} /></Field></div>}
      </div>}
    </Panel>;
  };

  const review: [number, string, string][] = a && room ? [
    [2, a.guest, `${guest.idType} ${guest.idNumber}${expires && guest.idExpiry ? `, expires ${fmtDate(guest.idExpiry)}` : ""}`],
    [3, `Room ${room.id}, ${room.type}`, `${room.hkSt === "Inspected" ? "ready" : "still to be inspected"}, ${nightsWord(a.nights)}`],
    [4, "Registration card", signOn === SIGN[0] ? `signed on screen${signedAt ? ` at ${clock(signedAt)}` : ""}` : "to be signed on paper after you finish"],
    [5, due > 0 ? `Deposit ${naira(due)}` : "Nothing to pay now", due <= 0 ? "the deposit is already covered" : pay.method === "Corporate Account" ? `${pay.account} pays, order ${pay.order}` : `paid by ${byMethod(pay.method)}`]] : [];

  return <div>
    <PageHead title="Guest check-in" sub={a && step > 1 ? `${a.guest} · ${a.id}` : "Six steps, from the reservation to the room key."} />
    <div className="mb-5 overflow-x-auto rounded-2xl border bg-white px-5 py-4" style={{ borderColor: SURFACE.line }}><div className="min-w-[900px]"><Stepper steps={STEPS} current={step} onStep={setStep} /></div></div>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        {step === 1 && <Panel title="Who has arrived?">
          <div className="relative mt-1"><Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: INK.caption }} /><input value={search} onChange={e => setSearch(e.target.value)} aria-label="Search by name or booking number" placeholder="Name or booking number" className={controlClass} style={{ ...controlStyle(), paddingLeft: 38 }} /></div>
          {found.length === 0 ? <p className="m-0 mt-3 rounded-xl border border-dashed px-4 py-8 text-center text-[13px]" style={{ borderColor: SURFACE.lineStrong, color: INK.secondary }}>{ARRIVALS.length === 0 ? "Everyone due today has checked in. A guest with no booking is checked in from Walk-In Registration." : `No arrival matches "${search}".`}</p>
            : <div role="radiogroup" aria-label="Arriving today" className="mt-3 space-y-2.5">{found.map(x => { const on = x.id === bookingId; return (
              <button key={x.id} type="button" role="radio" aria-checked={on} onClick={() => choose(x.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-[14px] border px-4 py-3.5 text-left" style={{ borderColor: on ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: on ? WASH.picked : SURFACE.card, boxShadow: on ? `0 0 0 1px ${BRAND_COLOR.solid}` : undefined }}>
                <span className="min-w-[200px] flex-1"><GuestCell name={x.guest} vip={x.vip} sub={<>{x.id} · {x.type}, {nightsWord(x.nights)} · {x.room ? `room ${x.room}` : "no room yet"}{x.eta && ` · due ${x.eta}`}{x.requests && <span className="block">Asked for: {x.requests}</span>}</>} /></span>
                <span className="w-full pl-10 text-left sm:w-auto sm:pl-0 sm:text-right"><span className="block text-[13px] font-semibold" style={{ color: INK.primary, ...NUM }}>{naira(bookingTotal(x))}</span><span className="block text-[12px]" style={{ color: INK.caption }}>with VAT, {x.paid > 0 ? `${naira(x.paid)} paid` : "nothing paid"}</span></span>
                {on && <CircleCheck size={18} className="flex-none" style={{ color: BRAND_COLOR.solid }} />}
              </button>); })}</div>}
        </Panel>}

        {step === 2 && a && <Panel title="Check the guest's ID">
          {a.vip && <p className="m-0 mb-4 mt-1 flex items-center gap-2 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: STATUS.vip.pill, color: STATUS.vip.ink }}><Star size={15} className="flex-none" /><span><b>VIP guest.</b>{a.requests ? ` They asked for: ${a.requests}.` : ""}</span></p>}
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <Field label="Name on the booking" htmlFor="ci-name"><input id="ci-name" value={a.guest} readOnly className={controlClass} style={{ ...controlStyle(), backgroundColor: SURFACE.subtle }} /></Field>{select("nationality", "Nationality", NATIONALITIES)}
            {select("idType", "Type of ID", ID_TYPES)}{field("idNumber", "ID number", "As on the document", true)}
            {expires && <Field label="Expires" htmlFor="ci-expiry" required error={expired ? "This ID has expired." : undefined}><TextOrDate id="ci-expiry" type="date" value={guest.idExpiry} onChange={e => patch({ idExpiry: e.target.value })} className={controlClass} style={controlStyle(expired)} /></Field>}
          </div>
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3" style={{ borderColor: guest.seen ? STATUS.ready.ink : SURFACE.lineStrong }}><input type="checkbox" checked={guest.seen} onChange={e => patch({ seen: e.target.checked })} className="mt-0.5 h-4 w-4 flex-none" style={{ accentColor: BRAND_COLOR.solid }} />
            <span><span className="block text-[13px] font-semibold" style={{ color: INK.primary }}>I have seen the original and it matches the guest</span><span className="block text-[12px]" style={{ color: INK.caption }}>The type, number and expiry date are saved with the booking. No copy of the document is kept.</span></span></label>
        </Panel>}

        {step === 3 && roomStep()}

        {step === 4 && <>
          <Panel title="Details for the registration card"><p className="m-0 -mt-1 text-[13px]" style={{ color: INK.secondary }}>Leave one empty and it prints as a line to fill in by hand.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">{field("phone", "Phone", "+234")}{field("email", "Email", "guest@email.com")}{field("address", "Home address", "Street and city")}
              <div><p className="m-0 mb-1.5 text-sm font-medium" style={{ color: INK.primary }}>Adults</p><CountField label="Adults" value={guest.adults} min={1} max={6} onChange={adults => patch({ adults })} /></div>
              <div><p className="m-0 mb-1.5 text-sm font-medium" style={{ color: INK.primary }}>Children</p><CountField label="Children" value={guest.children} min={0} max={6} onChange={children => patch({ children })} /></div></div></Panel>
          <GuestCar value={car} onChange={setCar} by={staffName} bookingId={bookingId} />
          <Panel title="The guest agrees and signs" actions={<Segmented label="How the guest signs" options={SIGN} value={signOn} onChange={setSignOn} />}>
            <ul className="m-0 mb-4 mt-2 grid list-none gap-x-6 gap-y-2 p-0 text-[13px] sm:grid-cols-2" style={{ color: INK.secondary }}>{["Pay all charges for this stay", `Leave by ${PROPERTY_PROFILE.checkOutTime} on ${dayShort(leaves)}`, `Keep quiet hours, ${PROPERTY_PROFILE.quietHours.replace(/\s*[–-]\s*/, " to ")}`, "Pay for damage to hotel property"].map(t => <li key={t} className="flex gap-2"><Check size={16} className="mt-px flex-none" style={{ color: STATUS.ready.ink }} />{t}</li>)}</ul>
            {signOn === SIGN[0] ? <SignaturePad value={drawing} onChange={d => { setDrawing(d); setSignedAt(d ? now() : undefined); }} caption={`${a?.guest}${signedAt ? `, ${fmtDate(signedAt)}, ${clock(signedAt)}` : ""}`} />
              : <p className="m-0 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.secondary }}>The registration card is ready to print on the last page, with a line for the guest to sign.</p>}</Panel>
        </>}

        {step === 5 && q && <Panel title={due > 0 ? `Take the deposit of ${naira(due)}` : "Nothing to pay now"}>
          <div className="mt-2">{due > 0 ? <PayNow due={due} value={pay} onChange={setPay} /> : <p className="m-0 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }}>{q.paid > 0 ? q.balance > 0 ? `The deposit is already paid. The other ${naira(q.balance)} is paid at check-out.` : "The stay is already paid in full." : "The hotel's terms ask for no deposit."}</p>}
            {q.balance < 0 && <p className="m-0 mt-3 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>The guest has paid {naira(-q.balance)} more than this room costs. Check-out asks a manager to refund what is not spent.</p>}</div>
        </Panel>}

        {step === 6 && room && <>
          <Panel title={`Make the key for room ${room.id}`}><div className="mt-2"><KeyMaker room={room.id} stops={stops} value={key} onChange={setKey} /></div></Panel>
          <Panel title="Check before you finish"><ul className="m-0 list-none p-0">{review.map(([n, t, s]) => <li key={n} className="flex items-center gap-3 border-t py-2.5 first:border-t-0" style={{ borderColor: SURFACE.line }}><CircleCheck size={18} className="flex-none" style={{ color: missing[n - 1] ? INK.muted : STATUS.ready.ink }} />
            <p className="m-0 min-w-0 flex-1 text-[13px]" style={{ color: INK.secondary }}><b className="font-semibold" style={{ color: INK.primary }}>{t}</b> · {s}</p><button type="button" aria-label={`Change: ${t}`} onClick={() => setStep(n)} className="h-8 text-[13px] font-semibold hover:underline" style={{ color: STATUS.checkedIn.ink }}>Change</button></li>)}</ul></Panel>
        </>}

        <FormFooter summary={problem || (step === 6 && stopped ? `Go back to ${STEPS[stopped - 1].toLowerCase()}: ${missing[stopped - 1]}` : helpful) || undefined}>
          {step > 1 && <PlainButton onClick={() => setStep(step - 1)}><ChevronLeft size={15} />Back</PlainButton>}
          {step < 6 ? <MainButton disabled={!!problem} onClick={() => setStep(step + 1)}>Continue to {STEPS[step].toLowerCase()}</MainButton> : <MainButton disabled={stopped > 0} onClick={finish}>Finish check-in</MainButton>}
        </FormFooter>
      </div>
      <div className="xl:sticky xl:top-0">{a && q ? <StayCard strip="Stay pass" id={a.id} leg={{ room: room?.id ?? "", type: room?.type ?? a.type, floor: room?.floor, nights: a.nights, from: { word: "Arrives", day: BUSINESS_DATE, note: "Today" }, to: { word: "Leaves", day: leaves, note: `By ${PROPERTY_PROFILE.checkOutTime}` } }}
        facts={[["Guest", a.guest], ["Guests", guestsWord(guest)], ["Meals", planOf(a.id).plan], ["Request", a.requests || "None"]]}>
        {(q.upgrade || q.lower) && <SumRow label={q.lower ? "Lower room, a night" : "Upgrade, a night"}>{naira(q.nightly)}</SumRow>}
        <SumRow label={`Stay with ${vatLabel()}`}>{naira(q.total)}</SumRow><SumRow label="Already paid">{q.paid > 0 ? "−" : ""}{naira(q.paid)}</SumRow>
        {due > 0 && <SumRow label="Deposit now">{naira(due)}</SumRow>}<SumTotal label={q.balance < 0 ? "Paid over" : "Left to pay"}>{naira(Math.abs(q.balance))}</SumTotal>
        {(a.notes ?? []).length > 0 && <div className="mt-3 border-t pt-3 text-[12px]" style={{ borderColor: SURFACE.line, color: INK.secondary }}>{a.notes!.map((n, i) => <p key={i} className="m-0">{n.kind}: {n.text} ({n.by})</p>)}</div>}
      </StayCard> : <div className="rounded-[20px] border border-dashed px-5 py-10 text-center text-[13px]" style={{ borderColor: SURFACE.lineStrong, color: INK.secondary }}>The stay pass fills in here once you choose the guest.</div>}</div>
    </div>
  </div>;
}

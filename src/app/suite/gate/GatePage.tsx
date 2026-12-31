// The gate: a car comes in, the driver gets a numbered card, and on the way out the plate and the card must match. The
// front desk's questions about a car are answered here. It shows cars only, never a guest's name, room or bill.
import { useState, type ReactNode } from "react";
import { AlertTriangle, Bell, CarFront, Check, CircleCheck, Clock, IdCard, LogIn, LogOut, Phone, Search } from "lucide-react";
import { display, type AddToast } from "../../constants";
import { CAR_KINDS, answerDesk, carIn, carOut, carWord, carsInside, closeCars, expectedToday, freeCards, gateRules, holdCar, insideList, insideWith, openQuestions, pastVisiting, plateKey, plateShown, viewForGate, visit, wrongCardTyped, type CarKind, type Question, type Visit } from "../../mock/gate";
import { postAllows, securityPeople } from "../../mock/posts";
import { BRAND_COLOR, GRADIENT, INK, ON_DARK, STATUS, SURFACE, TONE } from "../../tokens";
import { Dialog, controlClass, controlStyle } from "../../ui";
import { NUM } from "../glass";
import { MainButton, Panel, PlainButton } from "../kit";
import { BigChoice, CarRow, KindTag, LooksLike, Pick, PlatePass, Tag, hhmm, useGateLive } from "./parts";

type Props = { add: AddToast; staffName: string; role: string };
const blank = () => ({ plate: "", make: "", colour: "", kind: "Guest" as CarKind });
const bigInput = "h-16 w-full rounded-2xl border-2 bg-white px-5 text-[26px] font-bold outline-none focus:shadow-[var(--focus-ring)]";
const Note = ({ tone, children }: { tone: "warning" | "danger"; children: ReactNode }) => <p role="alert" className="m-0 flex gap-2 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE[tone].bg, color: TONE[tone].ink }}><AlertTriangle size={16} className="mt-px flex-none" />{children}</p>;

export function GatePage({ add, staffName, role }: Props) {
  useGateLive();
  const by = { name: staffName, role }, gate = postAllows(staffName, role, "gate");
  const [way, setWay] = useState<"in" | "out">("in"), [, redraw] = useState(0);
  const [car, setCar] = useState(blank), [card, setCard] = useState<number>(), [stopped, setStopped] = useState("");
  const [find, setFind] = useState(""), [search, setSearch] = useState(""), [heldId, setHeldId] = useState<number>(), [asked, setAsked] = useState<number>();
  const cards = freeCards(), give = card && cards.includes(card) ? card : cards[0], cars = insideList(), questions = openQuestions();
  const typed = plateKey(find), out = typed ? carsInside().filter(v => String(v.card) === typed || (typed.length > 1 && plateKey(v.plate).includes(typed))) : [];
  const exact = out.length === 1 ? out[0] : out.find(v => String(v.card) === typed || plateKey(v.plate) === typed), held = visit(heldId), q = questions.find(x => x.id === asked);
  const already = plateKey(car.plate).length > 4 ? insideWith(car.plate) : undefined, k = plateKey(search);
  const listed = k ? cars.filter(v => String(v.card) === k || plateKey(v.plate).includes(k)) : cars;

  const letIn = () => {
    const r = carIn({ ...car, card: give ?? 0 }, by); if (typeof r === "string") { setStopped(r); return; }
    add({ type: "success", title: `${r.plate} is in`, body: `The driver has card ${r.card}.` }); setCar(blank()); setCard(undefined); setStopped("");
  };
  const letOut = (v: Visit) => { const why = carOut(v.id, by); if (why) add({ type: "error", title: why }); else { add({ type: "success", title: `${v.plate} is out`, body: `Put card ${v.card} back in the box.` }); setFind(""); } redraw(n => n + 1); };
  const hold = (v: Visit, why: "Plate and card differ" | "Card lost") => { const no = holdCar(v.id, why, by); if (no) add({ type: "error", title: no }); else setHeldId(v.id); };
  const change = (p: Partial<ReturnType<typeof blank>>) => { setCar(c => ({ ...c, ...p })); setStopped(""); };

  return <>
    {questions.length > 0 && <div className="mb-5 space-y-2">{questions.map(x => <div key={x.id} role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border px-5 py-3" style={{ backgroundColor: TONE.warning.bg, borderColor: TONE.warning.line, color: TONE.warning.ink }}>
      <Bell size={20} className="flex-none" /><p className="m-0 min-w-[200px] flex-1 text-[14px]"><b className="font-semibold">The front desk is asking about {x.plate}</b><span className="block text-[13px]">{carWord(x)}. It is not in your list. Asked at {hhmm(x.at)}.</span></p><PlainButton onClick={() => setAsked(x.id)}>Look and answer</PlainButton></div>)}</div>}
    <div className={`grid items-start gap-5 ${gate ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]" : ""}`}>
      {gate && <Panel label="Cars in and out" className="!p-5">
        <div role="group" aria-label="Which way" className="mb-5 grid grid-cols-2 gap-1 rounded-2xl p-1" style={{ backgroundColor: TONE.neutral.bg }}>{(["in", "out"] as const).map(w => { const Icon = w === "in" ? LogIn : LogOut; return <button key={w} type="button" aria-pressed={way === w} onClick={() => setWay(w)} className="flex h-14 items-center justify-center gap-2 rounded-xl text-[15px] font-semibold" style={way === w ? { backgroundColor: SURFACE.card, color: STATUS.checkedIn.ink, boxShadow: `0 1px 3px ${SURFACE.lineStrong}` } : { color: INK.secondary }}><Icon size={18} />{w === "in" ? "Car in" : "Car out"}</button>; })}</div>
        {way === "in" ? <form className="space-y-4" onSubmit={e => { e.preventDefault(); letIn(); }}>
          <div><label htmlFor="gate-plate" className="mb-1.5 block text-sm font-medium" style={{ color: INK.primary }}>Plate number</label>
            <input id="gate-plate" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={car.plate} onChange={e => change({ plate: e.target.value.toUpperCase() })} placeholder="KJA 482 FG" className={bigInput} style={{ borderColor: BRAND_COLOR.solid, color: INK.primary, fontFamily: display, ...NUM }} />
            {expectedToday(car.plate) && !already && <p className="m-0 mt-2 flex"><Tag bg={STATUS.ready.pill} ink={STATUS.ready.ink}><Check size={13} />Expected today</Tag></p>}</div>
          {already && !stopped && <Note tone="warning"><span>{already.plate} is already inside, since {hhmm(already.inAt)}, with card {already.card}. Check the plate again.</span></Note>}
          <LooksLike make={car.make} colour={car.colour} onChange={change} />
          <Pick label="Who is it?" options={CAR_KINDS} value={car.kind} onChange={kind => change({ kind })} />
          <div className="flex items-center justify-between gap-4 rounded-2xl px-5 py-3.5" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}>
            <div><p className="m-0 text-[13px]" style={{ color: INK.onDarkSoft }}>{give ? "Give the driver this card" : "No card is free"}</p><p className="m-0 text-[38px] font-extrabold leading-[44px]" style={{ fontFamily: display, ...NUM }}>{give ?? "None"}</p></div>
            {cards.length > 1 && <label className="text-[12px]" style={{ color: INK.onDarkSoft }}>Use another card<select value={give} onChange={e => setCard(Number(e.target.value))} className="mt-1 block h-11 w-full rounded-xl border px-3 text-[15px] font-semibold" style={{ backgroundColor: SURFACE.sidebarHover, borderColor: ON_DARK.line, color: INK.onDark }}>{cards.map(n => <option key={n} value={n}>{n}</option>)}</select></label>}</div>
          {stopped && <Note tone="danger"><span>{stopped}</span></Note>}
          <MainButton type="submit" disabled={plateKey(car.plate).length < 4 || !car.make || !car.colour || !give} className="!h-14 w-full !text-[16px]"><Check size={18} />Let the car in</MainButton>
        </form> : <div className="flex flex-col gap-4">
          <div><label htmlFor="gate-out" className="mb-1.5 block text-sm font-medium" style={{ color: INK.primary }}>Card number or plate</label>
            <input id="gate-out" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={find} onChange={e => setFind(e.target.value.toUpperCase())} placeholder="27" className={bigInput} style={{ borderColor: BRAND_COLOR.solid, color: INK.primary, fontFamily: display, ...NUM }} /></div>
          {exact ? <Leaving v={exact} onOut={() => letOut(exact)} onLost={() => hold(exact, "Card lost")} onDiffers={() => hold(exact, "Plate and card differ")} onHeld={() => setHeldId(exact.id)} />
            : out.length > 1 ? <div className="divide-y rounded-2xl border" style={{ borderColor: SURFACE.line }}>{out.map(v => <CarRow key={v.id} v={v} onClick={() => setFind(v.plate)} label={`Choose ${v.plate}`} />)}</div>
            : typed ? <Note tone="warning"><span>No car inside has this card or plate. If it is leaving now, call the supervisor before you let it out.</span></Note>
            : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Take the card from the driver and type its number.</p>}
        </div>}
      </Panel>}

      <Panel label="Inside now" className="!p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 flex items-center gap-2.5 text-[18px] font-bold" style={{ fontFamily: display, color: INK.primary }}>Inside now <Tag bg={TONE.info.bg} ink={TONE.info.ink}>{cars.length} car{cars.length === 1 ? "" : "s"}</Tag></h2>
          <label className="relative block w-full sm:w-[220px]"><Search size={16} className="absolute left-3.5 top-3" style={{ color: INK.caption }} /><input aria-label="Find a car inside by plate or card number" value={search} onChange={e => setSearch(e.target.value)} placeholder="Plate or card number" className={`${controlClass} !pl-10`} style={controlStyle()} /></label></div>
        {listed.length ? <ul className="m-0 list-none divide-y border-t p-0" style={{ borderColor: SURFACE.line }}>{listed.map(v => <li key={v.id} style={{ borderColor: SURFACE.line }}><CarRow v={v} onClick={gate ? () => { setWay("out"); setFind(v.plate); if (v.held) setHeldId(v.id); } : undefined} label={`${v.plate}, card ${v.card}`} right={<span className="flex flex-none flex-wrap items-center justify-end gap-1.5">
            {v.held ? <Tag bg={TONE.danger.bg} ink={TONE.danger.ink}>Held</Tag> : pastVisiting(v) ? <Tag bg={TONE.warning.bg} ink={TONE.warning.ink}>Past {gateRules().visitorsLeaveBy}</Tag> : viewForGate(v).checkedOut && <Tag bg={STATUS.ready.pill} ink={STATUS.ready.ink}>Checked out</Tag>}
            <KindTag kind={v.kind} /><span className="w-11 text-right text-[14px] font-semibold" style={{ color: INK.primary, ...NUM }}>{hhmm(v.inAt)}</span></span>} /></li>)}</ul>
          : <p className="m-0 border-t py-8 text-center text-[13px]" style={{ borderColor: SURFACE.line, color: INK.secondary }}>{search ? "No car inside matches that." : "No cars inside. A car shows here as soon as you let it in."}</p>}
      </Panel>
    </div>
    {held?.held && <KeepHere v={held} onClose={() => { setHeldId(undefined); redraw(n => n + 1); }} onWrong={() => { const why = wrongCardTyped(held.id, by); if (why) add({ type: "error", title: why }); setHeldId(undefined); setFind(""); }} />}
    {q && <AnswerDesk key={q.id} q={q} onClose={() => setAsked(undefined)} onSend={a => { const why = answerDesk(q.id, a, by); if (why) { add({ type: "error", title: why }); return; } setAsked(undefined); add({ type: "success", title: "The front desk has your answer", body: a.answer === "late" ? `Give the driver card ${a.card}.` : undefined }); }} />}
  </>;
}

/** The car on the card, and what the officer sees when they look at it. */
function Leaving({ v, onOut, onLost, onDiffers, onHeld }: { v: Visit; onOut: () => void; onLost: () => void; onDiffers: () => void; onHeld: () => void }) {
  const big = "!h-14 w-full !text-[15px]";
  return <>
    <section aria-label={`${v.plate}, card ${v.card}`} className="overflow-hidden rounded-2xl border" style={{ borderColor: SURFACE.line }}>
      <div className="flex items-end justify-between gap-4 px-5 py-3.5" style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}><div><p className="m-0 text-[12px]" style={{ color: INK.onDarkSoft }}>Plate on record</p><p className="m-0 text-[30px] font-extrabold leading-9" style={{ fontFamily: display, ...NUM }}>{v.plate}</p></div>
        <div className="text-right"><p className="m-0 text-[12px]" style={{ color: INK.onDarkSoft }}>Card</p><p className="m-0 text-[30px] font-extrabold leading-9" style={{ fontFamily: display, ...NUM }}>{v.card}</p></div></div>
      <div className="flex flex-col gap-2 px-5 py-4 text-[14px]" style={{ color: INK.primary }}><p className="m-0 flex items-center gap-2.5 font-semibold"><CarFront size={18} />{carWord(v)}</p><p className="m-0 flex items-center gap-2.5" style={{ color: INK.secondary }}><Clock size={18} />Came in at {hhmm(v.inAt)}</p>
        <p className="m-0 flex gap-2"><KindTag kind={v.kind} />{viewForGate(v).checkedOut && <Tag bg={STATUS.ready.pill} ink={STATUS.ready.ink}><Check size={13} />Checked out</Tag>}</p></div>
    </section>
    {v.held ? <><Note tone="danger"><span>This car is held: {v.held.why.toLowerCase()}. Only a security supervisor lets it out.</span></Note><PlainButton className={big} onClick={onHeld}>See what to do</PlainButton></> : <>
      <p className="m-0 pt-1 text-[17px] font-bold" style={{ fontFamily: display, color: INK.primary }}>Look at the car. Is this the plate on it?</p>
      <div className="space-y-2.5"><MainButton className={big} onClick={onOut}><Check size={18} />Yes, and the card is back. Let it out</MainButton><PlainButton className={big} onClick={onLost}><IdCard size={18} />Yes, but the card is lost</PlainButton><PlainButton danger className={big} onClick={onDiffers}><AlertTriangle size={18} />No, the plate is different</PlainButton></div></>}
  </>;
}

/** The car stays. A supervisor comes, and only they can let it go. */
function KeepHere({ v, onClose, onWrong }: { v: Visit; onClose: () => void; onWrong: () => void }) {
  const [plate, setPlate] = useState(""), other = plateKey(plate).length > 3 ? insideWith(plate) : undefined, lost = v.held?.why === "Card lost";
  const lead = securityPeople().find(p => p.status === "Active" && postAllows(p.name, "SEC", "release"));
  return <Dialog danger title="Keep this car at the gate" sub={lost ? `Card ${v.card} is lost. Ask the driver for an ID.` : `The plate on the car is not the one on card ${v.card}.`} onClose={onClose}
    footer={<>{!lost && <PlainButton onClick={onWrong}>I typed the wrong card</PlainButton>}{lead ? <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="inline-flex h-10 items-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold text-white" style={{ backgroundImage: BRAND_COLOR.gradient }}><Phone size={15} />Call the supervisor</a> : <MainButton onClick={onClose}>Close</MainButton>}</>}>
    <div className="flex flex-col gap-4"><div className={`grid gap-3 ${lost ? "" : "sm:grid-cols-2"}`}>
      <div className="rounded-xl px-4 py-3" style={{ backgroundColor: SURFACE.subtle }}><p className="m-0 text-[12px]" style={{ color: INK.secondary }}>Card {v.card} belongs to</p><p className="m-0 text-[18px] font-bold" style={{ fontFamily: display, color: INK.primary, ...NUM }}>{v.plate}</p><p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{carWord(v)}</p></div>
      {!lost && <div className="rounded-xl px-4 py-3" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}><label htmlFor="gate-other" className="text-[12px]">Plate on this car</label><input id="gate-other" value={plate} onChange={e => setPlate(e.target.value.toUpperCase())} placeholder="Type it here" className="mt-1 h-10 w-full rounded-[10px] border bg-white px-3 text-[15px] font-bold outline-none focus:shadow-[var(--focus-ring)]" style={{ borderColor: TONE.danger.line, color: INK.primary }} />
        {plateKey(plate).length > 3 && <p className="m-0 mt-1 text-[13px]">{other ? `Its own card is ${other.card}.` : "This plate is not in the list."}</p>}</div>}</div>
      <p className="m-0 flex gap-2 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.info.bg, color: TONE.info.ink }}><Bell size={16} className="mt-px flex-none" />{lead ? `${lead.name}, ${lead.role.toLowerCase()}, was told` : "The security supervisor was told"}{v.held ? ` at ${hhmm(v.held.at)}` : ""}.</p>
      <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Only a supervisor can let this car out. They write the reason and it stays in the vehicle log.</p></div>
  </Dialog>;
}

/** The desk has a guest whose car is not in the list. The officer looks at the car park and says which of three it is. */
export function AnswerDesk({ q, onClose, onSend }: { q: Question; onClose: () => void; onSend: (a: Parameters<typeof answerDesk>[1]) => void }) {
  // The likeliest first: a plate one character away, then a car that looks the same.
  const near = closeCars(q.plate), same = insideList().filter(v => !v.bookingId && !near.includes(v) && v.kind !== "Staff" && v.make === q.make && v.colour === q.colour), rest = insideList().filter(v => !v.bookingId && !near.includes(v) && !same.includes(v));
  const cars = [...near, ...same, ...rest], [pick, setPick] = useState<"found" | "late" | "none" | "">(near.length ? "found" : ""), [car, setCar] = useState<number | undefined>(near[0]?.id), cards = freeCards(), [card, setCard] = useState(cards[0]);
  const chosen = cars.find(v => v.id === car), ready = pick === "found" ? !!chosen : pick === "late" ? !!card : pick === "none";
  const send = () => onSend(pick === "found" ? { answer: "found", visitId: car! } : pick === "late" ? { answer: "late", card } : { answer: "none" });
  return <Dialog title="The front desk is asking about a car" sub={`From ${q.by}, ${hhmm(q.at)}. Please look and answer.`} onClose={onClose} footer={<><PlainButton onClick={onClose}>Not yet</PlainButton><MainButton disabled={!ready} onClick={send}>Send the answer</MainButton></>}>
    <div className="flex flex-col gap-3"><PlatePass plate={q.plate} sub={`${carWord(q)}. A guest came with it, but it is not in your list.`} />
      <div role="radiogroup" aria-label="What did you find?" className="space-y-2.5">
        {cars.length > 0 && <BigChoice on={pick === "found"} onClick={() => setPick("found")} title="It is this car. The plate was typed wrong" sub={chosen ? `${chosen.plate}, ${carWord(chosen)}, card ${chosen.card}, came in at ${hhmm(chosen.inAt)}. The plate will be corrected to ${plateShown(q.plate)}.` : "Choose the car. Its plate will be corrected."}>
          <select aria-label="Which car" value={car ?? ""} onChange={e => setCar(Number(e.target.value) || undefined)} className={controlClass} style={controlStyle()}><option value="">Choose the car</option>{cars.map(v => <option key={v.id} value={v.id}>{v.plate}, {carWord(v)}, card {v.card}</option>)}</select></BigChoice>}
        <BigChoice on={pick === "late"} onClick={() => setPick("late")} title="It came in and was not written down" sub="It is logged now, and the log shows it was added late.">{cards.length ? <label className="flex items-center gap-3 text-[13px]" style={{ color: INK.secondary }}>Give the driver card<select value={card} onChange={e => setCard(Number(e.target.value))} className={`${controlClass} !w-24`} style={controlStyle()}>{cards.map(n => <option key={n} value={n}>{n}</option>)}</select></label> : <span className="text-[13px]" style={{ color: TONE.danger.ink }}>No card is free.</span>}</BigChoice>
        <BigChoice on={pick === "none"} onClick={() => setPick("none")} title="No such car came in" sub="The front desk and the security supervisor will be told." /></div>
      <p className="m-0 flex items-center gap-1.5 text-[12px]" style={{ color: INK.caption }}><CircleCheck size={14} />No answer in {gateRules().answerMinutes} minutes goes to the security supervisor.</p></div>
  </Dialog>;
}

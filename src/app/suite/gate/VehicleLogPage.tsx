// The vehicle log: every car in and out, with the guest it belongs to. Supervisors let held cars out here, with a reason.
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { AddToast } from "../../constants";
import { bookingOf, cardFound, carWord, gateRules, guestOfCar, keepInside, pastVisiting, plateDays, plateKey, releaseCar, stoppedCards, visit, visits, type Visit } from "../../mock/gate";
import { fmtWhen } from "../../mock/maintenance";
import { postAllows } from "../../mock/posts";
import { INK, TONE } from "../../tokens";
import { Field, controlClass, controlStyle } from "../../ui";
import { MainButton, PageHead, PlainButton } from "../kit";
import { DataTable, Drawer, Facts, FilterBar } from "../layouts";
import { KindTag, PlatePass, Tag, useGateLive } from "./parts";

const GONE = "Plate removed";
type Chip = "inside" | "held" | "left" | "all";
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const State = ({ v }: { v: Visit }) => v.held && !v.outAt ? <Tag bg={TONE.danger.bg} ink={TONE.danger.ink}>Held at the gate</Tag> : v.outAt ? <Tag bg={TONE.neutral.bg} ink={TONE.neutral.ink}>Left</Tag>
  : pastVisiting(v) ? <Tag bg={TONE.warning.bg} ink={TONE.warning.ink}>Past {gateRules().visitorsLeaveBy}</Tag> : <Tag bg={TONE.info.bg} ink={TONE.info.ink}>Inside</Tag>;

export function VehicleLogPage({ add, staffName, role }: { add: AddToast; staffName: string; role: string }) {
  useGateLive();
  const by = { name: staffName, role }, may = postAllows(staffName, role, "release");
  const [query, setQuery] = useState(""), [chip, setChip] = useState<Chip>("inside"), [openId, setOpenId] = useState<number>(), [why, setWhy] = useState(""), [charge, setCharge] = useState(true), [, redraw] = useState(0);
  const inChip = (v: Visit, c: Chip) => c === "all" || (c === "left" ? !!v.outAt : c === "held" ? !!v.held && !v.outAt : !v.outAt);
  const k = plateKey(query), words = query.trim().toLowerCase();
  const rows = visits().filter(v => inChip(v, chip) && (!k || plateKey(v.plate).includes(k) || String(v.card) === k || !!guestOfCar(v)?.guest.toLowerCase().includes(words)))
    .sort((a, b) => Number(!!b.held && !b.outAt) - Number(!!a.held && !a.outAt) || b.inAt.getTime() - a.inAt.getTime());
  const v = visit(openId), guest = v && guestOfCar(v), lost = v?.held?.why === "Card lost", bill = v && bookingOf(v), fee = gateRules().lostCardFee;
  const close = () => { setOpenId(undefined); setWhy(""); setCharge(true); };
  const done = (problem: string | null, title: string) => { if (problem) { add({ type: "error", title: problem }); return; } add({ type: "success", title }); close(); redraw(n => n + 1); };
  const count = (c: Chip) => visits().filter(x => inChip(x, c)).length;
  return <div>
    <PageHead title="Vehicle log" sub="Every car the gate let in and out, and the guest it belongs to." />
    {stoppedCards().length > 0 && <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.neutral.bg, color: TONE.neutral.ink }}><span>Lost gate cards, no longer given out: {stoppedCards().join(", ")}.</span>
      {may && stoppedCards().map(n => <button key={n} type="button" className="min-h-8 font-semibold underline" onClick={() => done(cardFound(n, by), `Card ${n} can be given out again`)}>Card {n} was found</button>)}</div>}
    <FilterBar query={query} onQuery={setQuery} placeholder="Plate, card or guest" chip={chip} onChip={setChip} chips={[{ id: "inside", label: "Inside", count: count("inside") }, { id: "held", label: "Held", count: count("held") }, { id: "left", label: "Left", count: count("left") }, { id: "all", label: "All", count: count("all") }]} />
    <DataTable rows={rows} rowKey={x => String(x.id)} rowLabel={x => `${x.plate || GONE}, card ${x.card}`} onRow={x => setOpenId(x.id)} empty={{ title: chip === "held" ? "No car is held" : "No cars here", body: chip === "held" ? "A car is held when its plate and card do not match, or its card is lost." : "Cars show here as soon as the gate writes them in." }}
      columns={[{ label: "Plate", cell: x => x.plate ? <b className="whitespace-nowrap font-semibold">{x.plate}</b> : <span style={{ color: INK.caption }}>{GONE}</span> }, { label: "Car", cell: carWord }, { label: "Card", cell: x => x.card, align: "right" }, { label: "Who", cell: x => <KindTag kind={x.kind} /> },
        { label: "Guest", cell: x => { const g = guestOfCar(x); return g ? `${g.guest}, room ${g.room}` : "Not given to a guest"; } }, { label: "In", cell: x => fmtWhen(x.inAt) }, { label: "Out", cell: x => x.outAt ? fmtWhen(x.outAt) : "Still inside" }, { label: "Status", cell: x => <State v={x} /> }]} />
    {v && <Drawer title={v.plate || GONE} eyebrow="Vehicle log" onClose={close} footer={v.held && !v.outAt && may ? <><PlainButton full onClick={() => done(keepInside(v.id, by), `${v.plate} is no longer held`)}>{lost ? "The card was found" : "It stays inside"}</PlainButton><MainButton full disabled={why.trim().length < 3} onClick={() => done(releaseCar(v.id, why, by, lost && charge && !!bill && fee > 0), `${v.plate} may leave`)}>Let it out</MainButton></> : undefined}>
      <div className="space-y-5"><PlatePass plate={v.plate || GONE} sub={carWord(v)} card={v.card} />
        {v.held && !v.outAt && <div className="flex flex-col gap-3 rounded-2xl border px-4 py-4" style={{ borderColor: TONE.danger.line, backgroundColor: TONE.danger.bg }}>
          <p className="m-0 flex gap-2 text-[14px] font-semibold" style={{ color: TONE.danger.ink }}><AlertTriangle size={18} className="flex-none" />{lost ? "The card is lost" : "The plate and the card do not match"}</p>
          <p className="m-0 text-[13px]" style={{ color: TONE.danger.ink }}>Held by {v.held.by}, {fmtWhen(v.held.at)}. {lost ? "See the driver's ID first. The card number then stops working." : "Go to the gate and look at the car first."}</p>
          {may ? <><Field label="Why may it leave?" htmlFor="log-why" required><input id="log-why" value={why} onChange={e => setWhy(e.target.value)} placeholder={lost ? "Saw the driver's licence" : "Two guests swapped cards"} className={controlClass} style={controlStyle()} /></Field>
            {lost && fee > 0 && (bill ? <label className="flex cursor-pointer items-center gap-2.5 text-[13px]" style={{ color: INK.primary }}><input type="checkbox" checked={charge} onChange={e => setCharge(e.target.checked)} className="h-4 w-4" />Put the {naira(fee)} lost card fee, plus VAT, on the guest's bill</label> : <p className="m-0 text-[13px]" style={{ color: TONE.danger.ink }}>This car has no guest bill, so take the {naira(fee)} fee at the gate if the hotel charges it.</p>)}</>
            : <p className="m-0 text-[13px] font-semibold" style={{ color: TONE.danger.ink }}>Only a security supervisor lets it out.</p>}</div>}
        <Facts rows={[["Who", v.kind], ["Guest", guest ? `${guest.guest}, room ${guest.room}${guest.left ? ", checked out" : ""}` : "Not given to a guest"], ["Came in", `${fmtWhen(v.inAt)}, by ${v.inBy}${v.late ? ". Added late, when the desk asked" : ""}`], ["Went out", v.outAt ? `${fmtWhen(v.outAt)}, by ${v.outBy}` : "Still inside"],
          ...(v.outReason ? [["Held for", v.held?.why ?? ""], ["Why it left", v.outReason]] as [string, string][] : []), ...(v.cardLost ? [["Gate card", `Card ${v.card} was lost`]] as [string, string][] : [])]} /></div>
    </Drawer>}
    <p className="m-0 mt-3 text-[12px]" style={{ color: INK.caption }}>Gate officers see the cars but not this page. {plateDays() ? `Plate numbers are removed ${plateDays()} days after a car leaves.` : "Plate numbers are kept forever."}</p>
  </div>;
}

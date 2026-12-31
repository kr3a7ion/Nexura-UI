// Front Office home (PRD G14): four figures, then who is arriving and who is leaving with the next thing to do for each,
// and the room chart. Every figure is read from the record (mock/front-officeHome.ts).
import { useEffect, useState, type ReactNode } from "react";
import { BedDouble, Brush, PlaneLanding, PlaneTakeoff, Search, TriangleAlert, UserPlus, type LucideIcon } from "lucide-react";
import type { AddToast, Role, Screen } from "../../constants";
import { display } from "../../constants";
import { INK, STATUS, SURFACE, TONE, CARD_SHADOW, type Status } from "../../tokens";
import { arrivingToday, initialsOf, leavingRows, notReady, occupancyCard, tapeRooms, tapeStays } from "../../mock/front-officeHome";
import { STAYS } from "../../mock/frontOffice";
import { ROOMS } from "../../mock/property";
import { businessDay } from "../../mock/day";
import { now } from "../../mock/maintenance";
import { clock } from "../../mock/papers";
import { closedOn, roomsClosedIn, welfareDue } from "../../mock/roomSignals";
import { ApprovalsCard } from "../ApprovalsCard";
import { Initials, NUM, StatusPill, TapeChart } from "../glass";
import { PageHead, Panel, PlainButton } from "../kit";
import { useOpens } from "../opens";
import { OutOfOrderConflicts } from "../roomSignals";

type Nav = (screen: Screen, label: string, param?: string) => void;
const TAPE_DAYS = 14, FEW = 5;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export default function FrontOfficeHome({ nav, role, staffName, add }: { nav: Nav; role: Role; staffName: string; add: AddToast }) {
  const opens = useOpens();
  // Redraw every 30 seconds so the time and the line on the chart keep up with the clock.
  const [, tick] = useState(0), redraw = () => tick(n => n + 1);
  useEffect(() => { const id = window.setInterval(() => tick(n => n + 1), 30_000); return () => window.clearInterval(id); }, []);
  const go = (screen: Screen, label: string, param = "") => opens(screen) && nav(screen, label, param);
  const today = businessDay(), time = now(), occ = occupancyCard(), arriving = arrivingToday(), leaving = leavingRows(), wait = notReady();
  const noRoom = arriving.filter(a => !a.hasRoom).length, owing = leaving.filter(l => l.owes > 0).length, welfare = STAYS.filter(welfareDue);
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 2);
  const bars = tapeStays().map(s => ({ ...s, onOpen: () => s.kind === "in-house" ? go("folio", "Folio", s.id) : s.kind === "arriving" ? go("check-in", "Check-In", s.id) : go("reservation-detail", "Reservation Detail", s.id) }));
  // H8: rooms Maintenance has closed are on the chart even with no booking, hatched on the nights they are closed.
  const booked = tapeRooms(from, TAPE_DAYS), closed = roomsClosedIn(from, TAPE_DAYS), rows = ROOMS.filter(r => booked.some(x => x.room === r.id) || closed.includes(r.id)).map(r => ({ room: r.id, type: r.type }));

  const figure = (Icon: LucideIcon, tone: Status, label: string, value: string, note: string, screen: Screen, title: string) => {
    const body = <><span className="flex h-9 w-9 flex-none items-center justify-center rounded-[10px]" style={{ backgroundColor: STATUS[tone].pill, color: STATUS[tone].ink }}><Icon size={18} aria-hidden="true" /></span>
      <span className="min-w-0"><span className="block text-[12px]" style={{ color: INK.caption }}>{label}</span><span className="block text-[22px] font-extrabold leading-7" style={{ color: INK.primary, fontFamily: display, ...NUM }}>{value}</span><span className="block text-[12px]" style={{ color: INK.caption }}>{note}</span></span></>;
    const cls = "flex w-full items-center gap-3 rounded-2xl border bg-white px-[18px] py-4 text-left", style = { borderColor: SURFACE.line, boxShadow: CARD_SHADOW };
    return opens(screen) ? <button key={label} type="button" onClick={() => nav(screen, title)} className={`${cls} transition-shadow duration-150 hover:shadow-md motion-reduce:transition-none`} style={style}>{body}</button> : <div key={label} className={cls} style={style}>{body}</div>;
  };
  const all = (screen: Screen, label: string, word: string) => opens(screen) ? <button type="button" onClick={() => nav(screen, label)} className="h-8 text-[13px] font-semibold" style={{ color: STATUS.checkedIn.ink }}>{word}</button> : undefined;
  const person = (id: string, guest: string, vip: boolean, line: string, pill: ReactNode, button: ReactNode) => <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t py-2.5" style={{ borderColor: SURFACE.line }}><Initials text={initialsOf(guest)} size={36} />
    <div className="min-w-[150px] flex-1"><p className="m-0 flex flex-wrap items-center gap-x-2 text-[13px] font-semibold" style={{ color: INK.primary }}>{guest}{vip && <StatusPill status="vip" label="VIP" />}</p><p className="m-0 text-[12px]" style={{ color: INK.caption, ...NUM }}>{line}</p></div>{pill}{button}</li>;
  const empty = (text: string) => <p className="m-0 border-t py-6 text-center text-[13px]" style={{ borderColor: SURFACE.line, color: INK.secondary }}>{text}</p>;

  return <div className="space-y-5">
    <PageHead title="Front desk" sub={`${today.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}, ${clock(time)}`} actions={<>
      {opens("walk-in") && <PlainButton onClick={() => nav("walk-in", "Walk-In")}><UserPlus size={15} />Walk-in</PlainButton>}{opens("reservation-search") && <PlainButton onClick={() => nav("reservation-search", "Reservation Lookup")}><Search size={15} />Find a booking</PlainButton>}</>} />
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {figure(PlaneLanding, "ready", "Arriving today", String(arriving.length), noRoom ? `${noRoom} ${noRoom === 1 ? "has" : "have"} no room yet` : arriving.length ? "All have a room" : "Everyone is in", "arrivals", "Arrivals List")}
      {figure(PlaneTakeoff, "checkedIn", "Leaving today", String(leaving.length), owing ? `${owing} still ${owing === 1 ? "owes" : "owe"} money` : leaving.length ? "All have paid" : "Nobody left to go", "departures", "Departures List")}
      {figure(BedDouble, "inspect", "Booked tonight", `${occ.sold} of ${occ.toSell}`, `${occ.percent}%`, "in-house-guests", "In-House Guests")}
      {figure(Brush, "dirty", "Not ready", plural(wait.total, "room"), [wait.dirty && `${wait.dirty} dirty`, wait.cleaning && `${wait.cleaning} being cleaned`, wait.toInspect && `${wait.toInspect} awaiting inspection`].filter(Boolean).join(", ") || "Every empty room is ready", "availability-board", "Availability Board")}
    </div>

    <OutOfOrderConflicts add={add} staffName={staffName} onChange={redraw} />
    {welfare.length > 0 && <div className="flex flex-wrap items-center gap-3 rounded-[14px] border px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, borderColor: TONE.warning.line, color: TONE.warning.ink }}><TriangleAlert size={18} aria-hidden="true" className="flex-none" /><span className="min-w-0 flex-1"><b>{welfare.length === 1 ? `Room ${welfare[0].room} needs a welfare check.` : `Rooms ${welfare.map(s => s.room).join(", ")} need a welfare check.`}</b> Do not disturb has been on for over 24 hours.</span>
      {opens("dnd-log") && <PlainButton onClick={() => nav("dnd-log", "Do Not Disturb Log")}>Record a check</PlainButton>}</div>}

    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Panel title="Arriving" actions={arriving.length ? all("arrivals", "Arrivals List", `All ${arriving.length}`) : undefined}>{arriving.length ? <ul className="m-0 list-none p-0">{arriving.slice(0, FEW).map(a => person(a.id, a.guest, a.vip, a.line, <StatusPill status={a.room.status} label={a.room.word} />,
        a.hasRoom ? opens("check-in") && <PlainButton onClick={() => nav("check-in", "Check-In", a.id)}>Check in</PlainButton> : opens("room-assignment") && <PlainButton onClick={() => nav("room-assignment", "Room Assignment", a.id)}>Give a room</PlainButton>))}</ul> : empty("Everyone due today is in.")}</Panel>
      <Panel title="Leaving" actions={leaving.length ? all("departures", "Departures List", `All ${leaving.length}`) : undefined}>{leaving.length ? <ul className="m-0 list-none p-0">{leaving.slice(0, FEW).map(l => person(l.id, l.guest, l.vip, l.line, l.owes > 0 ? <StatusPill status="dirty" label={`₦${l.owes.toLocaleString("en-NG")} to pay`} /> : <StatusPill status="ready" label="Paid" />,
        opens("check-out") && <PlainButton onClick={() => nav("check-out", "Check-Out", l.id)}>Check out</PlainButton>))}</ul> : empty("Nobody else is leaving today.")}</Panel>
    </div>

    <section aria-label="Room chart" className="overflow-hidden rounded-2xl border bg-white" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
      <div className="flex items-center justify-between gap-3 px-5 py-3.5"><h2 className="m-0 text-[15px] font-semibold" style={{ fontFamily: display, color: INK.primary }}>Room chart</h2>{all("reservation-grid", "Reservation Grid", "Open the full chart")}</div>
      <TapeChart rows={rows} bars={bars} from={from} days={TAPE_DAYS} today={today} now={time} blocked={(room, d) => { const c = closedOn(room, d); return c ? `Room ${room} out of order: ${c.job.id}, ${c.job.title}` : undefined; }} />
    </section>
    <ApprovalsCard role={role} staffName={staffName} dept="Front Office" />
  </div>;
}

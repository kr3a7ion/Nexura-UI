// Front Office home, following the design guide's Screen 1 (PRD B4.1): live occupancy, the desk's queue and
// housekeeping on top; the reservations tape chart; then VIP arrivals and alerts beside the room status matrix.
// Every figure is read from the record (mock/front-officeHome.ts).
import { Ban, BarChart3, Brush, CalendarRange, CheckCircle2, Clock, ConciergeBell, LayoutGrid, Search, Star, TrendingUp, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import type { AddToast, Role, Screen } from "../../constants";
import { OutOfOrderConflicts } from "../roomSignals";
import { closedOn, closureOf, roomsClosedIn, welfareDue } from "../../mock/roomSignals";
import { STAYS } from "../../mock/frontOffice";
import { display } from "../../constants";
import { ApprovalsCard } from "../ApprovalsCard";
import { useOpens } from "../opens";
import { PlainButton } from "../kit";
import { Bento, FLAG_AMBER, Initials, NUM, RoomTile, Ring, StatusPill, TapeChart } from "../glass";
import { deskQueue, housekeepingLive, matrixStatus, occupancyCard, tapeRooms, tapeStays, vipAlerts } from "../../mock/front-officeHome";
import { ROOMS } from "../../mock/property";
import { businessDay } from "../../mock/day";
import { now } from "../../mock/maintenance";
import { BRAND_COLOR, INK, STATUS, SURFACE, type Status } from "../../tokens";

type Nav = (screen: Screen, label: string, param?: string) => void;
const ICON = { size: 18, strokeWidth: 1.75 } as const;
const LABELS: Record<string, string> = { "reservation-detail": "Reservation Detail", "check-in": "Check-In", "check-out": "Check-Out", "room-assignment": "Room Assignment", "in-house-guests": "In-House Guests", "folio": "Folio" };
const TAPE_DAYS = 14;

export default function FrontOfficeHome({ nav, role, staffName, add }: { nav: Nav; role: Role; staffName: string; add: AddToast }) {
  const opens = useOpens();
  // Redraw every 30 seconds so the "Now" time and the dashed line keep up with the clock.
  const [, tick] = useState(0);
  const redraw = () => tick(n => n + 1);
  useEffect(() => { const id = window.setInterval(() => tick(n => n + 1), 30_000); return () => window.clearInterval(id); }, []);
  const go = (screen: Screen, param = "") => opens(screen) && nav(screen, LABELS[screen] ?? screen, param);
  const today = businessDay(), occ = occupancyCard(), queue = deskQueue(), hk = housekeepingLive();
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 2);
  const bars = tapeStays().map(s => ({ ...s, onOpen: () => s.kind === "in-house" ? go("folio", s.id) : s.kind === "arriving" ? go("check-in", s.id) : go("reservation-detail", s.id) }));
  const clock = now(), time = `${String(clock.getHours()).padStart(2, "0")}:${String(clock.getMinutes()).padStart(2, "0")}`;
  const alerts = vipAlerts();
  // H8: rooms Maintenance has closed are on the chart even with no booking, hatched on the nights they are closed.
  const withBookings = tapeRooms(from, TAPE_DAYS), closedRooms = roomsClosedIn(from, TAPE_DAYS);
  const tapeRows = ROOMS.filter(r => withBookings.some(x => x.room === r.id) || closedRooms.includes(r.id)).map(r => ({ room: r.id, type: r.type }));
  const blockedLabel = (room: string, d: Date) => { const c = closedOn(room, d); return c ? `Room ${room} out of order: ${c.job.id}, ${c.job.title}` : undefined; };
  // H6: a stay whose Do not disturb has run 24 hours with nobody seeing the guest gets an amber mark on its tile.
  const longDndRooms = new Set(STAYS.filter(welfareDue).map(s => s.room));
  const floors = [...new Set(ROOMS.map(r => r.floor))];
  const legend: Status[] = ["checkedIn", "group", "ready", "inspect", "dirty", "outOfOrder"];
  const legendWord: Partial<Record<Status, string>> = { checkedIn: "Occupied", group: "Arriving", ready: "Ready", inspect: "Awaiting inspection", dirty: "Being cleaned", outOfOrder: "Out of order" };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-[20px] font-bold leading-7" style={{ fontFamily: display, color: INK.primary, letterSpacing: "-0.01em" }}>Front desk</h1>
          <p className="m-0 text-[13px] leading-[18px]" style={{ color: INK.secondary }}>{today.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}, business day</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {opens("walk-in") && <PlainButton onClick={() => nav("walk-in", "Walk-In")} className="inline-flex items-center gap-1.5"><UserPlus size={15} strokeWidth={1.75} />Walk-in</PlainButton>}
          {opens("reservation-search") && <PlainButton onClick={() => nav("reservation-search", "Reservation Lookup")} className="inline-flex items-center gap-1.5"><Search size={15} strokeWidth={1.75} />Find a booking</PlainButton>}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <Bento title="Live occupancy" icon={<BarChart3 {...ICON} />}>
          <div className="flex items-center gap-4">
            <Ring value={occ.sold} total={occ.toSell} />
            <div className="min-w-0">
              <p className="m-0 leading-8" style={{ color: INK.primary, ...NUM }}><span className="text-[28px] font-extrabold" style={{ fontFamily: display, letterSpacing: "-0.02em" }}>{occ.sold} / {occ.toSell}</span> <span className="text-[13px]" style={{ color: INK.secondary }}>rooms</span></p>
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink, ...NUM }}><TrendingUp size={12} strokeWidth={2} />{occ.percent}% tonight · {occ.arriving} in, {occ.leaving} out</span>
            </div>
          </div>
        </Bento>

        <Bento title="Front desk queue" icon={<ConciergeBell {...ICON} />}>
          <button type="button" onClick={() => go("arrivals" as Screen)} className="flex w-full items-center gap-3 text-left">
            <span className="flex -space-x-1.5">{queue.faces.map(f => <span key={f.name} title={f.name}><Initials text={f.initials} size={34} /></span>)}{queue.more > 0 && <Initials text={`+${queue.more}`} size={34} />}</span>
            <span className="leading-8" style={{ color: INK.primary, ...NUM }}><span className="text-[28px] font-extrabold" style={{ fontFamily: display }}>{queue.count}</span> <span className="text-[13px]" style={{ color: INK.secondary }}>to check in</span></span>
          </button>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {queue.ready > 0 && <StatusPill status="ready" label={`${queue.ready} room${queue.ready === 1 ? "" : "s"} ready`} solid />}
            {queue.notReady > 0 && <StatusPill status="dirty" label={`${queue.notReady} being cleaned`} solid />}
            {queue.noRoom > 0 && <StatusPill status="group" label={`${queue.noRoom} need${queue.noRoom === 1 ? "s" : ""} a room`} solid />}
            {queue.count === 0 && <span className="text-[13px]" style={{ color: INK.secondary }}>Everyone due today is in.</span>}
          </div>
        </Bento>

        <Bento title="Housekeeping live" icon={<Brush {...ICON} />}>
          <div className="grid grid-cols-2 gap-2">
            {([["Dirty", hk.dirty, Brush, "dirty"], ["In progress", hk.inProgress, Clock, "checkedIn"], ["Inspected", hk.inspected, CheckCircle2, "ready"], ["Out of order", hk.outOfOrder, Ban, "outOfOrder"]] as const).map(([label, n, Icon, st]) => (
              <div key={label} className="flex items-center gap-2 rounded-[10px] border px-2.5 py-2" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.subtle }}>
                <Icon size={15} strokeWidth={2} style={{ color: STATUS[st].ink }} aria-hidden="true" />
                <span className="flex-1 truncate text-[13px]" style={{ color: INK.secondary }}>{label}</span>
                <b className="text-[14px]" style={{ color: INK.primary, fontFamily: display, ...NUM }}>{n}</b>
              </div>
            ))}
          </div>
        </Bento>
      </div>

      <OutOfOrderConflicts add={add} staffName={staffName} onChange={redraw} />

      <Bento title="Reservations tape chart" icon={<CalendarRange {...ICON} />} className="!p-0 [&>div:first-child]:px-5 [&>div:first-child]:pt-5"
        actions={<span className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold" style={{ borderColor: SURFACE.line, color: INK.secondary, ...NUM }}><Clock size={13} strokeWidth={2} />Now {time}</span>}>
        <TapeChart rows={tapeRows} bars={bars} from={from} days={TAPE_DAYS} today={today} now={clock} blocked={blockedLabel} />
      </Bento>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <Bento title="VIP arrivals and alerts" icon={<Star {...ICON} />}>
          {alerts.length === 0
            ? <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>No VIPs due and nothing waiting on the desk.</p>
            : <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {alerts.slice(0, 6).map(a => (
                <div key={a.id} className="flex flex-col gap-2.5 rounded-xl border p-3" style={{ borderColor: SURFACE.line }}>
                  <div className="flex items-center gap-2.5"><Initials text={a.initials} size={32} />
                    <div className="min-w-0"><p className="m-0 truncate text-[13px] font-semibold" style={{ color: INK.primary }}>{a.name}</p><p className="m-0 truncate text-[12px]" style={{ color: INK.caption, ...NUM }}>{a.line}</p></div></div>
                  <div className="flex items-center justify-between gap-2">
                    <StatusPill status={a.status} label={a.word} solid />
                    {opens(a.action.screen) && <button type="button" onClick={() => go(a.action.screen, a.action.param)} className="h-7 rounded-lg border px-2.5 text-[12px] font-semibold" style={{ borderColor: SURFACE.line, color: INK.primary }}>{a.action.label}</button>}
                  </div>
                </div>
              ))}
            </div>}
        </Bento>

        <Bento title="Room status matrix" icon={<LayoutGrid {...ICON} />}
          actions={opens("availability-board") ? <button type="button" onClick={() => nav("availability-board", "Availability Board")} className="text-[12px] font-semibold" style={{ color: BRAND_COLOR.solid }}>Open board</button> : undefined}>
          <div className="space-y-2.5">
            {floors.map(f => (
              <div key={f} className="flex gap-2.5">
                <span className="w-12 flex-none pt-2.5 text-[11px] font-semibold" style={{ color: INK.caption }}>Floor {f}</span>
                <div className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(40px, 1fr))" }}>
                  {ROOMS.filter(r => r.floor === f).map(r => { const m = matrixStatus(r.id), dnd = longDndRooms.has(r.id), job = closureOf(r.id)?.job;
                    return <RoomTile key={r.id} room={r.id} status={m.status} flag={dnd ? "Do not disturb over 24 hours, welfare check due" : undefined}
                      title={`Room ${r.id}, ${r.type}: ${m.word}${job ? ` (${job.id}, ${job.title})` : ""}${dnd ? ". Do not disturb over 24 hours, welfare check due" : ""}`} />; })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 border-t pt-3" style={{ borderColor: SURFACE.line }}>
            {legend.map(st => <span key={st} className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: INK.secondary }}><span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundImage: STATUS[st].bar }} />{legendWord[st]}</span>)}
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: INK.secondary }}><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: FLAG_AMBER, boxShadow: "0 0 0 2px #FFFFFF" }} />DND over 24 hours</span>
          </div>
        </Bento>
      </div>

      <ApprovalsCard role={role} staffName={staffName} dept="Front Office" />
    </div>
  );
}

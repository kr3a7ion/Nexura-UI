// Room Assignment: today's arrivals on the left, and the best rooms for the chosen one on the right, each with the nights
// it is free. It gives rooms of the type that was booked (assignRoom); a bigger or lower room is given at check-in, where
// the price changes with it.
import { useState } from "react";
import { Bell, CalendarRange, Check, Sparkles, Star } from "lucide-react";
import { BUSINESS_DATE, display, stampNow, type Toast } from "../constants";
import { BRAND_COLOR, INK, STATUS, SURFACE, TONE, WASH } from "../tokens";
import { ARRIVALS, addArrivalNote, type Arrival } from "../mock/frontOffice";
import { initialsOf } from "../mock/front-officeHome";
import { assignRoom, roomFree, roomsForBooking } from "../mock/hotel";
import { hkRooms } from "../mock/housekeeping";
import { notify } from "../mock/notify";
import { roomPrice } from "../mock/property";
import { closedOn } from "../mock/roomSignals";
import { Initials, NUM, StatusPill } from "./glass";
import { MainButton, PageHead, Panel, PlainButton } from "./kit";
import { ReadyPill } from "./RoomTiles";
import { dayShort } from "./stayPass";

const FEW = 3, ASKED = "Sent to Housekeeping";
const nightsWord = (n: number) => `${n} night${n === 1 ? "" : "s"}`;
const night = (i: number) => new Date(BUSINESS_DATE.getFullYear(), BUSINESS_DATE.getMonth(), BUSINESS_DATE.getDate() + i);
const firstName = (guest: string) => guest.replace(/^(Dr\.|Prof\.|Chief|Alhaji|Mrs?\.)\s+/i, "").split(" ")[0];

/** Rooms of the booked type free for the whole stay, best first: ready now, then the floor the guest asked for. */
const bestRooms = (a: Arrival) => {
  const fits = new Set(roomsForBooking(a.id)), high = /high(er)? floor/i.test(a.requests), low = /ground|low(er)? floor/i.test(a.requests);
  const ready = (st: string) => st === "Inspected" ? 0 : st === "Clean" ? 1 : 2;
  return hkRooms().filter(r => fits.has(r.id)).sort((x, y) => Number(y.id === a.room) - Number(x.id === a.room) || ready(x.hkSt) - ready(y.hkSt) || (high ? y.floor - x.floor : low ? x.floor - y.floor : 0) || x.id.localeCompare(y.id));
};

export function RoomAssignmentBoard({ add, nav, initialId = "", staffName }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; initialId?: string; staffName: string }) {
  const [, redraw] = useState(0), [chosen, setChosen] = useState(initialId), [all, setAll] = useState(false);
  // Guests with no room come first, then by the time they are due.
  const arrivals = [...ARRIVALS].sort((x, y) => Number(!!x.room) - Number(!!y.room) || (x.eta || "99").localeCompare(y.eta || "99")), need = arrivals.filter(x => !x.room).length;
  const a = arrivals.find(x => x.id === chosen) ?? arrivals[0];
  const pick = (id: string) => { setChosen(id); setAll(false); };
  const give = (roomId: string) => {
    if (!a) return;
    if (!assignRoom(a.id, roomId)) { add({ type: "error", title: `Room ${roomId} is no longer free for ${a.guest}`, body: "Choose another room." }); redraw(n => n + 1); return; }
    const st = hkRooms().find(r => r.id === roomId)?.hkSt;
    add({ type: "success", title: `Room ${roomId} is kept for ${a.guest}`, body: st === "Inspected" ? "It is ready for check-in." : st === "Clean" ? "Housekeeping still has to inspect it." : "It is still being cleaned." });
    setChosen(a.id); redraw(n => n + 1);
  };
  const giveAll = () => {
    let given = 0; const missed: string[] = [];
    arrivals.filter(x => !x.room).forEach(x => { const r = bestRooms(x)[0]; if (r && assignRoom(x.id, r.id)) given++; else missed.push(x.guest); });
    add({ type: missed.length ? "warning" : "success", title: `${given} arrival${given === 1 ? "" : "s"} given a room`, body: missed.length ? `No room of the booked type is free for ${missed.join(", ")}.` : "Every arrival has a room." }); redraw(n => n + 1);
  };
  const tell = () => {
    if (!a) return;
    addArrivalNote(a.id, { kind: ASKED, text: a.requests, by: staffName, at: stampNow() });
    notify("arrival.request", { title: `Prepare room ${a.room} for ${a.guest}`, body: `They asked for: ${a.requests}.${a.eta ? ` Due at ${a.eta}.` : ""}`, by: staffName, link: { screen: "hk-board", label: "Housekeeping Board" } });
    add({ type: "success", title: "Housekeeping has been told", body: `Room ${a.room}: ${a.requests}` }); redraw(n => n + 1);
  };

  if (!a) return <div><PageHead title="Room assignment" sub="Nobody else is due today." /><Panel><p className="m-0 py-8 text-center text-[13px]" style={{ color: INK.secondary }}>Bookings for today appear here as soon as they are made.</p></Panel></div>;
  const rooms = bestRooms(a), shown = all ? rooms : rooms.slice(0, FEW), days = Math.min(Math.max(6, a.nights + 2), 8);
  const bigger = hkRooms().filter(r => roomPrice(r.type) > roomPrice(a.type) && r.guestState === "Vacant" && ["Clean", "Inspected"].includes(r.hkSt) && roomFree(r.id, BUSINESS_DATE, a.nights, a.id) && !Array.from({ length: a.nights }, (_, i) => night(i)).some(d => closedOn(r.id, d))).length;
  const told = a.notes?.some(n => n.kind === ASKED), leaves = night(a.nights);
  return <div>
    <PageHead title="Room assignment" sub={need ? `${need} of ${arrivals.length} arrivals still need${need === 1 ? "s" : ""} a room.` : `All ${arrivals.length} arrivals have a room.`} actions={need > 0 ? <PlainButton onClick={giveAll}><Sparkles size={15} />Give the best room to everyone</PlainButton> : undefined} />
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
      <Panel title="Arriving today"><div role="radiogroup" aria-label="Arriving today" className="space-y-2.5 pb-1">{arrivals.map(x => { const on = x.id === a.id, st = hkRooms().find(r => r.id === x.room)?.hkSt; return (
        <button key={x.id} type="button" role="radio" aria-checked={on} onClick={() => pick(x.id)} className="flex w-full items-center gap-3 rounded-[14px] border px-3 py-3 text-left" style={{ borderColor: on ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: on ? WASH.picked : SURFACE.card, boxShadow: on ? `0 0 0 1px ${BRAND_COLOR.solid}` : undefined }}>
          <Initials text={initialsOf(x.guest)} size={36} /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-x-2 text-[13px] font-semibold" style={{ color: INK.primary }}>{x.guest}{x.vip && <StatusPill status="vip" label="VIP" />}</span><span className="block text-[12px]" style={{ color: INK.caption, ...NUM }}>{x.type}, {nightsWord(x.nights)}{x.eta && ` · ${x.eta}`}</span></span>
          {!x.room ? <StatusPill status="dirty" label="No room" /> : <StatusPill status={st === "Inspected" ? "ready" : st === "Clean" ? "inspect" : "dirty"} label={`${x.room}${st === "Inspected" ? "" : st === "Clean" ? ", awaiting inspection" : ", not clean"}`} />}
        </button>); })}</div></Panel>
      <Panel label={`Best rooms for ${a.guest}`}>
        <div className="flex flex-wrap items-start justify-between gap-3 pt-1"><div><h2 className="m-0 text-[15px] font-semibold" style={{ fontFamily: display, color: INK.primary }}>Best rooms for {a.guest}</h2><p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.secondary }}>{a.type}, {nightsWord(a.nights)}, {dayShort(BUSINESS_DATE)} to {dayShort(leaves)}</p></div>
          {nav && <button type="button" onClick={() => nav("reservation-grid", "Reservation Grid")} className="inline-flex h-9 items-center gap-1.5 text-[13px] font-semibold" style={{ color: STATUS.checkedIn.ink }}><CalendarRange size={15} />Open the room chart</button>}</div>
        {a.requests && <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: STATUS.vip.pill, color: STATUS.vip.ink }}><Star size={16} aria-hidden="true" className="flex-none" /><span className="min-w-[180px] flex-1"><b>The guest asked for:</b> {a.requests}</span>
          {told ? <span className="inline-flex items-center gap-1 font-semibold"><Check size={14} />Housekeeping was told</span> : a.room ? <button type="button" onClick={tell} className="inline-flex min-h-8 items-center gap-1.5 font-semibold underline-offset-2 hover:underline"><Bell size={14} />Tell Housekeeping</button> : <span>Give a room, then tell Housekeeping.</span>}</div>}
        {rooms.length === 0 ? <p className="m-0 mt-4 rounded-xl px-4 py-6 text-center text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.secondary }}>No {a.type} room is free for all {nightsWord(a.nights)}.</p>
          : shown.map((r, i) => { const mine = r.id === a.room, best = i === 0; return <article key={r.id} aria-label={`Room ${r.id}`} className="mt-3 rounded-2xl border p-4" style={{ borderColor: best ? BRAND_COLOR.solid : SURFACE.line, boxShadow: best ? `0 0 0 1px ${BRAND_COLOR.solid}` : undefined }}>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3"><span className="text-[36px] font-extrabold leading-10" style={{ fontFamily: display, color: INK.primary, ...NUM }}>{r.id}</span>
              <div className="min-w-[180px] flex-1"><p className="m-0 text-[13px] font-semibold" style={{ color: INK.primary }}>{r.type}, floor {r.floor}</p><div className="mt-1.5 flex flex-wrap gap-1.5"><ReadyPill hkSt={r.hkSt} /><StatusPill status="checkedIn" label={a.nights === 1 ? "Free tonight" : `Free for all ${nightsWord(a.nights)}`} /></div></div>
              {mine ? <span className="inline-flex h-10 items-center gap-1.5 text-[13px] font-semibold" style={{ color: STATUS.ready.ink }}><Check size={16} />Kept for {firstName(a.guest)}</span> : best && !a.room ? <MainButton onClick={() => give(r.id)}>Give room {r.id}</MainButton> : <PlainButton onClick={() => give(r.id)}>{a.room ? "Change to" : "Give room"} {r.id}</PlainButton>}</div>
            <ol aria-label={`Nights in room ${r.id}`} className="m-0 mt-3.5 grid list-none gap-1 p-0" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>{Array.from({ length: days }, (_, n) => { const d = night(n), stay = n < a.nights, shut = !stay && closedOn(r.id, d), open = !shut && (stay || roomFree(r.id, d, 1, a.id)); return <li key={n} className="min-w-0"><span className="block truncate pb-1 text-[11px]" style={{ color: INK.caption }}>{d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}</span>
              <span className="flex h-7 items-center justify-center truncate rounded-[8px] px-1 text-[11px] font-semibold" style={stay ? { backgroundColor: STATUS.checkedIn.pill, color: STATUS.checkedIn.ink, border: `1px dashed ${BRAND_COLOR.solid}` } : open ? { border: `1px solid ${SURFACE.line}`, color: INK.secondary } : { backgroundColor: TONE.neutral.bg, color: INK.secondary }}>{stay ? firstName(a.guest) : open ? "Free" : shut ? "Closed" : "Taken"}</span></li>; })}</ol>
          </article>; })}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-1 pt-4 text-[13px]" style={{ color: INK.secondary }}><span>{rooms.length > FEW && !all ? `${rooms.length - FEW} more ${a.type} room${rooms.length - FEW === 1 ? " fits" : "s fit"}. ` : ""}{bigger > 0 ? `${bigger} bigger room${bigger === 1 ? " is" : "s are"} free: give one at check-in, where the price changes with it.` : ""}</span>
          {rooms.length > FEW && !all && <button type="button" onClick={() => setAll(true)} className="h-9 font-semibold" style={{ color: STATUS.checkedIn.ink }}>Show all</button>}</div>
      </Panel>
    </div>
  </div>;
}

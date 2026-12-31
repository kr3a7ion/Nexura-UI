// Waitlist: who can be offered a room now, who is still waiting and in what order, and whose dates have passed.
// Saying yes makes a real booking in the room offered.
import { useState } from "react";
import { BedDouble, CalendarX, GripVertical, Hourglass, Phone, Search, UserPlus, type LucideIcon } from "lucide-react";
import { BUSINESS_DATE, fmtDate, type Toast } from "../constants";
import { CHIP, INK, STATUS, SURFACE, TONE, type Status } from "../tokens";
import { Dialog, DragArea, DragCard, DropZone, Field, controlClass, controlStyle } from "../ui";
import { DateInput } from "../DateInput";
import { initialsOf } from "../mock/front-officeHome";
import { now } from "../mock/maintenance";
import { clock } from "../mock/papers";
import { roomPrice, roomTypeNames } from "../mock/property";
import { withVat } from "../mock/tax";
import { KEEP_DAYS, WAITLIST, bookFromWaitlist, datesPassed, daysWaiting, takePlace, nightsOf, roomsToOffer, waiting, type WLEntry } from "../mock/waitlist";
import { ContactLinks } from "./ContactLinks";
import { Initials, NUM, StatusPill } from "./glass";
import { MainButton, PageHead, Panel, PlainButton } from "./kit";
import { Drawer, Facts, isoDay } from "./layouts";
import { dayShort } from "./stayPass";

const SOURCES = ["Walk-in", "Phone", "Online", "Referral"];
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
/** "26 to 29 Jun", or "29 Jun to 2 Jul". */
const datesWord = (e: WLEntry) => `${e.from.getMonth() === e.to.getMonth() ? e.from.getDate() : short(e.from)} to ${short(e.to)}`;
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const calledWord = (d: Date) => sameDay(d, BUSINESS_DATE) ? `Called today, ${clock(d)}` : `Called ${short(d)}`;
const fromIso = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const blank = () => ({ guest: "", phone: "", email: "", type: roomTypeNames()[0] ?? "", from: "", to: "", source: "Phone", notes: "" });

function Group({ icon: Icon, tone, title, sub, children }: { icon: LucideIcon; tone: Status; title: string; sub: string; children: React.ReactNode }) {
  return <Panel label={title}><div className="flex items-center gap-3 pb-2 pt-1"><span className="flex h-9 w-9 flex-none items-center justify-center rounded-[10px]" style={{ backgroundColor: STATUS[tone].pill, color: STATUS[tone].ink }}><Icon size={18} aria-hidden="true" /></span>
    <div><h2 className="m-0 text-[15px] font-semibold" style={{ color: INK.primary }}>{title}</h2><p className="m-0 text-[12px]" style={{ color: INK.caption }}>{sub}</p></div></div>{children}</Panel>;
}

export function Waitlist({ add, nav, staffName }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; staffName: string }) {
  const [, redraw] = useState(0), [type, setType] = useState("All"), [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(""), [offerId, setOfferId] = useState(""), [form, setForm] = useState<(ReturnType<typeof blank> & { id?: string }) | null>(null);
  const all = waiting(), offers = roomsToOffer(all), q = query.trim().toLowerCase();
  const save = (list: WLEntry[]) => { WAITLIST.value = list; redraw(n => n + 1); };
  const change = (id: string, patch: Partial<WLEntry>) => save(WAITLIST.value.map(e => e.id === id ? { ...e, ...patch } : e));

  const shown = all.filter(e => (type === "All" || e.type === type) && (!q || `${e.guest} ${e.phone} ${e.email} ${e.id}`.toLowerCase().includes(q)));
  const free = shown.filter(e => offers.has(e.id)), passed = shown.filter(datesPassed), still = shown.filter(e => !offers.has(e.id) && !datesPassed(e));
  const open = all.find(e => e.id === openId), offering = all.find(e => e.id === offerId), offerRoom = offering && offers.get(offering.id);

  const called = (e: WLEntry) => { change(e.id, { calledAt: now() }); add({ type: "info", title: `Call to ${e.guest} noted`, body: e.phone }); };
  const remove = (e: WLEntry) => { save(WAITLIST.value.filter(x => x.id !== e.id)); setOpenId(""); add({ type: "info", title: `${e.guest} is off the waitlist` }); };
  const edit = (e: WLEntry) => { setOpenId(""); setForm({ id: e.id, guest: e.guest, phone: e.phone, email: e.email, type: e.type, from: datesPassed(e) ? "" : isoDay(e.from), to: datesPassed(e) ? "" : isoDay(e.to), source: e.source, notes: e.notes }); };
  const move = (id: string, before: string) => save(takePlace(WAITLIST.value, id, before));
  const book = () => {
    if (!offering || !offerRoom) return;
    const id = bookFromWaitlist(offering, offerRoom, staffName); setOfferId("");
    if (!id) { add({ type: "error", title: `Room ${offerRoom} was just taken`, body: "The list shows the next room that is free." }); redraw(n => n + 1); return; }
    add({ type: "success", title: `${offering.guest} is booked into room ${offerRoom}`, body: `${id}, ${datesWord(offering)}` }); redraw(n => n + 1);
  };

  const problem = !form ? "" : !form.guest.trim() ? "Enter the guest's name." : !form.phone.trim() && !form.email.trim() ? "Give a phone number or an email." : !form.from || !form.to ? "Choose the dates they want." : form.from < isoDay(BUSINESS_DATE) ? "The first night has already gone." : form.to <= form.from ? "They must leave after they arrive." : "";
  const saveForm = () => {
    if (!form || problem) return;
    const { id, from, to, ...rest } = form, data = { ...rest, guest: form.guest.trim(), phone: form.phone.trim(), email: form.email.trim(), notes: form.notes.trim(), from: fromIso(from), to: fromIso(to) };
    if (id) change(id, data);
    else { const next = Math.max(0, ...WAITLIST.value.map(e => Number(e.id.slice(3)) || 0)) + 1; save([...WAITLIST.value, { ...data, id: `WL-${String(next).padStart(3, "0")}`, since: BUSINESS_DATE }]); }
    add({ type: "success", title: id ? `${data.guest} updated` : `${data.guest} is on the waitlist`, body: `${data.type}, ${datesWord(data as WLEntry)}` }); setForm(null);
  };

  const callButton = (e: WLEntry) => e.phone ? <a href={`tel:${e.phone.replace(/[^\d+]/g, "")}`} onClick={() => called(e)} aria-label={`Call ${e.guest}`} className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border bg-white px-3.5 text-[13px] font-semibold no-underline hover:bg-[var(--bg-surface-subtle)]" style={{ borderColor: SURFACE.lineStrong, color: INK.primary }}><Phone size={15} />Call</a> : null;
  const row = (e: WLEntry, buttons: React.ReactNode, grip = false) => <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t bg-white py-3" style={{ borderColor: SURFACE.line }}>
    {grip && <GripVertical size={15} aria-hidden="true" className="-mr-2 hidden flex-none sm:block" style={{ color: INK.caption }} />}
    <button type="button" onClick={() => setOpenId(e.id)} aria-label={`Open ${e.guest}`} className="flex w-full min-w-0 items-center gap-3 text-left sm:w-[270px]"><Initials text={initialsOf(e.guest)} size={36} />
      <span className="min-w-0"><span className="flex items-center gap-2 text-[13px] font-semibold" style={{ color: INK.primary }}>{e.guest}{e.vip && <StatusPill status="vip" label="VIP" />}</span><span className="block truncate text-[12px]" style={{ color: INK.caption }}>{e.phone || e.email}{e.notes && ` · ${e.notes}`}</span></span></button>
    <span className="w-[84px] text-[13px]" style={{ color: INK.primary }}>{e.type}</span><span className="w-[120px] text-[13px]" style={{ color: INK.primary, ...NUM }}>{datesWord(e)}</span>
    <span className="w-[110px] text-[13px]" style={{ color: INK.secondary, ...NUM }}>{datesPassed(e) ? "Waited" : "Waiting"} {plural(daysWaiting(e), "day")}</span>
    <span className="min-w-[130px] flex-1">{e.calledAt ? <StatusPill status="checkedIn" label={calledWord(e.calledAt)} /> : <StatusPill status={datesPassed(e) ? "outOfOrder" : "dirty"} label={datesPassed(e) ? "Never called" : "Not called yet"} />}</span>
    <span className="flex flex-wrap gap-2">{buttons}</span></div>;
  const text = (k: "guest" | "phone" | "email" | "notes", label: string, required = false) => <Field label={label} htmlFor={`wl-${k}`} required={required}><input id={`wl-${k}`} value={form![k]} onChange={e => setForm({ ...form!, [k]: e.target.value })} className={controlClass} style={controlStyle()} /></Field>;
  const pick = (k: "type" | "source", label: string, options: string[]) => <Field label={label} htmlFor={`wl-${k}`}><select id={`wl-${k}`} value={form![k]} onChange={e => setForm({ ...form!, [k]: e.target.value })} className={controlClass} style={controlStyle()}>{options.map(o => <option key={o}>{o}</option>)}</select></Field>;

  return <div>
    <PageHead title="Waitlist" sub="Guests waiting for a room type that is full." actions={<PlainButton onClick={() => setForm(blank())}><UserPlus size={15} />Add a guest</PlainButton>} />
    {all.length === 0 ? <Panel><div className="px-4 py-10 text-center"><p className="m-0 text-[15px] font-semibold" style={{ color: INK.primary }}>Nobody is waiting</p><p className="m-0 mt-1 text-[13px]" style={{ color: INK.secondary }}>When a room type is full, add the guest here. The first room that frees up is offered to them.</p></div></Panel> : <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div role="group" aria-label="Room type" className="flex flex-wrap gap-2">{["All", ...roomTypeNames().filter(t => all.some(e => e.type === t))].map(t => <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} className="h-9 rounded-[10px] border px-3.5 text-[13px] font-semibold" style={type === t ? CHIP.on : CHIP.off}>{t} <span style={NUM}>{all.filter(e => t === "All" || e.type === t).length}</span></button>)}</div>
        <div className="relative w-full sm:w-[280px]"><Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: INK.caption }} /><input aria-label="Search the waitlist" value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, phone or email" className={controlClass} style={{ ...controlStyle(), paddingLeft: 38 }} /></div></div>
      <div className="space-y-5">
        {free.length > 0 && <Group icon={BedDouble} tone="ready" title="A room is free now" sub="Call these guests first.">{free.map((e, i) => <div key={e.id}>{row(e, <>{callButton(e)}{i === 0 ? <MainButton onClick={() => setOfferId(e.id)}>Offer room {offers.get(e.id)}</MainButton> : <PlainButton onClick={() => setOfferId(e.id)}>Offer room {offers.get(e.id)}</PlainButton>}</>)}</div>)}</Group>}
        {still.length > 0 && <Group icon={Hourglass} tone="checkedIn" title="Still waiting" sub={`In the order they will be offered a room.${still.length > 1 ? " Drag a guest onto another to take their place." : ""}`}>
          <DragArea onDrop={move}>{still.map(e => <DropZone key={e.id} id={e.id}>{still.length > 1 ? <DragCard id={e.id} label={`${e.guest}, ${e.type}, ${datesWord(e)}`}>{row(e, callButton(e), true)}</DragCard> : row(e, callButton(e))}</DropZone>)}</DragArea></Group>}
        {passed.length > 0 && <Group icon={CalendarX} tone="outOfOrder" title="Dates have passed" sub={`These drop off the list ${KEEP_DAYS} days after their last night.`}>{passed.map(e => <div key={e.id}>{row(e, <><PlainButton onClick={() => edit(e)}>Set new dates</PlainButton><PlainButton onClick={() => remove(e)}>Remove</PlainButton></>)}</div>)}</Group>}
        {shown.length === 0 && <Panel><p className="m-0 py-6 text-center text-[13px]" style={{ color: INK.secondary }}>Nobody on the list matches. <button type="button" className="font-semibold" style={{ color: STATUS.checkedIn.ink }} onClick={() => { setType("All"); setQuery(""); }}>Show everyone</button></p></Panel>}
      </div></>}

    {open && <Drawer eyebrow={`Waitlist · ${open.id}`} title={open.guest} onClose={() => setOpenId("")} footer={<>{offers.has(open.id) && <MainButton full onClick={() => { setOpenId(""); setOfferId(open.id); }}>Offer room {offers.get(open.id)}</MainButton>}<PlainButton onClick={() => edit(open)}>{datesPassed(open) ? "Set new dates" : "Edit"}</PlainButton><PlainButton danger onClick={() => remove(open)}>Remove</PlainButton></>}>
      <Facts rows={[["Room type", open.type], ["Dates", `${dayShort(open.from)} to ${dayShort(open.to)}, ${plural(nightsOf(open), "night")}`], ["On the list since", fmtDate(open.since)], ["Came by", open.source], ["Called", open.calledAt ? calledWord(open.calledAt) : "Not yet"], ["Place on the list", `${all.indexOf(open) + 1} of ${all.length}`]]} />
      {open.notes && <p className="m-0 mt-4 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: SURFACE.subtle, color: INK.primary }}>{open.notes}</p>}
      <div className="mt-4"><ContactLinks phone={open.phone} email={open.email} /></div>
      <div className="mt-4 flex flex-wrap gap-2"><PlainButton onClick={() => called(open)}>Note a call</PlainButton>{all.indexOf(open) > 0 && <PlainButton onClick={() => move(open.id, all[all.indexOf(open) - 1].id)}>Move up the list</PlainButton>}</div>
    </Drawer>}

    {form && <Drawer eyebrow="Waitlist" title={form.id ? form.guest || "Edit" : "Add a guest"} onClose={() => setForm(null)} footer={<><MainButton full disabled={!!problem} onClick={saveForm}>{form.id ? "Save changes" : "Add to the waitlist"}</MainButton><PlainButton onClick={() => setForm(null)}>Cancel</PlainButton></>}>
      <div className="space-y-4">{text("guest", "Guest name", true)}<div className="grid gap-4 sm:grid-cols-2">{text("phone", "Phone")}{text("email", "Email")}
        <Field label="Arrives" htmlFor="wl-from" required><DateInput id="wl-from" min={isoDay(BUSINESS_DATE)} value={form.from} onChange={e => setForm({ ...form, from: e.target.value })} className={controlClass} style={controlStyle()} /></Field><Field label="Leaves" htmlFor="wl-to" required><DateInput id="wl-to" min={form.from || isoDay(BUSINESS_DATE)} value={form.to} onChange={e => setForm({ ...form, to: e.target.value })} className={controlClass} style={controlStyle()} /></Field>
        {pick("type", "Room type", roomTypeNames())}{pick("source", "Came by", SOURCES)}</div>{text("notes", "Notes")}{problem && <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{problem}</p>}</div>
    </Drawer>}

    {offering && offerRoom && <Dialog title={`Offer room ${offerRoom} to ${offering.guest}`} sub={`${offering.type}, ${dayShort(offering.from)} to ${dayShort(offering.to)}, ${plural(nightsOf(offering), "night")}`} onClose={() => setOfferId("")}
      footer={<><PlainButton onClick={() => { called(offering); setOfferId(""); }}>No answer</PlainButton><MainButton onClick={book}>They said yes, book it</MainButton></>}>
      <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{naira(roomPrice(offering.type))} a night. The stay comes to <b style={{ color: INK.primary, ...NUM }}>{naira(withVat(roomPrice(offering.type) * nightsOf(offering)))}</b> with VAT.</p><div className="mt-4"><ContactLinks phone={offering.phone} email={offering.email} /></div>
      {nav && <p className="m-0 mt-4 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.info.bg, color: TONE.info.ink }}>Take the deposit on the booking after they say yes.</p>}
    </Dialog>}
  </div>;
}

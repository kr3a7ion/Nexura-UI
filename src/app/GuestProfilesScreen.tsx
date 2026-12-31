// Guest profiles (mock/guests.ts): everyone who has booked or stayed, with their stays, bills and what the desk must know.
import { useState } from "react";
import { BedDouble, CalendarPlus, Layers, Pencil, Phone, Plus, StickyNote, TriangleAlert } from "lucide-react";
import { display, type Toast } from "./constants";
import { INK, STATUS, SURFACE, TONE } from "./tokens";
import { Field, controlClass, controlStyle } from "./ui";
import { PageHeader } from "./UIKit";
import { DataTable, DetailCard, DetailLayout, Drawer, Facts, MainButton, PlainButton } from "./suite/layouts";
import { Initials, NUM, StatusPill } from "./suite/glass";
import { bookingTone } from "./suite/guest";
import { ContactLinks } from "./suite/ContactLinks";
import { HeldItemsStrip } from "./suite/roomSignals";
import { initials } from "./mock/frontOffice";
import { addGuest, addGuestNote, guests, mergeGuests, updateGuest, type GuestContact, type GuestRecord, type GuestTier } from "./mock/guests";

const money = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const GROUPS: [string, (g: GuestRecord) => boolean][] = [["All", () => true], ["In house", g => g.inHouse], ["VIP", g => g.vip], ["Balance", g => g.balance > 0], ["Blacklisted", g => g.blacklist]];
const NEW: GuestContact = { name: "", phone: "", email: "", nationality: "Nigerian", address: "", company: "", companyAddress: "", companyTin: "", tier: "", allergy: "" };
const FIELDS: [Exclude<keyof GuestContact, "tier">, string, string?][] = [
  ["name", "Full name"], ["phone", "Phone", "A phone number or an email is needed, so the same guest isn't added twice."], ["email", "Email"], ["nationality", "Nationality"], ["address", "Home address"],
  ["allergy", "Allergies", "Shown to the desk at check-in"], ["company", "Company", "Used on the bill when the company pays"], ["companyAddress", "Company address"], ["companyTin", "Company tax number (TIN)"],
];

export function GuestProfiles({ add, nav, staffName, initialId }: { add: (t: Omit<Toast, "id">) => void; nav?: (s: string, label: string, param?: string) => void; staffName: string; initialId?: string }) {
  const [search, setSearch] = useState(""), [group, setGroup] = useState("All"), [selId, setSelId] = useState(initialId);
  const [form, setForm] = useState<{ id?: string; v: GuestContact } | null>(null);
  const [merge, setMerge] = useState<{ keep: string; drop: string; reason: string } | null>(null);
  const [note, setNote] = useState("");
  const all = guests(), q = search.trim().toLowerCase(), inGroup = GROUPS.find(([t]) => t === group)![1];
  const shown = all.filter(g => inGroup(g) && (!q || [g.name, g.id, g.phone, g.email, g.company, ...g.bookings].some(v => v.toLowerCase().includes(q))));
  const g = shown.find(x => x.id === selId) ?? shown[0];

  const save = () => {
    if (!form) return;
    const r = form.id ? updateGuest(form.id, form.v) : addGuest(form.v);
    if (typeof r === "string") { add({ type: "error", title: r }); return; }
    if (r) { setSelId(r.id); setGroup("All"); setSearch(""); }
    add({ type: "success", title: form.id ? "Profile saved" : `Profile made for ${form.v.name.trim()}` }); setForm(null);
  };
  const join = () => {
    if (!merge) return; const why = mergeGuests(merge.keep, merge.drop, staffName, merge.reason);
    if (why) { add({ type: "error", title: why }); return; }
    setSelId(merge.keep); setMerge(null); add({ type: "success", title: "Profiles joined", body: "Every stay of both is now on the one kept." });
  };
  const pick = (id: string, label: string, value: string, set: (v: string) => void, hint?: string) => (
    <Field label={label} htmlFor={id} required hint={hint}><select id={id} value={value} onChange={e => set(e.target.value)} className={controlClass} style={controlStyle()}>
      <option value="">Choose a profile</option>{all.map(x => <option key={x.id} value={x.id}>{x.name}, {x.id}{x.phone ? `, ${x.phone}` : ""}</option>)}</select></Field>
  );

  return (
    <div>
      <PageHeader title="Guest profiles" sub="Everyone who has stayed or booked: contacts, stays, bills and anything the desk must know."
        actions={<><PlainButton onClick={() => setMerge({ keep: g?.id ?? "", drop: "", reason: "" })}><Layers size={15} />Join duplicates</PlainButton><MainButton onClick={() => setForm({ v: NEW })}><Plus size={15} />New profile</MainButton></>} />
      <DetailLayout label="Guest profiles" items={shown.map(x => ({ key: x.id, title: x.name, initials: initials(x.name), vip: x.vip,
          sub: `${x.stays} stay${x.stays === 1 ? "" : "s"}${x.inHouse ? " · In house" : ""}${x.blacklist ? " · Blacklisted" : ""}`,
          right: x.balance > 0 ? <span style={{ color: x.id === g?.id ? undefined : STATUS.vip.ink }}>{money(x.balance)}</span> : undefined }))}
        selected={g?.id} onSelect={setSelId} total={all.length} query={search} onQuery={setSearch} placeholder="Name, phone, email or booking"
        chips={GROUPS.map(([t, f]) => ({ id: t, label: t, count: all.filter(f).length }))} chip={group} onChip={setGroup}
        empty={search ? `No profile matches "${search}".` : all.length ? "No profiles in this group." : "A profile is made the first time a guest books."} backLabel="All profiles">
        {g && <>
          <DetailCard label="Guest">
            <div className="flex flex-wrap items-center gap-4">
              <Initials text={initials(g.name)} size={52} />
              <div className="min-w-0 flex-1">
                <p className="m-0 flex flex-wrap items-center gap-2 text-[20px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{g.name}
                  {(g.tier || g.vip) && <StatusPill status={g.tier === "Platinum" ? "inspect" : "vip"} label={g.tier || "VIP"} />}
                  {g.inHouse && <StatusPill status="checkedIn" label="In house" />}{g.blacklist && <StatusPill status="outOfOrder" label="Blacklisted" />}</p>
                <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.secondary }}>{[g.id, g.company, g.nationality].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <PlainButton onClick={() => setForm({ id: g.id, v: Object.fromEntries(Object.keys(NEW).map(k => [k, g[k as keyof GuestContact]])) as GuestContact })}><Pencil size={15} />Edit</PlainButton>
                <PlainButton disabled={g.blacklist} title={g.blacklist ? "Blacklisted guests can't be booked" : undefined} onClick={() => nav?.("new-reservation", "New Reservation", g.name)}><CalendarPlus size={15} />Reserve</PlainButton>
              </div>
            </div>
            <HeldItemsStrip guest={{ guest: g.name }} />
            <dl className="m-0 mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([["Stays", String(g.stays)], ["Last stay", g.lastStay || "Never"], ["Paid to us", money(g.spent)], ["Balance to pay", money(g.balance)]] as const).map(([k, v]) => (
                <div key={k} className="rounded-xl px-4 py-3" style={{ backgroundColor: SURFACE.subtle }}>
                  <dt className="text-[12px] font-semibold" style={{ color: INK.secondary }}>{k}</dt>
                  <dd className="m-0 mt-0.5 text-[18px] font-bold" style={{ color: k === "Balance to pay" && g.balance > 0 ? TONE.danger.ink : INK.primary, fontFamily: display, ...NUM }}>{v}</dd>
                </div>))}
            </dl>
          </DetailCard>
          <DetailCard title="Stays and bookings" icon={<BedDouble size={16} />}>
            <DataTable rows={g.history} rowKey={r => r.id} rowLabel={r => `${r.id}, ${r.checkin} to ${r.checkout}`} onRow={r => nav?.("reservation-detail", r.guest, r.id)}
              empty={{ title: "No bookings here yet", body: g.earlier.stays ? `${g.earlier.stays} earlier stays are counted above, from before this system kept bookings.` : "Bookings and stays show here, with their bills." }}
              columns={[{ label: "Stay", cell: r => <b style={NUM}>{r.checkin} to {r.checkout}</b> }, { label: "Booking", cell: r => r.id, phoneHide: true }, { label: "Room", cell: r => r.room ? `${r.room}, ${r.type}` : r.type }, { label: "Status", cell: r => <StatusPill status={bookingTone(r.status)} label={r.status} /> }]} />
            {g.history.length > 0 && g.earlier.stays > 0 && <p className="m-0 mt-3 text-[13px]" style={{ color: INK.secondary }}>{g.earlier.stays === 1 ? "1 earlier stay is" : `${g.earlier.stays} earlier stays are`} counted above, from before this system kept bookings.</p>}
          </DetailCard>
          <div className="grid gap-5 xl:grid-cols-2">
            <DetailCard title="Contact" icon={<Phone size={16} />}>
              <Facts rows={[["Phone", g.phone || "Not given"], ["Email", <span key="e" className="break-all">{g.email || "Not given"}</span>], ["Address", g.address || "Not given"], ["ID", g.idNumber ? `${g.idType || "ID"}, ${g.idNumber}` : "Not given"],
                ...(g.company ? [["Company", [g.company, g.companyTin && `TIN ${g.companyTin}`].filter(Boolean).join(", ")] as [string, string]] : [])]} />
              <div className="mt-3"><ContactLinks phone={g.phone} email={g.email} /></div>
            </DetailCard>
            <DetailCard title="The desk should know" icon={<TriangleAlert size={16} />}>
              {!g.allergy && !g.blacklist && g.balance <= 0 && !g.vip ? <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Nothing to flag for this guest.</p>
                : <ul className="m-0 list-none space-y-2 p-0 text-[13px]">
                  {g.blacklist && <li className="rounded-xl px-4 py-3" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>Blacklisted. Do not book without a manager.</li>}
                  {g.allergy && <li className="rounded-xl px-4 py-3" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>Allergic to {g.allergy.toLowerCase()}. Tell the kitchen and room service.</li>}
                  {g.balance > 0 && <li className="rounded-xl px-4 py-3" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>{money(g.balance)} still to pay.</li>}
                  {g.vip && <li className="rounded-xl px-4 py-3" style={{ backgroundColor: STATUS.vip.pill, color: STATUS.vip.ink }}>{g.tier || "VIP"} guest. Greet by name and offer an upgrade when one is free.</li>}
                </ul>}
            </DetailCard>
          </div>
          <DetailCard title="Notes" icon={<StickyNote size={16} />}>
            {g.notes.length > 0 && <ul className="m-0 mb-4 list-none space-y-2 p-0 text-[13px]" style={{ color: INK.primary }}>{g.notes.map((n, i) => <li key={i}>{n.text}<span className="block text-[12px]" style={{ color: INK.caption }}>{n.by}, {n.at}</span></li>)}</ul>}
            <div className="flex flex-wrap gap-2"><input aria-label="New note" value={note} onChange={e => setNote(e.target.value)} placeholder="Likes a quiet room on a high floor" className={`${controlClass} min-w-0 flex-1`} style={controlStyle()} />
              <PlainButton disabled={!note.trim()} onClick={() => { if (addGuestNote(g.id, note, staffName)) setNote(""); }}>Add note</PlainButton></div>
          </DetailCard>
        </>}
      </DetailLayout>

      {form && <Drawer eyebrow="Guest profiles" title={form.id ? "Edit profile" : "New profile"} onClose={() => setForm(null)}
        footer={<><MainButton full onClick={save} disabled={!form.v.name.trim() || (!form.v.phone.trim() && !form.v.email.trim())}>{form.id ? "Save" : "Make profile"}</MainButton><PlainButton onClick={() => setForm(null)}>Cancel</PlainButton></>}>
        <div className="space-y-4">
          {FIELDS.map(([k, label, hint]) => <Field key={k} label={label} htmlFor={`gp-${k}`} hint={hint} required={k === "name"}><input id={`gp-${k}`} value={form.v[k]} onChange={e => setForm({ ...form, v: { ...form.v, [k]: e.target.value } })} className={controlClass} style={controlStyle()} /></Field>)}
          <Field label="Loyalty level" htmlFor="gp-tier"><select id="gp-tier" value={form.v.tier} onChange={e => setForm({ ...form, v: { ...form.v, tier: e.target.value as GuestTier } })} className={controlClass} style={controlStyle()}><option value="">None</option><option>Gold</option><option>Platinum</option></select></Field>
        </div>
      </Drawer>}
      {merge && <Drawer eyebrow="Guest profiles" title="Join duplicate profiles" onClose={() => setMerge(null)}
        footer={<><PlainButton danger full disabled={!merge.keep || !merge.drop || merge.keep === merge.drop || !merge.reason.trim()} onClick={join}>Join the profiles</PlainButton><PlainButton onClick={() => setMerge(null)}>Cancel</PlainButton></>}>
        <div className="space-y-4">
          <p className="m-0 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>Every stay, bill and note moves to the profile you keep, and the other is removed. This can't be undone.</p>
          {pick("gm-keep", "Keep", merge.keep, v => setMerge({ ...merge, keep: v }), "Its contacts win where the two differ.")}
          {pick("gm-drop", "Join in and remove", merge.drop, v => setMerge({ ...merge, drop: v }))}
          <Field label="How do you know they are the same person?" htmlFor="gm-why" required><input id="gm-why" value={merge.reason} onChange={e => setMerge({ ...merge, reason: e.target.value })} placeholder="Same passport number" className={controlClass} style={controlStyle()} /></Field>
        </div>
      </Drawer>}
    </div>
  );
}

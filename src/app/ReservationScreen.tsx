// One booking's own page, whether it is still to come, in house, checked out or cancelled. Everything here is read from
// the booking's records (stay, bill, payments, keys); a detail nobody gave is shown as missing, never filled in.
import { useState } from "react";
import { BedDouble, FileText, KeyRound, ReceiptText, StickyNote, UserRound } from "lucide-react";
import { display, PROPERTY_PROFILE, type Toast } from "./constants";
import { INK, STATUS, TONE } from "./tokens";
import { EmptyState, PageHeader } from "./UIKit";
import { DataTable, DetailCard, Facts, MainButton, PlainButton } from "./suite/layouts";
import { Initials, NUM, StatusPill } from "./suite/glass";
import { bookingTone } from "./suite/guest";
import { ContactLinks } from "./suite/ContactLinks";
import { BillToDrawer } from "./suite/BillToDrawer";
import { openPaper } from "./suite/Paper";
import { ARRIVALS, STAYS, endedStays, initials, openBooking, refunds, reservations } from "./mock/frontOffice";
import { businessDay } from "./mock/day";
import { endedBookings } from "./mock/cancellation";
import { guestOfBooking } from "./mock/guests";
import { approvalsForStay } from "./mock/approvals";
import { byMethod, paper } from "./mock/papers";
import { receiptsFor } from "./mock/invoices";
import { keysFor, keyState } from "./mock/access";
import { planOf } from "./mock/guestServices";

const money = (n: number) => `${n < 0 ? "−" : ""}₦${Math.abs(n).toLocaleString("en-NG")}`;
type Nav = (screen: string, label: string, param?: string) => void;

export function ReservationDetail({ add, nav, resId = "" }: { add: (t: Omit<Toast, "id">) => void; nav?: Nav; resId?: string }) {
  const [billTo, setBillTo] = useState(false);
  const r = reservations().find(x => x.id === resId);
  if (!r) return (
    <div>
      <PageHeader title="Reservation" sub="Open a booking from Reservation Lookup to see it here." />
      <EmptyState icon={BedDouble} message={resId ? `No booking has the number ${resId}.` : "No booking is open."} cta="Go to Reservation Lookup" onCta={() => nav?.("reservation-search", "Reservation Lookup")} />
    </div>
  );
  const open = openBooking(r.id), here = STAYS.find(s => s.id === r.id), gone = endedStays().find(s => s.id === r.id), stay = here ?? gone;
  const ended = endedBookings().find(b => b.id === r.id), profile = guestOfBooking(r.id);
  const d = stay?.details ?? open?.details ?? ended?.details ?? {}, phone = d.phone || stay?.phone || profile?.phone, email = d.email || profile?.email;
  const doc = stay ? paper("bill", r.id) : open ? paper("confirmation", r.id) : undefined;
  const receipts = receiptsFor(r.id), keys = keysFor(r.id), plan = planOf(r.id);
  const notes = [...(open && d.requests ? [{ kind: "Request", text: d.requests, by: "Booking", at: "" }] : []), ...(stay?.notes ?? ARRIVALS.find(a => a.id === r.id)?.notes ?? [])];
  const arrivesNow = !!open && open.checkin <= businessDay();
  // Where the refund stands: with a manager, approved and still to pay, paid, or declined.
  // A fee waived later is a refund of its own, so a booking can have several.
  const owed = refunds().filter(x => x.booking === r.id), asked = approvalsForStay(r.id).filter(a => a.kind === "Refund");
  const refundWord = !ended ? "" : [
    ...owed.map(x => `${money(x.amount)} ${x.paid ? `was paid back by ${byMethod(x.paid.method)} on ${x.paid.at}` : "is approved and waits for Finance to pay it"}`),
    ...(asked.some(a => a.status === "Waiting") ? [`${owed.length ? "another refund" : money(ended.refund)} goes back to the guest once a manager approves`] : []),
    ...(!owed.length && asked[0]?.status === "Declined" ? [`${money(ended.refund)} was asked for and declined`] : []),
  ].join(", ") || `${money(ended.refund)} is due back to the guest`;
  const missing = <span style={{ color: INK.caption }}>Not given</span>;

  return (
    <div>
      <PageHeader title={`Reservation ${r.id}`} sub={`${r.guest}, ${r.checkin} to ${r.checkout}`}
        actions={<>
          {open && <PlainButton onClick={() => openPaper("confirmation", r.id)}><FileText size={15} />Confirmation</PlainButton>}
          {(open || stay) && <PlainButton onClick={() => openPaper("registration", r.id)}><FileText size={15} />Registration card</PlainButton>}
          {stay && <PlainButton onClick={() => openPaper("bill", r.id)}><ReceiptText size={15} />{here ? "Bill" : "Invoice"}</PlainButton>}
          {open && <PlainButton danger onClick={() => nav?.("cancellation", "Cancellations", r.id)}>Cancel booking</PlainButton>}
          {arrivesNow && <MainButton onClick={() => nav?.("check-in", "Check-In", r.id)}><KeyRound size={15} />Check in</MainButton>}
          {here && <MainButton onClick={() => nav?.("check-out", "Check-Out", r.id)}>Check out</MainButton>}
        </>} />

      <DetailCard label="Guest">
        <div className="flex flex-wrap items-center gap-4">
          <Initials text={initials(r.guest)} size={52} />
          <div className="min-w-0 flex-1">
            <p className="m-0 flex flex-wrap items-center gap-2 text-[20px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{r.guest}
              {(stay?.vip || open?.vip) && <StatusPill status="vip" label="VIP" />}<StatusPill status={bookingTone(r.status)} label={r.status} /></p>
            <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.secondary, ...NUM }}>{r.room ? `Room ${r.room}, ${r.type}` : `${r.type}, no room yet`} · {r.nights} night{r.nights === 1 ? "" : "s"}</p>
          </div>
          <ContactLinks phone={phone} email={email} />
        </div>
        {ended && <p className="m-0 mt-4 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>
          {ended.kind === "Cancelled" ? "Cancelled" : "Did not arrive"} by {ended.by}: {ended.reason}. Of {money(ended.paid)} paid, the hotel kept {money(ended.kept)} and {ended.refund > 0 ? refundWord : "nothing is due back"}.</p>}
      </DetailCard>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <DetailCard title="Booking" icon={<BedDouble size={16} />}>
          <Facts rows={[
            ["Check-in", `${r.checkin}, from ${PROPERTY_PROFILE.checkInTime}${open?.details.eta ? `, expected ${open.details.eta}` : ""}`],
            ["Check-out", `${r.checkout}, by ${stay?.checkoutTime ?? PROPERTY_PROFILE.checkOutTime}`],
            ["Room", r.room ? `${r.room}, ${r.type}` : <span style={{ color: STATUS.dirty.ink }}>Not assigned</span>],
            ["Price a night before VAT", <span key="r" style={NUM}>{money(r.rate)}</span>],
            ["Guests", d.adults ? `${d.adults} adult${d.adults === 1 ? "" : "s"}${d.children ? `, ${d.children} child${d.children === 1 ? "" : "ren"}` : ""}` : missing],
            ["Meals", `${plan.plan}${plan.diet ? `. ${plan.diet}` : ""}`],
            ["Booked through", r.source],
          ]} />
        </DetailCard>
        <DetailCard title="Guest details" icon={<UserRound size={16} />} actions={profile && <PlainButton onClick={() => nav?.("guest-profiles", "Guest Profiles", profile.id)}>Open profile</PlainButton>}>
          <Facts rows={[
            ["Phone", phone || missing], ["Email", email ? <span key="e" className="break-all">{email}</span> : missing], ["Nationality", d.nationality || profile?.nationality || missing],
            ["ID", d.idNumber ? `${d.idType ?? "ID"}, ${d.idNumber}` : missing],
            ["Bill made out to", <span key="b">{d.company || r.guest}{d.companyTin ? `, TIN ${d.companyTin}` : ""}</span>],
          ]} />
          {(open || stay) && <div className="mt-3"><PlainButton onClick={() => setBillTo(true)}>Change who the bill is to</PlainButton></div>}
        </DetailCard>
      </div>

      {doc && <div className="mt-5"><DetailCard title={stay ? "Bill" : "Price"} icon={<ReceiptText size={16} />}>
        <DataTable rows={(doc.lines ?? []).map((l, i) => ({ ...l, i }))} rowKey={l => String(l.i)} rowLabel={l => l.desc} empty={{ title: "No charges", body: "Nothing is on this bill yet." }}
          columns={[{ label: "Charge", cell: l => l.desc }, { label: "Date", cell: l => l.date || "On arrival", phoneHide: true }, { label: "Before VAT", align: "right", cell: l => money(l.amount) }]} />
        <dl className="m-0 ml-auto mt-3 max-w-[340px] space-y-1.5 text-[13px]">
          {(doc.totals ?? []).map((t, i) => <div key={i} className={`flex justify-between gap-4 ${t.strong ? "border-t pt-2 text-[15px] font-bold" : ""}`} style={{ color: INK.primary }}><dt>{t.label}</dt><dd className="m-0" style={NUM}>{money(t.amount)}</dd></div>)}
        </dl>
      </DetailCard></div>}

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <DetailCard title="Receipts" icon={<FileText size={16} />}>
          {receipts.length ? <ul className="m-0 list-none space-y-2 p-0">{receipts.map(x => <li key={x.id} className="flex items-center justify-between gap-3 text-[13px]" style={{ color: INK.primary }}>
            <span><b style={NUM}>{money(x.amount)}</b> by {byMethod(x.method)}<span className="block text-[12px]" style={{ color: INK.caption }}>{[x.id, x.at, x.ref].filter(Boolean).join(" · ")}</span></span>
            <PlainButton onClick={() => openPaper("receipt", x.id)}>Open</PlainButton></li>)}</ul>
            : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Nothing has been paid on this booking.</p>}
        </DetailCard>
        <DetailCard title="Requests and notes" icon={<StickyNote size={16} />}>
          {notes.length ? <ul className="m-0 list-none space-y-2 p-0 text-[13px]" style={{ color: INK.primary }}>{notes.map((n, i) => <li key={i}>{n.text}<span className="block text-[12px]" style={{ color: INK.caption }}>{[n.kind, n.by, n.at].filter(Boolean).join(" · ")}</span></li>)}</ul>
            : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>No requests or notes.</p>}
        </DetailCard>
        <DetailCard title="Keys" icon={<KeyRound size={16} />}>
          {keys.length ? <Facts rows={keys.map(k => [`${k.kind}${k.serial ? ` ${k.serial}` : ""}, room ${k.room}`, keyState(k)])} />
            : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{open ? "Keys are made at check-in." : "No keys on record."}</p>}
        </DetailCard>
      </div>
      {billTo && <BillToDrawer booking={r.id} guest={r.guest} details={d} onClose={() => setBillTo(false)} onSaved={to => add({ type: "success", title: `The bill is made out to ${to}` })} />}
    </div>
  );
}

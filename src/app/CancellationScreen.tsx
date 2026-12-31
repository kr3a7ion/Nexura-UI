// R-08 Cancellation & Refund: cancel a booking that has not checked in. The fee and the refund come from the hotel's
// booking terms and what the guest really paid (mock/cancellation.ts); nothing on this screen is typed in as a figure.
import { useState } from "react";
import { CalendarX, CircleCheck } from "lucide-react";
import { type Toast, fmtDate } from "./constants";
import { EmptyState, PageHeader } from "./UIKit";
import { CHIP, INK, STATUS, SURFACE, TONE } from "./tokens";
import { DataTable, DetailCard, DetailLayout, Facts, FormCard, FormFooter, MainButton, PlainButton, shortDate } from "./suite/layouts";
import { NUM, StatusPill } from "./suite/glass";
import { ApprovalPill, useApprovalsLive } from "./suite/ApprovalPill";
import { Field, controlClass, controlStyle } from "./ui";
import { initials, openBooking, openBookings } from "./mock/frontOffice";
import { endBooking, endedBookings, endQuote, type EndedBooking } from "./mock/cancellation";
import { bookingPolicy } from "./mock/bookingPolicy";
import { businessDay } from "./mock/day";
import { approvalsForStay } from "./mock/approvals";

const REASONS = ["Guest asked", "Cancelled by the booking site", "Illness or emergency", "Booked twice", "Travel disrupted", "Other"];
const money = (n: number) => `₦${n.toLocaleString()}`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const timeAhead = (hours: number) => hours <= 0 ? "Check-in time has passed" : hours < 48 ? `${plural(hours, "hour")} to check-in` : `${plural(Math.floor(hours / 24), "day")} to check-in`;

export function CancellationRefund({ add, staffName, initialId = "" }: { add: (t: Omit<Toast, "id">) => void; staffName: string; initialId?: string }) {
  useApprovalsLive();
  const all = openBookings().sort((a, b) => a.checkin.getTime() - b.checkin.getTime());
  const [picked, setPicked] = useState(initialId);
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [waive, setWaive] = useState(false);
  const [waiveWhy, setWaiveWhy] = useState("");
  const [tried, setTried] = useState(false);
  const [done, setDone] = useState<EndedBooking | null>(null);

  const text = query.trim().toLowerCase();
  const shown = all.filter(b => !text || b.guest.toLowerCase().includes(text) || b.id.toLowerCase().includes(text));
  const b = done ? undefined : openBooking(picked) ?? shown[0];
  const quote = b && endQuote(b, "Cancelled"), terms = bookingPolicy(), ended = endedBookings();
  const cancelled = ended.filter(e => e.kind === "Cancelled");

  const pick = (id: string) => { setPicked(id); setReason(""); setNote(""); setWaive(false); setWaiveWhy(""); setTried(false); setDone(null); };
  const why = reason === "Other" ? note.trim() : [reason, note.trim()].filter(Boolean).join(": ");
  const cancel = () => {
    setTried(true);
    if (!b || !reason || !why || (waive && waiveWhy.trim().length < 3)) return;
    const r = endBooking(b.id, "Cancelled", why, staffName, waive && quote!.kept > 0 ? { waive: waiveWhy } : {});
    if (typeof r === "string") { add({ type: "error", title: r }); return; }
    setDone(r); setPicked("");
    add({ type: "success", title: `${r.id} cancelled`, body: r.refund > 0 ? `${money(r.refund)} refund sent for approval.` : "Nothing to refund." });
  };

  return (
    <div>
      <PageHeader title="Cancellation and refund" sub={`Free until ${terms.freeHours} hours before check-in, then ${terms.feePct}% of the first night. These terms are set in Front Office Setup.`} />
      {all.length === 0 && !done ? <EmptyState icon={CalendarX} message="No bookings are waiting to arrive, so there is nothing to cancel." /> : (
        <DetailLayout label="Bookings to arrive" selected={done?.id ?? b?.id} onSelect={pick} total={all.length} query={query} onQuery={setQuery} placeholder="Guest or booking number"
          items={shown.map(x => ({ key: x.id, title: x.guest, initials: initials(x.guest), vip: x.vip, sub: `${x.id} · ${shortDate(x.checkin)}, ${plural(x.nights, "night")}` }))}
          empty="No bookings match." backLabel="All bookings">
          {done ? (
            <DetailCard label="Booking cancelled">
              <span className="flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }}><CircleCheck size={26} /></span>
              <h2 className="m-0 mt-4 text-[20px] font-bold" style={{ color: INK.primary }}>{done.guest}&apos;s booking is cancelled</h2>
              <p className="m-0 mt-1 text-[13px]" style={{ color: INK.secondary }}>The room can be sold again, and Reservation Lookup shows {done.id} as cancelled.</p>
              <div className="mt-5"><Facts rows={[["Paid", money(done.paid)], ["Fee kept", money(done.kept)], ["Refund", money(done.refund)]]} /></div>
              <div className="mt-4 flex flex-wrap gap-2">{approvalsForStay(done.id).map(a => <ApprovalPill key={a.id} approval={a} />)}</div>
              {all.length > 0 && <div className="mt-6"><MainButton onClick={() => pick("")}>Cancel another booking</MainButton></div>}
            </DetailCard>
          ) : b && quote && <>
            <FormCard title={b.guest} sub={`${b.id} · ${timeAhead(quote.hoursAhead)}`}>
              <Facts rows={[
                ["Stay", `${fmtDate(b.checkin)}, ${plural(b.nights, "night")}`],
                ["Room", `${b.type}${b.room ? `, room ${b.room}` : ", room at check-in"}`],
                ["Rate a night before VAT", money(b.rate)],
                ["Paid so far", money(quote.paid)],
                [quote.fee > 0 ? `Cancellation fee, ${terms.feePct}% of the first night` : "Cancellation fee", quote.fee > 0 ? money(quote.fee) : "Free"],
                ["Refund to the guest", <b key="r" style={NUM}>{money(quote.refund)}</b>],
              ]} />
              {quote.fee > quote.kept && <p className="m-0 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>The guest has paid {quote.paid > 0 ? `only ${money(quote.paid)}` : "nothing"}, so {money(quote.fee - quote.kept)} of the fee is not covered. It is not added to any bill.</p>}
            </FormCard>
            <FormCard title="Why it is cancelled">
              <div role="radiogroup" aria-label="Reason" className="flex flex-wrap gap-2">
                {REASONS.map(r => <button key={r} type="button" role="radio" aria-checked={reason === r} onClick={() => setReason(r)} className="h-10 rounded-[10px] border px-3.5 text-[13px] font-semibold" style={reason === r ? CHIP.on : CHIP.off}>{r}</button>)}
              </div>
              {tried && !reason && <p role="alert" className="m-0 text-[13px] font-medium" style={{ color: TONE.danger.ink }}>Choose a reason.</p>}
              <Field label={reason === "Other" ? "What happened" : "Note"} htmlFor="cx-note" required={reason === "Other"} error={tried && reason === "Other" && !why ? "Say what happened." : undefined}>
                <input id="cx-note" value={note} onChange={e => setNote(e.target.value)} className={controlClass} style={controlStyle(tried && reason === "Other" && !why)} />
              </Field>
              {quote.kept > 0 && <div className="border-t pt-4" style={{ borderColor: SURFACE.line }}>
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={waive} onChange={e => setWaive(e.target.checked)} className="mt-0.5 h-4 w-4 flex-none" />
                  <span><span className="block text-[14px] font-semibold" style={{ color: INK.primary }}>Ask to waive the {money(quote.kept)} fee</span>
                    <span className="block text-[13px]" style={{ color: INK.secondary }}>The booking is cancelled now. The fee is refunded only if a manager approves it.</span></span>
                </label>
                {waive && <div className="mt-3"><Field label="Why the fee should be waived" htmlFor="cx-waive" required error={tried && waiveWhy.trim().length < 3 ? "Say why. The approver sees this." : undefined}>
                  <input id="cx-waive" value={waiveWhy} onChange={e => setWaiveWhy(e.target.value)} className={controlClass} style={controlStyle(tried && waiveWhy.trim().length < 3)} /></Field></div>}
              </div>}
            </FormCard>
            <FormFooter summary={quote.refund > 0 ? <><b style={{ color: INK.primary, ...NUM }}>{money(quote.refund)}</b> goes for approval, then back to the guest</> : "Nothing to refund"}>
              <PlainButton danger onClick={cancel}>Cancel this booking</PlainButton>
            </FormFooter>
          </>}
        </DetailLayout>
      )}

      {ended.length > 0 && <section className="mt-6" aria-label="Cancelled and no-show bookings">
        <h2 className="m-0 mb-3 text-[15px] font-bold" style={{ color: INK.primary }}>Cancelled and no-show bookings <span className="text-[13px] font-normal" style={{ color: INK.secondary }}>{plural(cancelled.length, "cancellation")} · {money(ended.reduce((n, e) => n + e.kept, 0))} kept in fees</span></h2>
        <DataTable rows={[...ended]} rowKey={e => e.id} rowLabel={e => `${e.guest}, ${e.id}`} empty={{ title: "None", body: "" }}
          columns={[
            { label: "Booking", cell: e => <span><b className="font-semibold" style={{ color: INK.primary }}>{e.guest}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{e.id} · {e.reason}</span></span> },
            { label: "Ended", cell: e => <span><StatusPill status={e.kind === "Cancelled" ? "outOfOrder" : "dirty"} label={e.kind === "Cancelled" ? "Cancelled" : "No-show"} /><span className="block text-[12px]" style={{ color: INK.caption }}>{e.date.getTime() === businessDay().getTime() ? "Today" : fmtDate(e.date)}, {e.by}</span></span> },
            { label: "Fee kept", align: "right", cell: e => money(e.kept) },
            { label: "Refund", align: "right", cell: e => money(e.refund) },
            { label: "Approval", cell: e => <span className="flex flex-wrap gap-1">{approvalsForStay(e.id).map(a => <ApprovalPill key={a.id} approval={a} compact />)}</span> },
          ]} />
      </section>}
    </div>
  );
}

// Ending a booking that never became a stay: a cancellation or a no-show. The fee comes from the hotel's terms
// (mock/bookingPolicy.ts) and the booking's own rate; the refund from what the guest really paid. Money going back is
// always approved by someone else, and so is letting the guest off the fee.
import { keep } from "../saved";
import { PROPERTY_PROFILE } from "../constants";
import { approvable, requestApproval } from "./approvals";
import { bookingPolicy } from "./bookingPolicy";
import { businessDay, dayNo } from "./day";
import { closeBooking, openBooking, postFee, refundClosedBooking, waiveFee, type BookingDetails, type OpenBooking } from "./frontOffice";
import { now } from "./maintenance";
import { notify } from "./notify";

export type EndKind = "Cancelled" | "No Show";
export type EndQuote = {
  /** Whole hours until check-in; 0 or less once it has passed. */ hoursAhead: number;
  /** The fee in the hotel's terms, VAT included. */ fee: number;
  /** The part of it the guest's payments cover. */ kept: number;
  /** What the guest gets back. */ refund: number;
  paid: number;
};
const naira = (n: number) => `₦${n.toLocaleString()}`;

/** What ending this booking now costs the guest. */
export const endQuote = (b: OpenBooking, kind: EndKind): EndQuote => {
  const [h, m] = PROPERTY_PROFILE.checkInTime.split(":").map(Number), due = new Date(b.checkin);
  due.setHours(h || 0, m || 0);
  const p = bookingPolicy(), hoursAhead = Math.floor((due.getTime() - now().getTime()) / 3_600_000);
  const pct = kind === "No Show" ? p.noShowPct : hoursAhead >= p.freeHours ? 0 : p.feePct;
  const fee = Math.round(b.rate * pct / 100), kept = Math.min(fee, b.paid);
  return { hoursAhead, fee, kept, refund: b.paid - kept, paid: b.paid };
};

export type EndedBooking = EndQuote & { id: string; guest: string; kind: EndKind; reason: string; by: string; date: Date; day: number; waiverAsked: boolean; details: BookingDetails };
const LIST: EndedBooking[] = [];
/** Bookings cancelled or not turned up, newest first. */
export const endedBookings = (): readonly EndedBooking[] => LIST;

const refundIt = approvable("booking.refund", (approver, id: string, amount: number, note: string) => refundClosedBooking(id, amount, approver, note));
const waiveIt = approvable("booking.waive-fee", (approver, id: string) => {
  const e = LIST.find(x => x.id === id);
  if (!e || !waiveFee(id, approver) || !refundClosedBooking(id, e.kept, approver, "Fee waived")) return false;
  e.kept = 0; e.refund = e.paid; // the history shows what the hotel ended up keeping
  return true;
});

/** Cancels a booking or marks it a no-show: the room can be sold again, the fee is kept from what was paid, and any
 *  refund goes for approval. Returns the record, or why it can't be done. */
export function endBooking(id: string, kind: EndKind, reason: string, by: string, opts: { waive?: string } = {}): EndedBooking | string {
  if (!reason.trim()) return "Say why.";
  if (opts.waive !== undefined && opts.waive.trim().length < 3) return "Say why the fee should be waived.";
  const open = openBooking(id); if (!open) return "That booking is no longer open.";
  if (kind === "No Show" && open.checkin > businessDay()) return "This guest is not due yet.";
  const q = endQuote(open, kind), b = closeBooking(id, kind, reason.trim())!;
  const title = `${b.guest}, ${b.id}`, what = kind === "Cancelled" ? "Cancellation" : "No-show";
  if (q.kept > 0) postFee(id, what, `${what} fee`, q.kept, by);
  if (q.refund > 0) requestApproval({ kind: "Refund", dept: "Front Office", ref: `${id}/refund`, title, detail: `${naira(q.refund)} back to the guest after ${kind === "Cancelled" ? "a cancellation" : "a no-show"}`,
    reason: reason.trim(), requestedBy: by, change: refundIt(id, q.refund, `${what} refund`) });
  const waiverAsked = opts.waive !== undefined && q.kept > 0;
  const record: EndedBooking = { ...q, id, guest: b.guest, kind, reason: reason.trim(), by, date: businessDay(), day: dayNo(), waiverAsked, details: b.details };
  if (waiverAsked) requestApproval({ kind: "Write-off", dept: "Front Office", ref: `${id}/fee`, title, detail: `Waive the ${naira(q.kept)} ${what.toLowerCase()} fee and refund it`,
    reason: opts.waive!.trim(), requestedBy: by, change: waiveIt(id) });
  LIST.unshift(record);
  const released = `${b.room ? `, room ${b.room} released` : ""}`;
  if (kind === "Cancelled") notify("booking.cancelled", { title: `Cancelled: ${b.guest}`, body: `${id}${released}. ${reason.trim()}`, by });
  else notify("arrival.noShow", { title: `No-show: ${b.guest}`, body: `${id}${released}. ${reason.trim()}`, by });
  return record;
}

keep("cancellation", { LIST });

// Where a record came from, when another department made it (guide v2.1, 3 and 4: the "From: Restaurant • 14:22 ↗" chip).
// Nothing is copied: each origin is read from the record that started it, so the chip can't disagree with that record.
import { faultReports, fmtWhen, priorityLabel, resolveDue, type WorkOrder } from "./maintenance";
import type { FoundItem } from "./housekeeping";
import { tripOfCharge } from "./guestServices";
import type { Trip } from "./fleet";
import type { OutOfStock } from "./restaurant";
import type { Closure, Rush } from "./roomSignals";
import { menuItem, orderById, where } from "./restaurant";
import { reservations, type ChargeRow } from "./frontOffice";
import { checkOutRecord, keysFor } from "./access";
import type { StaffKey } from "./staffKeys";

export type Origin = {
  dept: string;            // the department that made it, e.g. "Housekeeping"
  detail: string;          // the short tag after the dot: a room ("Rm 204") or a time ("14:22")
  title: string;           // the preview drawer's heading
  rows: [string, string][]; // what the preview shows, in order
  open?: { screen: string; label: string }; // the full record, for people who can open it
};

const hhmm = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

/** A job raised from someone's fault report: the report's department, room and words. Jobs Maintenance raised itself have none. */
export const originOfJob = (job: Pick<WorkOrder, "id">): Origin | undefined => {
  const r = faultReports().find(x => x.jobId === job.id);
  if (!r || r.dept === "Maintenance") return undefined;
  return {
    dept: r.dept, detail: r.room ? `Rm ${r.room}` : hhmm(r.at), title: `Fault report ${r.id}`,
    rows: [["What", r.title], ["Where", r.location], ["Reported by", `${r.reportedBy}, ${fmtWhen(r.at)}`], ["Details", r.desc],
      ...(r.guestCannotUse ? [["Guest impact", "The guest can't use it"] as [string, string]] : [])],
    open: { screen: "fault-reports", label: "Fault Reports" },
  };
};

/** A restaurant bill charged to a room: the order behind the folio line (its number starts the line's description). */
export const originOfCharge = (c: Pick<ChargeRow, "cat" | "desc">): Origin | undefined => {
  if (c.cat === "Transport") { const t = tripOfCharge(c.desc); return t ? originOfTripOnFolio(t) : undefined; }
  if (c.cat !== "Restaurant") return undefined;
  const o = orderById(c.desc.split(",")[0].trim());
  if (!o) return undefined;
  const at = o.closedAt ?? o.at;
  return {
    dept: "Restaurant", detail: hhmm(at), title: `Bill ${o.id}`,
    rows: [["Where", where(o)], ["Items", o.lines.filter(l => l.state !== "Voided").map(l => `${l.qty} × ${menuItem(l.itemId)?.name ?? l.itemId}`).join(", ") || "None"],
      ["Charged by", `${o.closedBy ?? o.openedBy}, ${fmtWhen(at)}`], ["Amount", naira(o.amount ?? 0)]],
    open: { screen: "room-charges", label: "Room charges" },
  };
};

/** H1: the rush Front Office sent for a room, on its Housekeeping card. */
export const originOfRush = (r: Rush): Origin => ({
  dept: "Front Office", detail: hhmm(r.at), title: `Rush for room ${r.room}`,
  rows: [["Guest", r.guest], ["Booking", r.booking], ["Arrives", r.eta || "Today, no time given"], ["Asked by", `${r.by}, ${fmtWhen(r.at)}`]],
  open: { screen: "arrivals", label: "Arrivals" },
});

/** H5: an item Housekeeping found and holds, shown where the desk deals with its guest. */
export const originOfFoundItem = (i: FoundItem): Origin => ({
  dept: "Housekeeping", detail: i.room ? `Rm ${i.room}` : i.id, title: `${i.id}: ${i.desc}`,
  rows: [["Kept in", i.storage], ["Found in", i.room ? `Room ${i.room}` : "Not recorded"], ["Found on", i.date], ["Logged by", i.loggedBy], ["Booking", i.guestRes || "Not linked"]],
  open: { screen: "lost-found", label: "Lost & Found" },
});

/** H8: the job that took a room out of order, wherever the room shows as blocked. */
export const originOfClosure = (c: Closure): Origin => ({
  dept: "Maintenance", detail: c.job.id, title: `${c.job.id}: ${c.job.title}`,
  rows: [["Room", c.room], ["Priority", priorityLabel(c.job.priority)], ["Status", c.job.status], ["Technician", c.job.tech ?? "Nobody yet"],
    ["Due fixed", fmtWhen(resolveDue(c.job))], ["Raised by", `${c.job.reportedBy}, ${fmtWhen(c.job.reportedAt)}`]],
  open: { screen: "work-orders", label: "Work Orders" },
});

/** H4: the Fleet trip behind a Transport line on the folio. */
const originOfTripOnFolio = (t: Trip): Origin => ({
  dept: "Fleet", detail: t.id, title: `${t.id}: airport ${t.pickup.includes("Airport") ? "pickup" : "drop-off"}`,
  rows: [["Guest", t.guest ?? ""], ["Flight", t.flight ?? "Not given"], ["From", t.pickup], ["To", t.dropoff], ["Time", t.scheduledTime],
    ["Driver", t.driver ?? "Not given yet"], ["Fare", naira(t.finalFare ?? t.quotedFare)]],
  open: { screen: "vehicle-requests", label: "Vehicle Requests" },
});
/** H4: on the arrival, the Fleet trip booked for the guest. */
export const originOfPickup = (t: Trip): Origin => originOfTripOnFolio(t);
/** H4: on Fleet's trip, the booking the front desk made it for. */
export const originOfGuestTrip = (t: Trip): Origin | undefined => t.reservationRef && t.guest ? {
  dept: "Front Office", detail: t.reservationRef, title: `Booking ${t.reservationRef}`,
  rows: [["Guest", t.guest], ["Booking", t.reservationRef], ["Charged to", t.chargeType === "folio" ? "The guest's bill" : t.chargeType], ["Booked", t.createdAt]],
  open: { screen: "reservation-search", label: "Reservation Lookup" },
} : undefined;
/** H9: the store that ran out, on the dish dimmed on the till. */
export const originOfOutOfStock = (o: OutOfStock): Origin => ({
  dept: "Store House", detail: o.sku, title: `${o.ingredient}: none left`,
  rows: [["Store", o.store], ["Item", `${o.ingredient} (${o.sku})`], ["Left", String(o.left)], ["Dish held back", o.item.name]],
  open: { screen: "inv-stores", label: "Stores" },
});

/** H2: the check-out behind a dirty room or a stopped key. Read from the key record, so it can't disagree with it. */
export const originOfCheckOut = (stayId: string): Origin | undefined => {
  const out = checkOutRecord(stayId);
  const b = reservations().find(x => x.id === stayId);
  if (!out || !b) return undefined;
  const stopped = keysFor(stayId).filter(k => k.status === "Cancelled" && k.reason === "Checked out").length;
  return {
    dept: "Front Office", detail: `Check-out ${hhmm(out.at)}`, title: `Check-out, room ${b.room}`,
    rows: [["Guest", b.guest], ["Booking", b.id], ["Checked out by", `${out.by}, ${fmtWhen(out.at)}`],
      ["Room keys", stopped ? `${stopped} stopped at check-out` : "None were still working"],
      ["Bill", "Closed. A charge that comes later is a late charge, and Finance is told"]],
    open: { screen: "check-out", label: "Check-Out" },
  };
};
/** The latest check-out from a room today, for its Housekeeping card. */
export const checkOutFromRoom = (room: string) =>
  reservations().filter(b => b.room === room && b.status === "Checked Out" && checkOutRecord(b.id))
    .sort((a, b) => checkOutRecord(b.id)!.at.getTime() - checkOutRecord(a.id)!.at.getTime())[0]?.id;

/** H11: a staff key still out with someone, as their department and HR see it. */
export const originOfStaffKey = (k: StaffKey): Origin => ({
  dept: "Access & Security", detail: k.id, title: `${k.kind} key ${k.id}`,
  rows: [["Opens", k.opens], ["Holder", k.holder ?? "Nobody"], ...(k.outAt ? [["Signed out", fmtWhen(k.outAt)] as [string, string]] : []),
    ...(k.dueBack ? [["Due back", fmtWhen(k.dueBack)] as [string, string]] : []),
    ["Status", k.status === "Stopped" ? "Stopped on the locks; the card must still be recovered" : k.flagged ? "Not signed back after the shift ended" : "Out for this shift"],
    ["What to do", "Bring the card to Security to sign it back in"]],
  open: { screen: "staff-keys", label: "Staff Keys" },
});

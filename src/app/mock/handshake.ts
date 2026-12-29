// Where a record came from, when another department made it (guide v2.1, 3 and 4: the "From: Restaurant • 14:22 ↗" chip).
// Nothing is copied: each origin is read from the record that started it, so the chip can't disagree with that record.
import { faultReports, fmtWhen, priorityLabel, resolveDue, type WorkOrder } from "./maintenance";
import type { FoundItem } from "./housekeeping";
import type { Closure, Rush } from "./roomSignals";
import { menuItem, orderById, where } from "./restaurant";
import type { ChargeRow } from "./frontOffice";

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

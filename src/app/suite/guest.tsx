// Small pieces the Guest Journey screens share: a guest's name cell and the colour of a booking's status.
import type React from "react";
import { INK, type Status } from "../tokens";
import { initialsOf } from "../mock/front-officeHome";
import { Initials, StatusPill } from "./glass";

/** The colour a booking or stay status takes in a pill, the same on every Front Office list. */
export const bookingTone = (status: string): Status =>
  status === "Checked In" || status === "In House" ? "checkedIn"
  : status === "Confirmed" || status === "Departed" || status === "Settled" ? "ready"
  : status === "No Show" || status === "Cancelled" ? "vip"
  : status === "Pending" ? "dirty"
  : "outOfOrder";

/** A guest in a table's first column: initials, the name (with VIP), and one quiet line under it. */
export function GuestCell({ name, sub, vip, extra }: { name: string; sub?: React.ReactNode; vip?: boolean; extra?: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Initials text={initialsOf(name)} size={32} />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-1.5">
          <b className="font-semibold" style={{ color: INK.primary }}>{name}</b>
          {vip && <StatusPill status="vip" label="VIP" />}
          {extra}
        </span>
        {sub && <span className="block text-[12px]" style={{ color: INK.caption }}>{sub}</span>}
      </span>
    </span>
  );
}

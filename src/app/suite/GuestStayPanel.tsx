// The right side of In-house guests (design guide Screen 2, PRD B4.2): the selected guest, their stay overview and
// room, when they leave, and the bill in brief with its next steps.
import { vatLabel } from "../mock/tax";
import { CalendarDays, CreditCard, DoorOpen, KeyRound, Phone, Receipt, UserRound } from "lucide-react";
import { display, PROPERTY_PROFILE } from "../constants";
import { STAYS, folioSummary, stayProgress } from "../mock/frontOffice";
import { guestOfBooking } from "../mock/guests";
import { ContactLinks } from "./ContactLinks";
import { fmtWhen } from "../mock/maintenance";
import { ROOMS } from "../mock/property";
import { activeKeysFor } from "../mock/access";
import { BRAND_COLOR, INK, STATUS, SURFACE } from "../tokens";
import { Bento, Initials, NUM, StatusPill } from "./glass";
import { MainButton, PlainButton } from "./kit";

const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const ICON = { size: 16, strokeWidth: 1.75 } as const;

export type PanelActions = {
  folio?: () => void; checkOut?: () => void; profile?: () => void;
  request: () => void; dnd: () => void; charge: () => void; extend: () => void; move: () => void; fault: () => void; revoke: () => void;
};

export function GuestStayPanel({ stayId, actions }: { stayId: string; actions: PanelActions }) {
  const s = STAYS.find(x => x.id === stayId);
  if (!s) return null;
  const bill = folioSummary(s.id), progress = stayProgress(s), room = ROOMS.find(r => r.id === s.room), keys = activeKeysFor(s.id).length;
  const leaving = progress.done >= progress.total;
  return (
    <div className="space-y-5">
      <Bento label={`${s.guest}, room ${s.room}`}>
        <div className="flex flex-wrap items-center gap-4">
          <Initials text={s.av} size={52} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="m-0 text-[20px] font-bold leading-7" style={{ fontFamily: display, color: INK.primary }}>{s.guest}</h2>
              {s.vip && <StatusPill status="vip" label="VIP" solid />}
              {leaving ? <StatusPill status="dirty" label="Leaves today" /> : <StatusPill status="checkedIn" />}
            </div>
            <p className="m-0 mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px]" style={{ color: INK.secondary, ...NUM }}>
              <span className="inline-flex items-center gap-1"><Phone size={13} strokeWidth={1.75} />{s.phone}</span>
              <span>{s.visits === 1 ? "First stay" : `${s.visits} stays with us`}</span>
              <span>{s.id}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ContactLinks phone={s.details?.phone || s.phone} email={s.details?.email || guestOfBooking(s.id)?.email} />
            {actions.profile && <PlainButton onClick={actions.profile} className="inline-flex items-center gap-1.5"><UserRound {...ICON} />Profile</PlainButton>}
          </div>
        </div>
      </Bento>

      <div className="grid gap-5 lg:grid-cols-2">
        <Bento title="Stay overview" icon={<CalendarDays size={18} strokeWidth={1.75} />}>
          <p className="m-0 text-[20px] font-extrabold leading-8" style={{ color: INK.primary, fontFamily: display, letterSpacing: "-0.01em", ...NUM }}>{leaving ? "Leaves today" : `Leaves ${s.checkout}`} by {s.checkoutTime}{s.lateCheckout ? " (late)" : ""}</p>
          <p className="m-0 mt-1 text-[13px]" style={{ color: INK.secondary, ...NUM }}>Arrived {s.checkin} · {progress.total} night{progress.total === 1 ? "" : "s"}{leaving ? "" : `, night ${progress.done + 1} tonight`}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {s.dnd && <StatusPill status="outOfOrder" label={`Do not disturb${s.dndUntil ? ` until ${fmtWhen(s.dndUntil)}` : ""}`} />}
            {s.requests > 0 && <StatusPill status="checkedIn" label={`${s.requests} request${s.requests === 1 ? "" : "s"} open`} />}
            {s.complaints > 0 && <StatusPill status="vip" label={`${s.complaints} complaint${s.complaints === 1 ? "" : "s"}`} />}
            {s.creditLimit && <StatusPill status="dirty" label="Over credit limit" />}
          </div>
        </Bento>
        <Bento title="Room" icon={<DoorOpen size={18} strokeWidth={1.75} />}>
          <p className="m-0 leading-8" style={{ color: INK.primary, ...NUM }}><span className="text-[28px] font-extrabold" style={{ fontFamily: display, letterSpacing: "-0.02em" }}>{s.room}</span> <span className="text-[13px]" style={{ color: INK.secondary }}>{s.type} · Floor {room?.floor ?? "?"}</span></p>
          <p className="m-0 mt-1 inline-flex items-center gap-1.5 text-[13px]" style={{ color: keys ? INK.secondary : STATUS.vip.ink }}><KeyRound size={14} strokeWidth={1.75} />{keys ? `${keys} key${keys === 1 ? "" : "s"} working` : "No working keys"}{keys > 0 && <button type="button" onClick={actions.revoke} className="ml-1.5 min-h-8 font-semibold underline-offset-2 hover:underline" style={{ color: STATUS.vip.ink }}>Stop every key</button>}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <PlainButton onClick={actions.request}>Guest request</PlainButton>
            <PlainButton onClick={actions.dnd}>{s.dnd ? "Lift do not disturb" : "Do not disturb"}</PlainButton>
            <PlainButton onClick={actions.move}>Move room</PlainButton>
            <PlainButton onClick={actions.extend}>Extend stay</PlainButton>
            <PlainButton onClick={actions.fault}>Report a fault</PlainButton>
          </div>
        </Bento>
      </div>

      <Bento title="Bill and next steps" icon={<Receipt size={18} strokeWidth={1.75} />}
        actions={actions.folio ? <button type="button" onClick={actions.folio} className="text-[12px] font-semibold" style={{ color: BRAND_COLOR.solid }}>Open full bill</button> : undefined}>
        <div className="divide-y" style={{ borderColor: SURFACE.line }}>
          {bill.kinds.map(k => <div key={k.kind} className="flex justify-between py-2 text-[13px]" style={{ borderColor: SURFACE.line }}><span style={{ color: INK.secondary }}>{k.kind}</span><span style={{ color: INK.primary, ...NUM }}>{naira(k.total)}</span></div>)}
          {bill.discount > 0 && <div className="flex justify-between py-2 text-[13px]" style={{ borderColor: SURFACE.line }}><span style={{ color: INK.secondary }}>Discount</span><span style={{ color: STATUS.ready.ink, ...NUM }}>−{naira(bill.discount)}</span></div>}
          <div className="flex justify-between py-2 text-[13px]" style={{ borderColor: SURFACE.line }}><span style={{ color: INK.secondary }}>Paid</span><span style={{ color: STATUS.ready.ink, ...NUM }}>−{naira(bill.paid)}</span></div>
          <div className="flex items-baseline justify-between pt-3" style={{ borderColor: SURFACE.line }}>
            <span className="text-[13px] font-semibold" style={{ color: INK.primary }}>{bill.balance > 0 ? "Still to pay" : bill.balance < 0 ? "In credit" : "Settled"}</span>
            <span className="text-[22px] font-extrabold" style={{ fontFamily: display, color: bill.balance > 0 ? STATUS.vip.ink : INK.primary, ...NUM }}>{naira(Math.abs(bill.balance))}</span>
          </div>
        </div>
        <p className="m-0 mt-1 text-[12px]" style={{ color: INK.caption }}>Includes {vatLabel()}. {PROPERTY_PROFILE.name} bills in naira.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {actions.checkOut && <MainButton onClick={actions.checkOut} className="inline-flex items-center gap-1.5"><CreditCard {...ICON} />{leaving ? "Check out" : "Check out early"}</MainButton>}
          <PlainButton onClick={actions.charge}>Post a charge</PlainButton>
        </div>
      </Bento>
    </div>
  );
}

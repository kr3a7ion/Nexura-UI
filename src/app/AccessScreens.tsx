// Security inner screens (PRD F, List and Settings layouts).
// Guest keys (cards and door passcodes) follow the stay, and every change lands in the key log (mock/access.ts).
// Locks, door alarms, remote unlock and door history live in mock/doors.ts; staff keys in mock/staffKeys.ts.
// The rules stay in those files: this one only shows them and calls them.
import { APP_NAME } from "./brand/name";
import { canChangeSetup } from "./mock/settingsLog";
import React, { useState } from "react";
import {
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  PlugZap,
  ShieldAlert,
  Unlock,
} from "lucide-react";
import type { Toast } from "./constants";
import { display } from "./constants";
import {
  BRAND_COLOR,
  CARD_SHADOW,
  INK,
  STATUS,
  SURFACE,
  type Status,
} from "./tokens";
import { PageHeader } from "./UIKit";
import { Field, Dialog, controlClass, controlStyle } from "./ui";
import {
  DataTable,
  DetailCard,
  Drawer,
  Facts,
  FilterBar,
  MainButton,
  PlainButton,
} from "./suite/layouts";
import { Figure } from "./suite/kit";
import { NUM, StatusPill } from "./suite/glass";
import { fmtWhen } from "./mock/maintenance";
import { originOfCheckOut } from "./mock/handshake";
import { HandshakeChip } from "./suite/handshake";
import { STAYS } from "./mock/frontOffice";
import {
  staffKeys,
  staffKeyLog,
  signOutKey,
  signBackKey,
  canHandOut,
  type StaffKey,
} from "./mock/staffKeys";
import { staffAll, atWork } from "./mock/staff";
import {
  locks,
  doorEvents,
  openAlarms,
  recordDoorEvent,
  clearAlarm,
  remoteUnlock,
  askRemoteUnlock,
  canUnlockDirectly,
  lowBattery,
  ALARMS,
  type DoorEvent,
  type DoorEventKind,
  type Lock as DoorLock,
} from "./mock/doors";
import { postAllows } from "./mock/posts";
import { postCharge } from "./mock/frontOffice";
import { withVat } from "./mock/tax";
import {
  keyById,
  keysFor,
  keyState,
  validUntil,
  keyLog,
  addCard,
  lostCardFee,
  reportLost,
  replacePasscode,
  cancelKey,
  lockSettings,
  setLockSettings,

  LOCK_PROVIDERS,
  credentialsFor,
  lockProvider,
  lockSystem,
  setLockSystem,
  type GuestKey,
  type LockSettings,
  type LockProvider,
  type LockProviderId,
} from "./mock/access";

type Add = (t: Omit<Toast, "id">) => void;
type KeyState = ReturnType<typeof keyState>;

/** How a guest key's state reads as a pill. */
const KEY_TONE: Record<KeyState, Status> = {
  Active: "ready",
  Expired: "dirty",
  Cancelled: "outOfOrder",
  Lost: "vip",
};
const search = (q: string, ...fields: string[]) =>
  !q.trim() ||
  fields.some((f) => f.toLowerCase().includes(q.trim().toLowerCase()));
const Sub = ({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone?: string;
}) => (
  <span className="block text-[12px]" style={{ color: tone ?? INK.caption }}>
    {children}
  </span>
);
const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="-mt-1 mb-3 text-[12px]" style={{ color: INK.caption }}>
    {children}
  </p>
);
const live = (k: GuestKey) =>
  keyState(k) !== "Cancelled" && keyState(k) !== "Lost";

// ── Guest Keys ──────────────────────────────────────────────────────────────
type GuestChip = "all" | "late" | "lost";

/** Every guest in house with their keys. Tap a guest to encode another card, stop a lost one, or change the passcode. */
export function GuestKeys({ add, staffName }: { add: Add; staffName: string }) {
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<GuestChip>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<GuestKey | null>(null);
  const [lost, setLost] = useState<GuestKey | null>(null); // asked about before a fee goes on the bill
  const [why, setWhy] = useState("");
  const [, redraw] = useState(0);
  const done = (r: unknown, ok: (k: GuestKey) => string) => {
    if (typeof r === "string") add({ type: "error", title: r });
    else {
      add({ type: "success", title: ok(r as GuestKey) });
      redraw((n) => n + 1);
    }
  };
  const replaceLost = (k: GuestKey, charge: boolean) => {
    const r = reportLost(k.id, staffName);
    if (charge && typeof r !== "string") postCharge(k.stayId, "Extras", `Lost card ${k.serial}`, lostCardFee(), 1, staffName);
    done(r, (n) => `${k.serial} stopped; ${n.serial} encoded${charge ? ". The fee is on the bill" : ""}`);
    setLost(null);
  };
  const lostToday = (id: string) =>
    keysFor(id).some((k) => keyState(k) === "Lost");
  const inChip = (s: (typeof STAYS)[number], c: GuestChip) =>
    c === "all" || (c === "late" ? !!s.lateCheckout : lostToday(s.id));
  const all = [...STAYS].sort((a, b) => a.room.localeCompare(b.room));
  const stays = all.filter(
    (s) => inChip(s, chip) && search(q, s.room, s.guest),
  );
  const open = STAYS.find((s) => s.id === openId);

  return (
    <div>
      <PageHeader
        title="Guest Keys"
        sub={`Each guest's cards and door passcode. Issued at check-in, valid until check-out, stopped at check-out. Up to ${lockSettings().cardsPerStay} cards per stay.`}
      />
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search room or guest"
        chip={chip}
        onChip={setChip}
        chips={[
          { id: "all", label: "In house", count: all.length },
          {
            id: "late",
            label: "Late check-out",
            count: all.filter((s) => inChip(s, "late")).length,
          },
          {
            id: "lost",
            label: "A card was lost",
            count: all.filter((s) => inChip(s, "lost")).length,
          },
        ]}
      />
      <DataTable
        rows={stays}
        rowKey={(s) => s.id}
        rowLabel={(s) => `Room ${s.room}, ${s.guest}: open their keys`}
        onRow={(s) => setOpenId(s.id)}
        empty={{
          title: "No guests match",
          body: "Clear the search or pick another chip.",
        }}
        columns={[
          {
            label: "Room",
            width: "90px",
            cell: (s) => (
              <span className="font-semibold" style={NUM}>
                {s.room}
              </span>
            ),
          },
          {
            label: "Guest",
            cell: (s) => (
              <>
                {s.guest}
                <Sub>{s.id}</Sub>
              </>
            ),
          },
          {
            label: "Valid until",
            cell: (s) => {
              const ks = keysFor(s.id).filter(live),
                until = ks[0] && validUntil(ks[0]);
              return (
                <>
                  <span className="whitespace-nowrap" style={NUM}>
                    {until ? fmtWhen(until) : "No keys"}
                  </span>
                  {s.lateCheckout && (
                    <Sub tone={STATUS.dirty.ink}>Late check-out</Sub>
                  )}
                </>
              );
            },
          },
          {
            label: "Keys",
            cell: (s) => (
              <span className="flex flex-wrap gap-1.5">
                {keysFor(s.id)
                  .filter(live)
                  .map((k) => (
                    <StatusPill
                      key={k.id}
                      status={KEY_TONE[keyState(k)]}
                      label={
                        k.kind === "Card" ? `Card ${k.serial}` : "Passcode"
                      }
                    />
                  ))}
              </span>
            ),
          },
        ]}
      />

      {open && !cancelling && (
        <Drawer
          eyebrow={`Room ${open.room} · ${open.id}`}
          title={open.guest}
          onClose={() => setOpenId(null)}
          footer={
            <>
              <MainButton
                full
                onClick={() =>
                  done(
                    addCard(open.id, staffName),
                    (n) => `${n.serial} encoded for room ${open.room}`,
                  )
                }
              >
                <CreditCard size={15} />
                Encode another card
              </MainButton>
              <PlainButton
                onClick={() =>
                  done(
                    replacePasscode(open.id, staffName),
                    (n) =>
                      `New passcode for room ${open.room}: ${n.code}. The old one has stopped.`,
                  )
                }
              >
                <KeyRound size={14} />
                New passcode
              </PlainButton>
            </>
          }
        >
          <Facts
            rows={[
              [
                "Valid until",
                (() => {
                  const k = keysFor(open.id).find(live);
                  return k ? (
                    <span style={NUM}>{fmtWhen(validUntil(k)!)}</span>
                  ) : (
                    "No keys"
                  );
                })(),
              ],
              [
                "Late check-out",
                open.lateCheckout ? `Until ${open.lateCheckout}` : "No",
              ],
            ]}
          />
          <h3
            className="mb-2 mt-5 text-[14px] font-semibold"
            style={{ color: INK.primary }}
          >
            Keys for this stay
          </h3>
          <ul className="m-0 list-none space-y-2 p-0">
            {keysFor(open.id).map((k) => (
              <li
                key={k.id}
                className="rounded-xl border p-3"
                style={{ borderColor: SURFACE.line }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="text-[13px] font-semibold"
                    style={{ color: INK.primary }}
                  >
                    {k.kind === "Card" ? `Card ${k.serial}` : "Door passcode"}
                  </span>
                  <StatusPill
                    status={KEY_TONE[keyState(k)]}
                    label={keyState(k)}
                  />
                </div>
                <Sub>
                  Issued {fmtWhen(k.issuedAt)} by {k.issuedBy}
                  {k.endedBy
                    ? `. Ended by ${k.endedBy}${k.reason ? `: ${k.reason}` : ""}`
                    : ""}
                </Sub>
                {k.kind === "Card" && keyState(k) === "Active" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <PlainButton
                      onClick={() => lostCardFee() ? setLost(k) : replaceLost(k, false)}
                    >
                      Card lost, replace it
                    </PlainButton>
                    <PlainButton
                      danger
                      onClick={() => {
                        setWhy("");
                        setCancelling(k);
                      }}
                    >
                      Cancel the card
                    </PlainButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Drawer>
      )}
      {lost && (
        <Dialog
          title={`Replace ${lost.serial}`}
          sub="The lost card stops working at once and a new one is encoded."
          onClose={() => setLost(null)}
          footer={
            <>
              <PlainButton onClick={() => replaceLost(lost, false)}>Replace, no fee</PlainButton>
              <MainButton onClick={() => replaceLost(lost, true)}>
                Replace and charge ₦{withVat(lostCardFee()).toLocaleString()}
              </MainButton>
            </>
          }
        >
          <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>
            The hotel's lost card fee is ₦{lostCardFee().toLocaleString()} plus VAT. It goes on {lost.guest}'s bill.
          </p>
        </Dialog>
      )}
      {cancelling && (
        <Dialog
          title={`Cancel ${cancelling.serial}`}
          sub="The card stops working at once."
          danger
          onClose={() => setCancelling(null)}
          footer={
            <>
              <PlainButton onClick={() => setCancelling(null)}>
                Back
              </PlainButton>
              <MainButton
                onClick={() => {
                  const r = cancelKey(cancelling.id, staffName, why);
                  if (r) add({ type: "error", title: r });
                  else {
                    add({
                      type: "success",
                      title: `${cancelling.serial} cancelled`,
                    });
                    setCancelling(null);
                    redraw((n) => n + 1);
                  }
                }}
              >
                Cancel the card
              </MainButton>
            </>
          }
        >
          <Field label="Why" htmlFor="kc-why">
            <input
              id="kc-why"
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              className={controlClass}
              style={controlStyle()}
            />
          </Field>
        </Dialog>
      )}
    </div>
  );
}

// ── Door Passcodes ──────────────────────────────────────────────────────────
/** Door passcodes now active, room by room. Codes stay hidden until shown, as the guest's code opens their door. */
export function DoorPasscodes({
  add,
  staffName,
}: {
  add: Add;
  staffName: string;
}) {
  const [shown, setShown] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [, redraw] = useState(0);
  const rows = STAYS.flatMap((s) =>
    keysFor(s.id)
      .filter((k) => k.kind === "Passcode" && keyState(k) === "Active")
      .map((k) => ({ s, k })),
  )
    .sort((a, b) => a.s.room.localeCompare(b.s.room))
    .filter(({ s }) => search(q, s.room, s.guest));
  const renew = (stayId: string, room: string) => {
    const r = replacePasscode(stayId, staffName);
    if (typeof r === "string") {
      add({ type: "error", title: r });
      return;
    }
    add({ type: "success", title: `New passcode for room ${room}: ${r.code}` });
    setShown(r.id);
    redraw((n) => n + 1);
  };
  return (
    <div>
      <PageHeader
        title="Door Passcodes"
        sub="The code each guest types on their door lock. Valid until check-out; a new code stops the old one."
      />
      <FilterBar query={q} onQuery={setQ} placeholder="Search room or guest" />
      <DataTable
        rows={rows}
        rowKey={(r) => r.k.id}
        rowLabel={(r) => `Room ${r.s.room}`}
        empty={{
          title: "No active passcodes",
          body: "Each guest gets one at check-in.",
        }}
        columns={[
          {
            label: "Room",
            width: "90px",
            cell: ({ s }) => (
              <span className="font-semibold" style={NUM}>
                {s.room}
              </span>
            ),
          },
          { label: "Guest", cell: ({ s }) => s.guest },
          {
            label: "Passcode",
            cell: ({ s, k }) => (
              <span className="inline-flex items-center gap-2">
                <span
                  className="min-w-[64px] font-semibold tracking-[0.12em]"
                  style={NUM}
                >
                  {shown === k.id ? k.code : "••••••"}
                </span>
                <button
                  type="button"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{ color: INK.secondary }}
                  aria-label={`${shown === k.id ? "Hide" : "Show"} the passcode for room ${s.room}`}
                  onClick={() => setShown(shown === k.id ? null : k.id)}
                >
                  {shown === k.id ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </span>
            ),
          },
          {
            label: "Valid until",
            cell: ({ k }) => (
              <span className="whitespace-nowrap" style={NUM}>
                {fmtWhen(validUntil(k)!)}
              </span>
            ),
          },
          {
            label: "Change",
            align: "right",
            cell: ({ s }) => (
              <PlainButton
                className="whitespace-nowrap"
                aria-label={`New passcode for room ${s.room}`}
                onClick={() => renew(s.id, s.room)}
              >
                New passcode
              </PlainButton>
            ),
          },
        ]}
      />
    </div>
  );
}

// ── Key Log ─────────────────────────────────────────────────────────────────
type LogChip = "all" | "Issued" | "Cancelled" | "Reported lost";

/** Every key ever issued, cancelled or lost, newest first. Lines are only ever added. */
export function KeyLog() {
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<LogChip>("all");
  const all = keyLog();
  const lines = all.filter(
    (l) =>
      (chip === "all" || l.event === chip) && search(q, l.room, l.guest, l.by),
  );
  const count = (c: LogChip) =>
    all.filter((l) => c === "all" || l.event === c).length;
  return (
    <div>
      <PageHeader
        title="Key Log"
        sub="Every guest key issued, cancelled or reported lost, and who did it. Nothing here is ever changed."
      />
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search room, guest or staff"
        chip={chip}
        onChip={setChip}
        chips={(
          ["all", "Issued", "Cancelled", "Reported lost"] as LogChip[]
        ).map((c) => ({
          id: c,
          label: c === "all" ? "All" : c,
          count: count(c),
        }))}
      />
      <DataTable
        rows={lines}
        rowKey={(l) => l.id}
        rowLabel={(l) => `${l.event}, room ${l.room}`}
        empty={{
          title: "Nothing matches",
          body: "Clear the search or pick another chip.",
        }}
        columns={[
          {
            label: "What happened",
            cell: (l) => (
              <>
                <span
                  className="font-semibold"
                  style={{
                    color:
                      l.event === "Reported lost"
                        ? STATUS.vip.ink
                        : INK.primary,
                  }}
                >
                  {l.event}: {l.kind.toLowerCase()}, room {l.room}
                </span>
                {l.note && <Sub>{l.note}</Sub>}
                {l.event === "Cancelled" &&
                  l.note === "Checked out" &&
                  (() => {
                    const o = originOfCheckOut(keyById(l.keyId)?.stayId ?? "");
                    return (
                      o && (
                        <span className="mt-1 block">
                          <HandshakeChip origin={o} />
                        </span>
                      )
                    );
                  })()}
              </>
            ),
          },
          { label: "Guest", cell: (l) => l.guest },
          {
            label: "When",
            cell: (l) => (
              <span className="whitespace-nowrap" style={NUM}>
                {fmtWhen(l.at)}
              </span>
            ),
          },
          { label: "By", cell: (l) => l.by },
        ]}
      />
    </div>
  );
}

// ── Locks & Doors ───────────────────────────────────────────────────────────
type LockChip = "all" | "offline" | "battery";

/** Every room's lock: open alarms first, then battery and connection, and opening a door remotely. */
export function LocksAndDoors({
  add,
  role,
  staffName,
}: {
  add: Add;
  role: string;
  staffName: string;
}) {
  const [, redraw] = useState(0);
  const [clearing, setClearing] = useState<DoorEvent | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [why, setWhy] = useState("");
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<LockChip>("all");
  const [test, setTest] = useState({
    room: locks()[0]?.room ?? "",
    kind: "Forced" as DoorEventKind,
    battery: "15",
  });
  const direct = canUnlockDirectly(role) && (role !== "SEC" || postAllows(staffName, role, "keys"));
  const alarms = openAlarms();
  const all = locks();
  const inChip = (l: DoorLock, c: LockChip) =>
    c === "all" || (c === "offline" ? !l.online : l.battery < lowBattery());
  const shown = all.filter((l) => inChip(l, chip) && search(q, l.room));
  const count = (c: LockChip) => all.filter((l) => inChip(l, c)).length;
  const done = (r: string | null, ok: string) => {
    add(r ? { type: "error", title: r } : { type: "success", title: ok });
    if (!r) {
      setClearing(null);
      setOpening(null);
      setWhy("");
    }
    redraw((n) => n + 1);
  };
  const lastEvent = (room: string) => doorEvents(room)[0];

  return (
    <div>
      <PageHeader
        title="Locks & Doors"
        sub={
          direct
            ? "Door alarms, lock batteries and connection, and opening a door remotely. Every remote unlock is logged with who and why."
            : "Lock batteries and connection. To open a door remotely, ask: Security or a manager approves, then it opens."
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Figure
          label="Door alarms open"
          value={String(alarms.length)}
          tone={alarms.length ? "vip" : "ready"}
          note={alarms.length ? "Go to the room" : "All quiet"}
        />
        <Figure
          label="Locks online"
          value={`${count("all") - count("offline")} of ${count("all")}`}
          tone={count("offline") ? "dirty" : "ready"}
          note={
            count("offline") ? `${count("offline")} offline` : "All connected"
          }
        />
        <Figure
          label="Low battery"
          value={String(count("battery"))}
          tone={count("battery") ? "dirty" : "ready"}
          note={`Below ${lowBattery()}%`}
        />
        <Figure
          label="Remote unlock"
          value={direct ? "Direct" : "On request"}
          tone="checkedIn"
          note={direct ? "You can open doors" : "Security approves"}
        />
      </div>

      {alarms.length > 0 && (
        <div className="mb-6">
          <DetailCard
            title={`${alarms.length} door alarm${alarms.length === 1 ? "" : "s"} open`}
            icon={<ShieldAlert size={16} />}
          >
            <Note>
              Go to the room, then clear the alarm with what you found.
            </Note>
            <ul className="m-0 list-none p-0">
              {alarms.map((e) => (
                <li
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-t py-2.5 first:border-t-0"
                  style={{ borderColor: SURFACE.line }}
                >
                  <span className="min-w-0">
                    <span
                      className="block text-[13px] font-semibold"
                      style={{ color: STATUS.vip.ink }}
                    >
                      Room {e.room}: door {e.kind.toLowerCase()}
                    </span>
                    <Sub>{fmtWhen(e.at)}</Sub>
                  </span>
                  {direct && (
                    <MainButton
                      onClick={() => {
                        setWhy("");
                        setClearing(e);
                      }}
                    >
                      Clear the room {e.room} alarm
                    </MainButton>
                  )}
                </li>
              ))}
            </ul>
          </DetailCard>
        </div>
      )}

      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search room"
        chip={chip}
        onChip={setChip}
        chips={[
          { id: "all", label: "All locks", count: count("all") },
          { id: "offline", label: "Offline", count: count("offline") },
          { id: "battery", label: "Low battery", count: count("battery") },
        ]}
      />
      <DataTable
        rows={shown}
        rowKey={(l) => l.room}
        rowLabel={(l) => `Room ${l.room}`}
        empty={{
          title: "No locks match",
          body: "Clear the search or pick another chip.",
        }}
        columns={[
          {
            label: "Room",
            width: "90px",
            cell: (l) => (
              <span className="font-semibold" style={NUM}>
                {l.room}
              </span>
            ),
          },
          {
            label: "Lock",
            cell: (l) => (
              <StatusPill
                status={l.online ? "ready" : "vip"}
                label={l.online ? "Online" : "Offline"}
              />
            ),
          },
          {
            label: "Battery",
            cell: (l) => (
              <span
                style={{
                  color:
                    l.battery < lowBattery() ? STATUS.vip.ink : INK.primary,
                  ...NUM,
                }}
              >
                {l.battery}%{l.battery < lowBattery() ? ", change it" : ""}
              </span>
            ),
          },
          {
            label: "Last at the door",
            phoneHide: true,
            cell: (l) => {
              const e = lastEvent(l.room);
              return (
                <span style={{ color: INK.secondary }}>
                  {e ? `${e.kind}, ${fmtWhen(e.at)}` : "Nothing today"}
                </span>
              );
            },
          },
          {
            label: "Remote open",
            align: "right",
            cell: (l) =>
              l.online ? (
                <PlainButton
                  className="whitespace-nowrap"
                  onClick={() => {
                    setWhy("");
                    setOpening(l.room);
                  }}
                >
                  <Unlock size={14} />
                  {direct ? `Open room ${l.room}` : `Ask to open ${l.room}`}
                </PlainButton>
              ) : (
                <Sub>Can't open while offline</Sub>
              ),
          },
        ]}
      />

      {role === "MGT" && (
        <div className="mt-6">
          <DetailCard
            title="Test a lock event (demo)"
            icon={<PlugZap size={16} />}
          >
            <Note>
              Until the lock system is connected, this stands in for what a lock
              reports.
            </Note>
            <div className="grid items-end gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
              <Field label="Room" htmlFor="te-room">
                <select
                  id="te-room"
                  value={test.room}
                  onChange={(e) =>
                    setTest((t) => ({ ...t, room: e.target.value }))
                  }
                  className={controlClass}
                  style={controlStyle()}
                >
                  {all.map((l) => (
                    <option key={l.room}>{l.room}</option>
                  ))}
                </select>
              </Field>
              <Field label="What the lock reports" htmlFor="te-kind">
                <select
                  id="te-kind"
                  value={test.kind}
                  onChange={(e) =>
                    setTest((t) => ({
                      ...t,
                      kind: e.target.value as DoorEventKind,
                    }))
                  }
                  className={controlClass}
                  style={controlStyle()}
                >
                  {(
                    [
                      "Forced",
                      "Held open",
                      "Tampered",
                      "Low battery",
                      "Offline",
                      "Back online",
                    ] as DoorEventKind[]
                  ).map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </Field>
              {test.kind === "Low battery" ? (
                <Field label="Battery (%)" htmlFor="te-bat">
                  <input
                    id="te-bat"
                    inputMode="numeric"
                    value={test.battery}
                    onChange={(e) =>
                      setTest((t) => ({ ...t, battery: e.target.value }))
                    }
                    className={controlClass}
                    style={controlStyle()}
                  />
                </Field>
              ) : (
                <span className="hidden sm:block" />
              )}
              <MainButton
                onClick={() => {
                  recordDoorEvent(
                    test.room,
                    test.kind,
                    test.kind === "Low battery" ? test.battery : undefined,
                  );
                  add({
                    type: "info",
                    title: `Room ${test.room}: ${test.kind.toLowerCase()} recorded`,
                  });
                  redraw((n) => n + 1);
                }}
              >
                Send the lock event
              </MainButton>
            </div>
          </DetailCard>
        </div>
      )}

      {clearing && (
        <Dialog
          title={`Clear the room ${clearing.room} alarm`}
          sub={`Door ${clearing.kind.toLowerCase()} at ${fmtWhen(clearing.at)}.`}
          onClose={() => setClearing(null)}
          footer={
            <>
              <PlainButton onClick={() => setClearing(null)}>Back</PlainButton>
              <MainButton
                onClick={() =>
                  done(
                    clearAlarm(clearing.id, staffName, role, why),
                    `Room ${clearing.room} alarm cleared`,
                  )
                }
              >
                Clear the alarm
              </MainButton>
            </>
          }
        >
          <Field label="What you found" htmlFor="da-note">
            <input
              id="da-note"
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              className={controlClass}
              style={controlStyle()}
            />
          </Field>
        </Dialog>
      )}
      {opening && (
        <Dialog
          title={
            direct ? `Open room ${opening} now` : `Ask to open room ${opening}`
          }
          sub={
            direct
              ? "The door opens at once. The reason is kept in the door history."
              : "Security or a manager approves it from their dashboard; the door opens then."
          }
          onClose={() => setOpening(null)}
          footer={
            <>
              <PlainButton onClick={() => setOpening(null)}>Back</PlainButton>
              <MainButton
                onClick={() =>
                  direct
                    ? done(
                        remoteUnlock(opening, staffName, role, why),
                        `Room ${opening} opened`,
                      )
                    : done(
                        askRemoteUnlock(opening, staffName, why),
                        `Request to open room ${opening} sent`,
                      )
                }
              >
                {direct ? "Open the door" : "Send the request"}
              </MainButton>
            </>
          }
        >
          <Field label="Why" htmlFor="ru-why">
            <input
              id="ru-why"
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="Guest locked out, ID checked"
              className={controlClass}
              style={controlStyle()}
            />
          </Field>
        </Dialog>
      )}
    </div>
  );
}

// ── Door History ────────────────────────────────────────────────────────────
type HistoryChip = "all" | "alarms" | "remote";

/** What happened at each door. Security and managers only. */
export function DoorHistory() {
  const [room, setRoom] = useState("");
  const [chip, setChip] = useState<HistoryChip>("all");
  const all = doorEvents(room || undefined);
  const inChip = (e: DoorEvent, c: HistoryChip) =>
    c === "all" ||
    (c === "alarms" ? ALARMS.includes(e.kind) : e.kind === "Remote unlock");
  const lines = all.filter((e) => inChip(e, chip));
  const count = (c: HistoryChip) => all.filter((e) => inChip(e, c)).length;
  return (
    <div>
      <PageHeader
        title="Door History"
        sub="Every opening, alarm and remote unlock at each door, and who did it. Security and managers only."
      />
      <FilterBar
        chip={chip}
        onChip={setChip}
        chips={[
          { id: "all", label: "Everything", count: count("all") },
          { id: "alarms", label: "Alarms", count: count("alarms") },
          { id: "remote", label: "Remote unlocks", count: count("remote") },
        ]}
      >
        <select
          aria-label="Room"
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          className={`${controlClass} sm:w-[180px]`}
          style={controlStyle()}
        >
          <option value="">Every room</option>
          {locks().map((l) => (
            <option key={l.room} value={l.room}>
              Room {l.room}
            </option>
          ))}
        </select>
      </FilterBar>
      <DataTable
        rows={lines}
        rowKey={(e) => e.id}
        rowLabel={(e) => `${e.kind}, room ${e.room}`}
        empty={{
          title: "Nothing at this door yet",
          body: "Pick another room or chip.",
        }}
        columns={[
          {
            label: "What happened",
            cell: (e) => (
              <>
                <span
                  className="font-semibold"
                  style={{
                    color: ALARMS.includes(e.kind)
                      ? STATUS.vip.ink
                      : INK.primary,
                  }}
                >
                  {e.kind}, room {e.room}
                </span>
                {e.note && <Sub>{e.note}</Sub>}
              </>
            ),
          },
          {
            label: "When",
            cell: (e) => (
              <span className="whitespace-nowrap" style={NUM}>
                {fmtWhen(e.at)}
              </span>
            ),
          },
          { label: "By", cell: (e) => e.by ?? "The lock" },
          {
            label: "Cleared",
            cell: (e) =>
              e.clearedBy ? (
                `${e.clearedBy}: ${e.clearNote}`
              ) : ALARMS.includes(e.kind) ? (
                <StatusPill status="vip" label="Not yet" />
              ) : (
                <span style={{ color: INK.caption }}>Not an alarm</span>
              ),
          },
        ]}
      />
    </div>
  );
}

// ── Staff Keys ──────────────────────────────────────────────────────────────
/** Master, floor and area cards: who has each, until when, and signing them out and back. */
export function StaffKeys({
  add,
  role,
  staffName,
}: {
  add: Add;
  role: string;
  staffName: string;
}) {
  const [, redraw] = useState(0);
  const [giving, setGiving] = useState<string | null>(null);
  const [holder, setHolder] = useState("");
  const can = canHandOut(role);
  const people = staffAll()
    .filter((s) => atWork(s.name))
    .map((s) => s.name)
    .sort();
  const done = (r: string | null, ok: string) => {
    add(r ? { type: "error", title: r } : { type: "success", title: ok });
    if (!r) setGiving(null);
    redraw((n) => n + 1);
  };
  const keys = staffKeys();
  const out = keys.filter((k) => k.status !== "In"),
    late = keys.filter((k) => k.flagged || k.status === "Stopped");
  const where = (k: StaffKey) =>
    k.status === "In" ? (
      <StatusPill status="ready" label="In the key cabinet" />
    ) : k.status === "Stopped" ? (
      <>
        <StatusPill status="vip" label="Stopped" />
        <Sub tone={STATUS.vip.ink}>{k.holder} has left</Sub>
      </>
    ) : (
      <>
        <span
          className="font-semibold"
          style={{ color: k.flagged ? STATUS.vip.ink : INK.primary }}
        >
          {k.holder}
        </span>
        <Sub tone={k.flagged ? STATUS.vip.ink : undefined}>
          Back by {fmtWhen(k.dueBack!)}
          {k.flagged ? ", late" : ""}
        </Sub>
      </>
    );
  return (
    <div>
      <PageHeader
        title="Staff Keys"
        sub="Master, floor and area cards are signed out for one shift to someone at work, and signed back at the end of it. Late keys and keys held by someone who has left go to Security."
      />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Figure
          label="Keys out"
          value={`${out.length} of ${keys.length}`}
          tone={out.length ? "checkedIn" : "ready"}
          note={out.length ? "Out for a shift" : "All in the cabinet"}
        />
        <Figure
          label="Late or stopped"
          value={String(late.length)}
          tone={late.length ? "vip" : "ready"}
          note={late.length ? "Security chases" : "None"}
        />
      </div>
      <DataTable
        rows={keys}
        rowKey={(k) => k.id}
        rowLabel={(k) => k.id}
        empty={{
          title: "No staff keys",
          body: "Staff keys are added in Door Lock Settings.",
        }}
        columns={[
          {
            label: "Key",
            cell: (k) => (
              <>
                <span className="font-semibold" style={NUM}>
                  {k.id}
                </span>
                <Sub>{k.kind}</Sub>
              </>
            ),
          },
          { label: "Opens", cell: (k) => k.opens },
          { label: "Where it is", cell: where },
          ...(can
            ? [
                {
                  label: "Change",
                  align: "right" as const,
                  cell: (k: StaffKey) =>
                    k.status === "In" ? (
                      <PlainButton
                        className="whitespace-nowrap"
                        onClick={() => {
                          setHolder("");
                          setGiving(k.id);
                        }}
                      >
                        Sign out {k.id}
                      </PlainButton>
                    ) : (
                      <PlainButton
                        className="whitespace-nowrap"
                        onClick={() =>
                          done(
                            signBackKey(k.id, staffName, role),
                            `${k.id} is back in the cabinet`,
                          )
                        }
                      >
                        Sign {k.id} back in
                      </PlainButton>
                    ),
                },
              ]
            : []),
        ]}
      />
      <h2
        className="mb-3 mt-8 text-[16px] font-semibold"
        style={{ color: INK.primary, fontFamily: display }}
      >
        Staff key log
      </h2>
      <DataTable
        rows={staffKeyLog()}
        rowKey={(l) => l.id}
        rowLabel={(l) => `${l.keyId} ${l.event}`}
        empty={{
          title: "No staff key has moved today",
          body: "Signing a key out or back adds a line here.",
        }}
        columns={[
          {
            label: "What happened",
            cell: (l) => (
              <span
                className="font-semibold"
                style={{
                  color:
                    l.event === "Not back" || l.event === "Stopped"
                      ? STATUS.vip.ink
                      : INK.primary,
                }}
              >
                {l.keyId}: {l.event}
                {l.holder ? `, ${l.holder}` : ""}
              </span>
            ),
          },
          { label: "Note", phoneHide: true, cell: (l) => l.note ?? "" },
          {
            label: "When",
            cell: (l) => (
              <span className="whitespace-nowrap" style={NUM}>
                {fmtWhen(l.at)}
              </span>
            ),
          },
          { label: "By", cell: (l) => l.by },
        ]}
      />
      {giving && (
        <Dialog
          title={`Sign out ${giving}`}
          sub="To someone at work today. It is due back at the end of their shift."
          onClose={() => setGiving(null)}
          footer={
            <>
              <PlainButton onClick={() => setGiving(null)}>Back</PlainButton>
              <MainButton
                onClick={() =>
                  done(
                    signOutKey(giving, holder, staffName, role),
                    `${giving} signed out to ${holder}`,
                  )
                }
              >
                Sign it out
              </MainButton>
            </>
          }
        >
          <Field label="Who takes it" htmlFor="sk-holder">
            <select
              id="sk-holder"
              value={holder}
              onChange={(e) => setHolder(e.target.value)}
              className={controlClass}
              style={controlStyle()}
            >
              <option value="">Choose a person</option>
              {people.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </Field>
        </Dialog>
      )}
    </div>
  );
}

// ── Door Lock Settings ──────────────────────────────────────────────────────
/** A Settings-layout section card. */
const Section = ({
  id,
  title,
  sub,
  footer,
  children,
}: {
  id: string;
  title: string;
  sub?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <section
    id={id}
    aria-label={title}
    className="min-w-0 scroll-mt-4 rounded-2xl border bg-white p-5"
    style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}
  >
    <h2
      className="m-0 text-[15px] font-bold"
      style={{ color: INK.primary, fontFamily: display }}
    >
      {title}
    </h2>
    {sub && (
      <p className="m-0 mt-0.5 text-[13px]" style={{ color: INK.secondary }}>
        {sub}
      </p>
    )}
    <div className="mt-4">{children}</div>
    {footer && (
      <div
        className="mt-4 flex flex-wrap justify-end gap-2 border-t pt-4"
        style={{ borderColor: SURFACE.line }}
      >
        {footer}
      </div>
    )}
  </section>
);
const Switch = ({
  on,
  label,
  hint,
  disabled,
  onChange,
}: {
  on: boolean;
  label: string;
  hint: string;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) => (
  <div
    className="flex items-start justify-between gap-4 border-t py-3 first:border-t-0"
    style={{ borderColor: SURFACE.line }}
  >
    <span className="min-w-0">
      <span
        className="block text-[14px] font-semibold"
        style={{ color: INK.primary }}
      >
        {label}
      </span>
      <Sub>{hint}</Sub>
    </span>
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="relative mt-0.5 h-6 w-11 flex-none rounded-full transition-colors duration-150 disabled:opacity-60 motion-reduce:transition-none"
      style={{ backgroundColor: on ? BRAND_COLOR.solid : SURFACE.line }}
    >
      <span
        className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-[left] duration-150 motion-reduce:transition-none"
        style={{ left: on ? 22 : 2 }}
      />
    </button>
  </div>
);
const CAPABILITIES: { key: keyof LockProvider; label: string }[] = [
  { key: "cards", label: "Key cards" },
  { key: "pin", label: "Door passcodes" },
  { key: "mobileKey", label: "Phone keys" },
  { key: "offline", label: "Works offline" },
  { key: "remoteUnlock", label: "Remote unlock" },
  { key: "auditRead", label: "Reads door history" },
  { key: "immediateRevoke", label: "Stops a key at once" },
  { key: "gateway", label: "Needs a gateway" },
];
const SECTIONS = [
  ["lock-rules", "Key and lock rules"],
  ["lock-system", "Lock system"],
  ["lock-connection", "Connection"],
  ["lock-offline", "When locks are offline"],
] as const;

/** Door Lock Settings (Settings layout): the key rules, the lock system the property uses, how to reach it, and what
 *  happens while it is unreachable. Security's supervisors and managers, or a hotel manager, change them. */
export function DoorLockSettings({
  add,
  role,
  staffName,
}: {
  add: Add;
  role: string;
  staffName: string;
}) {
  const can = canChangeSetup(role);
  const [rules, setRules] = useState<LockSettings>(() => ({
    ...lockSettings(),
  }));
  const [sys, setSys] = useState(lockSystem);
  const [buffer, setBuffer] = useState(String(lockSystem().queueBufferMinutes));
  const provider = lockProvider(sys.provider);
  // Another make's fields can share a name (username, password) but never its meaning, so switching starts the
  // connection fields empty; going back to the saved make brings back what was saved for it.
  const pick = (id: LockProviderId) =>
    setSys((s) => ({
      ...s,
      provider: id,
      credentials: credentialsFor(id),
    }));
  const saveRules = () => {
    const r = setLockSettings(staffName, role, rules);
    add(
      r
        ? { type: "error", title: r }
        : { type: "success", title: "Key and lock rules saved" },
    );
  };
  const saveSystem = () => {
    const r = setLockSystem(staffName, role, {
      ...sys,
      queueBufferMinutes: Number(buffer),
    });
    add(
      r
        ? { type: "error", title: r }
        : {
            type: "success",
            title: "Lock system saved",
            body: `${provider.name}. It connects once the local server is installed.`,
          },
    );
    if (!r) {
      setSys(lockSystem());
      setBuffer(String(lockSystem().queueBufferMinutes));
    }
  };
  const ruleField = (k: keyof LockSettings, label: string, unit: string) => (
    <Field label={`${label} (${unit})`} htmlFor={`ls-${k}`}>
      <input
        id={`ls-${k}`}
        type="number"
        value={rules[k]}
        disabled={!can}
        onChange={(e) =>
          setRules((x) => ({ ...x, [k]: Number(e.target.value) }))
        }
        className={`${controlClass} disabled:opacity-60`}
        style={controlStyle()}
      />
    </Field>
  );
  const systemSave = can ? (
    <MainButton onClick={saveSystem}>Save the lock system</MainButton>
  ) : undefined;

  return (
    <div>
      <PageHeader
        title="Door Lock Settings"
        sub="The rules every guest key follows, the lock system the property uses, and what happens while it can't be reached."
      />
      {!can && (
        <p
          className="m-0 mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-[13px]"
          style={{
            backgroundColor: STATUS.outOfOrder.pill,
            color: STATUS.outOfOrder.ink,
          }}
        >
          <Lock size={15} aria-hidden="true" />
          Only Security's supervisors and managers, or a hotel manager, change
          these. You can read them.
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="Sections" className="hidden lg:block">
          <ul className="sticky top-4 m-0 list-none space-y-0.5 p-0">
            {SECTIONS.map(([id, t]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="block rounded-[10px] px-3 py-2 text-[13px] font-medium hover:bg-white"
                  style={{ color: INK.secondary }}
                >
                  {t}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-4">
          <Section
            id="lock-rules"
            title="Key and lock rules"
            sub="Used for every new guest key and every lock reading. Guest keys stop at the check-out time in the property's setup."
            footer={
              can ? (
                <MainButton onClick={saveRules}>Save the rules</MainButton>
              ) : undefined
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {ruleField("cardsPerStay", "Cards per stay", "at most")}
              {ruleField("passcodeLength", "Door passcode length", "digits")}
              {ruleField("heldOpenMinutes", "Held-open alarm after", "minutes")}
              {ruleField("lowBattery", "Low battery below", "%")}
            </div>
          </Section>

          <Section
            id="lock-system"
            title="Lock system"
            sub={`The make of lock fitted on the doors. ${APP_NAME} is built for TTLock; the others are for properties that already own those locks.`}
          >
            <div
              role="radiogroup"
              aria-label="Lock system"
              className="grid grid-cols-2 gap-2.5 lg:grid-cols-5"
            >
              {LOCK_PROVIDERS.map((p) => {
                const on = p.id === sys.provider;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={!can}
                    onClick={() => pick(p.id)}
                    className="flex min-h-[64px] flex-col items-start justify-center gap-1 rounded-xl border px-3 py-2.5 text-left disabled:cursor-default"
                    style={{
                      borderColor: on ? BRAND_COLOR.solid : SURFACE.line,
                      backgroundColor: on
                        ? STATUS.checkedIn.pill
                        : SURFACE.card,
                    }}
                  >
                    <Lock
                      size={15}
                      aria-hidden="true"
                      style={{ color: on ? BRAND_COLOR.solid : INK.caption }}
                    />
                    <span
                      className="text-[13px] font-semibold"
                      style={{ color: on ? BRAND_COLOR.solid : INK.primary }}
                    >
                      {p.name}
                    </span>
                  </button>
                );
              })}
            </div>
            <h3
              className="mb-2 mt-5 text-[13px] font-semibold"
              style={{ color: INK.primary }}
            >
              What {provider.name} can do
            </h3>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {CAPABILITIES.map((c) => {
                const yes = provider[c.key] as boolean;
                return (
                  <li key={c.key}>
                    <StatusPill
                      status={
                        c.key === "gateway"
                          ? "checkedIn"
                          : yes
                            ? "ready"
                            : "outOfOrder"
                      }
                      label={
                        c.key === "gateway"
                          ? yes
                            ? "Needs a gateway"
                            : "No gateway needed"
                          : yes
                            ? c.label
                            : `No ${c.label.toLowerCase()}`
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section
            id="lock-connection"
            title={`Connection: ${provider.name}`}
            sub="Kept on the local server and never shown again in full once saved."
            footer={
              can ? (
                <>
                  <PlainButton
                    onClick={() =>
                      add({
                        type: "info",
                        title: "Not connected yet",
                        body: "The lock system connects once the local server is installed. Nothing was sent.",
                      })
                    }
                  >
                    <PlugZap size={14} />
                    Test the connection
                  </PlainButton>
                  {systemSave}
                </>
              ) : undefined
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {provider.fields.map((f) => (
                <Field key={f.key} label={f.label} htmlFor={`lc-${f.key}`}>
                  <input
                    id={`lc-${f.key}`}
                    type={f.secret ? "password" : "text"}
                    autoComplete="off"
                    disabled={!can}
                    value={sys.credentials[f.key] ?? ""}
                    onChange={(e) =>
                      setSys((s) => ({
                        ...s,
                        credentials: {
                          ...s.credentials,
                          [f.key]: e.target.value,
                        },
                      }))
                    }
                    className={`${controlClass} disabled:opacity-60`}
                    style={controlStyle()}
                  />
                </Field>
              ))}
            </div>
            {!provider.gateway && (
              <p
                className="m-0 mt-3 rounded-xl px-3 py-2 text-[12px]"
                style={{
                  backgroundColor: STATUS.ready.pill,
                  color: STATUS.ready.ink,
                }}
              >
                {provider.name} connects directly, with no gateway box.
              </p>
            )}
          </Section>

          <Section
            id="lock-offline"
            title="When locks are offline"
            sub={`A lock or the lock system can drop off the network. These decide what ${APP_NAME} does meanwhile.`}
            footer={systemSave}
          >
            <Switch
              on={sys.queueWhenOffline}
              disabled={!can}
              onChange={(v) => setSys((s) => ({ ...s, queueWhenOffline: v }))}
              label="Hold key changes until the lock is back"
              hint="New cards, passcodes and stops made while a lock is offline are sent as soon as it reconnects."
            />
            <Switch
              on={sys.tellManagersOnOfflineStop}
              disabled={!can}
              onChange={(v) =>
                setSys((s) => ({ ...s, tellManagersOnOfflineStop: v }))
              }
              label="Tell a manager when a stop has to wait"
              hint="A key that should stop working (check-out, lost card) but can't reach its lock is raised to the duty manager."
            />
            <div className="max-w-[320px] pt-3">
              <Field
                label="Keep trying after check-out for (minutes)"
                htmlFor="lo-buffer"
                hint="0 to 120. After this a waiting stop is raised as an alarm."
              >
                <input
                  id="lo-buffer"
                  inputMode="numeric"
                  disabled={!can}
                  value={buffer}
                  onChange={(e) => setBuffer(e.target.value.replace(/\D/g, ""))}
                  className={`${controlClass} disabled:opacity-60`}
                  style={controlStyle()}
                />
              </Field>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}

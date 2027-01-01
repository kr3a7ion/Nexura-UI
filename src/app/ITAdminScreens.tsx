// IT & System on the data (PRD E7, plan 2026-12-11-it-system). Decision 1: concept A (needs attention) is the IT home,
// B (layers) is Server and backups, C (floors) is Locks. Everything shown is read from the modules that keep it:
// itHome (the list and the layers), devices, system (server and backups), doors, accounts, activity and errors.
// Decision 3: there is no restore here. IT restores on the hotel server, with a manager there.
import { useEffect, useRef, useState } from "react";
import type { Role, Screen, Toast } from "./constants";
import { display } from "./constants";
import { BRAND_COLOR, INK, STATUS, SURFACE, type Status } from "./tokens";
import { DataTable, DetailCard, Drawer, Facts, FilterBar } from "./suite/layouts";
import { GuestsSignOn } from "./suite/signing/GuestsSignOn";
import { signingDesks } from "./mock/signing";
import { NUM, StatusPill } from "./suite/glass";
import { LINE, MainButton, PageHead, Panel, PlainButton } from "./suite/kit";
import {
  Dialog,
  Field,
  SwipeRow,
  controlClass,
  controlStyle,
  downloadCsv,
} from "./ui";
import {
  itAttention,
  itLayers,
  type AttentionItem,
  type Layer,
  type Tone,
} from "./mock/itHome";
import {
  addDevice,
  device,
  deviceState,
  devices,
  giveDevice,
  markFound,
  markLost,
  minutesSince,
  retireDevice,
  type Device,
  type DeviceKind,
  type DeviceState,
} from "./mock/devices";
import { DISK_FULL_PCT, backups, runBackup, server } from "./mock/system";
import {
  doorEvents,
  lockOf,
  locks,
  lowBattery,
  canSeeDoorHistory,
  recordDoorEvent,
  type DoorEventKind,
} from "./mock/doors";
import { unlockUsername } from "./mock/accounts";
import { activity, type ActivitySource } from "./mock/activity";
import { errorsLog } from "./mock/errors";
import { fmtWhen, now } from "./mock/maintenance";
import { staffAll } from "./mock/staff";
import { departmentsOn } from "./suite/departments";
import { ROOMS } from "./mock/property";
import { dayKey } from "./mock/roster";

type Add = (t: Omit<Toast, "id">) => void;
type Nav = (screen: Screen, label: string, param?: string) => void;
type Props = {
  add: Add;
  staffName: string;
  role: Role;
  nav?: Nav;
  param?: string;
};

const clock = (d: Date) =>
  d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const isIt = (role: Role) => role === "IT" || role === "MGT";
const fileDay = () => dayKey(now());

// ─── Shared pieces ─────────────────────────────────────────────────────────────────────────────────────────
const LEVEL_TONE: Record<string, Status> = { Urgent: "vip", High: "dirty", Normal: "checkedIn", Low: "outOfOrder" };
const LevelPill = ({ level }: { level: string }) => (
  <span className="inline-flex w-[72px] shrink-0 justify-center"><StatusPill status={LEVEL_TONE[level] ?? "group"} label={level} /></span>
);

const TONE: Record<
  Tone,
  { line: string; ink: string; dot: string; word: string }
> = {
  ok: { line: LINE, ink: INK.primary, dot: BRAND_COLOR.solid, word: "All well" },
  warn: { line: STATUS.dirty.pill, ink: STATUS.dirty.ink, dot: STATUS.dirty.ink, word: "Needs a look" },
  bad: { line: STATUS.vip.pill, ink: STATUS.vip.ink, dot: STATUS.vip.ink, word: "Urgent" },
};

const DEVICE_TONE: Record<DeviceState, Status> = {
  Seen: "ready", "Old version": "dirty", "Not seen": "vip", "To collect": "dirty", Lost: "vip", Retired: "outOfOrder",
};
const DevicePill = ({ d }: { d: Device }) => {
  const s = deviceState(d),
    m = minutesSince(d);
  const word =
    s === "Seen"
      ? m < 2
        ? "Seen now"
        : `Seen ${m} min ago`
      : s === "Not seen"
        ? `Not seen ${m >= 120 ? `${Math.floor(m / 60)} h` : `${m} min`}`
        : s;
  return <StatusPill status={DEVICE_TONE[s]} label={word} />;
};

/** Backs up now, and says how it went. Shared by the home and Server and backups. */
const backUp = (add: Add, by: { name: string; role: Role }) => {
  const r = runBackup(by);
  if (typeof r === "string") add({ type: "error", title: r });
  else
    add({
      type: "success",
      title: "Backup finished",
      body: `${(r.sizeMb / 1000).toFixed(1)} GB saved at ${clock(r.at)}.`,
    });
};

// ─── Home, concept A: needs attention ──────────────────────────────────────────────────────────────────────
/** What the button on each item does: the item's own fix where IT can do it here, otherwise open where it lives. */
const actionFor = (i: AttentionItem): string =>
  i.key.startsWith("user-")
    ? "Unlock it"
    : i.key === "backup"
      ? "Back up now"
      : i.key.startsWith("lock-")
        ? "Open the lock"
        : i.key.startsWith("dev-")
          ? "Open the device"
          : i.key === "errors"
            ? "Open the error log"
            : `Open ${i.label.toLowerCase()}`;

export function ITHome({ add, staffName, role, nav }: Props) {
  const [, redraw] = useState(0);
  const items = itAttention(),
    urgent = items.filter((i) => i.level === "Urgent").length,
    layers = itLayers();
  const by = { name: staffName, role };
  const act = (i: AttentionItem) => {
    if (i.key.startsWith("user-") && i.target) {
      const why = unlockUsername(by, i.target);
      add(
        why
          ? { type: "error", title: why }
          : { type: "success", title: `${i.target} can sign in again` },
      );
    } else if (i.key === "backup") backUp(add, by);
    else nav?.(i.screen, i.label, i.target);
    redraw((n) => n + 1);
  };
  return (
    <div>
      <PageHead
        title={
          items.length
            ? `${items.length} ${items.length === 1 ? "thing needs" : "things need"} you${urgent ? `, ${urgent} urgent` : ""}`
            : "Nothing needs you"
        }
        sub={<>Most urgent first. Each comes from the lock, device, server or sign-in that raised it.<span className="[@media(hover:hover)]:hidden"> Swipe an item right to do its first step.</span></>}
      />
      <div className="flex flex-col gap-5 xl:flex-row">
        <section aria-label="Needs attention" className="min-w-0 flex-1">
          <div
            className="overflow-hidden rounded-2xl border bg-white"
            style={{ borderColor: LINE }}
          >
            {!items.length && (
              <p className="px-5 py-6 text-sm" style={{ color: INK.secondary }}>
                Locks, devices, the server, backups and sign-ins are all well.
                Anything that needs you shows here first.
              </p>
            )}
            {items.map((i, n) => (
              <SwipeRow
                key={i.key}
                className="animate-in fade-in slide-in-from-bottom-1 fill-mode-both duration-300"
                style={{
                  borderTop: n ? `1px solid ${SURFACE.line}` : undefined,
                  animationDelay: `${Math.min(n, 8) * 40}ms`,
                }}
                twin={false}
                left={{
                  label: actionFor(i),
                  color: INK.primary,
                  run: () => act(i),
                }}
              >
                <article
                  aria-label={i.title}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-[18px] py-3.5 sm:flex-nowrap"
                >
                  <LevelPill level={i.level} />
                  {/* On a phone the words take the rest of the first line; the time and the button go below. */}
                  <div className="min-w-0 flex-1 basis-[calc(100%-84px)] sm:basis-0">
                    <p
                      className="m-0 text-sm font-semibold"
                      style={{ color: INK.primary }}
                    >
                      {i.title}
                    </p>
                    <p
                      className="m-0 mt-0.5 text-[13px]"
                      style={{ color: INK.secondary }}
                    >
                      {i.detail}
                    </p>
                  </div>
                  {i.since && (
                    <span
                      className="whitespace-nowrap text-xs"
                      style={{ color: INK.caption }}
                    >
                      Since {clock(i.since)}
                    </span>
                  )}
                  <PlainButton
                    // The row is swipeable: keep the press on the button so the swipe doesn't take it.
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      act(i);
                    }}
                    className="whitespace-nowrap"
                  >
                    {actionFor(i)}
                  </PlainButton>
                </article>
              </SwipeRow>
            ))}
          </div>
        </section>
        <aside
          aria-label="At a glance"
          className="grid gap-3 sm:grid-cols-2 xl:w-[300px] xl:shrink-0 xl:grid-cols-1"
        >
          {layers.map((l) => (
            <button
              key={l.name}
              onClick={() => nav?.(l.screen, l.label)}
              className="rounded-[14px] border bg-white px-4 py-3.5 text-left transition-shadow hover:shadow-[var(--shadow-hover)]"
              style={{ borderColor: LINE }}
              aria-label={`${l.name}: ${l.headline}. ${TONE[l.tone].word}. Open ${l.label}`}
            >
              <span className="flex items-baseline justify-between">
                <span className="text-[13px]" style={{ color: INK.secondary }}>
                  {l.name}
                </span>
                <span
                  aria-hidden
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: TONE[l.tone].dot }}
                />
              </span>
              <span
                className="mt-1 block text-xl font-bold"
                style={{ fontFamily: display, color: INK.primary }}
              >
                {l.headline}
              </span>
              <span className="mt-0.5 block text-xs" style={{ color: INK.caption }}>
                {l.sub}
              </span>
            </button>
          ))}
        </aside>
      </div>
    </div>
  );
}

// ─── Server and backups, concept B: layers ─────────────────────────────────────────────────────────────────
function LayerRow({
  l,
  n,
  button,
}: {
  l: Layer;
  n: number;
  button: React.ReactNode;
}) {
  return (
    <section
      aria-label={l.name}
      // Name, figures and button on one line from 1024px with the note below them; on wide screens all four in one line.
      className="flex flex-col gap-4 rounded-2xl border bg-white px-5 py-4 animate-in fade-in slide-in-from-bottom-1 fill-mode-both duration-300 lg:grid lg:grid-cols-[170px_minmax(0,1fr)_auto] lg:items-center lg:gap-x-6 lg:gap-y-2 min-[1400px]:grid-cols-[170px_400px_minmax(0,1fr)_auto]"
      style={{ borderColor: TONE[l.tone].line, animationDelay: `${n * 50}ms` }}
    >
      <div>
        <h2
          className="m-0 text-[17px] font-bold"
          style={{ fontFamily: display, color: INK.primary }}
        >
          {l.name}
        </h2>
        <p
          className="m-0 mt-1 text-[13px] font-semibold"
          style={{ color: TONE[l.tone].ink }}
        >
          {TONE[l.tone].word}
        </p>
      </div>
      <dl className="m-0 grid grid-cols-3 gap-3">
        {l.figures.map((f) => (
          <div key={f.label} className="min-w-0">
            <dd
              className="m-0 text-xl font-bold"
              style={{ fontFamily: display, color: INK.primary }}
            >
              {f.value}
            </dd>
            <dt className="text-xs" style={{ color: INK.secondary }}>
              {f.label}
            </dt>
          </div>
        ))}
      </dl>
      <p
        className="m-0 min-w-0 text-[13px] leading-relaxed lg:col-span-2 lg:col-start-2 lg:row-start-2 min-[1400px]:col-span-1 min-[1400px]:col-start-3 min-[1400px]:row-start-1"
        style={{ color: INK.secondary }}
      >
        {l.note}
      </p>
      {button && <div className="lg:col-start-3 lg:row-start-1 min-[1400px]:col-start-4">{button}</div>}
    </section>
  );
}

export function BackupRestore({ add, staffName, role, nav }: Props) {
  const [, redraw] = useState(0);
  const layers = itLayers(),
    list = backups(),
    s = server(),
    by = { name: staffName, role };
  const full = s.diskUsedPct >= DISK_FULL_PCT;
  const button = (l: Layer) =>
    l.name === "Backups" ? (
      <MainButton
        onClick={() => {
          backUp(add, by);
          redraw((n) => n + 1);
        }}
        disabled={!isIt(role) || full}
        title={full ? `The disk is ${s.diskUsedPct}% full` : undefined}
      >
        Back up now
      </MainButton>
    ) : l.name === "Hotel server" ? null : (
      <PlainButton
        className="h-10 whitespace-nowrap"
        onClick={() => nav?.(l.screen, l.label)}
      >
        Open {l.label.toLowerCase()}
      </PlainButton>
    );
  const exportList = () => {
    downloadCsv(`backups-${fileDay()}.csv`, [
      ["Started", "Result", "Size (MB)", "By", "Why it stopped"],
      ...list.map((b) => [
        fmtWhen(b.at),
        b.ok ? "Finished" : "Stopped",
        b.sizeMb,
        b.by,
        b.reason ?? "",
      ]),
    ]);
    add({ type: "success", title: "Backups exported" });
  };
  return (
    <div>
      <PageHead
        title="The system, layer by layer"
        sub="From the hotel server out to the doors. A layer turns amber or red when something in it needs you."
      />
      <div className="space-y-3">
        {layers.map((l, n) => (
          <LayerRow key={l.name} l={l} n={n} button={button(l)} />
        ))}
      </div>
      <Panel
        className="mt-5"
        title={`Backups, ${list.filter((b) => b.ok).length} kept`}
        actions={
          <PlainButton onClick={exportList} disabled={!list.length}>
            Export to CSV
          </PlainButton>
        }
      >
        <p className="m-0 mb-3 text-[13px]" style={{ color: INK.secondary }}>
          The hotel server backs up every night at 02:00 and keeps 30 days. To
          restore one, IT does it on the hotel server with a manager there; the
          app does not restore.
        </p>
        <DataTable rows={list} rowKey={(b) => String(b.id)} rowLabel={(b) => `${fmtWhen(b.at)}, ${b.ok ? "finished" : "stopped"}`}
          empty={{ title: "No backup yet", body: "Back up now to make the first one." }}
          columns={[
            { label: "Started", cell: (b) => <b style={{ color: INK.primary, ...NUM }}>{fmtWhen(b.at)}</b> },
            { label: "Result", cell: (b) => <span className="min-w-0"><StatusPill status={b.ok ? "ready" : "vip"} label={b.ok ? "Finished" : "Stopped"} />{!b.ok && b.reason && <span className="mt-1 block text-[12px]" style={{ color: STATUS.vip.ink }}>{b.reason}</span>}</span> },
            { label: "Size", cell: (b) => <span style={NUM}>{b.ok ? `${(b.sizeMb / 1000).toFixed(1)} GB` : "None saved"}</span>, align: "right", phoneHide: true },
            { label: "By", cell: (b) => b.by, phoneHide: true },
          ]} />
      </Panel>
    </div>
  );
}

// ─── Locks, concept C: floors ──────────────────────────────────────────────────────────────────────────────
const TEST_KINDS: DoorEventKind[] = ["Offline", "Back online", "Low battery"];

export function ITLocks({ add, role, nav, param }: Props) {
  const [, redraw] = useState(0);
  const [picked, setPicked] = useState(param && lockOf(param) ? param : "");
  // Below 1280px the lock's details sit under the floors: bring them into view when a lock is picked.
  const detailRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (picked && window.innerWidth < 1280) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [picked]);
  const [test, setTest] = useState({
    room: ROOMS[0]?.id ?? "",
    kind: "Offline" as DoorEventKind,
    battery: "15",
  });
  const all = locks(),
    off = all.filter((l) => !l.online).length,
    low = lowBattery();
  const floors = [...new Set(ROOMS.map((r) => r.floor))].sort((a, b) => a - b);
  const lock = picked ? lockOf(picked) : undefined,
    events = picked ? doorEvents(picked).slice(0, 6) : [];
  const shown = devices().filter((d) => d.status !== "Retired");
  const seen = shown.filter(
    (d) =>
      d.status === "In use" && ["Seen", "Old version"].includes(deviceState(d)),
  ).length;
  const square = (online: boolean, battery: number): React.CSSProperties =>
    !online
      ? { backgroundColor: STATUS.vip.ink, color: "white" }
      : battery < low
        ? {
            backgroundColor: STATUS.dirty.pill,
            color: STATUS.dirty.ink,
            boxShadow: `inset 0 0 0 1px ${STATUS.dirty.ink}`,
          }
        : {
            backgroundColor: STATUS.checkedIn.pill,
            color: INK.primary,
            boxShadow: `inset 0 0 0 1px ${SURFACE.lineStrong}`,
          };
  // A battery reading is a whole number from 0 to 100.
  const batteryOk = test.battery !== "" && Number(test.battery) <= 100;
  const send = () => {
    if (test.kind === "Low battery" && !batteryOk) return add({ type: "error", title: "Give the battery as a number from 0 to 100." });
    recordDoorEvent(
      test.room,
      test.kind,
      test.kind === "Low battery" ? test.battery : undefined,
    );
    add({
      type: "info",
      title: `Room ${test.room}: ${test.kind.toLowerCase()} recorded`,
    });
    setPicked(test.room);
    redraw((n) => n + 1);
  };
  return (
    <div>
      <PageHead
        title={
          all.length
            ? `${all.length - off} of ${all.length} locks online`
            : "No locks yet"
        }
        sub="Each square is a room's lock. Pick one for its battery, last report and what happened at the door."
      />
      <div className="flex flex-col gap-5 xl:flex-row">
        <section aria-label="Floors" className="min-w-0 flex-1 space-y-3">
          {!all.length && (
            <Panel>
              <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>
                Rooms are set up in Setup. Each room's lock
                shows here once it has one.
              </p>
            </Panel>
          )}
          {floors.map((f) => (
            <div
              key={f}
              className="flex flex-col gap-3 rounded-2xl border bg-white px-4 py-3 sm:flex-row sm:items-center"
              style={{ borderColor: LINE }}
            >
              <b
                className="w-16 shrink-0 text-[15px]"
                style={{ fontFamily: display, color: INK.primary }}
              >
                Floor {f}
              </b>
              <div className="flex flex-wrap gap-1.5">
                {all
                  .filter(
                    (l) => ROOMS.find((r) => r.id === l.room)?.floor === f,
                  )
                  .map((l) => (
                    <button
                      key={l.room}
                      onClick={() =>
                        setPicked((p) => (p === l.room ? "" : l.room))
                      }
                      aria-pressed={picked === l.room}
                      aria-label={`Room ${l.room}, ${!l.online ? "offline" : l.battery < low ? `battery ${l.battery}%` : "online"}`}
                      className="h-[34px] w-[46px] rounded-lg text-xs font-semibold transition-transform duration-150 hover:-translate-y-px"
                      style={{
                        ...square(l.online, l.battery),
                        outline:
                          picked === l.room
                            ? `2px solid ${INK.primary}`
                            : undefined,
                        outlineOffset: 2,
                      }}
                    >
                      {l.room}
                    </button>
                  ))}
              </div>
            </div>
          ))}
          {all.length > 0 && (
            <div
              className="flex flex-wrap gap-4 text-xs"
              style={{ color: INK.secondary }}
            >
              {(
                [
                  [true, 100, "Online"],
                  [true, 0, `Battery below ${low}%`],
                  [false, 100, "Offline"],
                ] as const
              ).map(([o, b, w]) => (
                <span key={w} className="flex items-center gap-1.5">
                  <span
                    className="h-3 w-3 rounded-[3px]"
                    style={square(o, b)}
                  />
                  {w}
                </span>
              ))}
            </div>
          )}
          {isIt(role) && all.length > 0 && (
            <Panel title="Test a lock report (demo)" className="mt-2">
              <p className="m-0 mb-3 text-[13px]" style={{ color: INK.secondary }}>
                Until the lock system is connected, this stands in for what a
                lock reports to the hotel server.
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <Field label="Room" htmlFor="it-test-room">
                  <select
                    id="it-test-room"
                    value={test.room}
                    onChange={(e) =>
                      setTest((t) => ({ ...t, room: e.target.value }))
                    }
                    className={`${controlClass} h-10`}
                    style={controlStyle()}
                  >
                    {all.map((l) => (
                      <option key={l.room}>{l.room}</option>
                    ))}
                  </select>
                </Field>
                <Field label="What the lock reports" htmlFor="it-test-kind">
                  <select
                    id="it-test-kind"
                    value={test.kind}
                    onChange={(e) =>
                      setTest((t) => ({
                        ...t,
                        kind: e.target.value as DoorEventKind,
                      }))
                    }
                    className={`${controlClass} h-10`}
                    style={controlStyle()}
                  >
                    {TEST_KINDS.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </Field>
                {test.kind === "Low battery" && (
                  <Field label="Battery (%)" htmlFor="it-test-bat">
                    <input
                      id="it-test-bat"
                      inputMode="numeric"
                      value={test.battery}
                      onChange={(e) =>
                        setTest((t) => ({
                          ...t,
                          battery: e.target.value.replace(/[^\d]/g, ""),
                        }))
                      }
                      className={`${controlClass} h-10 w-24`}
                      style={controlStyle()}
                    />
                  </Field>
                )}
                <MainButton onClick={send} disabled={test.kind === "Low battery" && !batteryOk}>
                  Send the report
                </MainButton>
              </div>
            </Panel>
          )}
        </section>
        <aside
          aria-label="Lock and devices"
          className="flex flex-col gap-4 xl:w-[330px] xl:shrink-0"
        >
          {lock && (
            <div ref={detailRef}>
            <Panel
              title={`Room ${lock.room}`}
              className="animate-in fade-in duration-200"
            >
              <dl className="m-0 grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-xs" style={{ color: INK.caption }}>
                    Lock
                  </dt>
                  <dd
                    className="m-0 text-[15px] font-semibold"
                    style={{ color: lock.online ? INK.primary : STATUS.vip.ink }}
                  >
                    {lock.online ? "Online" : "Offline"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs" style={{ color: INK.caption }}>
                    Battery
                  </dt>
                  <dd
                    className="m-0 text-[15px] font-semibold"
                    style={{
                      color: lock.battery < low ? STATUS.dirty.ink : INK.primary,
                    }}
                  >
                    {lock.battery}%
                  </dd>
                </div>
              </dl>
              <h3
                className="mb-1 mt-4 text-[13px] font-semibold"
                style={{ color: INK.primary }}
              >
                Last at the door
              </h3>
              {!events.length ? (
                <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>
                  Nothing reported yet.
                </p>
              ) : (
                <ul className="m-0 list-none p-0">
                  {events.map((e) => (
                    <li
                      key={e.id}
                      className="flex justify-between gap-3 border-t py-1.5 text-[13px]"
                      style={{ borderColor: SURFACE.line, color: INK.primary }}
                    >
                      <span className="min-w-0">
                        {e.kind}
                        {e.note ? `, ${e.note}` : ""}
                      </span>
                      <span
                        className="whitespace-nowrap"
                        style={{ color: INK.caption }}
                      >
                        {fmtWhen(e.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {nav && (
                <PlainButton
                  className="mt-3"
                  onClick={() => nav("room-access", "Locks & Doors")}
                >
                  Open Locks & Doors
                </PlainButton>
              )}
            </Panel>
            </div>
          )}
          <Panel
            title={`Devices, ${seen} of ${shown.filter((d) => d.status === "In use").length} seen`}
          >
            {!shown.length ? (
              <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>
                No devices yet.
              </p>
            ) : (
              <ul className="m-0 list-none p-0">
                {shown.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-3 border-t py-2"
                    style={{ borderColor: SURFACE.line }}
                  >
                    <span className="min-w-0">
                      <b
                        className="block truncate text-[13px]"
                        style={{ color: INK.primary }}
                      >
                        {d.name}
                      </b>
                      <span className="text-xs" style={{ color: INK.secondary }}>
                        {d.givenTo ?? d.place}
                      </span>
                    </span>
                    <DevicePill d={d} />
                  </li>
                ))}
              </ul>
            )}
            {nav && (
              <PlainButton
                className="mt-3"
                onClick={() => nav("device-management", "Devices")}
              >
                Open devices
              </PlainButton>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}

// ─── Devices ───────────────────────────────────────────────────────────────────────────────────────────────
const KINDS: DeviceKind[] = [
  "Terminal",
  "Tablet",
  "Phone",
  "Printer",
  "Key encoder",
  "Kitchen screen",
];
// "In use" leaves retired devices out; they have their own filter.
const SHOW = ["In use", "Needs a look", "Lost", "Retired"] as const;
type Ask = { kind: "add" } | { kind: "give" | "lost" | "retire"; d: Device };

function DeviceDialog({
  ask,
  by,
  add,
  onDone,
  onClose,
}: {
  ask: Ask;
  by: { name: string; role: Role };
  add: Add;
  onDone: (id?: string) => void;
  onClose: () => void;
}) {
  const places = [
    ...new Set([
      ...devices().map((d) => d.place),
      ...departmentsOn().map((x) => x.name),
      ...staffAll().map((s) => s.dept),
    ]),
  ]
    .filter(Boolean)
    .sort();
  const people = staffAll()
    .filter((s) => s.status !== "Left")
    .map((s) => s.name)
    .sort();
  const [form, setForm] = useState({
    name: "",
    kind: "Phone" as DeviceKind,
    place: places[0] ?? "Front Office",
    to: ask.kind === "give" ? (ask.d.givenTo ?? "") : "",
    note: "",
  });
  const go = () => {
    if (ask.kind === "add") {
      const r = addDevice(by, form);
      if (typeof r === "string") return add({ type: "error", title: r });
      add({ type: "success", title: `${r.name} added` });
      return onDone(r.id);
    }
    if (ask.kind === "give") {
      const r = giveDevice(ask.d.id, form.to, by);
      if (r) return add({ type: "error", title: r });
      add({
        type: "success",
        title: form.to
          ? `${ask.d.name} given to ${form.to}`
          : `${ask.d.name} back at ${ask.d.place}`,
      });
      return onDone(ask.d.id);
    }
    if (ask.kind === "retire") {
      const r = retireDevice(ask.d.id, by);
      if (r) return add({ type: "error", title: r });
      add({ type: "success", title: `${ask.d.name} retired` });
      return onDone(ask.d.id);
    }
    const r = markLost(ask.d.id, by, form.note);
    if (r) return add({ type: "error", title: r });
    add({
      type: "success",
      title: `${ask.d.name} marked lost`,
      body: "IT and Security have been told.",
    });
    onDone(ask.d.id);
  };
  const title =
    ask.kind === "add"
      ? "Add a device"
      : ask.kind === "give"
        ? `Give out ${ask.d.name}`
        : ask.kind === "retire"
          ? `Retire ${ask.d.name}`
          : `Mark ${ask.d.name} lost`;
  return (
    <Dialog
      title={title}
      danger={ask.kind === "lost" || ask.kind === "retire"}
      onClose={onClose}
      sub={
        ask.kind === "add"
          ? "It starts on the server's app version, kept at its place until you give it to someone."
          : ask.kind === "give"
            ? "Give it to someone on HR's staff list, or keep it at its place."
            : ask.kind === "retire"
              ? "It leaves the hotel's devices for good: it can't sign in or be given out again. This can't be undone."
              : "It can't sign in or be given out until it is found."
      }
      footer={
        <>
          <PlainButton onClick={onClose}>Back</PlainButton>
          <MainButton onClick={go}>
            {ask.kind === "add"
              ? "Add the device"
              : ask.kind === "give"
                ? form.to
                  ? `Give it to ${form.to}`
                  : `Keep it at ${ask.d.place}`
                : ask.kind === "retire"
                  ? "Retire it"
                  : "Mark it lost"}
          </MainButton>
        </>
      }
    >
      {ask.kind === "add" && (
        <>
          <Field label="Name" htmlFor="dv-name">
            <input
              id="dv-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Front desk 3"
              className={`${controlClass} h-10`}
              style={controlStyle()}
            />
          </Field>
          <Field label="Kind" htmlFor="dv-kind">
            <select
              id="dv-kind"
              value={form.kind}
              onChange={(e) =>
                setForm((f) => ({ ...f, kind: e.target.value as DeviceKind }))
              }
              className={`${controlClass} h-10`}
              style={controlStyle()}
            >
              {KINDS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </Field>
          <Field label="Kept at" htmlFor="dv-place">
            <select
              id="dv-place"
              value={form.place}
              onChange={(e) =>
                setForm((f) => ({ ...f, place: e.target.value }))
              }
              className={`${controlClass} h-10`}
              style={controlStyle()}
            >
              {places.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </Field>
        </>
      )}
      {ask.kind === "give" && (
        <Field label="Given to" htmlFor="dv-to">
          <select
            id="dv-to"
            value={form.to}
            onChange={(e) => setForm((f) => ({ ...f, to: e.target.value }))}
            className={`${controlClass} h-10`}
            style={controlStyle()}
          >
            <option value="">Nobody, kept at {ask.d.place}</option>
            {people.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </Field>
      )}
      {ask.kind === "lost" && (
        <Field label="Where was it last seen?" htmlFor="dv-note">
          <input
            id="dv-note"
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            placeholder="Second floor linen room"
            className={`${controlClass} h-10`}
            style={controlStyle()}
          />
        </Field>
      )}
    </Dialog>
  );
}

export function DeviceManagement({ add, staffName, role, param }: Props) {
  const [, redraw] = useState(0);
  const [show, setShow] = useState<(typeof SHOW)[number]>("In use");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | undefined>(
    param && device(param) ? param : undefined,
  );
  const [ask, setAsk] = useState<Ask>();
  const by = { name: staffName, role },
    can = isIt(role);
  const rows = devices().filter((d) => {
    const s = deviceState(d);
    if (
      show === "In use"
        ? s === "Retired"
        : show === "Needs a look"
          ? !["Not seen", "Old version", "To collect"].includes(s)
          : s !== show
    )
      return false;
    return (
      !q.trim() ||
      `${d.name} ${d.kind} ${d.place} ${d.givenTo ?? ""}`
        .toLowerCase()
        .includes(q.trim().toLowerCase())
    );
  });
  const d = picked ? device(picked) : undefined;
  const run = (why: string | null, ok: string) => {
    add(why ? { type: "error", title: why } : { type: "success", title: ok });
    redraw((n) => n + 1);
  };
  const exportList = () => {
    downloadCsv(`devices-${fileDay()}.csv`, [
      [
        "Device",
        "Kind",
        "Kept at",
        "Given to",
        "App version",
        "Last seen",
        "State",
      ],
      ...devices().map((x) => [
        x.name,
        x.kind,
        x.place,
        x.givenTo ?? "",
        x.version,
        fmtWhen(x.lastSeen),
        deviceState(x),
      ]),
    ]);
    add({ type: "success", title: "Devices exported" });
  };
  const counts = (k: (typeof SHOW)[number]) => devices().filter((x) => {
    const st = deviceState(x);
    return k === "In use" ? st !== "Retired" : k === "Needs a look" ? ["Not seen", "Old version", "To collect"].includes(st) : st === k;
  }).length;
  return (
    <div>
      <PageHead
        title="Devices"
        sub="Terminals, tablets, phones and printers. A device that hasn't reported for 15 minutes shows as not seen."
        actions={
          <>
            {devices().length > 0 && <PlainButton className="h-10" onClick={exportList}>Export to CSV</PlainButton>}
            {can && <MainButton onClick={() => setAsk({ kind: "add" })}>Add a device</MainButton>}
          </>
        }
      />
      <FilterBar query={q} onQuery={setQ} placeholder="Search by name, place or person"
        chips={SHOW.map((k) => ({ id: k, label: k, count: counts(k) }))} chip={show} onChip={(c) => { setShow(c as (typeof SHOW)[number]); setPicked(undefined); }} />
      <DataTable rows={rows} rowKey={(x) => x.id} rowLabel={(x) => `${x.name}, ${deviceState(x)}`} onRow={(x) => setPicked(x.id)}
        empty={devices().length
          ? { title: "No devices match", body: "Clear the search or choose another chip." }
          : { title: "No devices yet", body: can ? "Add the hotel's terminals, tablets and phones with Add a device." : "IT adds the hotel's devices here." }}
        columns={[
          { label: "Device", cell: (x) => <span className="min-w-0"><b style={{ color: INK.primary }}>{x.name}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{x.kind}</span></span> },
          { label: "With", cell: (x) => x.givenTo ?? x.place, phoneHide: true },
          { label: "Version", cell: (x) => <span style={NUM}>v{x.version}</span>, phoneHide: true },
          { label: "State", cell: (x) => <DevicePill d={x} /> },
        ]} />
      {d && (
        <Drawer eyebrow={`${d.kind}, ${d.id}`} title={d.name} onClose={() => setPicked(undefined)}
          footer={can ? (
            <>
              {d.status !== "Retired" && <PlainButton onClick={() => setAsk({ kind: "retire", d })}>Retire it</PlainButton>}
              {d.status === "In use" && <PlainButton danger onClick={() => setAsk({ kind: "lost", d })}>Mark lost</PlainButton>}
              {d.status === "In use" && <MainButton onClick={() => setAsk({ kind: "give", d })}>{d.givenTo ? "Give to someone else" : "Give it out"}</MainButton>}
              {d.status === "Lost" && <MainButton onClick={() => run(markFound(d.id, by), `${d.name} found. It is back at ${d.place}.`)}>Mark found</MainButton>}
            </>
          ) : undefined}>
          <div className="space-y-4">
            <DetailCard title="Now">
              <div className="mb-2"><DevicePill d={d} /></div>
              <Facts rows={[["Kept at", d.place], ["Given to", d.givenTo ?? "Nobody"], ["App version", `v${d.version}`], ["Last seen", fmtWhen(d.lastSeen)]]} />
            </DetailCard>
            {signingDesks().some((x) => x.id === d.id) && <GuestsSignOn key={d.id} desk={d} by={by} add={add} can={can} />}
            {d.note && (
              <p className="m-0 rounded-[10px] px-3 py-2 text-[13px]" style={{ backgroundColor: STATUS.vip.pill, color: STATUS.vip.ink }}>Last seen: {d.note}</p>
            )}
          </div>
        </Drawer>
      )}
      {ask && (
        <DeviceDialog
          ask={ask}
          by={by}
          add={add}
          onClose={() => setAsk(undefined)}
          onDone={(id) => {
            setAsk(undefined);
            if (id) setPicked(id);
            redraw((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}

// ─── Activity log ──────────────────────────────────────────────────────────────────────────────────────────
const SOURCES = ["All", "Notices", "Doors", "Keys", "Settings"] as const;
const SHOWN_MAX = 300;

export function AuditLog({ add, role }: Props) {
  const [source, setSource] = useState<(typeof SOURCES)[number]>("All");
  const [text, setText] = useState("");
  // Who opened which room is door history, which only Security and managers see (doors.ts): IT gets the lock's own reports.
  const doors = canSeeDoorHistory(role);
  const lines = activity({
    source: source === "All" ? undefined : (source as ActivitySource),
    text,
  }).filter((l) => doors || l.source !== "Doors" || !/^(Opened|Remote unlock)/.test(l.what));
  const exportList = () => {
    downloadCsv(`activity-${fileDay()}.csv`, [
      ["When", "Who", "What", "Where", "From"],
      ...lines.map((l) => [fmtWhen(l.at), l.who, l.what, l.where, l.source]),
    ]);
    add({ type: "success", title: "Activity exported" });
  };
  return (
    <div>
      <PageHead
        title="Activity log"
        sub="Who did what, newest first, read from the hotel's own records: notices (bookings, approvals, faults, trips, stock), what each door reported and every guest key."
        actions={
          <MainButton onClick={exportList} disabled={!lines.length}>
            Export to CSV
          </MainButton>
        }
      />
      <FilterBar query={text} onQuery={setText} placeholder="Search by person, room or what happened"
        chips={SOURCES.map((k) => ({ id: k, label: k }))} chip={source} onChip={(c) => setSource(c as (typeof SOURCES)[number])} />
      <p className="mb-2 mt-0 text-[13px]" style={{ color: INK.caption }}>
        {lines.length} {lines.length === 1 ? "entry" : "entries"}
        {lines.length > SHOWN_MAX ? `, newest ${SHOWN_MAX} shown` : ""}
      </p>
      <DataTable rows={lines.slice(0, SHOWN_MAX).map((l, n) => ({ ...l, n }))} rowKey={(l) => String(l.n)} rowLabel={(l) => `${l.who}: ${l.what}`}
        empty={{ title: text || source !== "All" ? "Nothing matches" : "Nothing yet", body: text || source !== "All" ? "Clear the search or choose All." : "Activity shows here as people work." }}
        columns={[
          { label: "When", cell: (l) => <span className="whitespace-nowrap" style={{ ...NUM, color: INK.secondary }}>{fmtWhen(l.at)}</span> },
          { label: "Who", cell: (l) => <b className="whitespace-nowrap" style={{ color: INK.primary }}>{l.who}</b> },
          { label: "What", cell: (l) => l.what },
          { label: "Where", cell: (l) => <span style={{ color: INK.secondary }}>{l.where}</span>, phoneHide: true },
        ]} />
    </div>
  );
}

// ─── Error log ─────────────────────────────────────────────────────────────────────────────────────────────
export function ErrorLog({ add }: Props) {
  const lines = errorsLog();
  const exportList = () => {
    downloadCsv(`errors-${fileDay()}.csv`, [
      ["When", "Screen", "What broke", "Who"],
      ...lines.map((e) => [fmtWhen(e.at), e.screen, e.message, e.who ?? ""]),
    ]);
    add({ type: "success", title: "Error log exported" });
  };
  return (
    <div>
      <PageHead
        title="Error log"
        sub="Every time a screen failed to open, with where and what broke. The person saw a message and could go back to their home."
        actions={
          <MainButton onClick={exportList} disabled={!lines.length}>
            Export to CSV
          </MainButton>
        }
      />
      <DataTable rows={lines} rowKey={(e) => String(e.id)} rowLabel={(e) => `${e.screen}: ${e.message}`}
        empty={{ title: "No screen errors", body: "When a screen fails, it shows here with what broke." }}
        columns={[
          { label: "When", cell: (e) => <span className="whitespace-nowrap" style={{ ...NUM, color: INK.secondary }}>{fmtWhen(e.at)}</span> },
          { label: "Screen", cell: (e) => <b style={{ color: INK.primary }}>{e.screen}</b> },
          { label: "What broke", cell: (e) => <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12.5 }}>{e.message}</span> },
          { label: "Who", cell: (e) => <span style={{ color: INK.secondary }}>{e.who ?? "Not signed in"}</span>, phoneHide: true },
        ]} />
    </div>
  );
}

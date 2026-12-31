// Properties & Settings (PRD E8): the rules the hotel runs on, changed from one place.
// Home (concept A) lists every rule with what it is set to now; Role access (concept B) is a board of roles;
// Who is told (concept C) shows each event as a card with a preview of the bell. Deadlines and Approvers are plain lists.
// Every change goes through mock/settings.ts, which checks it, makes it and logs it. Only managers change rules;
// anyone else who opens these screens sees them read-only.
import { Check, Plus, ChevronUp, ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import type { Role, Screen, Toast } from "./constants";
import { PROPERTY_PROFILE, TEXT, display } from "./constants";
import { ROOMS } from "./mock/property";
import { NEXURA_DEEP, NEXURA_INK } from "./AuthFrame";
import { LINE, MainButton, PageHead, Panel, PlainButton } from "./suite/kit";
import { DragArea, DragCard, DropZone, Segmented } from "./ui";
import { BRAND_COLOR, INK, STATUS, SURFACE, TONE } from "./tokens";
import {
  DEPARTMENTS,
  departmentsOn,
  roleOpens,
  type Department,
  type DepartmentId,
} from "./suite/departments";
import { ALL_ROLES, ROLE_NAMES, isScreenHidden } from "./mock/roleAccess";
import {
  EVENT_NAMES,
  LEVEL_ORDER,
  ROUTES,
  route,
  type Level,
  type NoticeEvent,
} from "./mock/notify";
import { PRIORITIES, fmtWhen, type WOPriority } from "./mock/maintenance";
import {
  APPROVAL_DEPARTMENTS,
  approverNames,
  approverRoles,
  approversByPost,
} from "./mock/approvals";
import { isEmployed, staffAll } from "./mock/staff";
import {
  canEditSettings,
  fmtMinutes,
  hotelDetails,
  setHotelDetails,
  type HotelDetails,
  setApprovers,
  setEventRoute,
  setPriorityTargets,
  setRoleDepartment,
  setRoleScreen,
  settingsLog,
} from "./mock/settings";

type Add = (t: Omit<Toast, "id">) => void;
type Nav = (screen: Screen, label: string, param?: string) => void;
type Props = { add: Add; staffName: string; role: Role; nav?: Nav };

const EDITABLE_ROLES = ALL_ROLES.filter((r) => r !== "MGT");
const hours = fmtMinutes;
const roleList = (roles: Role[]) =>
  roles.length ? roles.map((r) => ROLE_NAMES[r]).join(", ") : "Nobody by role";

const ReadOnly = ({ role }: { role: Role }) =>
  canEditSettings(role) ? null : (
    <p
      className="mb-4 rounded-xl border px-4 py-3 text-sm"
      style={{
        borderColor: TONE.warning.line,
        backgroundColor: TONE.warning.bg,
        color: TONE.warning.ink,
      }}
    >
      You can see these rules. Only managers can change them.
    </p>
  );

/** An on/off switch. Read-only when the person can't change rules. */
const Switch = ({
  on,
  label,
  onChange,
  disabled,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    disabled={disabled}
    onClick={(e) => {
      e.stopPropagation();
      onChange(!on);
    }}
    onPointerDown={(e) => e.stopPropagation()}
    className="flex h-9 w-11 shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-60"
  >
    {/* The visible track is small; the button around it is a 44 by 36 px target. */}
    <span
      aria-hidden="true"
      className="relative h-5 w-[34px] rounded-full transition-colors duration-200"
      style={{ backgroundColor: on ? BRAND_COLOR.solid : SURFACE.lineStrong }}
    >
      <span
        className="absolute top-0.5 h-4 w-4 rounded-full bg-white transition-[left] duration-200"
        style={{ left: on ? 16 : 2 }}
      />
    </span>
  </button>
);

const LEVEL_PILL: Record<Level, React.CSSProperties> = {
  Urgent: { backgroundColor: TONE.danger.ink, color: "white" },
  High: { backgroundColor: TONE.warning.bg, color: TONE.warning.ink },
  Normal: { backgroundColor: TONE.info.bg, color: NEXURA_DEEP },
  Low: { backgroundColor: SURFACE.subtle, color: INK.secondary },
};
const LevelPill = ({ level }: { level: Level }) => (
  <span
    className="inline-block shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold"
    style={LEVEL_PILL[level]}
  >
    {level}
  </span>
);
const LEVEL_MEANS: Record<Level, string> = {
  Urgent:
    "A banner across the top with a sound, until someone says they are on it.",
  High: "Pops up as it arrives and is counted on the bell.",
  Normal: "Counted on the bell.",
  Low: "Listed in the bell, not counted.",
};

// ── Home (concept A)
export function SettingsHome({ role, nav }: Props) {
  const on = departmentsOn();
  const urgent = (Object.keys(EVENT_NAMES) as NoticeEvent[]).filter(
    (e) => route(e).level === "Urgent",
  );
  // Departments whose approvers go beyond managers and posts: roles added, or people named.
  const named = APPROVAL_DEPARTMENTS.filter(
    (d) =>
      approverRoles(d).some((r) => r !== "MGT") || approverNames(d).length,
  ).map((d) => {
    const extra = [
      ...approverRoles(d)
        .filter((r) => r !== "MGT")
        .map((r) => ROLE_NAMES[r]),
      ...approverNames(d),
    ];
    return `${extra.join(" and ")} for ${d}`;
  });
  const p1 = PRIORITIES.P1;
  const groups: {
    name: string;
    rows: {
      name: string;
      what: string;
      now: string;
      screen: Screen;
      label: string;
    }[];
  }[] = [
    {
      name: "Who can do what",
      rows: [
        {
          name: "Role access",
          what: "Which departments and screens each role opens",
          now: `${EDITABLE_ROLES.length + 1} roles. Housekeeping opens ${
            on
              .filter((d) => roleOpens("HK", d))
              .map((d) => d.name)
              .join(", ") || "nothing"
          }.`,
          screen: "settings-roles",
          label: "Role access",
        },
        {
          name: "Approvers",
          what: "Who approves each department's requests",
          now: named.length
            ? `Managers and the heads of department, plus ${named.join("; ")}.`
            : "Managers, with Maintenance's head of department and Security's leads for their own requests.",
          screen: "settings-approvers",
          label: "Approvers",
        },
      ],
    },
    {
      name: "How the hotel is told",
      rows: [
        {
          name: "Who is told",
          what: "Which roles hear about each event, and how loudly",
          now: `${Object.keys(EVENT_NAMES).length} events. ${urgent.length} are Urgent, such as ${urgent
            .slice(0, 3)
            .map((e) => EVENT_NAMES[e].name.toLowerCase())
            .join(", ")}.`,
          screen: "settings-told",
          label: "Who is told",
        },
        {
          name: "Deadlines",
          what: "How fast Maintenance answers each priority",
          now: `${p1.name}: respond in ${hours(p1.respondMin)}, fix in ${hours(p1.resolveMin)}. ${(["P2", "P3", "P4"] as WOPriority[]).map((p) => `${PRIORITIES[p].name} ${hours(PRIORITIES[p].resolveMin)}`).join(", ")}.`,
          screen: "settings-deadlines",
          label: "Deadlines",
        },
      ],
    },
    {
      name: "The hotel",
      rows: [
        {
          name: "Hotel details",
          what: "Name, address, contacts and the day's times",
          now: `${PROPERTY_PROFILE.name}, ${PROPERTY_PROFILE.city}. Check-in ${PROPERTY_PROFILE.checkInTime}, check-out ${PROPERTY_PROFILE.checkOutTime}, quiet hours ${PROPERTY_PROFILE.quietHours}.`,
          screen: "hotel-config",
          label: "Hotel Configuration",
        },
      ],
    },
  ];
  const changes = settingsLog().slice(0, 6);
  return (
    <div>
      <PageHead
        title="The rules the hotel runs on"
        sub="Each row says what it is set to now. A change reaches each person at their next screen, and every change is logged."
      />
      <ReadOnly role={role} />
      <div className="flex flex-col gap-5 xl:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {groups.map((g, gi) => (
            <section
              key={g.name}
              aria-label={g.name}
              className="animate-in fade-in slide-in-from-bottom-1 fill-mode-both overflow-hidden rounded-2xl border bg-white duration-300"
              style={{ borderColor: LINE, animationDelay: `${gi * 60}ms` }}
            >
              <h2
                className="m-0 px-5 pb-2 pt-3 text-[13px] font-bold"
                style={{ fontFamily: display, color: NEXURA_INK }}
              >
                {g.name}
              </h2>
              {g.rows.map((r) => (
                <div
                  key={r.name}
                  className="grid gap-x-5 gap-y-2 border-t px-5 py-3.5 md:grid-cols-[200px_minmax(0,1fr)_auto] md:items-center"
                  style={{ borderColor: SURFACE.subtle }}
                >
                  <div>
                    <p
                      className="m-0 text-sm font-semibold"
                      style={{ color: TEXT }}
                    >
                      {r.name}
                    </p>
                    <p className="m-0 mt-0.5 text-xs" style={{ color: INK.caption }}>
                      {r.what}
                    </p>
                  </div>
                  <p
                    className="m-0 text-[13px] leading-snug"
                    style={{ color: INK.secondary }}
                  >
                    {r.now}
                  </p>
                  <PlainButton
                    className="justify-self-start"
                    onClick={() => nav?.(r.screen, r.label)}
                  >
                    {canEditSettings(role)
                      ? `Change ${r.name.toLowerCase()}`
                      : `See ${r.name.toLowerCase()}`}
                  </PlainButton>
                </div>
              ))}
            </section>
          ))}
        </div>
        <Panel title="Recent changes" className="xl:w-[320px] xl:shrink-0">
          {!changes.length && (
            <p className="m-0 text-sm" style={{ color: INK.caption }}>
              No rule has been changed yet. Each change shows here with who made
              it.
            </p>
          )}
          <ol className="m-0 flex list-none flex-col p-0">
            {changes.map((c, i) => (
              <li
                key={`${c.at.getTime()}-${c.what}-${i}`}
                className="border-t py-2.5 first:border-t-0"
                style={{ borderColor: SURFACE.subtle }}
              >
                <p
                  className="m-0 text-[13px] font-semibold"
                  style={{ color: TEXT }}
                >
                  {c.what}: {c.after}
                </p>
                <p className="m-0 mt-0.5 text-xs" style={{ color: INK.caption }}>
                  Was {c.before}. {c.by}, {fmtWhen(c.at)}
                </p>
              </li>
            ))}
          </ol>
          {nav && (
            <PlainButton
              className="mt-2"
              onClick={() => nav("audit-log", "Activity log")}
            >
              Open the activity log
            </PlainButton>
          )}
        </Panel>
      </div>
    </div>
  );
}

// ── Role access (concept B)
/** Other departments that list the same screen: switching it off for a role switches it off there as well. */
const alsoIn = (screen: string, d: Department) =>
  departmentsOn()
    .filter((x) => x.id !== d.id && x.screens.some((g) => g.items.some((i) => i.screen === screen)))
    .map((x) => x.name)
    .join(", ");
const screensOf = (d: Department) => d.screens.flatMap((g) => g.items);

function RoleColumn({
  r,
  can,
  change,
  toggleScreen,
  open,
  setOpen,
}: {
  r: Role;
  can: boolean;
  change: (r: Role, d: DepartmentId, on: boolean) => void;
  toggleScreen: (r: Role, screen: string, label: string, on: boolean) => void;
  open: string | null;
  setOpen: (k: string | null) => void;
}) {
  const depts = departmentsOn();
  const opens = depts.filter((d) => roleOpens(r, d));
  return (
    <DropZone
      id={`role:${r}`}
      className="flex w-[260px] shrink-0 flex-col self-start overflow-hidden rounded-2xl border bg-white"
      style={{ borderColor: LINE }}
    >
      <div
        className="border-b px-4 pb-2.5 pt-3.5"
        style={{ borderColor: SURFACE.subtle }}
      >
        <h2
          className="m-0 text-[15px] font-bold"
          style={{ fontFamily: display, color: TEXT }}
        >
          {ROLE_NAMES[r]}
        </h2>
        <p className="m-0 mt-0.5 text-xs" style={{ color: INK.caption }}>
          Opens {opens.length}{" "}
          {opens.length === 1 ? "department" : "departments"}
        </p>
      </div>
      <div className="flex flex-col gap-2 p-2.5">
        {opens.map((d) => {
          const key = `${r}:${d.id}`,
            all = screensOf(d),
            off = all.filter((i) => isScreenHidden(r, i.screen)).length;
          return (
            <div
              key={d.id}
              className="animate-in fade-in zoom-in-95 rounded-xl border duration-200"
              style={{
                borderColor: off ? TONE.warning.line : LINE,
                backgroundColor: off ? TONE.warning.bg : "white",
              }}
            >
              <div className="flex items-center gap-2.5 px-3 py-2.5">
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  aria-expanded={open === key}
                  onClick={() => setOpen(open === key ? null : key)}
                >
                  <b
                    className="block truncate text-[13px] font-semibold"
                    style={{ color: TEXT }}
                  >
                    {d.name}
                  </b>
                  <span className="text-xs" style={{ color: INK.caption }}>
                    {off
                      ? `${all.length - off} of ${all.length} screens`
                      : `All ${all.length} screens`}{" "}
                    <span aria-hidden="true">{open === key ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
                  </span>
                </button>
                <Switch
                  on
                  label={`${ROLE_NAMES[r]} opens ${d.name}`}
                  disabled={!can}
                  onChange={(v) => change(r, d.id, v)}
                />
              </div>
              {open === key && (
                <ul
                  className="m-0 list-none border-t px-3 py-1.5"
                  style={{ borderColor: SURFACE.subtle }}
                >
                  {all.map((i) => (
                    <li
                      key={i.screen}
                      className="flex items-center justify-between gap-2 py-1.5 text-[13px]"
                      style={{
                        color: isScreenHidden(r, i.screen) ? INK.caption : TEXT,
                      }}
                    >
                      <span className="min-w-0">
                        <span className="block truncate">{i.label}</span>
                        {alsoIn(i.screen, d) && (
                          <span className="block text-[11px]" style={{ color: INK.caption }}>
                            Also in {alsoIn(i.screen, d)}: switches there too
                          </span>
                        )}
                      </span>
                      <Switch
                        on={!isScreenHidden(r, i.screen)}
                        label={`${ROLE_NAMES[r]} sees ${i.label}`}
                        disabled={!can}
                        onChange={(v) => toggleScreen(r, i.screen, i.label, v)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
        {can && depts.length > opens.length && (
          <div
            className="rounded-xl border-2 border-dashed px-3 py-2.5 text-center text-xs"
            style={{ borderColor: TONE.success.line, color: STATUS.ready.ink }}
          >
            <span className="hidden lg:inline">
              Drop a department here to give it, or
            </span>
            <select
              aria-label={`Give ${ROLE_NAMES[r]} a department`}
              value=""
              onChange={(e) =>
                e.target.value && change(r, e.target.value as DepartmentId, true)
              }
              className="mt-1 h-8 w-full rounded-lg border bg-white px-2 text-xs lg:mt-1.5"
              style={{ borderColor: TONE.success.line, color: STATUS.ready.ink }}
            >
              <option value="">Give a department…</option>
              {depts
                .filter((d) => !opens.includes(d))
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>
    </DropZone>
  );
}

export function RoleAccess({ add, staffName, role }: Props) {
  const [, redraw] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [only, setOnly] = useState<Role | "all">("all");
  const can = canEditSettings(role);
  const depts = departmentsOn();
  const change = (r: Role, d: DepartmentId, on: boolean) => {
    const name = DEPARTMENTS.find((x) => x.id === d)!.name;
    const why = setRoleDepartment({ name: staffName, role }, r, d, on);
    add(
      why
        ? { type: "error", title: why }
        : {
            type: "success",
            title: on
              ? `${ROLE_NAMES[r]} now opens ${name}`
              : `${ROLE_NAMES[r]} no longer opens ${name}`,
            body: "Everyone in that role sees it at their next screen.",
          },
    );
    redraw((n) => n + 1);
  };
  const toggleScreen = (
    r: Role,
    screen: string,
    label: string,
    on: boolean,
  ) => {
    const why = setRoleScreen({ name: staffName, role }, r, screen, on);
    add(
      why
        ? { type: "error", title: why }
        : {
            type: "success",
            title: on
              ? `${ROLE_NAMES[r]} sees ${label} again`
              : `${ROLE_NAMES[r]} no longer sees ${label}`,
          },
    );
    redraw((n) => n + 1);
  };
  const drop = (item: string, target: string) => {
    if (!target.startsWith("role:")) return;
    const r = target.slice(5) as Role,
      d = item.replace(/^dept:/, "") as DepartmentId;
    const found = DEPARTMENTS.find((x) => x.id === d);
    if (!found) return;
    if (roleOpens(r, found)) {
      add({
        type: "info",
        title: `${ROLE_NAMES[r]} already opens ${found.name}`,
      });
      return;
    }
    change(r, d, true);
  };
  return (
    <div>
      <PageHead
        title="Who opens what"
        sub={
          can
            ? "Each column is a role. Give a department by dragging it onto a role or picking it under the role, and switch it off to take it away. Open a department to switch single screens."
            : "Each column is a role and the departments it opens."
        }
      />
      <ReadOnly role={role} />
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]" style={{ color: INK.caption }}>
        <label className="flex items-center gap-2">
          Show
          <select
            value={only}
            onChange={(e) => setOnly(e.target.value as Role | "all")}
            className="h-9 rounded-[10px] border bg-white px-2.5 text-[13px]"
            style={{ borderColor: SURFACE.lineStrong, color: TEXT }}
          >
            <option value="all">All {EDITABLE_ROLES.length} roles</option>
            {EDITABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_NAMES[r]}
              </option>
            ))}
          </select>
        </label>
        <span>
          {only === "all" ? "Scroll sideways for more roles. " : ""}Managers open
          everything, so they have no column. Giving a department opens its
          screens; steps that need a post there, such as approving, stay with
          that post.
        </span>
      </div>
      <DragArea onDrop={drop}>
        <div className="flex flex-col gap-4 lg:flex-row">
          {can && (
            <Panel
              title="Departments to give"
              className="hidden lg:order-2 lg:block lg:w-[230px] lg:shrink-0"
            >
              <p className="m-0 mb-2 text-xs" style={{ color: INK.caption }}>
                Drag one onto a role.
              </p>
              <div className="flex flex-col gap-1.5">
                {depts.map((d) => (
                  <DragCard
                    key={d.id}
                    id={`dept:${d.id}`}
                    label={d.name}
                    className="flex items-center gap-2 rounded-[10px] border px-2.5 py-2 text-[13px]"
                    style={{
                      borderColor: SURFACE.line,
                      backgroundColor: SURFACE.subtle,
                      color: TEXT,
                    }}
                  >
                    <span aria-hidden="true" style={{ color: INK.muted }}>
                      ⋮⋮
                    </span>
                    {d.name}
                  </DragCard>
                ))}
              </div>
            </Panel>
          )}
          <div className="flex min-w-0 flex-1 gap-3.5 overflow-x-auto pb-2">
            {EDITABLE_ROLES.filter((r) => only === "all" || r === only).map((r) => (
              <RoleColumn
                key={r}
                r={r}
                can={can}
                change={change}
                toggleScreen={toggleScreen}
                open={open}
                setOpen={setOpen}
              />
            ))}
          </div>
        </div>
      </DragArea>
    </div>
  );
}

// ── Who is told (concept C)
const EVENTS = Object.keys(EVENT_NAMES) as NoticeEvent[];
const EVENT_DEPTS = [
  "All",
  "Urgent",
  ...[...new Set(EVENTS.map((e) => EVENT_NAMES[e].dept))],
];

export function WhoIsTold({ add, staffName, role }: Props) {
  const [, redraw] = useState(0);
  const [show, setShow] = useState("All");
  const [picked, setPicked] = useState<NoticeEvent>("door.alarm");
  const can = canEditSettings(role);
  const r = route(picked);
  const [level, setLevel] = useState<Level>(r.level);
  const [roles, setRoles] = useState<Role[]>(r.roles);
  const editor = useRef<HTMLElement>(null);
  const load = (e: NoticeEvent) => {
    setPicked(e);
    setLevel(route(e).level);
    setRoles(route(e).roles);
  };
  // Picking another card while this one has unsaved changes would lose them, so it asks for a save or an undo first.
  // Below 1024px the editor sits under the cards, so picking one brings it into view.
  const pick = (e: NoticeEvent) => {
    if (e !== picked && dirty) {
      add({ type: "warning", title: `Save or undo the change to "${EVENT_NAMES[picked].name.toLowerCase()}" first` });
      return;
    }
    load(e);
    if (window.matchMedia("(max-width: 1023px)").matches)
      setTimeout(() => editor.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const shown = EVENTS.filter(
    (e) =>
      show === "All" ||
      (show === "Urgent"
        ? route(e).level === "Urgent"
        : EVENT_NAMES[e].dept === show),
  );
  const dirty =
    level !== r.level ||
    roles.length !== r.roles.length ||
    roles.some((x) => !r.roles.includes(x));
  const save = () => {
    const why = setEventRoute({ name: staffName, role }, picked, level, roles);
    add(
      why
        ? { type: "error", title: why }
        : {
            type: "success",
            title: `Saved: ${EVENT_NAMES[picked].name.toLowerCase()}`,
            body: `${level}, to ${roleList(roles).toLowerCase()}.`,
          },
    );
    redraw((n) => n + 1);
  };
  const ev = EVENT_NAMES[picked];
  const previewRole = roles.find((x) => x !== "MGT") ?? "MGT";
  return (
    <div>
      <PageHead
        title="Who hears about what"
        sub={`Each card is something that happens in the hotel: ${EVENTS.length} in all. Pick one to set how loudly it is told and which roles hear it.`}
      />
      <ReadOnly role={role} />
      <div className="flex flex-col gap-5 lg:flex-row">
        <section aria-label="Events" className="min-w-0 flex-1">
          <label
            className="mb-3 flex items-center gap-2 text-[13px]"
            style={{ color: INK.caption }}
          >
            Show
            <select
              value={show}
              onChange={(e) => setShow(e.target.value)}
              className="h-9 rounded-[10px] border bg-white px-2.5 text-[13px]"
              style={{ borderColor: SURFACE.lineStrong, color: TEXT }}
            >
              {EVENT_DEPTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <span>
              {shown.length} {shown.length === 1 ? "event" : "events"}
            </span>
          </label>
          <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-1 min-[1280px]:grid-cols-2">
            {shown.map((e, i) => {
              const x = route(e),
                on = e === picked;
              return (
                <button
                  key={e}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(e)}
                  className="animate-in fade-in fill-mode-both rounded-[14px] bg-white px-4 py-3 text-left duration-300"
                  style={{
                    border: on
                      ? `2px solid ${NEXURA_DEEP}`
                      : `1px solid ${LINE}`,
                    padding: on ? "11px 15px" : undefined,
                    animationDelay: `${Math.min(i, 10) * 25}ms`,
                  }}
                >
                  <span className="flex items-start justify-between gap-2.5">
                    <span className="min-w-0">
                      <b
                        className="block text-sm font-semibold"
                        style={{ color: TEXT }}
                      >
                        {EVENT_NAMES[e].name}
                      </b>
                      <span className="text-xs" style={{ color: INK.caption }}>
                        {EVENT_NAMES[e].dept}
                      </span>
                    </span>
                    <LevelPill level={x.level} />
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    {x.roles.filter((rr) => rr !== "MGT").map((rr) => (
                      <span
                        key={rr}
                        className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          backgroundColor: TONE.info.bg,
                          color: NEXURA_DEEP,
                        }}
                      >
                        {ROLE_NAMES[rr]}
                      </span>
                    ))}
                    {EVENT_NAMES[e].people && (
                      <span
                        className="rounded-full border px-2.5 py-0.5 text-xs"
                        style={{ borderColor: LINE, color: INK.caption }}
                      >
                        The people involved
                      </span>
                    )}
                    {!x.roles.some((rr) => rr !== "MGT") && !EVENT_NAMES[e].people && (
                      <span className="text-xs" style={{ color: INK.caption }}>
                        Managers only
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        <aside ref={editor} aria-label="Change who is told" className="flex scroll-mt-4 flex-col gap-3 lg:sticky lg:top-4 lg:w-[320px] lg:shrink-0 lg:self-start">
          <Panel title={ev.name}>
            <p className="m-0 mb-3 text-xs" style={{ color: INK.caption }}>
              {ev.dept}.
              {ev.people ? " The people involved are always told as well." : ""}{" "}
              Managers see every notice.
            </p>
            <p
              className="m-0 mb-1.5 text-[13px] font-semibold"
              style={{ color: TEXT }}
            >
              How loudly
            </p>
            {can ? (
              <Segmented
                label="How loudly"
                options={LEVEL_ORDER}
                value={level}
                onChange={setLevel}
              />
            ) : (
              <LevelPill level={level} />
            )}
            <p className="m-0 mt-1.5 text-xs" style={{ color: INK.caption }}>
              {LEVEL_MEANS[level]}
              {ev.bySeverity &&
                (level === ROUTES[picked].level
                  ? ` Left at ${ROUTES[picked].level}, each notice follows how serious it is (the job's priority or the fault's danger).`
                  : " Every notice uses this level, however serious it is.")}
            </p>
            <p
              className="m-0 mb-1.5 mt-4 text-[13px] font-semibold"
              style={{ color: TEXT }}
            >
              Which roles hear it
            </p>
            <div className="flex flex-wrap gap-1.5">
              {EDITABLE_ROLES.map((x) => {
                const on = roles.includes(x);
                return (
                  <button
                    key={x}
                    type="button"
                    aria-pressed={on}
                    disabled={!can}
                    onClick={() =>
                      setRoles(
                        on ? roles.filter((y) => y !== x) : [...roles, x],
                      )
                    }
                    className="rounded-full px-2.5 py-1 text-xs font-semibold transition-colors disabled:cursor-default"
                    style={
                      on
                        ? { backgroundColor: NEXURA_DEEP, color: "white" }
                        : { border: `1px dashed ${SURFACE.lineStrong}`, color: NEXURA_INK }
                    }
                  >
                    {on ? <Check size={13} className="mr-1 inline" aria-hidden="true" /> : <Plus size={13} className="mr-1 inline" aria-hidden="true" />}
                    {ROLE_NAMES[x]}
                  </button>
                );
              })}
            </div>
            {can && (
              <div className="mt-4 flex gap-2">
                <MainButton disabled={!dirty} onClick={save}>
                  Save who is told
                </MainButton>
                {dirty && (
                  <PlainButton onClick={() => load(picked)}>Undo</PlainButton>
                )}
              </div>
            )}
          </Panel>
          <Panel title={`Preview: ${ROLE_NAMES[previewRole]} bell`}>
            <div
              className="rounded-xl border px-3 py-2.5 text-[13px] leading-snug"
              style={
                level === "Urgent"
                  ? { borderColor: TONE.danger.line, backgroundColor: TONE.danger.bg }
                  : { borderColor: LINE }
              }
            >
              <span
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: level === "Urgent" ? TONE.danger.ink : INK.caption }}
              >
                {level} · now
              </span>
              <b className="mt-1 block" style={{ color: TEXT }}>
                {ev.name}
              </b>
              <span style={{ color: INK.caption }}>
                {roles.length
                  ? `${roleList(roles)} ${roles.length === 1 ? "sees" : "see"} this. ${LEVEL_MEANS[level]}`
                  : ev.people
                    ? "Only the people involved see this."
                    : "Nobody but managers sees this."}
              </span>
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}

// ── Deadlines
const PRIORITY_LIST = Object.keys(PRIORITIES) as WOPriority[];
type Unit = "min" | "h";
const split = (min: number): [string, Unit] =>
  min % 60 === 0 ? [String(min / 60), "h"] : [String(min), "min"];

function TimeField({
  label,
  value,
  unit,
  onValue,
  onUnit,
  disabled,
}: {
  label: string;
  value: string;
  unit: Unit;
  onValue: (v: string) => void;
  onUnit: (u: Unit) => void;
  disabled: boolean;
}) {
  return (
    <label
      className="flex items-center gap-1.5 text-[13px]"
      style={{ color: INK.caption }}
    >
      {label}
      <input
        inputMode="decimal"
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onValue(e.target.value)}
        className="h-9 w-16 rounded-[10px] border px-2 text-right text-[13px] disabled:bg-transparent"
        style={{ borderColor: SURFACE.lineStrong, color: TEXT }}
      />
      <select
        aria-label={`${label} unit`}
        value={unit}
        disabled={disabled}
        onChange={(e) => onUnit(e.target.value as Unit)}
        className="h-9 rounded-[10px] border bg-white px-1.5 text-[13px]"
        style={{ borderColor: SURFACE.lineStrong, color: TEXT }}
      >
        <option value="min">min</option>
        <option value="h">hours</option>
      </select>
    </label>
  );
}

export function Deadlines({ add, staffName, role, nav }: Props) {
  const [, redraw] = useState(0);
  const can = canEditSettings(role);
  const start = () =>
    Object.fromEntries(
      PRIORITY_LIST.map((p) => [
        p,
        {
          respond: split(PRIORITIES[p].respondMin),
          resolve: split(PRIORITIES[p].resolveMin),
        },
      ]),
    ) as Record<
      WOPriority,
      { respond: [string, Unit]; resolve: [string, Unit] }
    >;
  const [form, setForm] = useState(start);
  // "1,5" and "1.5" both read as one and a half; an empty box is NaN, so it can't be saved.
  const toMin = ([v, u]: [string, Unit]) => {
    const t = v.trim().replace(",", ".");
    const n = t === "" ? NaN : Number(t);
    return Number.isFinite(n) ? Math.round(u === "h" ? n * 60 : n) : NaN;
  };
  const save = (p: WOPriority) => {
    const respond = toMin(form[p].respond),
      resolve = toMin(form[p].resolve);
    if (Number.isNaN(respond) || Number.isNaN(resolve)) {
      add({ type: "error", title: `${p}: enter a time to respond and a time to fix, as a number.` });
      return;
    }
    const why = setPriorityTargets({ name: staffName, role }, p, respond, resolve);
    add(
      why
        ? { type: "error", title: why }
        : {
            type: "success",
            title: `${p} · ${PRIORITIES[p].name}: respond in ${hours(respond)}, fix in ${hours(resolve)}`,
            body: "New jobs get these deadlines. Jobs already raised keep theirs.",
          },
    );
    // Only the saved row goes back to the stored times; edits in the other rows stay.
    if (!why) setForm((f) => ({ ...f, [p]: start()[p] }));
    redraw((n) => n + 1);
  };
  const set = (p: WOPriority, k: "respond" | "resolve", i: 0 | 1, v: string) =>
    setForm((f) => {
      const [value, unit] = f[p][k];
      if (i === 0) return { ...f, [p]: { ...f[p], [k]: [v, unit] } };
      // A new unit converts the number, so "15 min" becomes "0.25 hours", not 15 hours.
      const min = toMin([value, unit]);
      const next = Number.isNaN(min) ? value : String(+(v === "h" ? min / 60 : min).toFixed(2));
      return { ...f, [p]: { ...f[p], [k]: [next, v] } };
    });
  return (
    <div>
      <PageHead
        title="How fast Maintenance answers"
        sub="Each priority has a time to respond and a time to fix. New jobs get these deadlines; jobs already raised keep the ones they were given."
      />
      <ReadOnly role={role} />
      <div
        className="overflow-hidden rounded-2xl border bg-white"
        style={{ borderColor: LINE }}
      >
        {PRIORITY_LIST.map((p, i) => {
          const x = PRIORITIES[p],
            changed =
              toMin(form[p].respond) !== x.respondMin ||
              toMin(form[p].resolve) !== x.resolveMin;
          return (
            <div
              key={p}
              className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3.5"
              style={{ borderTop: i ? `1px solid ${SURFACE.subtle}` : undefined }}
            >
              <div className="w-full sm:w-44">
                <p
                  className="m-0 text-sm font-semibold"
                  style={{ color: TEXT }}
                >
                  {p} · {x.name}
                </p>
                <p className="m-0 mt-0.5 text-xs" style={{ color: INK.caption }}>
                  Told at {x.level}
                </p>
              </div>
              <TimeField
                label="Respond in"
                value={form[p].respond[0]}
                unit={form[p].respond[1]}
                disabled={!can}
                onValue={(v) => set(p, "respond", 0, v)}
                onUnit={(u) => set(p, "respond", 1, u)}
              />
              <TimeField
                label="Fix in"
                value={form[p].resolve[0]}
                unit={form[p].resolve[1]}
                disabled={!can}
                onValue={(v) => set(p, "resolve", 0, v)}
                onUnit={(u) => set(p, "resolve", 1, u)}
              />
              {can && (
                <MainButton
                  className="sm:ml-auto"
                  disabled={!changed}
                  onClick={() => save(p)}
                >
                  Save {p}
                </MainButton>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[13px]" style={{ color: INK.caption }}>
        Narrower rules, such as a faster fix for the generator house, are kept
        with Maintenance's setup.
        {nav && (
          <>
            {" "}
            <button
              className="font-semibold"
              style={{ color: NEXURA_DEEP }}
              onClick={() => nav("mx-setup", "Maintenance Setup")}
            >
              Open Maintenance setup
            </button>
          </>
        )}
      </p>
    </div>
  );
}

// ── Approvers
export function Approvers({ add, staffName, role }: Props) {
  const [, redraw] = useState(0);
  const [pick, setPick] = useState<Record<string, string>>({});
  const can = canEditSettings(role);
  const people = staffAll()
    .filter((s) => isEmployed(s.name))
    .map((s) => s.name)
    .sort();
  const save = (dept: string, roles: Role[], names: string[], ok: string) => {
    const why = setApprovers({ name: staffName, role }, dept, roles, names);
    add(why ? { type: "error", title: why } : { type: "success", title: ok });
    redraw((n) => n + 1);
  };
  return (
    <div>
      <PageHead
        title="Who approves each department"
        sub="Money decisions, such as discounts, refunds and purchases, wait for one of these people. Managers can always approve, and nobody approves their own request. Approvers that come with a post, such as Maintenance's head of department, follow whoever holds it."
      />
      <ReadOnly role={role} />
      <div
        className="overflow-hidden rounded-2xl border bg-white"
        style={{ borderColor: LINE }}
      >
        {/* Only the departments whose requests wait for approval; the others have nothing to approve. */}
        {departmentsOn()
          .filter((d) => APPROVAL_DEPARTMENTS.includes(d.name))
          .map((d, i) => {
          const roles = approverRoles(d.name).filter((x) => x !== "MGT"),
            named = approverNames(d.name),
            byPost = approversByPost(d.name);
          return (
            <div
              key={d.id}
              className="grid gap-3 px-5 py-3.5 lg:grid-cols-[180px_minmax(0,1fr)_minmax(0,1fr)] lg:items-start"
              style={{ borderTop: i ? `1px solid ${SURFACE.subtle}` : undefined }}
            >
              <p className="m-0 text-sm font-semibold" style={{ color: TEXT }}>
                {d.name}
              </p>
              <div>
                <p className="m-0 mb-1.5 text-xs" style={{ color: INK.caption }}>
                  Roles that approve
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className="rounded-full px-2.5 py-1 text-xs font-semibold"
                    style={{ backgroundColor: TONE.info.bg, color: NEXURA_DEEP }}
                  >
                    Managers
                  </span>
                  {roles.map((x) => (
                    <span
                      key={x}
                      className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
                      style={{ backgroundColor: NEXURA_DEEP, color: "white" }}
                    >
                      {ROLE_NAMES[x]}
                      {can && (
                        <button
                          aria-label={`${ROLE_NAMES[x]} no longer approves ${d.name}`}
                          onClick={() =>
                            save(
                              d.name,
                              roles.filter((y) => y !== x),
                              named,
                              `${ROLE_NAMES[x]} no longer approves ${d.name} requests`,
                            )
                          }
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                  {can && (
                    <select
                      aria-label={`Add a role that approves ${d.name}`}
                      value=""
                      onChange={(e) =>
                        e.target.value &&
                        save(
                          d.name,
                          [...roles, e.target.value as Role],
                          named,
                          `${ROLE_NAMES[e.target.value as Role]} now approves ${d.name} requests`,
                        )
                      }
                      className="h-7 rounded-full border bg-white px-2 text-xs"
                      style={{ borderColor: SURFACE.lineStrong, color: NEXURA_INK }}
                    >
                      <option value="">+ Role</option>
                      {EDITABLE_ROLES.filter((x) => !roles.includes(x)).map(
                        (x) => (
                          <option key={x} value={x}>
                            {ROLE_NAMES[x]}
                          </option>
                        ),
                      )}
                    </select>
                  )}
                </div>
              </div>
              <div>
                <p className="m-0 mb-1.5 text-xs" style={{ color: INK.caption }}>
                  People by name
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {byPost && (
                    <span
                      className="rounded-full px-2.5 py-1 text-xs"
                      style={{ backgroundColor: SURFACE.subtle, color: TEXT }}
                      title="Set by their post, so it follows whoever holds it"
                    >
                      {byPost.label}
                      {byPost.people.length ? `: ${byPost.people.join(", ")}` : ""}
                    </span>
                  )}
                  {!named.length && !byPost && (
                    <span className="text-xs" style={{ color: INK.caption }}>
                      None
                    </span>
                  )}
                  {named.map((n) => (
                    <span
                      key={n}
                      className="flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs"
                      style={{ borderColor: LINE, color: TEXT }}
                    >
                      {n}
                      {can && (
                        <button
                          aria-label={`${n} no longer approves ${d.name}`}
                          onClick={() =>
                            save(
                              d.name,
                              roles,
                              named.filter((x) => x !== n),
                              `${n} no longer approves ${d.name} requests`,
                            )
                          }
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                  {can && (
                    <>
                      <select
                        aria-label={`Person to add for ${d.name}`}
                        value={pick[d.name] ?? ""}
                        onChange={(e) =>
                          setPick({ ...pick, [d.name]: e.target.value })
                        }
                        className="h-7 rounded-full border bg-white px-2 text-xs"
                        style={{ borderColor: SURFACE.lineStrong, color: NEXURA_INK }}
                      >
                        <option value="">+ Person</option>
                        {people
                          .filter((p) => !named.includes(p) && !byPost?.people.includes(p))
                          .map((p) => (
                            <option key={p}>{p}</option>
                          ))}
                      </select>
                      {pick[d.name] && (
                        <PlainButton
                          className="h-7"
                          onClick={() => {
                            save(
                              d.name,
                              roles,
                              [...named, pick[d.name]],
                              `${pick[d.name]} now approves ${d.name} requests`,
                            );
                            setPick({ ...pick, [d.name]: "" });
                          }}
                        >
                          Add {pick[d.name]}
                        </PlainButton>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Hotel details (Hotel Configuration)
// Only details the app uses: the name and city show in the sidebar and on registration cards, the times on arrivals,
// stays and check-out. Rooms come from first-run setup and Room Types, so they are listed here, not edited.
const DETAIL_FIELDS: { key: keyof HotelDetails; label: string; hint?: string; type?: string }[] = [
  { key: "name", label: "Hotel name", hint: "Shown in the sidebar and on every printout" },
  { key: "legalName", label: "Legal name" },
  { key: "tin", label: "Tax number (TIN)" },
  { key: "address", label: "Address" },
  { key: "city", label: "City" },
  { key: "phone", label: "Phone", type: "tel" },
  { key: "email", label: "Email", type: "email" },
  { key: "bankName", label: "Bank", hint: "Printed on bills with a balance, so guests and companies can pay by transfer" },
  { key: "bankAccountName", label: "Bank account name" },
  { key: "bankAccountNo", label: "Bank account number" },
];

export function HotelConfiguration({ add, staffName, role, nav }: Props) {
  const can = canEditSettings(role);
  const [form, setForm] = useState<HotelDetails>(hotelDetails);
  const [quietFrom, quietTo] = form.quietHours.split("–");
  const saved = hotelDetails();
  const changed = (Object.keys(saved) as (keyof HotelDetails)[]).filter((k) => saved[k] !== form[k].trim());
  const set = (k: keyof HotelDetails, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const save = () => {
    const why = setHotelDetails({ name: staffName, role }, form);
    add(why ? { type: "error", title: why } : { type: "success", title: "Hotel details saved", body: `${changed.length} ${changed.length === 1 ? "change" : "changes"}, logged under Settings.` });
    if (!why) setForm(hotelDetails());
  };
  const floors = [...new Set(ROOMS.map((r) => r.floor))].sort((a, b) => a - b);
  const input = "h-10 w-full rounded-[10px] border bg-white px-3 text-sm disabled:bg-slate-50";
  const inputStyle = { borderColor: SURFACE.lineStrong, color: TEXT };
  return (
    <div>
      <PageHead
        title="Hotel details"
        sub="The hotel's name, contacts and the times of its day. First-run setup filled these in; a change shows on the next screen and is logged."
        actions={can && (
          <>
            {changed.length > 0 && <PlainButton onClick={() => setForm(hotelDetails())}>Undo changes</PlainButton>}
            <MainButton disabled={!changed.length} onClick={save}>
              {changed.length ? `Save ${changed.length} ${changed.length === 1 ? "change" : "changes"}` : "Saved"}
            </MainButton>
          </>
        )}
      />
      <ReadOnly role={role} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
        <Panel title="The property">
          <div className="grid gap-3 sm:grid-cols-2">
            {DETAIL_FIELDS.map((f) => (
              <label key={f.key} className={`flex flex-col gap-1 text-[13px] ${f.key === "address" ? "sm:col-span-2" : ""}`} style={{ color: INK.caption }}>
                <span className="font-semibold" style={{ color: TEXT }}>{f.label}{saved[f.key] !== form[f.key].trim() && <span className="ml-1.5 text-xs font-normal" style={{ color: TONE.warning.ink }}>changed</span>}</span>
                <input type={f.type ?? "text"} value={form[f.key]} disabled={!can} onChange={(e) => set(f.key, e.target.value)} className={input} style={inputStyle} />
                {f.hint && <span className="text-xs">{f.hint}</span>}
              </label>
            ))}
          </div>
        </Panel>
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="The day's times">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[13px]" style={{ color: INK.caption }}>
                <span className="font-semibold" style={{ color: TEXT }}>Check-in from</span>
                <input type="time" value={form.checkInTime} disabled={!can} onChange={(e) => set("checkInTime", e.target.value)} className={input} style={inputStyle} />
                <span className="text-xs">Shown on the arrivals list</span>
              </label>
              <label className="flex flex-col gap-1 text-[13px]" style={{ color: INK.caption }}>
                <span className="font-semibold" style={{ color: TEXT }}>Check-out by</span>
                <input type="time" value={form.checkOutTime} disabled={!can} onChange={(e) => set("checkOutTime", e.target.value)} className={input} style={inputStyle} />
                <span className="text-xs">Shown on stays and extensions</span>
              </label>
              <fieldset className="m-0 flex flex-col gap-1 border-0 p-0 text-[13px] sm:col-span-2" style={{ color: INK.caption }}>
                <legend className="mb-1 p-0 font-semibold" style={{ color: TEXT }}>Quiet hours</legend>
                <div className="flex items-center gap-2">
                  <input type="time" aria-label="Quiet hours from" value={quietFrom ?? ""} disabled={!can} onChange={(e) => set("quietHours", `${e.target.value}–${quietTo ?? ""}`)} className={input} style={inputStyle} />
                  <span>to</span>
                  <input type="time" aria-label="Quiet hours to" value={quietTo ?? ""} disabled={!can} onChange={(e) => set("quietHours", `${quietFrom ?? ""}–${e.target.value}`)} className={input} style={inputStyle} />
                </div>
                <span className="text-xs">Printed on the guest's registration card</span>
              </fieldset>
            </div>
          </Panel>
          <Panel title="Rooms by floor" actions={nav && <PlainButton onClick={() => nav("room-types", "Room Types")}>Open room types</PlainButton>}>
            <p className="m-0 mb-2 text-xs" style={{ color: INK.caption }}>{ROOMS.length} rooms, from first-run setup. Room types and prices are changed on Room Types.</p>
            <ul className="m-0 list-none p-0">
              {floors.map((fl) => {
                const rooms = ROOMS.filter((r) => r.floor === fl);
                const types = [...new Set(rooms.map((r) => r.type))];
                return (
                  <li key={fl} className="flex flex-wrap items-baseline justify-between gap-x-3 border-t py-2 text-[13px] first:border-t-0" style={{ borderColor: SURFACE.subtle }}>
                    <b style={{ color: TEXT }}>{fl === 0 ? "Ground floor" : `Floor ${fl}`}</b>
                    <span style={{ color: INK.caption }}>{rooms.length} {rooms.length === 1 ? "room" : "rooms"}, {rooms[0].id}–{rooms[rooms.length - 1].id} · {types.join(", ")}</span>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}

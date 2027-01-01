// One shift handover for every department that runs shifts (guide v2.1, 5.2). The system fills in what it already
// knows (the open items, read from live records), the outgoing person counts the cash, float or keys and writes only
// what the system cannot know, and the incoming person acknowledges it. Nobody acknowledges their own handover.
// Maintenance keeps its own handover (mock/handover.ts), which also carries plant and permits.
import { stateOf } from "./attendance";
import { keep } from "../saved";
import { guestRequests, isOpenRequest, requestDue, requestRoom, type RequestDept } from "./guestRequests";
import type { Screen } from "../constants";
import { approvalsOf, type ApprovalKind } from "./approvals";
import { dayNo } from "./day";
import { openAlarms, locks } from "./doors";
import { trips } from "./fleet";
import { ARRIVALS, depositDue, allPayments, departures } from "./frontOffice";
import { hkRooms } from "./housekeeping";
import { fmtWhen, now } from "./maintenance";
import { notify } from "./notify";
import { requisitions } from "./requisitions";
import { closedOrders, openOrders, orderTotals, where } from "./restaurant";
import { atWork, staffRecord } from "./staff";
import { staffKeys, type StaffKey } from "./staffKeys";
import { carsInside, freeCards, insideList, pastVisiting } from "./gate";
import { canStandAt, postOpens } from "./posts";
import { recordInLog } from "./securityLog";
import { isOut, vehicles, vehicleState } from "./vehicles";
import { shiftRunningAt, teamOf, type ShiftName, type TeamDept } from "./teams";
import { onShift, teamPeople, today } from "./teamRoster";

/** Something the next shift inherits. `alert` items are ones that must not be missed (a key not back, an alarm). */
export type OpenItem = {
  id: string;
  text: string;
  /** The quiet second line: when, or how much. */
  note?: string;
  alert?: boolean;
  screen?: Screen;
  label?: string;
  /** The staff key behind the item, when it is one held by this team's own people (H11). */
  key?: StaffKey;
};
/** The count a department makes at every change: cash at a desk or till, keys or vehicles in the box. */
export type CountRule = {
  label: string;
  money: boolean;
  expected: () => number;
  how: string;
};
export type Count = {
  label: string;
  money: boolean;
  expected: number;
  counted: number;
  note?: string;
  /** How many of each note were in the drawer, when cash was counted note by note. */
  notes?: [value: number, count: number][];
};
export type TeamHandover = {
  id: string;
  dept: TeamDept;
  /** Set when one post hands over by itself: the main gate, with its cards. */
  place?: HandoverPlace;
  cardsOut?: number;
  at: Date;
  from: string;
  to: string;
  shift: ShiftName;
  items: OpenItem[];
  count?: Count;
  notes: string;
  status: "Waiting" | "Acknowledged";
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
};
type By = { name: string; role: string };

export const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const ALL_KINDS: ApprovalKind[] = [
  "Rate override",
  "Discount",
  "Purchase",
  "Void",
  "Comp",
  "Refund",
  "Write-off",
  "Remote unlock",
  "Room entry",
];
const waitingApprovals = (dept: string) =>
  approvalsOf(ALL_KINDS).filter(
    (a) => a.status === "Waiting" && a.dept === dept,
  );
const cashToday = (from: "desk" | "till") =>
  from === "desk"
    ? allPayments()
        .filter((p) => p.day === dayNo() && p.method === "Cash")
        .reduce((n, p) => n + p.amount, 0)
    : closedOrders()
        .filter(
          (o) =>
            o.day === dayNo() && o.status === "Paid" && o.method === "Cash",
        )
        .reduce((n, o) => n + (o.amount ?? 0), 0);
const time = (d?: Date) =>
  d
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : "";

/** What guests asked this team for and nobody has finished. */
const askedOf = (dept: RequestDept): OpenItem[] =>
  guestRequests()
    .filter((r) => r.dept === dept && isOpenRequest(r))
    .map((r) => ({
      id: r.id,
      text: `Room ${requestRoom(r)}, ${r.guest}: ${r.kind === "Something else" && r.note ? r.note : `${r.kind.toLowerCase()}${r.note ? ` (${r.note})` : ""}`}`,
      note: `Wanted by ${fmtWhen(requestDue(r))}`,
      screen: "guest-requests" as Screen,
      label: "Guest Requests",
    }));

/** Cars Security must not forget: held at the gate, or a visitor's car after visiting time. */
const carsToWatch = (): OpenItem[] =>
  insideList()
    .filter((v) => v.held || pastVisiting(v))
    .map((v) => ({
      id: `car-${v.id}`,
      alert: true,
      text: v.held
        ? `Car held at the gate: ${v.plate}, ${v.held.why.toLowerCase()}`
        : `Visitor's car still inside: ${v.plate}, card ${v.card}`,
      screen: "vehicle-log" as Screen,
      label: "Vehicle Log",
    }));

/** What each department carries over, and what it counts. Read fresh every time, so it is never out of date. */
export const RULES: Record<
  TeamDept,
  { items: () => OpenItem[]; count?: CountRule }
> = {
  "front-office": {
    items: () => [
      ...askedOf("Front Desk"),
      ...departures()
        .filter((d) => d.balance > 0)
        .map((d) => ({
          id: `dep-${d.id}`,
          text: `Room ${d.room}, ${d.guest} leaves today`,
          note: `${naira(d.balance)} still to collect`,
          screen: "departures" as Screen,
          label: "Departures",
        })),
      ...ARRIVALS.filter((a) => depositDue(a) > 0).map((a) => ({
        id: `arr-${a.id}`,
        text: `${a.guest} is due ${a.eta ? `at ${a.eta}` : "today"}`,
        note: `Deposit of ${naira(depositDue(a))} not collected`,
        screen: "arrivals" as Screen,
        label: "Arrivals",
      })),
      ...waitingApprovals("Front Office").map((a) => ({
        id: a.id,
        text: `${a.kind} for ${a.title} waiting for approval`,
        screen: "folio" as Screen,
        label: "Folios",
      })),
    ],
    count: {
      label: "Cash at the desk",
      money: true,
      expected: () => cashToday("desk"),
      how: "Cash taken at the desk today, from the folios.",
    },
  },
  housekeeping: {
    items: () => [
      ...askedOf("Housekeeping"),
      ...hkRooms().flatMap((r) => [
        ...(r.dnd
          ? [
              {
                id: `dnd-${r.id}`,
                text: `Room ${r.id} is on Do not disturb, not serviced yet`,
                screen: "dnd-log" as Screen,
                label: "Do Not Disturb Log",
              },
            ]
          : []),
        ...(r.hkSt === "Clean"
          ? [
              {
                id: `insp-${r.id}`,
                text: `Room ${r.id} is clean and awaiting inspection`,
                screen: "hk-inspection" as Screen,
                label: "Inspection Log",
              },
            ]
          : []),
        ...(r.hkSt === "In Progress"
          ? [
              {
                id: `prog-${r.id}`,
                text: `Room ${r.id} is still being cleaned${r.attendant ? ` by ${r.attendant}` : ""}`,
                screen: "hk-board" as Screen,
                label: "Housekeeping Board",
              },
            ]
          : []),
      ]),
    ],
  },
  "restaurant-pos": {
    items: () =>
      openOrders().map((o) => ({
        id: o.id,
        text: `Bill open on ${where(o)}: ${naira(orderTotals(o.id).total)}`,
        screen: "pos-terminal" as Screen,
        label: "POS Terminal",
      })),
    count: {
      label: "Cash in the till",
      money: true,
      expected: () => cashToday("till"),
      how: "Cash bills paid at the till today.",
    },
  },
  "access-security": {
    items: () => [
      ...carsToWatch(),
      ...staffKeys()
        .filter((k) => k.status === "Out")
        .map((k) => ({
          id: k.id,
          alert: k.flagged || k.kind === "Master",
          text: `${k.flagged ? "Unreturned" : "Out:"} ${k.kind.toLowerCase()} key ${k.id} with ${k.holder}${k.dueBack ? `, due back ${time(k.dueBack)}` : ""}`,
          screen: "staff-keys" as Screen,
          label: "Staff Keys",
        })),
      ...openAlarms().map((e) => ({
        id: e.id,
        alert: true,
        text: `Door alarm not cleared: room ${e.room}, ${e.kind.toLowerCase()} at ${time(e.at)}`,
        screen: "room-access" as Screen,
        label: "Locks & Doors",
      })),
      ...locks()
        .filter((l) => !l.online)
        .map((l) => ({
          id: `lock-${l.room}`,
          alert: true,
          text: `Room ${l.room}'s lock is offline`,
          screen: "room-access" as Screen,
          label: "Locks & Doors",
        })),
    ],
    count: {
      label: "Staff keys in the cabinet",
      money: false,
      expected: () => staffKeys().filter((k) => k.status === "In").length,
      how: "Keys not signed out to anyone.",
    },
  },
  inventory: {
    items: () =>
      requisitions({ status: "Waiting" }).map((r) => ({
        id: r.id,
        text: `${r.askedBy} is waiting for ${r.store}: ${r.lines.length} item${r.lines.length === 1 ? "" : "s"}`,
        screen: "store-requests" as Screen,
        label: "Requests",
      })),
  },
  finance: {
    items: () =>
      waitingApprovals("Finance").map((a) => ({
        id: a.id,
        text: `${a.kind} for ${a.title} (${a.detail}) waiting for approval`,
        screen: "refund-processing" as Screen,
        label: "Refunds and write-offs",
      })),
    count: {
      label: "Float",
      money: true,
      expected: () => cashToday("desk") + cashToday("till"),
      how: "Cash taken today at the desk and the till.",
    },
  },
  fleet: {
    items: () =>
      trips()
        .filter(isOut)
        .map((t) => ({
          id: t.id,
          text: `${t.id} out: ${t.pickup} to ${t.dropoff}${t.driver ? ` with ${t.driver}` : ""}`,
          screen: "dispatch-board" as Screen,
          label: "Dispatch",
        })),
    count: {
      label: "Vehicle keys in the box",
      money: false,
      expected: () =>
        vehicles().filter((v) => vehicleState(v.id) === "Available").length,
      how: "Vehicles not out, booked or in the workshop.",
    },
  },
};

/** H11: a staff key out with one of this team's people. Security already lists every key; each other team sees its own,
 *  so the outgoing supervisor chases it before the shift goes home. A key past its shift's end must not be missed. */
const keysWithTeam = (dept: TeamDept): OpenItem[] =>
  dept === "access-security"
    ? []
    : staffKeys()
        .filter((k) => k.status !== "In" && k.holder && staffRecord(k.holder)?.dept === teamOf(dept).hrDept)
        .map((k) => ({
          id: `key-${k.id}`,
          alert: k.flagged || k.status === "Stopped",
          text: `${k.flagged || k.status === "Stopped" ? "Unreturned" : "Out:"} ${k.kind.toLowerCase()} key ${k.id} with ${k.holder}`,
          note: `${k.dueBack ? `Due back ${time(k.dueBack)}. ` : ""}Return it to Security.`,
          key: k,
        }));
/** The main gate hands over by itself: its cars and its cards, and nothing about a guest or a key. */
export type HandoverPlace = "Main gate";
const GATE_RULE: (typeof RULES)[TeamDept] = {
  items: () => carsToWatch(),
  count: { label: "Gate cards in the box", money: false, expected: () => freeCards().length, how: "Every card that no driver has." },
};
const ruleOf = (dept: TeamDept, place?: HandoverPlace) => (place ? GATE_RULE : RULES[dept]);
export const openItems = (dept: TeamDept, place?: HandoverPlace) => place ? ruleOf(dept, place).items() : [...keysWithTeam(dept), ...RULES[dept].items()];
export const countRule = (dept: TeamDept, place?: HandoverPlace) => ruleOf(dept, place).count;

const LIST: TeamHandover[] = [];
let seq = 0,
  seeded = false;
/** The handovers, with the demo's morning filled in on first read (it reads live records, so not at load time). */
const list = () => {
  if (!seeded) {
    seeded = true;
    seedDemo();
  }
  return LIST;
};
export const teamHandovers = (dept: TeamDept) =>
  list().filter((h) => h.dept === dept);
export const teamHandover = (id: string) => list().find((h) => h.id === id);
/** A handover waiting for this person to acknowledge it. */
export const waitingFor = (dept: TeamDept, name: string, place?: HandoverPlace) =>
  list().find(
    (h) => h.dept === dept && h.to === name && h.status === "Waiting" && (!place || h.place === place),
  );

const inTeam = (dept: TeamDept, name: string) =>
  teamPeople(dept).some((p) => p.name === name);
const SHIFT_ORDER: ShiftName[] = ["Morning", "Afternoon", "Night"];
/** The shift a handover closes: the one running at that time. */
export const shiftAt = shiftRunningAt;
/** The gate goes to people who work the gate; Security's whole handover, which names keys and rooms, to people who may see them. */
const mayTake = (dept: TeamDept, name: string, place?: HandoverPlace) =>
  place ? canStandAt(name, place) : dept !== "access-security" || postOpens(name, "SEC", "sec-handover");
/** On the staff list and not marked absent today. */
const canCome = (name: string) => atWork(name) && stateOf(name) !== "Absent";
/** Who can take over: someone else in the department who is at work, those rostered on the next shift first. */
export const takersFor = (dept: TeamDept, from: string, place?: HandoverPlace) => {
  const next = SHIFT_ORDER[(SHIFT_ORDER.indexOf(shiftAt(now())) + 1) % 3],
    on = onShift(dept, today(), next);
  return teamPeople(dept)
    .filter((p) => p.name !== from && canCome(p.name) && mayTake(dept, p.name, place))
    .map((p) => p.name)
    .sort((a, b) => Number(on.includes(b)) - Number(on.includes(a)));
};

/** The outgoing person submits. Returns the handover, or why not. */
export const submitTeamHandover = (
  by: By,
  dept: TeamDept,
  f: { to: string; notes: string; counted?: number; countNote?: string; cash?: [number, number][]; place?: HandoverPlace },
): TeamHandover | string => {
  const team = teamOf(dept),
    rule = countRule(dept, f.place);
  if (!inTeam(dept, by.name))
    return `Only people in ${team.name} hand over its shift.`;
  if (!f.to) return "Choose who is taking over.";
  if (f.to === by.name)
    return "You cannot hand over to yourself. Choose who is taking over.";
  if (!inTeam(dept, f.to)) return `${f.to} is not in ${team.name}.`;
  if (f.place && ![by.name, f.to].every((n) => canStandAt(n, f.place!)))
    return "Only people who work the gate hand it over.";
  if (!mayTake(dept, f.to, f.place))
    return `${f.to}'s post does not open this handover.`;
  if (!canCome(f.to))
    return `${f.to} is not at work today. Choose someone who is.`;
  if (
    list().some(
      (h) => h.dept === dept && h.from === by.name && h.status === "Waiting",
    )
  )
    return "Your last handover has not been acknowledged yet.";
  let count: Count | undefined;
  if (rule) {
    if (f.counted == null || !Number.isInteger(f.counted) || f.counted < 0)
      return `Count the ${rule.label.toLowerCase()} and enter the total.`;
    const expected = rule.expected(),
      off = f.counted - expected;
    if (off !== 0 && (f.countNote ?? "").trim().length < 5)
      return `Your count is ${rule.money ? naira(Math.abs(off)) : Math.abs(off)} ${off < 0 ? "short" : "over"}. Say why.`;
    count = {
      label: rule.label,
      money: rule.money,
      expected,
      counted: f.counted,
      note: off !== 0 ? f.countNote!.trim() : undefined,
      notes: f.cash?.filter(([, n]) => n > 0),
    };
  }
  if (!f.place && f.notes.trim().length < 5)
    return "Write what the next shift must know before submitting.";
  const at = now();
  const h: TeamHandover = {
    id: `HV-${String(++seq).padStart(4, "0")}`,
    dept,
    at,
    from: by.name,
    to: f.to,
    shift: shiftAt(at),
    ...(f.place ? { place: f.place, cardsOut: carsInside().length } : {}),
    items: openItems(dept, f.place),
    count,
    notes: f.notes.trim(),
    status: "Waiting",
  };
  LIST.unshift(h);
  // Cards that do not add up are the supervisor's business too.
  const off = f.place && count ? count.counted - count.expected : 0;
  if (off)
    notify("gate.cardsWrong", {
      title: `The gate is ${Math.abs(off)} card${Math.abs(off) === 1 ? "" : "s"} ${off < 0 ? "short" : "over"}`,
      by: by.name,
      body: `${by.name}: ${count!.note}`,
      link: { screen: team.handover, label: "Shift Handover" },
    });
  notify("handover.submitted", {
    title: `${f.place ?? "Shift"} handover from ${by.name} waiting for you`,
    by: by.name,
    people: [f.to],
    body: `${team.name}: ${h.items.length} open item${h.items.length === 1 ? "" : "s"} carried over. Read it and acknowledge it.`,
    link: { screen: team.handover, label: "Shift Handover" },
  });
  return h;
};

/** The incoming person acknowledges. Only they can, only once, and never the person who wrote it. */
export const acknowledgeTeamHandover = (id: string, by: By): string | null => {
  const h = teamHandover(id);
  if (!h) return "That handover does not exist.";
  if (h.status === "Acknowledged")
    return "This handover is already acknowledged.";
  if (h.from === by.name)
    return "You wrote this handover, so the incoming shift has to acknowledge it.";
  if (h.to !== by.name)
    return `This handover is for ${h.to}. Only they can acknowledge it.`;
  Object.assign(h, {
    status: "Acknowledged",
    acknowledgedBy: by.name,
    acknowledgedAt: now(),
  });
  if (h.place && h.count)
    recordInLog(h.place, by.name, `${by.name} took over from ${h.from}. ${h.count.counted} cards in the box, ${h.cardsOut ?? 0} with drivers.`);
  notify("handover.acknowledged", {
    title: `${by.name} acknowledged your handover`,
    by: by.name,
    people: [h.from],
    body: `${teamOf(h.dept).name}, ${h.shift.toLowerCase()} shift.`,
    link: { screen: teamOf(h.dept).handover, label: "Shift Handover" },
  });
  return null;
};

// The demo's morning: the night shift handed over at 07:00. Front Office's and Security's are still waiting for the
// person on the morning shift; the Restaurant's was read.
const seed = (
  dept: TeamDept,
  from: string,
  to: string,
  notes: string,
  acknowledged: boolean,
) => {
  if (!staffRecord(from) || !staffRecord(to)) return;
  const at = now();
  at.setHours(7, 0, 0, 0);
  const rule = countRule(dept),
    expected = rule?.expected() ?? 0;
  LIST.push({
    id: `HV-${String(++seq).padStart(4, "0")}`,
    dept,
    at,
    from,
    to,
    shift: "Night",
    items: openItems(dept),
    notes,
    count: rule
      ? { label: rule.label, money: rule.money, expected, counted: expected }
      : undefined,
    status: acknowledged ? "Acknowledged" : "Waiting",
    ...(acknowledged
      ? {
          acknowledgedBy: to,
          acknowledgedAt: new Date(at.getTime() + 12 * 60000),
        }
      : {}),
  });
};
const seedDemo = () => {
  seed(
    "front-office",
    "Zainab Lawal",
    "Chioma Nwosu",
    "Night audit ran clean. Room 204 asked for a 06:30 taxi; Fleet has it. Two walk-ins turned away after 02:00, hotel full.",
    false,
  );
  seed(
    "access-security",
    "Samuel Okafor",
    "Ibrahim Danladi",
    "Quiet night. Did the 02:00 and 04:00 rounds, back gate padlocked. Car park light by the generator house is out; reported to Maintenance.",
    false,
  );
  seed(
    "restaurant-pos",
    "Biodun Adeyemi",
    "Grace Ojo",
    "Kitchen closed 23:10. Ran out of zobo, ask the store for more before lunch.",
    true,
  );
};

keep("teamHandover", { LIST, get seq() { return seq; }, set seq(v) { seq = v; } });

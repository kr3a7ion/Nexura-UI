// Department Setup (guide v2.1, 5.3): a department's own rules. IT and hotel managers change them, under Setup; the
// department's manager reads them and asks. One screen for all seven departments; this table says what each one has.
// A setting either changes a value the app already uses (shift cover on the Roster, check-in time, the kitchen's red
// edge, the 12-point checklist) or is kept here for the screens that will use it, which the hint says.
// Maintenance keeps its own setup (mock/setup.ts, SetupScreens.tsx).
import { keep } from "../saved";
import type { Screen } from "../constants";
import { PROPERTY_PROFILE } from "../constants";
import { airportLineProblem, airportLines, extraLineProblem, extraLines, setAirportLines, setExtraLines } from "./extras";
import { lostCardFee, setLostCardFee } from "./access";
import { CHECKLIST } from "./housekeeping";
import {
  kitchenLateMinutes,
  setKitchenLateMinutes,
} from "./restaurant-posHome";
import { bookingPolicy, setBookingPolicy, type BookingPolicy } from "./bookingPolicy";
import { laundryLineProblem, laundryLines, setLaundryLines } from "./guestRequests";
import { canChangeSetup, logSettings, SETUP_REFUSED, type By } from "./settingsLog";
import { staffRecord } from "./staff";
import { SHIFTS, shiftHours, teamOf, type TeamDept } from "./teams";

export type Value = number | string | boolean | string[];
export type Setting = {
  key: string;
  label: string;
  hint?: string;
  kind: "number" | "time" | "toggle" | "list" | "link";
  unit?: string;
  min?: number;
  max?: number;
  /** For a list: exactly this many lines (the 12-point checklist), or any number from 1. */
  lines?: number;
  /** For a list: why a line can't be kept, or null. */
  lineProblem?: (line: string) => string | null;
  /** For a list of prices: a name and a price a row, each charged once or, where `nightly`, by the night. */
  prices?: { name: string; price: string; nightly?: boolean };
  /** For a list: it may be empty. */
  optional?: boolean;
  /** For a link: the screen where this is set already. */
  screen?: Screen;
  linkLabel?: string;
  get?: () => Value;
  set?: (v: Value) => void;
};
export type Section = { title: string; sub?: string; settings: Setting[] };

// The booking terms live in mock/bookingPolicy.ts, where check-in and cancellation read them.
const policy = (key: keyof BookingPolicy): Pick<Setting, "get" | "set"> => ({
  get: () => bookingPolicy()[key],
  set: (v) => setBookingPolicy({ [key]: v }),
});

// Settings with nowhere else to live yet, by "dept.key".
const KEPT = new Map<string, Value>();
const kept = (
  dept: TeamDept,
  key: string,
  first: Value,
): Pick<Setting, "get" | "set"> => ({
  get: () => KEPT.get(`${dept}.${key}`) ?? first,
  set: (v) => {
    KEPT.set(`${dept}.${key}`, v);
  },
});
const num = (
  key: string,
  label: string,
  unit: string,
  min: number,
  max: number,
  hint?: string,
) => ({ key, label, unit, min, max, hint, kind: "number" as const });

/** The fewest people per shift, for the Roster's amber warning. Every department has it. */
const coverSection = (dept: TeamDept): Section => ({
  title: "Shift cover",
  sub: "The fewest people each shift needs. The Roster shows a shift in amber when it has fewer. 0 means the shift does not run.",
  settings: SHIFTS.map((s) => ({
    ...num(`cover.${s.name}`, `${s.name} ${shiftHours(s)}`, "people", 0, 20),
    get: () => teamOf(dept).cover[s.name],
    set: (v: Value) => {
      teamOf(dept).cover[s.name] = v as number;
    },
  })),
});

const SECTIONS: Record<TeamDept, () => Section[]> = {
  "front-office": () => [
    {
      title: "Check-in and check-out",
      settings: [
        {
          key: "checkIn",
          label: "Check-in from",
          kind: "time",
          hint: "Shown on Arrivals and on the guest's booking.",
          get: () => PROPERTY_PROFILE.checkInTime,
          set: (v) => {
            PROPERTY_PROFILE.checkInTime = v as string;
          },
        },
        {
          key: "checkOut",
          label: "Check-out by",
          kind: "time",
          hint: "Guest keys stop at this time on the departure day.",
          get: () => PROPERTY_PROFILE.checkOutTime,
          set: (v) => {
            PROPERTY_PROFILE.checkOutTime = v as string;
          },
        },
      ],
    },
    {
      title: "Deposits",
      settings: [
        {
          ...num(
            "deposit.nights",
            "Deposit at check-in",
            "nights",
            0,
            7,
            "Nights paid up front before keys are issued.",
          ),
          ...policy("depositNights"),
        },
        {
          key: "deposit.walkIn",
          label: "Walk-ins pay the whole stay up front",
          kind: "toggle",
          ...policy("walkInFull"),
        },
      ],
    },
    {
      title: "Room keys",
      settings: [
        {
          ...num("card.fee", "Lost card fee", "₦", 0, 100000, "Before VAT. The desk is asked to add it when it replaces a lost card. 0 means no fee."),
          get: lostCardFee,
          set: (v) => setLostCardFee(v as number),
        },
      ],
    },
    {
      title: "Extras sold with a booking",
      sub: "What the desk offers in New Reservation, before VAT.",
      settings: [
        {
          key: "extras",
          label: "Extras and prices",
          kind: "list",
          optional: true,
          prices: { name: "Extra", price: "Price (₦)", nightly: true },
          hint: "A price of 0 means free.",
          lineProblem: extraLineProblem,
          get: extraLines,
          set: (v) => setExtraLines(v as string[]),
        },
      ],
    },
    {
      title: "Airport pickup",
      sub: "The airports your drivers go to. The fare goes on the guest's bill when the trip is done.",
      settings: [
        {
          key: "airports",
          label: "Airports and fares",
          kind: "list",
          optional: true,
          prices: { name: "Airport", price: "Fare (₦)" },
          lineProblem: airportLineProblem,
          get: airportLines,
          set: (v) => setAirportLines(v as string[]),
        },
      ],
    },
    {
      title: "Leaving early",
      settings: [
        {
          ...num("early.pct", "Fee for leaving early", "% of one night", 0, 100, "The unused nights come off the bill and this is added. 0 means no fee."),
          ...policy("earlyPct"),
        },
      ],
    },
    {
      title: "Cancellation policy",
      settings: [
        {
          ...num(
            "cancel.freeHours",
            "Free cancellation until",
            "hours before arrival",
            0,
            168,
          ),
          ...policy("freeHours"),
        },
        {
          ...num(
            "cancel.feePct",
            "Fee after that",
            "% of the first night",
            0,
            100,
          ),
          ...policy("feePct"),
        },
        {
          ...num(
            "cancel.noShowPct",
            "No-show fee",
            "% of the first night",
            0,
            100,
          ),
          ...policy("noShowPct"),
        },
      ],
    },
    coverSection("front-office"),
  ],
  housekeeping: () => [
    {
      title: "12-point inspection checklist",
      sub: "What the inspector ticks on every room. A room passes with 10 of 12.",
      settings: [
        {
          key: "checklist",
          label: "Checklist items",
          kind: "list",
          lines: 12,
          hint: "Reword an item here; the Inspection Log uses the new wording.",
          get: () => [...CHECKLIST],
          set: (v) => {
            (v as string[]).forEach((t, i) => {
              CHECKLIST[i] = t;
            });
          },
        },
      ],
    },
    {
      title: "Laundry prices",
      sub: "What a guest pays for each piece, before VAT. It goes on their bill when the laundry is done.",
      settings: [
        {
          key: "laundry",
          label: "Price list",
          kind: "list",
          optional: true,
          prices: { name: "Piece", price: "Price (₦)" },
          lineProblem: laundryLineProblem,
          get: laundryLines,
          set: (v) => setLaundryLines(v as string[]),
        },
      ],
    },
    {
      title: "Cleaning targets",
      settings: [
        {
          ...num("sla.departure", "Departure room", "minutes", 10, 180),
          ...kept("housekeeping", "sla.departure", 45),
        },
        {
          ...num("sla.stayover", "Stay-over room", "minutes", 5, 120),
          ...kept("housekeeping", "sla.stayover", 25),
        },
        {
          ...num(
            "sla.inspect",
            "Inspect a clean room within",
            "minutes",
            5,
            120,
          ),
          ...kept("housekeeping", "sla.inspect", 20),
        },
      ],
    },
    coverSection("housekeeping"),
  ],
  "restaurant-pos": () => [
    {
      title: "Kitchen",
      settings: [
        {
          ...num(
            "kitchen.late",
            "Red edge on a ticket after",
            "minutes",
            5,
            90,
            "On the Kitchen Display and the restaurant home.",
          ),
          get: kitchenLateMinutes,
          set: (v) => setKitchenLateMinutes(v as number),
        },
      ],
    },
    {
      title: "Tax and service charge",
      settings: [
        {
          key: "vat.on",
          label: "Add 7.5% VAT to bills",
          kind: "toggle",
          ...kept("restaurant-pos", "vat.on", true),
        },
        {
          key: "service.on",
          label: "Add a service charge",
          kind: "toggle",
          ...kept("restaurant-pos", "service.on", false),
        },
        {
          ...num("service.pct", "Service charge", "%", 0, 20),
          ...kept("restaurant-pos", "service.pct", 10),
        },
      ],
    },
    {
      title: "Floor plan",
      settings: [
        {
          key: "floor",
          label: "Tables and seats",
          kind: "link",
          screen: "pos-terminal",
          linkLabel: "Open the floor plan",
          hint: "The floor plan editor comes with the restaurant's inner screens.",
        },
      ],
    },
    coverSection("restaurant-pos"),
  ],
  "access-security": () => [
    {
      title: "Locks",
      settings: [
        {
          ...num("relock", "Door relocks after", "seconds", 3, 30),
          ...kept("access-security", "relock", 5),
        },
        {
          key: "locks",
          label:
            "Cards per stay, passcode length, held-open limit, low battery",
          kind: "link",
          screen: "door-lock-settings",
          linkLabel: "Door Lock Settings",
        },
      ],
    },
    {
      title: "Gate and posts",
      settings: [
        {
          key: "posts",
          label: "Gate cards, the lost card fee, and what each post opens",
          kind: "link",
          screen: "security-posts",
          linkLabel: "Security posts",
        },
      ],
    },
    {
      title: "Alarms",
      settings: [
        {
          key: "escalation",
          label: "Who is called, in order",
          kind: "list",
          hint: "One per line, first called first. Kept for the alarm calls that come with the Android app.",
          ...kept("access-security", "escalation", [
            "Security officer on shift",
            "Security supervisor",
            "Duty manager",
            "General manager",
          ]),
        },
      ],
    },
    {
      title: "Staff keys",
      settings: [
        {
          ...num(
            "keyGrace",
            "Grace after the shift ends",
            "minutes",
            0,
            120,
            "Kept for Staff Keys: after this, a key not back will be flagged.",
          ),
          ...kept("access-security", "keyGrace", 15),
        },
      ],
    },
    coverSection("access-security"),
  ],
  inventory: () => [
    {
      title: "Reorder and units",
      settings: [
        {
          key: "minimums",
          label: "Reorder levels for every item in all 18 stores",
          kind: "link",
          screen: "inv-stores",
          linkLabel: "Open Stores",
        },
        {
          ...num(
            "reorder.days",
            "Order enough for",
            "days of use",
            1,
            90,
            "Kept for Purchase Orders, to suggest quantities.",
          ),
          ...kept("inventory", "reorder.days", 14),
        },
        {
          key: "units.whole",
          label: "Issue whole units only",
          kind: "toggle",
          hint: "A part-used carton stays in the store.",
          ...kept("inventory", "units.whole", true),
        },
      ],
    },
    {
      title: "Keepers",
      settings: [
        {
          key: "keepers",
          label: "Who keeps each store",
          kind: "link",
          screen: "inv-stores",
          linkLabel: "Open Stores",
        },
      ],
    },
    coverSection("inventory"),
  ],
  finance: () => [
    {
      title: "Cash",
      settings: [
        {
          ...num("float", "Opening float per cash desk", "₦", 0, 1000000),
          ...kept("finance", "float", 50000),
        },
        {
          ...num(
            "variance",
            "Count difference allowed before it is flagged",
            "₦",
            0,
            50000,
          ),
          ...kept("finance", "variance", 500),
        },
      ],
    },
    {
      title: "Night audit",
      settings: [
        {
          key: "audit.time",
          label: "Night audit starts at",
          kind: "time",
          ...kept("finance", "audit.time", "02:00"),
        },
        {
          key: "tax",
          label: "VAT and other taxes",
          kind: "link",
          screen: "tax-config",
          linkLabel: "Tax Configuration",
        },
      ],
    },
    coverSection("finance"),
  ],
  fleet: () => [
    {
      title: "Fuel efficiency baselines",
      sub: "Kept for the Fuel log, which will flag a fill-up well below these.",
      settings: [
        {
          ...num("fuel.Saloon", "Saloon", "km per litre", 1, 30),
          ...kept("fleet", "fuel.Saloon", 12),
        },
        {
          ...num("fuel.SUV", "SUV", "km per litre", 1, 30),
          ...kept("fleet", "fuel.SUV", 7),
        },
        {
          ...num("fuel.Van", "Van", "km per litre", 1, 30),
          ...kept("fleet", "fuel.Van", 8),
        },
        {
          ...num("fuel.Bus", "Bus", "km per litre", 1, 30),
          ...kept("fleet", "fuel.Bus", 5),
        },
      ],
    },
    {
      title: "Service and approvals",
      settings: [
        {
          ...num("service.km", "Service every", "km", 1000, 30000),
          ...kept("fleet", "service.km", 5000),
        },
        {
          ...num(
            "approve.km",
            "Trips longer than this need the Fleet manager",
            "km",
            0,
            2000,
          ),
          ...kept("fleet", "approve.km", 100),
        },
      ],
    },
    coverSection("fleet"),
  ],
};

export const sectionsFor = (dept: TeamDept) => SECTIONS[dept]();
const all = (dept: TeamDept) =>
  sectionsFor(dept)
    .flatMap((s) => s.settings)
    .filter((s) => s.kind !== "link");
/** Every value now, by key: what the screen starts from. */
export const valuesFor = (dept: TeamDept): Record<string, Value> =>
  Object.fromEntries(all(dept).map((s) => [s.key, s.get!()]));

/** The department's own manager reads its setup. Supervisors and staff don't open it. */
export const readsTeamSetup = (by: By, dept: TeamDept) => {
  if (canChangeSetup(by.role)) return true;
  const me = staffRecord(by.name);
  return (
    !!me &&
    me.dept === teamOf(dept).hrDept &&
    me.status === "Active" &&
    me.level === "Manager"
  );
};

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Why one value is not allowed, or null. */
export const whyNot = (s: Setting, v: Value): string | null => {
  if (s.kind === "number") {
    if (typeof v !== "number" || !Number.isInteger(v))
      return `${s.label}: enter a whole number.`;
    if (v < (s.min ?? 0) || v > (s.max ?? Infinity))
      return `${s.label}: enter ${s.min} to ${s.max?.toLocaleString("en-NG")}.`;
  }
  if (s.kind === "time" && !HHMM.test(String(v)))
    return `${s.label}: enter a 24-hour time, for example 14:00.`;
  if (s.kind === "list") {
    const lines = (v as string[]).map((x) => x.trim());
    if (lines.some((x) => !x)) return `${s.label}: no line can be empty.`;
    const wrong = lines.map((x) => s.lineProblem?.(x)).find(Boolean);
    if (wrong) return wrong;
    if (s.optional && !lines.length) return null;
    if (s.lines ? lines.length !== s.lines : !lines.length)
      return s.lines
        ? `${s.label}: keep exactly ${s.lines} items.`
        : `${s.label}: add at least one.`;
  }
  return null;
};

/** Before and after, as people read them. A long list shows only the lines that differ. */
const said = (s: Setting, before: Value, after: Value): [string, string] => {
  if (Array.isArray(before) && Array.isArray(after)) {
    const only = (a: string[], b: string[]) => a.map((x) => x.trim()).filter((x) => !b.some((y) => y.trim() === x)).join(", ");
    return [only(before, after) || "not there", only(after, before) || (after.length < before.length ? "removed" : "new order")];
  }
  const one = (v: Value) => (typeof v === "boolean" ? (v ? "On" : "Off") : s.unit ? `${v} ${s.unit}` : String(v));
  return [one(before), one(after)];
};

/** Save every changed value at once. Nothing is saved if any value is wrong. Returns why not, or null. */
export const saveSetup = (
  by: By,
  dept: TeamDept,
  next: Record<string, Value>,
): string | null => {
  if (!canChangeSetup(by.role)) return SETUP_REFUSED;
  const settings = all(dept),
    changed = settings.filter(
      (s) =>
        s.key in next &&
        JSON.stringify(next[s.key]) !== JSON.stringify(s.get!()),
    );
  for (const s of changed) {
    const why = whyNot(s, next[s.key]);
    if (why) return why;
  }
  logSettings(by.name, `${teamOf(dept).name} setup`, changed.map((s) => [s.label, ...said(s, s.get!(), next[s.key])]));
  for (const s of changed)
    s.set!(
      s.kind === "list"
        ? (next[s.key] as string[]).map((x) => x.trim())
        : next[s.key],
    );
  return null;
};

keep("deptSetup", { KEPT });

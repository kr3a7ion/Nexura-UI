// Restaurant & POS home on the design guide (PRD B, Restaurant gets special attention): today's takings, who is seated
// and the kitchen line on top; the floor plan with every table's live state beside what needs doing and room service.
// Everything is read from the bills, tickets and approvals (mock/restaurant-posHome); a table opens on the till.
import type React from "react";
import { BedDouble, ChefHat, ChevronRight, Clock, Users } from "lucide-react";
import { useOpens } from "../opens";
import type { Screen } from "../../constants";
import { display } from "../../constants";
import { BRAND_COLOR, CARD_SHADOW, INK, STATUS, SURFACE, type Status, FREE_FILL } from "../../tokens";
import { NUM, StatusPill } from "../glass";
import { mealPlanBoard } from "../../mock/guestServices";
import { eightySixed } from "../../mock/restaurant";
import { Figure, MainButton, PageHead, Panel, PlainButton } from "../kit";
import {
  LATE_MINUTES,
  MOOD_WORD,
  floorCards,
  kitchenLine,
  restaurantToday,
  roomServiceBills,
  type TableCard,
  type TableMood,
} from "../../mock/restaurant-posHome";

type Nav = (screen: Screen, label: string, param?: string) => void;
const naira = (n: number) => `₦${n.toLocaleString()}`;
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
const since = (m: number) =>
  m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;

/** Each live table state in the guide's status colours. A free table has none: it stays a plain dashed tile. */
const MOOD_TONE: Record<Exclude<TableMood, "free">, Status> = {
  approval: "vip",
  ready: "ready",
  kitchen: "dirty",
  seated: "checkedIn",
};
const LEGEND: Exclude<TableMood, "free">[] = [
  "seated",
  "kitchen",
  "ready",
  "approval",
];

/** How the day's money came in: one stacked bar, then each method with its amount. */
const METHODS = [
  { key: "Cash", label: "Cash", color: FREE_FILL.many },
  { key: "Card", label: "Card", color: BRAND_COLOR.solid },
  { key: "Transfer", label: "Transfer", color: BRAND_COLOR.violet },
  { key: "Room", label: "To rooms", color: FREE_FILL.few },
] as const;

function TableTile({ t, onOpen }: { t: TableCard; onOpen?: () => void }) {
  const free = t.mood === "free";
  const tone = t.mood === "free" ? null : STATUS[MOOD_TONE[t.mood]];
  const label = free
    ? `Table ${t.id}, ${t.seats} seats, free`
    : `Table ${t.id}, ${MOOD_WORD[t.mood]}, ${t.covers} guests, ${naira(t.total)}, seated ${since(t.minutes)}`;
  const body = (
    <>
      {tone && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1"
          style={{ backgroundImage: tone.bar }}
        />
      )}
      <span className="flex items-start justify-between gap-2">
        <span
          className="text-[17px] font-bold leading-6"
          style={{ color: INK.primary, fontFamily: display }}
        >
          {t.id}
        </span>
        <span
          className="flex items-center gap-1 text-[12px] font-semibold"
          style={{ color: INK.caption, ...NUM }}
        >
          <Users size={13} strokeWidth={1.75} aria-hidden="true" />
          {free ? t.seats : `${t.covers}/${t.seats}`}
        </span>
      </span>
      {free ? (
        <span
          className="text-[12px] font-semibold"
          style={{ color: INK.caption }}
        >
          Free
        </span>
      ) : (
        <span className="space-y-1">
          <span className="flex items-center justify-between gap-2">
            <span
              className="text-sm font-bold"
              style={{ color: INK.primary, ...NUM }}
            >
              {naira(t.total)}
            </span>
            <span
              className="flex items-center gap-1 text-[12px]"
              style={{ color: INK.caption, ...NUM }}
            >
              <Clock size={12} strokeWidth={1.75} aria-hidden="true" />
              {since(t.minutes)}
            </span>
          </span>
          <span
            className="block truncate rounded-full px-2 py-0.5 text-center text-[11px] font-bold"
            style={{ backgroundColor: tone!.pill, color: tone!.ink }}
          >
            {t.mood === "ready" && (
              <span
                aria-hidden="true"
                className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle motion-safe:animate-pulse"
                style={{ backgroundColor: tone!.ink }}
              />
            )}
            {MOOD_WORD[t.mood]}
          </span>
        </span>
      )}
    </>
  );
  const cls = `relative flex h-[132px] min-w-0 flex-col justify-between sm:[grid-column:var(--c)] sm:[grid-row:var(--r)] overflow-hidden rounded-2xl p-4 text-left ${free ? "border-2 border-dashed" : "border"}`;
  // The room's layout (column and row) applies from the sm breakpoint up; on a phone the tiles simply flow two across.
  const style = {
    "--c": (t.col + 1) / 2,
    "--r": (t.row + 1) / 2,
    borderColor: free ? SURFACE.lineStrong : SURFACE.line,
    backgroundColor: free ? SURFACE.subtle : SURFACE.card,
    boxShadow: free ? undefined : CARD_SHADOW,
  } as React.CSSProperties;
  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className={`${cls} transition-transform duration-150 hover:-translate-y-0.5 motion-reduce:transition-none`}
      style={style}
    >
      {body}
    </button>
  ) : (
    <div role="img" aria-label={label} className={cls} style={style}>
      {body}
    </div>
  );
}

export default function RestaurantPosHome({ nav }: { nav: Nav }) {
  const opens = useOpens();
  const go = (screen: Screen, label: string, param?: string) =>
    opens(screen) && nav(screen, label, param);
  const t = restaurantToday(),
    floor = floorCards(),
    rooms = roomServiceBills(),
    line = kitchenLine();
  const takings =
    t.takings.Cash + t.takings.Card + t.takings.Transfer + t.takings.Room;
  const seatedTables = floor.filter((x) => x.mood !== "free").length;
  const inKitchen = line.waiting + line.cooking;
  const tillOpens = opens("pos-terminal"),
    kitchenOpens = opens("kitchen-display");

  // What needs a person now, most urgent first. Each row opens the screen where it is done.
  const tasks: {
    key: string;
    text: string;
    tone: Status;
    screen: Screen;
    label: string;
    param?: string;
  }[] = [
    ...floor
      .filter((x) => x.mood === "approval")
      .map((x) => ({
        key: `a${x.id}`,
        text: `Table ${x.id} is waiting for a manager`,
        tone: "vip" as Status,
        screen: "pos-terminal" as Screen,
        label: "POS Terminal",
        param: x.id,
      })),
    ...floor
      .filter((x) => x.mood === "ready")
      .map((x) => ({
        key: `r${x.id}`,
        text: `Food ready for table ${x.id}`,
        tone: "ready" as Status,
        screen: "kitchen-display" as Screen,
        label: "Kitchen Display",
      })),
    ...rooms
      .filter((r) => r.mood === "approval")
      .map((r) => ({
        key: `ra${r.id}`,
        text: `Room service for room ${r.room} is waiting for a manager`,
        tone: "vip" as Status,
        screen: "pos-terminal" as Screen,
        label: "POS Terminal",
        param: r.id,
      })),
    ...rooms
      .filter((r) => r.mood === "ready")
      .map((r) => ({
        key: `rr${r.id}`,
        text: `Room service ready for room ${r.room}`,
        tone: "ready" as Status,
        screen: "kitchen-display" as Screen,
        label: "Kitchen Display",
      })),
    ...(line.late
      ? [
          {
            key: "late",
            text: `${plural(line.late, "ticket has", "tickets have")} waited over ${LATE_MINUTES} min`,
            tone: "dirty" as Status,
            screen: "kitchen-display" as Screen,
            label: "Kitchen Display",
          },
        ]
      : []),
    ...floor
      .filter((x) => x.mood === "seated" && x.total === 0)
      .map((x) => ({
        key: `s${x.id}`,
        text: `Table ${x.id} is seated with nothing ordered`,
        tone: "checkedIn" as Status,
        screen: "pos-terminal" as Screen,
        label: "POS Terminal",
        param: x.id,
      })),
    // H9: a dish whose store has run out is 86'd on the till until Store House restocks it.
    ...eightySixed().map((o) => ({
      key: `86${o.item.id}`,
      text: `${o.item.name} is 86'd: no ${o.ingredient.toLowerCase()} in the ${o.store} store`,
      tone: "dirty" as Status,
      screen: "my-store-requests" as Screen,
      label: "Store requests",
    })),
  ].filter((x) => opens(x.screen));
  const meals = mealPlanBoard();

  return (
    <div>
      <PageHead
        title="Restaurant & POS"
        sub={`${plural(t.openBills, "bill", "bills")} open, ${plural(t.covers, "guest", "guests")} at tables. Click a table to open it on the till.`}
        actions={
          <>
            {kitchenOpens && (
              <PlainButton
                onClick={() => nav("kitchen-display", "Kitchen Display")}
                className="inline-flex items-center gap-1.5"
              >
                <ChefHat size={15} strokeWidth={1.75} aria-hidden="true" />
                Kitchen
              </PlainButton>
            )}
            {tillOpens && (
              <MainButton onClick={() => nav("pos-terminal", "POS Terminal")}>
                Open the till
              </MainButton>
            )}
          </>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Figure
          label="Takings today"
          value={naira(takings)}
          note={
            t.closedBills
              ? `${plural(t.closedBills, "bill", "bills")} closed`
              : "No bills closed yet"
          }
          tone={takings ? "ready" : "outOfOrder"}
          onClick={
            opens("cash-drawer")
              ? () => nav("cash-drawer", "Takings")
              : undefined
          }
        >
          <div
            className="mt-3 flex h-1.5 overflow-hidden rounded-full"
            style={{ backgroundColor: SURFACE.line }}
            role="img"
            aria-label={METHODS.map(
              (m) => `${m.label} ${naira(t.takings[m.key])}`,
            ).join(", ")}
          >
            {takings > 0 &&
              METHODS.map((m) => (
                <span
                  key={m.key}
                  style={{
                    width: `${(t.takings[m.key] / takings) * 100}%`,
                    backgroundColor: m.color,
                  }}
                />
              ))}
          </div>
          <div
            className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[12px]"
            style={{ color: INK.secondary }}
          >
            {METHODS.map((m) => (
              <span
                key={m.key}
                className="flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: m.color }}
                  />
                  {m.label}
                </span>
                <b
                  className="font-semibold"
                  style={{ color: INK.primary, ...NUM }}
                >
                  {naira(t.takings[m.key])}
                </b>
              </span>
            ))}
          </div>
        </Figure>
        <Figure
          label="Seated now"
          value={plural(t.covers, "guest", "guests")}
          note={`${seatedTables} of ${floor.length} tables${rooms.length ? `, ${rooms.length} room service` : ""}`}
          tone={seatedTables ? "checkedIn" : "outOfOrder"}
          onClick={
            tillOpens ? () => nav("pos-terminal", "POS Terminal") : undefined
          }
        >
          <div className="mt-3 flex gap-1" aria-hidden="true">
            {floor.map((x) => (
              <span
                key={x.id}
                className="h-1.5 flex-1 rounded-full"
                style={
                  x.mood === "free"
                    ? { backgroundColor: SURFACE.line }
                    : { backgroundImage: STATUS[MOOD_TONE[x.mood]].bar }
                }
              />
            ))}
          </div>
        </Figure>
        <Figure
          label="Kitchen line"
          value={plural(inKitchen, "ticket", "tickets")}
          note={
            line.late
              ? `${line.late} late, oldest ${since(line.oldest ?? 0)}`
              : line.oldest !== null
                ? `Oldest ${since(line.oldest)}`
                : "Nothing cooking"
          }
          tone={line.late ? "dirty" : inKitchen ? "checkedIn" : "ready"}
          onClick={
            kitchenOpens
              ? () => nav("kitchen-display", "Kitchen Display")
              : undefined
          }
        >
          <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
            {(
              [
                ["Waiting", line.waiting, "dirty"],
                ["Cooking", line.cooking, "checkedIn"],
                ["Ready", line.ready, "ready"],
              ] as const
            ).map(([k, v, tone]) => (
              <span
                key={k}
                className="rounded-lg py-1"
                style={{ backgroundColor: STATUS[tone].pill }}
              >
                <b
                  className="block text-sm font-bold"
                  style={{ color: STATUS[tone].ink, ...NUM }}
                >
                  {v}
                </b>
                <span
                  className="block text-[11px] font-semibold"
                  style={{ color: STATUS[tone].ink }}
                >
                  {k}
                </span>
              </span>
            ))}
          </div>
        </Figure>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel
          title="Floor"
          actions={
            <span
              className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]"
              style={{ color: INK.secondary }}
            >
              {LEGEND.map((m) => (
                <span key={m} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundImage: STATUS[MOOD_TONE[m]].bar }}
                  />
                  {MOOD_WORD[m]}
                </span>
              ))}
            </span>
          }
        >
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {floor.map((x) => (
              <TableTile
                key={x.id}
                t={x}
                onOpen={
                  tillOpens
                    ? () => nav("pos-terminal", "POS Terminal", x.id)
                    : undefined
                }
              />
            ))}
          </div>
        </Panel>

        <div className="min-w-0 space-y-5">
          <Panel title="Needs doing">
            {tasks.length ? (
              <ul className="m-0 list-none p-0">
                {tasks.map((x) => (
                  <li
                    key={x.key}
                    style={{ borderTop: `1px solid ${SURFACE.line}` }}
                  >
                    <button
                      type="button"
                      onClick={() => go(x.screen, x.label, x.param)}
                      className="group flex w-full items-center gap-2.5 py-2.5 text-left text-sm"
                    >
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundImage: STATUS[x.tone].bar }}
                      />
                      <span
                        className="min-w-0 flex-1"
                        style={{ color: INK.primary }}
                      >
                        {x.text}
                      </span>
                      <ChevronRight
                        size={15}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                        style={{ color: INK.caption }}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p
                className="m-0 rounded-xl px-3 py-2.5 text-sm font-semibold"
                style={{
                  backgroundColor: STATUS.ready.pill,
                  color: STATUS.ready.ink,
                }}
              >
                Nothing waiting on the kitchen or a manager.
              </p>
            )}
          </Panel>

          <Panel
            title="Room service"
            actions={
              tillOpens ? (
                <button
                  type="button"
                  onClick={() => nav("pos-terminal", "POS Terminal", "room")}
                  className="text-[13px] font-semibold"
                  style={{ color: BRAND_COLOR.solid }}
                >
                  New order
                </button>
              ) : undefined
            }
          >
            {rooms.length ? (
              <ul className="m-0 list-none p-0">
                {rooms.map((r) => (
                  <li
                    key={r.id}
                    style={{ borderTop: `1px solid ${SURFACE.line}` }}
                  >
                    <button
                      type="button"
                      disabled={!tillOpens}
                      onClick={() => nav("pos-terminal", "POS Terminal", r.id)}
                      className="flex w-full items-center gap-3 py-2.5 text-left disabled:cursor-default"
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: STATUS[MOOD_TONE[r.mood]].pill,
                          color: STATUS[MOOD_TONE[r.mood]].ink,
                        }}
                      >
                        <BedDouble
                          size={16}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className="block text-sm font-semibold"
                          style={{ color: INK.primary }}
                        >
                          Room {r.room}
                        </span>
                        <span
                          className="block text-[12px]"
                          style={{ color: INK.caption, ...NUM }}
                        >
                          {r.id} · {since(r.minutes)}
                        </span>
                      </span>
                      <span className="text-right">
                        <span
                          className="block text-sm font-bold"
                          style={{ color: INK.primary, ...NUM }}
                        >
                          {naira(r.total)}
                        </span>
                        <StatusPill
                          status={MOOD_TONE[r.mood]}
                          label={MOOD_WORD[r.mood]}
                        />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-sm" style={{ color: INK.caption }}>
                No room service bills open.
              </p>
            )}
          </Panel>
        </div>
      </div>

      {/* H3: what Front Office booked for guests, so the kitchen can plan covers and dietary needs. */}
      <Panel title="Meal plans and dietary notes" className="mt-5">
        <div className="mb-3 flex flex-wrap gap-2">
          <StatusPill status="group" label={`Dinner tonight: ${plural(meals.dinner, "guest", "guests")} on a plan`} />
          <StatusPill status="checkedIn" label={`Breakfast tomorrow: ${plural(meals.breakfast, "guest", "guests")}`} />
          {meals.lunch > 0 && <StatusPill status="ready" label={`Lunch: ${plural(meals.lunch, "guest", "guests")} on full board`} />}
        </div>
        {meals.diets.length ? (
          <ul className="m-0 list-none space-y-2 p-0">
            {meals.diets.map((g) => (
              <li key={g.booking} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" style={{ color: INK.primary }}>
                <b className="font-semibold" style={NUM}>{g.room ? `Room ${g.room}` : "No room yet"}</b>
                <span>{g.guest}{g.inHouse ? "" : ", arriving today"}</span>
                <StatusPill status="vip" label={g.diet} />
                {g.plan !== "Room only" && <span className="text-[12px]" style={{ color: INK.caption }}>{g.plan}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm" style={{ color: INK.caption }}>No dietary notes on today's bookings.</p>
        )}
      </Panel>
    </div>
  );
}

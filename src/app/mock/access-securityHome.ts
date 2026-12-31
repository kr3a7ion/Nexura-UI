// What Security's home and the reports read: guest keys, locks and everything that needs someone in Security.
import { keys, keyState, validUntil, keyLog, activeKeysFor } from "./access";
import { STAYS, leavesToday } from "./frontOffice";
import { now, fmtWhen } from "./maintenance";
import { locks, openAlarms, lowBattery } from "./doors";
import { insideList } from "./gate";
import { placeWords } from "./posts";
import { guardCompany, shortCompany } from "./guardCompany";
import { countOf, endWords, guardShifts, monthName, monthOf, monthsToSend, papersEnding } from "./guards";
import { addDays } from "./roster";
import { cannotCome, dayName, gaps, slotNow } from "./securityRoster";
import { staffKeys } from "./staffKeys";
import { waitingFor } from "./teamHandover";

/** One thing on Security's list, with the screen where it is dealt with. */
export type SecurityNeed = { id: string; kind: "post" | "away" | "car" | "alarm" | "key" | "lock" | "battery" | "handover" | "paper"; urgent?: true; title: string; detail: string; action: string; screen: string; label: string };

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
/** Guest keys (mock/access.ts) and locks (mock/doors.ts). */
export const accessKpis = () => {
  const t = now(), active = keys().filter(k => keyState(k, t) === "Active"), cards = active.filter(k => k.kind === "Card").length;
  const stopping = STAYS.filter(s => leavesToday(s) && activeKeysFor(s.id).length);
  const issuedToday = keyLog().filter(l => l.event === "Issued" && sameDay(l.at, t)).length;
  return [
    { label: "Active guest keys", value: String(active.length), sub: `${cards} cards, ${active.length - cards} passcodes`, delta: `${issuedToday} issued today`, deltaPositive: true },
    { label: "Keys stopping today", value: String(stopping.length), sub: `${stopping.length} departing stay${stopping.length === 1 ? "" : "s"}`, delta: "At each check-out time", deltaPositive: true },
    { label: "Locks with low battery", value: String(locks().filter(l => l.battery < lowBattery()).length), sub: locks().filter(l => l.battery < lowBattery()).map(l => `Room ${l.room}`).join(", ") || "None", delta: `Below ${lowBattery()}%`, deltaPositive: false },
    { label: "Door alarms open", value: String(openAlarms().length), sub: `${locks().filter(l => !l.online).length} lock${locks().filter(l => !l.online).length === 1 ? "" : "s"} offline`, delta: openAlarms().length ? "Go and clear them" : "All clear", deltaPositive: !openAlarms().length },
  ];
};
/** Everything that needs someone in Security, most urgent first. */
export const securityNeeds = (name: string): SecurityNeed[] => {
  const t = now(), live = slotNow(t), doors = { action: "Open lock", screen: "room-access", label: "Locks & Doors" }, roster = { action: "Open roster", screen: "sec-roster", label: "Roster" };
  const short = gaps(live.date, addDays(live.date, 6), t);
  const list: SecurityNeed[] = [
    ...openAlarms().map((e): SecurityNeed => ({ id: e.id, kind: "alarm", urgent: true, title: `Room ${e.room}: door ${e.kind.toLowerCase()}`, detail: `At ${fmtWhen(e.at)}. Go to the room and clear the alarm.`, ...doors })),
    ...insideList().filter(v => v.held).map((v): SecurityNeed => ({ id: `car-${v.id}`, kind: "car", urgent: true, title: `${v.plate} is held at the gate`, detail: `${v.held!.why}, since ${fmtWhen(v.held!.at)}.`, action: "Open car", screen: "vehicle-log", label: "Vehicle Log" })),
    ...short.slice(0, 2).map((g): SecurityNeed => ({ id: `gap-${g.date}${g.shift}${g.place}`, kind: "post", urgent: true, title: `${g.have ? `Only ${g.have} of ${g.need} people` : "Nobody"} ${placeWords[g.place]}: ${g.date === live.date && g.shift === live.shift ? "now" : dayName(g.date)}`, detail: `${g.shift} shift.`, ...roster })),
    ...(short.length > 2 ? [{ id: "gap-more", kind: "post" as const, title: `${short.length - 2} more shifts are short in the next 7 days`, detail: "Next week is not planned yet, or someone is away.", ...roster }] : []),
    ...cannotCome().map((a): SecurityNeed => ({ id: `ask-${a.id}`, kind: "away", title: `${a.person} can't work on ${dayName(a.date)}`, detail: a.reason, ...roster })),
    ...staffKeys().filter(k => k.status !== "In" && (k.flagged || (k.dueBack && k.dueBack < t))).map((k): SecurityNeed => ({ id: k.id, kind: "key", title: `${k.kind} key ${k.id} is not back`, detail: `With ${k.holder}${k.dueBack ? `, due ${fmtWhen(k.dueBack)}` : ""}.`, action: "Open key", screen: "staff-keys", label: "Staff Keys" })),
    // A guest key stops by itself at check-out time; a guest still in the room after it needs the desk or Security.
    ...STAYS.filter(s => leavesToday(s)).flatMap((s): SecurityNeed[] => { const ks = activeKeysFor(s.id); return ks.length && validUntil(ks[0])! < t ? [{ id: `stay-${s.id}`, kind: "key", title: `Room ${s.room}'s keys are past check-out time`, detail: `Check-out was ${s.checkoutTime}.`, action: "Open keys", screen: "key-card", label: "Guest Keys" }] : []; }),
    ...locks().filter(l => !l.online).map((l): SecurityNeed => ({ id: `off-${l.room}`, kind: "lock", title: `Room ${l.room}'s lock is offline`, detail: "Keys still open it. Remote unlock waits until it is back.", ...doors })),
    ...locks().filter(l => l.battery < lowBattery()).map((l): SecurityNeed => ({ id: `bat-${l.room}`, kind: "battery", title: `Room ${l.room}'s lock battery is at ${l.battery}%`, detail: "Maintenance has a fault report to change it.", ...doors })),
  ];
  const page = { screen: "sec-guards", label: "Guards" }, unmarked = countOf(guardShifts(monthOf(live.date))).toCheck.length, due = monthsToSend()[0];
  list.push(
    ...papersEnding().map((p): SecurityNeed => ({ id: `paper-${p.id}`, kind: "paper", ...(p.days < 0 ? { urgent: true as const } : {}), title: `${shortCompany()}'s ${p.name} ${endWords(p.days)}`, detail: `Ask ${guardCompany().contact} for the new one. HR is told too.`, action: "Open guards", ...page })),
    ...(unmarked ? [{ id: "guard-check", kind: "away" as const, title: `${unmarked} guard ${unmarked === 1 ? "shift was" : "shifts were"} not marked`, detail: "Say whether the guard came, before the month goes to Finance.", action: "Open guards", ...page }] : []),
    ...(due ? [{ id: "guard-month", kind: "paper" as const, title: `${monthName(due.month)}'s guard shifts are not with Finance yet`, detail: "Check who came, then send the count.", action: "Check and send", ...page }] : []),
  );
  const mine = waitingFor("access-security", name);
  return [...(mine ? [{ id: mine.id, kind: "handover" as const, title: `${mine.from} handed over to you`, detail: "Read it and accept it.", action: "Read handover", screen: "sec-handover", label: "Shift Handover" }] : []), ...list].sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent));
};

// Going into a room whose guest asked not to be disturbed (PRD G23). Staff ask, a manager answers on their own screen
// (mock/approvals.ts, "Room entry"), two people go in, and what they found is kept. If someone may be in danger they go
// in at once and a manager reviews it after. What state an entry is in is worked out, never stored, so it can't disagree
// with the approval, the clock or the guest turning Do not disturb off.
import { APP_NAME } from "../brand/name";
import type { Role } from "../constants";
import { keep } from "../saved";
import { managersAtWork } from "./accounts";
import { approvable, approvalById, approverPeople, requestApproval, withdrawApproval } from "./approvals";
import { STAYS } from "./frontOffice";
import { now } from "./maintenance";
import { notify } from "./notify";
import { recordWelfareCheck } from "./roomSignals";
import { reportIncident } from "./safety";
import { atWork } from "./staff";

export const ENTRY_REASONS = [
  { id: "No answer to the checks", note: "The guest may need help." },
  { id: "Repair that can't wait", note: "For example a leak into the room below." },
  { id: "Something else", note: "Write it below." },
] as const;
export type EntryReason = typeof ENTRY_REASONS[number]["id"];
export const FOUND = [
  { id: "The guest is well", note: "Do not disturb stays on." },
  { id: "The guest needs help", note: "Opens an incident and tells the managers." },
  { id: "Nobody was in the room", note: "The room stays as it was found." },
] as const;
export type Found = typeof FOUND[number]["id"];

/** Managers are told again after this long, and the desk is asked to phone one. */
export const ANSWER_MINUTES = 5;
/** An approval nobody uses ends after this long. */
export const USE_MINUTES = 30;
const MINUTE = 60_000;

export type RoomEntry = {
  id: string; stay: string; room: string; guest: string; why: EntryReason; saw: string; askedBy: string; askedAt: Date;
  approval?: string; decidedAt?: Date; toldAgain?: boolean; closed?: string;
  danger?: boolean; enteredAt?: Date; people: string[];
  found?: Found; note?: string; recordedBy?: string; recordedAt?: Date; reviewedBy?: string; reviewedAt?: Date;
};
export type EntryState = "Waiting" | "Approved" | "Declined" | "Closed" | "Inside" | "Recorded";

const LIST: RoomEntry[] = [];
let next = 1;
const LISTENERS = new Set<() => void>();
export const onEntriesChange = (fn: () => void) => { LISTENERS.add(fn); return () => { LISTENERS.delete(fn); }; };
const changed = () => LISTENERS.forEach(fn => fn());

const find = (id: string) => LIST.find(e => e.id === id);
const answerOf = (e: RoomEntry) => e.approval ? approvalById(e.approval) : undefined;
/** When an unused approval ends. */
export const entryEnds = (e: RoomEntry) => e.decidedAt && new Date(e.decidedAt.getTime() + USE_MINUTES * MINUTE);

/** Why the request no longer stands, if it doesn't: these end it by themselves. */
const ended = (e: RoomEntry) => {
  const s = STAYS.find(x => x.id === e.stay);
  return !s ? "The guest checked out." : !s.dnd || s.room !== e.room ? "The guest turned Do not disturb off or moved room."
    : answerOf(e)?.status === "Approved" && entryEnds(e)! <= now() ? `Nobody went in within ${USE_MINUTES} minutes.` : "";
};
export const entryState = (e: RoomEntry): EntryState => {
  if (e.found) return "Recorded";
  if (e.enteredAt) return "Inside";
  if (e.closed) return "Closed";
  const answer = answerOf(e)?.status;
  return answer === "Declined" ? "Declined" : ended(e) ? "Closed" : answer === "Approved" ? "Approved" : "Waiting";
};
/** The manager who answered, and their note to the desk. */
export const entryAnswer = (e: RoomEntry) => { const a = answerOf(e); return a?.decidedBy ? { by: a.decidedBy, note: a.note ?? "" } : undefined; };
const isLive = (e: RoomEntry) => ["Waiting", "Approved", "Inside"].includes(entryState(e));

export const roomEntries = () => LIST;
export const entryById = find;
/** The latest entry for this stay, whatever became of it. */
export const latestEntry = (stay: string) => LIST.find(e => e.stay === stay);
/** Late answers: the desk should phone a manager. */
export const isLate = (e: RoomEntry) => entryState(e) === "Waiting" && now().getTime() - e.askedAt.getTime() >= ANSWER_MINUTES * MINUTE;
/** Everyone at work who may answer, apart from the person asking. */
export const entryManagers = (asker: string) => [...new Set([...managersAtWork(), ...approverPeople("Front Office").filter(atWork)])].filter(n => n !== asker);

const LOG = { screen: "dnd-log", label: "DND Log" } as const;
const tell = (e: RoomEntry, title: string, body: string, more: { level?: "Urgent" | "High" | "Normal"; roles?: Role[]; by?: string } = {}) =>
  notify("dnd.entry", { title, body, people: [e.askedBy], by: APP_NAME, link: LOG, ...more });

const approveEntry = approvable("room.entry", (_by, id: string) => {
  const e = find(id); if (!e || e.enteredAt || e.closed || ended(e)) return false;
  e.decidedAt = now(); changed(); return true;
});

const create = (stay: string, why: EntryReason, saw: string, by: string): RoomEntry | string => {
  const s = STAYS.find(x => x.id === stay);
  if (!s) return "That guest has checked out.";
  if (!s.dnd) return `Room ${s.room} no longer has Do not disturb on. Staff can go in as usual.`;
  const last = latestEntry(stay);
  if (last && isLive(last)) return `Someone has already asked to enter room ${s.room}.`;
  return { id: `ENT-${next++}`, stay, room: s.room, guest: s.guest, why, saw: saw.trim(), askedBy: by, askedAt: now(), people: [] };
};

/** Asks every manager at work. Returns the entry, or why it can't be asked. */
export const askToEnter = (stay: string, why: EntryReason, saw: string, by: string): RoomEntry | string => {
  settleEntries();
  if (saw.trim().length < 5) return "Say what you did and saw, so a manager can decide.";
  const last = latestEntry(stay);
  if (last && entryState(last) === "Declined" && last.saw === saw.trim()) return "A manager said no to this. Write what has changed since then.";
  const e = create(stay, why, saw, by); if (typeof e === "string") return e;
  LIST.unshift(e);
  e.approval = requestApproval({ kind: "Room entry", dept: "Front Office", ref: e.id, title: `Room ${e.room}`, detail: "Enter while Do not disturb is on",
    reason: `${why}. ${e.saw.replace(/\.$/, "")}`, requestedBy: by, change: approveEntry(e.id) }).id;
  changed(); return e;
};

/** Someone may be in danger: staff go in now and managers hear at once. Works before asking and while waiting. */
export const enterForDanger = (stay: string, by: string, why: EntryReason = "Something else", saw = ""): RoomEntry | string => {
  settleEntries();
  const last = latestEntry(stay), live = last && isLive(last) ? last : undefined;
  if (live?.enteredAt) return `Staff are already in room ${live.room}.`;
  const e = live ?? create(stay, why, saw, by); if (typeof e === "string") return e;
  if (!live) LIST.unshift(e);
  if (entryState(e) === "Waiting" && e.approval) { withdrawApproval(e.approval); e.approval = undefined; }
  Object.assign(e, { danger: true, enteredAt: now() });
  notify("dnd.overridden", { title: `Staff are going into room ${e.room}: someone may be in danger`, body: `${e.guest}. ${by} did not wait for an approval. A manager reviews this after.`, level: "Urgent", roles: ["SEC"], by, link: LOG });
  changed(); return e;
};

const pairProblem = (people: string[]) => people.length !== 2 || people.some(p => !atWork(p)) ? "Choose the two people who go in." : people[0] === people[1] ? "Two different people must go in." : "";

/** The two people go in on a manager's approval. From here it no longer runs out. */
export const goIn = (id: string, people: string[]): string | null => {
  const e = find(id); if (!e || entryState(e) !== "Approved") return "This approval has ended. Ask a manager again.";
  const why = pairProblem(people); if (why) return why;
  Object.assign(e, { people, enteredAt: now() }); changed(); return null;
};

/** What they found. It can't be changed afterwards. */
export const recordEntry = (id: string, by: string, people: string[], found: Found | undefined, note: string): string | null => {
  const e = find(id); if (!e || entryState(e) !== "Inside") return "This entry has already been recorded.";
  const why = pairProblem(people); if (why) return why;
  if (!found) return "Choose what you found.";
  if (note.trim().length < 5) return "Write a short note, so the next person knows.";
  Object.assign(e, { people, found, note: note.trim(), recordedBy: by, recordedAt: now() });
  if (found === "The guest is well") recordWelfareCheck(e.stay, by, "Guest answered, all well", `Staff went in. ${e.note}`);
  if (found === "The guest needs help") reportIncident({ occurredAt: e.enteredAt!, type: "Injury", place: `Room ${e.room}`, description: `Staff went in and the guest needed help. ${e.note}`, severity: "Major" }, by);
  tell(e, `Room ${e.room}: ${found[0].toLowerCase()}${found.slice(1)}`, `${people.join(" and ")} went in.${e.danger ? " A manager still has to review it." : ""}`,
    { roles: found === "The guest needs help" ? ["SEC"] : [], level: found === "The guest needs help" ? "Urgent" : e.danger ? "High" : "Normal", by });
  changed(); return null;
};

export const cancelEntry = (id: string, by: string): string | null => {
  const e = find(id); if (!e || !["Waiting", "Approved"].includes(entryState(e))) return "This request has already ended.";
  if (entryState(e) === "Waiting" && e.approval) withdrawApproval(e.approval);
  e.closed = `Cancelled by ${by}.`; changed(); return null;
};

export const needsReview = (e: RoomEntry) => !!e.danger && entryState(e) === "Recorded" && !e.reviewedBy;
/** A manager reviews an entry made without waiting, unless they asked for it or went in. */
export const reviewEntry = (id: string, by: string, role: Role): string | null => {
  const e = find(id); if (!e || !needsReview(e)) return "There is nothing to review here.";
  if (role !== "MGT") return "Only a manager reviews this.";
  if ([e.askedBy, e.recordedBy, ...e.people].includes(by)) return "Another manager must review this, because you took part.";
  Object.assign(e, { reviewedBy: by, reviewedAt: now() }); changed(); return null;
};

/** Ends what has run out and tells managers again about a late answer. Runs with the suite's minute timer and when the log opens. */
export const settleEntries = () => {
  for (const e of LIST) {
    if (e.closed || e.enteredAt || entryState(e) === "Declined") continue;
    const why = ended(e);
    if (why) {
      const waiting = answerOf(e)?.status === "Waiting";
      if (waiting) withdrawApproval(e.approval!);
      e.closed = why; changed();
      tell(e, `The request to enter room ${e.room} has ended`, why, waiting ? { roles: ["MGT"] } : {});
    } else if (isLate(e) && !e.toldAgain) {
      e.toldAgain = true; changed();
      tell(e, `Room ${e.room}: no manager has answered yet`, `${e.askedBy} asked to go in ${ANSWER_MINUTES} minutes ago. ${e.why}. If you are at the desk, phone a manager.`, { level: "Urgent", roles: ["MGT"] });
    }
  }
};

keep("roomEntry", { LIST, get next() { return next; }, set next(v) { next = v; } });

// Security posts: where each security person works, and what that post opens. A gate officer writes cars in and out and
// sees nothing about guests; keys, doors and the full vehicle log are for the posts that need them. IT and hotel managers
// set the posts (Security Posts). Everyone outside Security is untouched by this file.
// shortcut: only the web app checks this; the hotel server must refuse the same data the same way.
import { keep } from "../saved";
import { agencyOf, guardRules, needsGuardsPage, plansGuards } from "./guardCompany";
import { canChangeSetup, logSetting, logSettings } from "./settingsLog";
import { staffAll, staffRecord } from "./staff";
import type { ShiftName } from "./teams";

export const POSTS = ["Gate officer", "Patrol officer", "Control room", "Security supervisor", "Security manager"] as const;
export type Post = (typeof POSTS)[number];
export type PostRight = "gate" | "questions" | "log" | "keys" | "alarms" | "release";
export const RIGHTS: { id: PostRight; name: string; what: string }[] = [
  { id: "gate", name: "Car entry and exit", what: "Write cars in and out, and hand out gate cards" },
  { id: "questions", name: "Desk questions", what: "Answer when the front desk asks about a car" },
  { id: "log", name: "Full vehicle log", what: "Every car on any day, with the guest and room" },
  { id: "keys", name: "Keys and doors", what: "Guest keys, staff keys, passcodes and door history" },
  { id: "alarms", name: "Door alarms", what: "See an alarm and say what was found at the door" },
  { id: "release", name: "Let a held car out", what: "When the plate and the card do not match, or the card is lost" },
];
const ALL = RIGHTS.map(r => r.id);
const STARTING: Record<Post, PostRight[]> = {
  "Gate officer": ["gate", "questions"], "Patrol officer": ["alarms"], "Control room": ["questions", "log", "keys", "alarms"],
  "Security supervisor": ALL, "Security manager": ALL,
};
const RULES: Record<Post, PostRight[]> = Object.fromEntries(POSTS.map(p => [p, [...STARTING[p]]])) as Record<Post, PostRight[]>;

/** The post a person holds. Someone new to Security starts at the gate, which opens the least. */
export const postOf = (name: string): Post => {
  const s = staffRecord(name);
  return (s?.post as Post | undefined) ?? (s?.level === "Manager" ? "Security manager" : s?.level === "Supervisor" ? "Security supervisor" : "Gate officer");
};
/** May this person do this part of Security's work? Hotel managers may; other departments may not. */
export const postAllows = (name: string, role: string, right: PostRight) => role === "MGT" || (role === "SEC" && RULES[postOf(name)].includes(right));
export const postRights = (post: Post): readonly PostRight[] => RULES[post];

/** Does this person see the gate and nothing else? They get the gate's own page, with no menu around it. */
export const gateOnly = (name: string, role: string) => role === "SEC" && !plansGuards(name) && RULES[postOf(name)].every(r => r === "gate" || r === "questions");

// What each of Security's screens needs. A screen not listed follows the usual role access.
const SCREEN_NEEDS: Record<string, PostRight[]> = {
  "gate": ["gate", "questions"], "vehicle-log": ["log", "release"], "dept-access-security": ["keys", "alarms"], "security-log": ["keys", "alarms"], "key-card": ["keys"], "pin-management": ["keys"],
  "key-card-log": ["keys"], "staff-keys": ["keys"], "door-history": ["keys"], "room-access": ["alarms", "keys"], "sec-handover": ["alarms", "keys"], "sec-guards": ["release"],
};
// The front desk and IT share this department's menu for keys and locks, but the cars are Security's.
const ONLY_SECURITY = ["gate", "vehicle-log", "security-log", "sec-guards"];
export const postOpens = (name: string, role: string, screen: string) =>
  screen === "sec-guards" && !needsGuardsPage() ? false : role === "MGT" || (role !== "SEC" ? !ONLY_SECURITY.includes(screen) : !SCREEN_NEEDS[screen] || SCREEN_NEEDS[screen].some(r => postAllows(name, role, r)));

// Which alerts reach which post. An alert not listed reaches everyone in Security.
const ALERT_NEEDS: Record<string, PostRight> = {
  "door.alarm": "alarms", "lock.offline": "alarms", "dnd.welfare": "alarms", "dnd.overridden": "alarms", "dnd.entry": "alarms", "device.lost": "keys", "staffkey.overdue": "keys", "staffkey.stopped": "keys",
  "gate.asked": "questions", "gate.held": "release", "gate.unanswered": "release", "gate.noCar": "release", "gate.stillInside": "release", "post.empty": "release", "gate.cardsWrong": "release",
};
export const postHears = (name: string, role: string, event: string) => role !== "SEC" || !ALERT_NEEDS[event] || postAllows(name, role, ALERT_NEEDS[event]);

/** The posts an outside company's guard may hold. The control room holds the keys, so IT allows it in Setup. */
export const outsidePosts = (): Post[] => guardRules().control ? ["Gate officer", "Patrol officer", "Control room"] : ["Gate officer", "Patrol officer"];

type Setter = { name?: string; role: string };
export const canSetPosts = canChangeSetup;
const REFUSED = "Only IT and hotel managers set security posts.";
export const securityPeople = () => staffAll().filter(s => s.dept === "Security" && s.status !== "Left");
export const setPost = (by: Setter, name: string, post: Post): string | null => {
  if (!canSetPosts(by.role)) return REFUSED;
  const s = staffRecord(name); if (!s || s.dept !== "Security") return "That person does not work in Security.";
  if (s.agency && !outsidePosts().includes(post)) return `${s.name} comes from ${s.agency}, whose guards work ${guardRules().control ? "the gate, the patrol and the control room" : "the gate and the patrol"} only.`;
  logSettings(by.name ?? "IT", "Security posts", [[s.name, postOf(s.name), post]]);
  s.post = post; return null;
};
export const setPostRight = (by: Setter, post: Post, right: PostRight, on: boolean): string | null => {
  if (!canSetPosts(by.role)) return REFUSED;
  const next = RULES[post].filter(r => r !== right); if (on) next.push(right);
  // Someone must always be able to let a held car out.
  if (right === "release" && !on && !POSTS.some(p => p !== post && RULES[p].includes("release"))) return "At least one post must be able to let a held car out.";
  if (RULES[post].includes(right) !== on) logSetting({ by: by.name ?? "IT", area: "Security posts", what: `${post}: ${RIGHTS.find(r => r.id === right)?.name ?? right}`, before: on ? "Off" : "On", after: on ? "On" : "Off" });
  RULES[post] = next; return null;
};

// ── Places: where someone stands on a shift. A post is the job a person holds; the roster says which place they cover each day.
export const PLACES = ["Main gate", "Patrol", "Control room", "Supervisor"] as const;
export type Place = (typeof PLACES)[number];
/** The place in a sentence: "at the main gate", "on patrol". */
export const placeWords: Record<Place, string> = { "Main gate": "at the main gate", Patrol: "on patrol", "Control room": "in the control room", Supervisor: "as supervisor" };
const USUAL: Record<Post, Place> = { "Gate officer": "Main gate", "Patrol officer": "Patrol", "Control room": "Control room", "Security supervisor": "Supervisor", "Security manager": "Supervisor" };
export const usualPlace = (name: string): Place => USUAL[postOf(name)];
// What a post must open before its holder can cover a place: a guard who can't open the gate's page can't run the gate.
const PLACE_NEEDS: Partial<Record<Place, PostRight>> = { "Main gate": "gate", "Control room": "keys", Supervisor: "release" };
export const canStandAt = (name: string, place: Place) => { if (agencyOf(name) && (place === "Supervisor" || (place === "Control room" && !guardRules().control))) return false; const right = PLACE_NEEDS[place]; return !right || RULES[postOf(name)].includes(right); };

/** The fewest people each place needs on each shift. 0 means nobody is needed then. Set in Setup, Security posts. */
type Needs = Record<ShiftName, number>;
const NEEDS: Record<Place, Needs> = {
  "Main gate": { Morning: 1, Afternoon: 1, Night: 1 }, Patrol: { Morning: 0, Afternoon: 1, Night: 1 },
  "Control room": { Morning: 1, Afternoon: 0, Night: 1 }, Supervisor: { Morning: 0, Afternoon: 0, Night: 0 },
};
export const placeNeed = (place: Place, shift: ShiftName) => NEEDS[place][shift];
/** Everyone Security needs on a shift, which is what the shared roster checks. */
export const securityNeed = (shift: ShiftName) => PLACES.reduce((n, p) => n + NEEDS[p][shift], 0);
export const setPlaceNeed = (by: Setter, place: Place, shift: ShiftName, people: number): string | null => {
  if (!canSetPosts(by.role)) return REFUSED;
  if (!Number.isInteger(people) || people < 0 || people > 20) return `Enter how many people the ${place.toLowerCase()} needs, from 0 to 20.`;
  logSettings(by.name ?? "IT", "Security posts", [[`People at ${place.toLowerCase()}, ${shift.toLowerCase()}`, String(NEEDS[place][shift]), String(people)]]);
  NEEDS[place][shift] = people; return null;
};

keep("posts", { RULES });
keep("postNeeds", { NEEDS });

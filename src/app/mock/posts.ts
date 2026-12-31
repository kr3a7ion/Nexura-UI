// Security posts: where each security person works, and what that post opens. A gate officer writes cars in and out and
// sees nothing about guests; keys, doors and the full vehicle log are for the posts that need them. IT and hotel managers
// set the posts (Security Posts). Everyone outside Security is untouched by this file.
// shortcut: only the web app checks this; the hotel server must refuse the same data the same way.
import { keep } from "../saved";
import { canChangeSetup, logSetting, logSettings } from "./settingsLog";
import { staffAll, staffRecord } from "./staff";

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
export const gateOnly = (name: string, role: string) => role === "SEC" && RULES[postOf(name)].every(r => r === "gate" || r === "questions");

// What each of Security's screens needs. A screen not listed follows the usual role access.
const SCREEN_NEEDS: Record<string, PostRight[]> = {
  "gate": ["gate", "questions"], "vehicle-log": ["log", "release"], "dept-access-security": ["keys"], "key-card": ["keys"], "pin-management": ["keys"],
  "key-card-log": ["keys"], "staff-keys": ["keys"], "door-history": ["keys"], "room-access": ["alarms", "keys"], "sec-handover": ["alarms", "keys"],
};
// The front desk and IT share this department's menu for keys and locks, but the cars are Security's.
const ONLY_SECURITY = ["gate", "vehicle-log"];
export const postOpens = (name: string, role: string, screen: string) =>
  role === "MGT" || (role !== "SEC" ? !ONLY_SECURITY.includes(screen) : !SCREEN_NEEDS[screen] || SCREEN_NEEDS[screen].some(r => postAllows(name, role, r)));

// Which alerts reach which post. An alert not listed reaches everyone in Security.
const ALERT_NEEDS: Record<string, PostRight> = {
  "door.alarm": "alarms", "lock.offline": "alarms", "dnd.welfare": "alarms", "device.lost": "keys", "staffkey.overdue": "keys", "staffkey.stopped": "keys",
  "gate.asked": "questions", "gate.held": "release", "gate.unanswered": "release", "gate.noCar": "release", "gate.stillInside": "release",
};
export const postHears = (name: string, role: string, event: string) => role !== "SEC" || !ALERT_NEEDS[event] || postAllows(name, role, ALERT_NEEDS[event]);

type Setter = { name?: string; role: string };
export const canSetPosts = canChangeSetup;
const REFUSED = "Only IT and hotel managers set security posts.";
export const securityPeople = () => staffAll().filter(s => s.dept === "Security" && s.status !== "Left");
export const setPost = (by: Setter, name: string, post: Post): string | null => {
  if (!canSetPosts(by.role)) return REFUSED;
  const s = staffRecord(name); if (!s || s.dept !== "Security") return "That person does not work in Security.";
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

keep("posts", { RULES });

// Chat (PRD E4): a thread for each working department and one for each pair of people. Messages land in the same
// inbox as the bell's notices (mock/inbox.ts). Each person reads a message for themselves: Chioma opening a message to
// Front Office does not mark it read for Amina.
// shortcut: messages live in this browser tab until reload; the hotel server stores them and pushes them to every device.
import { keep } from "../saved";
import { EMPTY_HOTEL, type Role } from "../constants";
import { DEPARTMENTS, departmentsOn, type Department, type DepartmentId } from "../suite/departments";
import { staffRecord } from "./staff";

export type Thread = { id: string; kind: "department" | "direct"; dept?: DepartmentId; people?: [string, string] };
export type Message = { id: number; thread: string; by: string; text: string; at: number; readBy: string[] };
type By = { name: string; role: Role };

const MAX = 2000;
/** Departments that are teams people work in; reports and settings are places, not teams. */
const NOT_TEAMS: DepartmentId[] = ["communications", "reports", "properties-settings", "hr"];
export const teamDepartments = () => departmentsOn().filter(d => !NOT_TEAMS.includes(d.id));
const dept = (id?: DepartmentId) => DEPARTMENTS.find(d => d.id === id);
/** Roles that belong to a department's team. Managers read every thread but are not members of each. */
const members = (d: Department) => d.roles.filter(r => r !== "MGT");

export const deptThread = (id: DepartmentId): Thread => ({ id: `dept:${id}`, kind: "department", dept: id });
export const directThread = (a: string, b: string): Thread => { const p = [a, b].sort() as [string, string]; return { id: `dm:${p[0]}|${p[1]}`, kind: "direct", people: p }; };
export const threadOf = (id: string): Thread | undefined => {
  if (id.startsWith("dept:")) { const d = teamDepartments().find(x => x.id === id.slice(5)); return d ? deptThread(d.id) : undefined; } // only teams have threads
  if (id.startsWith("dm:")) { const [a, b] = id.slice(3).split("|"); return a && b ? directThread(a, b) : undefined; }
  return undefined;
};
export const threadTitle = (t: Thread, me: string) =>
  t.kind === "department" ? dept(t.dept)?.name ?? "Department" : (t.people!.find(p => p !== me) ?? me) + (staffRecord(t.people!.find(p => p !== me) ?? "")?.status === "Left" ? " (left)" : "");

let LIST: Message[] = [];
let nextId = 1;
const left = (name: string) => staffRecord(name)?.status === "Left";

/** Who may read a thread: a direct thread's two people; a department's team, managers, and anyone who wrote in it. */
export const canSee = (t: Thread, name: string, role: Role) =>
  t.kind === "direct" ? t.people!.includes(name)
    : role === "MGT" || members(dept(t.dept)!).includes(role) || LIST.some(m => m.thread === t.id && m.by === name);
/** Whether a message there counts as unread for this person: their own team's thread or a message to them. Managers: only to them. */
export const counts = (t: Thread, name: string, role: Role) =>
  t.kind === "direct" ? t.people!.includes(name) : role !== "MGT" && members(dept(t.dept)!).includes(role);

const send = (by: By, t: Thread, text: string): Message | string => {
  if (left(by.name)) return "You are no longer on the staff list.";
  const body = text.trim();
  if (!body) return "Write a message first.";
  if (body.length > MAX) return "Keep a message under 2,000 characters.";
  const m: Message = { id: nextId++, thread: t.id, by: by.name, text: body, at: Date.now(), readBy: [by.name] };
  LIST = [...LIST, m];
  changed();
  return m;
};
export const sendToDepartment = (by: By, id: DepartmentId, text: string): Message | string => {
  if (!teamDepartments().some(d => d.id === id)) return "Choose a department to write to.";
  return send(by, deptThread(id), text);
};
export const sendToPerson = (by: By, to: string, text: string): Message | string => {
  if (!staffRecord(to)) return "Choose someone on the staff list.";
  if (left(to)) return `${to} has left and can't be messaged.`;
  if (to === by.name) return "Choose someone other than yourself.";
  return send(by, directThread(by.name, to), text);
};
/** Replies in a thread the person can read. */
export const reply = (by: By, threadId: string, text: string): Message | string => {
  const t = threadOf(threadId);
  if (!t || !canSee(t, by.name, by.role)) return "You can't write in that conversation.";
  if (t.kind === "direct") return sendToPerson(by, t.people!.find(p => p !== by.name)!, text);
  return send(by, t, text);
};

export const isUnread = (m: Message, name: string) => !m.readBy.includes(name);
export const messagesIn = (threadId: string, name: string, role: Role) => {
  const t = threadOf(threadId);
  return t && canSee(t, name, role) ? LIST.filter(m => m.thread === threadId) : [];
};
export const markThreadRead = (threadId: string, name: string) => {
  let any = false;
  LIST.forEach(m => { if (m.thread === threadId && isUnread(m, name)) { m.readBy.push(name); any = true; } });
  if (any) changed();
};

/** Every thread a person can read, newest activity first, with the count of their unread messages there. */
export const threadsFor = (name: string, role: Role) => {
  const ids = new Set<string>([
    ...teamDepartments().map(d => deptThread(d.id)).filter(t => canSee(t, name, role) && (role !== "MGT" || LIST.some(m => m.thread === t.id))).map(t => t.id),
    ...LIST.filter(m => m.thread.startsWith("dm:") && threadOf(m.thread)!.people!.includes(name)).map(m => m.thread),
  ]);
  return [...ids].map(id => {
    const thread = threadOf(id)!, msgs = LIST.filter(m => m.thread === id), last = msgs[msgs.length - 1];
    const unread = counts(thread, name, role) ? msgs.filter(m => isUnread(m, name)).length : 0;
    return { thread, title: threadTitle(thread, name), last, unread };
  }).sort((a, b) => (b.last?.at ?? 0) - (a.last?.at ?? 0));
};
/** Messages for a person's inbox: in threads they can read, not their own. */
export const messagesFor = (name: string, role: Role) =>
  LIST.filter(m => m.by !== name && canSee(threadOf(m.thread)!, name, role));

// Lets screens and the bell redraw when a message arrives; the same pattern as notify.ts.
const listeners = new Set<() => void>();
let version = 0;
const changed = () => { version++; listeners.forEach(l => l()); };
export const subscribeMessages = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const messagesVersion = () => version;

// The demo morning's chat, from people on the staff list. A fresh hotel starts with none.
const ago = (min: number) => Date.now() - min * 60000;
const seed = (thread: Thread, by: string, text: string, min: number) => LIST.push({ id: nextId++, thread: thread.id, by, text, at: ago(min), readBy: [by] });
if (!EMPTY_HOTEL) {
seed(deptThread("housekeeping"), "Ngozi Okonkwo", "Morning all. Floor 2 first today, VIP in 210 at noon.", 190);
seed(deptThread("housekeeping"), "Amaka Osei", "Running low on bath mats. I have asked the store.", 105);
seed(deptThread("front-office"), "Amina Yusuf", "Early arrival in 207 at 11:00. Can Housekeeping do it first?", 55);
seed(deptThread("maintenance"), "Emeka Obi", "The lift on block B is back in service.", 95);
seed(directThread("Ngozi Okonkwo", "Fatima Musa"), "Ngozi Okonkwo", "Can you cover the 3rd floor linen count?", 47);
}

keep("messages", { get LIST() { return LIST; }, set LIST(v) { LIST = v; }, get nextId() { return nextId; }, set nextId(v) { nextId = v; } });

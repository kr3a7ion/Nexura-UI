// Announcements (PRD E4): a manager tells everyone, or a team lead tells their own team. Each one reaches the
// inbox as a notice, and the poster can see who has seen it.
import { keep } from "../saved";
import { EMPTY_HOTEL, type Role } from "../constants";
import { ALL_ROLES } from "./roleAccess";
import { DEPARTMENTS, roleOpens, type DepartmentId } from "../suite/departments";
import { markRead, noticesFor, notify } from "./notify";
import { staffRecord } from "./staff";
import { teamDepartments } from "./messages";

export type Announcement = { id: number; title: string; body: string; to: "everyone" | DepartmentId[]; by: string; at: number; seenBy: string[] };
type By = { name: string; role: Role };
export const TITLE_MAX = 120;

let LIST: Announcement[] = [];
let nextId = 1;
// Roles follow Properties & Settings: a role given a department hears its announcements.
const rolesOf = (ids: DepartmentId[]): Role[] => ALL_ROLES.filter(r => r !== "MGT" && DEPARTMENTS.some(d => ids.includes(d.id) && roleOpens(r, d)));
/** The teams this person's sign-in role works in. */
const ownTeams = (role: Role) => teamDepartments().filter(d => roleOpens(role, d)).map(d => d.id);

export const postAnnouncement = (by: By, a: { title: string; body: string; to: "everyone" | DepartmentId[] }): Announcement | string => {
  const me = staffRecord(by.name);
  if (me?.status === "Left") return "You are no longer on the staff list.";
  const lead = me && me.level !== "Staff";
  if (by.role !== "MGT" && !lead) return "Only a manager or team lead posts announcements.";
  if (by.role !== "MGT" && (a.to === "everyone" || a.to.some(id => !ownTeams(by.role).includes(id)))) return "You can post to your own department only.";
  if (a.to !== "everyone" && !a.to.length) return "Choose who it is for.";
  if (a.title.trim().length < 3) return "Give the announcement a title.";
  if (a.title.trim().length > TITLE_MAX) return `Keep the title under ${TITLE_MAX} characters.`;
  if (a.body.trim().length > 2000) return "Keep an announcement under 2,000 characters.";
  const post: Announcement = { id: nextId++, title: a.title.trim(), body: a.body.trim(), to: a.to, by: by.name, at: Date.now(), seenBy: [by.name] };
  LIST = [post, ...LIST];
  const roles = a.to === "everyone" ? [...new Set(DEPARTMENTS.flatMap(d => d.roles))].filter(r => r !== "MGT") : rolesOf(a.to);
  notify("announcement.posted", { title: post.title, body: post.body, roles, link: { screen: "announcements", label: "Announcements", param: String(post.id) }, by: by.name });
  return post;
};

export const announcementsFor = (name: string, role: Role) =>
  LIST.filter(a => role === "MGT" || a.by === name || a.to === "everyone" || rolesOf(a.to).includes(role));
const isFor = (a: Announcement, role: Role) => a.to === "everyone" || rolesOf(a.to).includes(role);
/** Someone it was for has seen it; that also reads its notice in their inbox. Others reading it don't count. */
export const markSeen = (id: number, name: string, role: Role) => {
  const a = LIST.find(x => x.id === id); if (!a || !isFor(a, role) || name === a.by) return;
  if (!a.seenBy.includes(name)) a.seenBy.push(name);
  noticesFor(name, role).filter(n => n.event === "announcement.posted" && n.link?.param === String(id)).forEach(n => markRead(n.id, name));
};
export const seenBy = (id: number) => LIST.find(x => x.id === id)?.seenBy.filter(n => n !== LIST.find(x => x.id === id)?.by) ?? [];
/** Who it was for and hasn't seen it yet, from the staff list. */
export const notSeenBy = (id: number, everyone: { name: string; role: Role }[]) => {
  const a = LIST.find(x => x.id === id); if (!a) return [];
  return everyone.filter(p => p.name !== a.by && !a.seenBy.includes(p.name) && (a.to === "everyone" || rolesOf(a.to).includes(p.role))).map(p => p.name);
};

// The demo has one from the manager this morning, posted the same way as any other so it reaches everyone's inbox.
if (!EMPTY_HOTEL) postAnnouncement({ name: "Adaeze Okonkwo", role: "MGT" }, { title: "Night audit moves to 23:30 this week", body: "Finance is closing the quarter. Front Office, please have all bills settled by 23:00.", to: "everyone" });

keep("announcements", { get LIST() { return LIST; }, set LIST(v) { LIST = v; }, get nextId() { return nextId; }, set nextId(v) { nextId = v; } });

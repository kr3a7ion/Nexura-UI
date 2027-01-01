// Requests that need a manager or a department lead to say yes. The person asking keeps working;
// the request waits on the approver's dashboard, and the change happens only when it is approved.
// The request holds the change by name with its details, so it can be stored and still be made after a refresh.
import { keep } from "../saved";
import type { Role } from "../constants";
import { notify } from "./notify";
import { atWork } from "./staff";

// Only decisions that give money away need a second person; check-in and check-out never wait.
// Purchase: something bought outside the store for a maintenance job, above the supervisor's limit.
// Remote unlock and Room entry are not money: opening a door for the wrong person, or going in to a guest who asked not
// to be disturbed, is a safety matter.
export type ApprovalKind = "Rate override" | "Discount" | "Purchase" | "Void" | "Comp" | "Refund" | "Write-off" | "Remote unlock" | "Room entry";
export type Approval = {
  id: string; kind: ApprovalKind; dept: string; ref: string; title: string; detail: string; reason: string;
  requestedBy: string; at: string; status: "Waiting" | "Approved" | "Declined"; decidedBy?: string; note?: string;
  change: Change;
};
/** A change by name, with its details. */
export type Change = { name: string; args: unknown[] };
const CHANGES: Record<string, (approvedBy: string, ...args: any[]) => boolean> = {};
/** Names a change that waits for approval. `make` runs when someone approves, and returns false when it can no longer be
 *  made, for example the guest has left. The result builds the `change` of a request from plain details (ids, amounts, words). */
export const approvable = <A extends unknown[]>(name: string, make: (approvedBy: string, ...args: A) => boolean) => {
  CHANGES[name] = make;
  return (...args: A): Change => ({ name, args });
};

// Who may approve each department's requests. Setup changes this (mock/settings.ts).
const APPROVERS: Record<string, Role[]> = { "Front Office": ["MGT"] };
export const approverRoles = (dept: string) => APPROVERS[dept] ?? ["MGT"];
export const setApproverRoles = (dept: string, roles: Role[]) => { APPROVERS[dept] = roles.includes("MGT") ? roles : ["MGT", ...roles]; };
/** The departments whose requests wait for approval; only these have approvers to set. */
export const APPROVAL_DEPARTMENTS = ["Front Office", "Security", "Maintenance", "Restaurant & POS", "Finance", "Store House"];
// A department can also have people who approve because of the post they hold, for when a role is too wide: the
// Maintenance role covers technicians, but only its head of department approves its purchases. This list follows the
// post, so a new head of department approves from the day they start.
const BY_POST: Record<string, { label: string; who: () => string[] }> = {};
export const setApproverPeople = (dept: string, who: () => string[], label = "Department leads") => { BY_POST[dept] = { label, who }; };
/** Who approves because of their post, if the department has such a rule. Settings shows it, but can't remove it. */
export const approversByPost = (dept: string) => BY_POST[dept] ? { label: BY_POST[dept].label, people: BY_POST[dept].who() } : null;
// People named one by one on Setup, on top of those approving by post.
const NAMED: Record<string, string[]> = {};
export const approverNames = (dept: string) => NAMED[dept] ?? [];
/** Name extra approvers for a department. Managers, and anyone approving by post, still can. */
export const setApproverNames = (dept: string, names: string[]) => { NAMED[dept] = [...new Set(names)]; };
export const approverPeople = (dept: string) => [...new Set([...(BY_POST[dept]?.who() ?? []), ...approverNames(dept)])];
// A named approver who is on leave or gone does not approve; managers still can.
export const canApprove = (role: Role, dept: string, name?: string) => approverRoles(dept).includes(role) || (!!name && approverPeople(dept).includes(name) && atWork(name));

const NOT_MONEY: ApprovalKind[] = ["Remote unlock", "Room entry"];
const LIST: Approval[] = [];
let next = 1;
// Screens that show a request's status listen here, so the requester sees "Approved" or "Declined" the moment it happens.
const LISTENERS = new Set<() => void>();
export const onApprovalsChange = (fn: () => void) => { LISTENERS.add(fn); return () => { LISTENERS.delete(fn); }; };
const changed = () => LISTENERS.forEach(fn => fn());
const time = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

// One waiting request per kind and booking; asking again replaces the details of the waiting one.
export const requestApproval = (a: Omit<Approval, "id" | "at" | "status">) => {
  const waiting = LIST.find(x => x.kind === a.kind && x.ref === a.ref && x.status === "Waiting");
  if (waiting) { Object.assign(waiting, a, { at: time() }); changed(); return waiting; }
  const created: Approval = { ...a, id: `APR-${String(next++).padStart(3, "0")}`, at: time(), status: "Waiting" };
  LIST.unshift(created); changed();
  notify("approval.requested", { title: `${a.kind} to approve: ${a.title}`, body: `${a.detail}. ${a.reason}.`, roles: approverRoles(a.dept), people: approverPeople(a.dept), link: { screen: "suite-home", label: "Suite Home" } });
  return created;
};

/** Asks again for something that was declined, for example after sorting out what the manager questioned. */
export const askAgain = (id: string, by: string, why: string): string | null => {
  const a = LIST.find(x => x.id === id);
  if (!a || a.status !== "Declined" || LIST.some(x => x.kind === a.kind && x.ref === a.ref && x.status === "Waiting")) return "This has already been asked for again.";
  if (why.trim().length < 3) return "Say what changed since it was declined.";
  const { kind, dept, ref, title, detail, change } = a;
  requestApproval({ kind, dept, ref, title, detail, change, reason: why.trim(), requestedBy: by });
  return null;
};

export const waitingFor = (role: Role, name?: string) => LIST.filter(a => a.status === "Waiting" && canApprove(role, a.dept, name));

// Nobody approves their own request. Returns a reason when the decision is refused.
export const decide = (id: string, approve: boolean, by: string, role: Role, note = "") => {
  const a = LIST.find(x => x.id === id);
  if (!a || a.status !== "Waiting") return "This request has already been decided.";
  if (!canApprove(role, a.dept, by)) return "You cannot approve this department's requests.";
  if (a.requestedBy === by) return "Someone else must approve your own request.";
  // Approving something that can no longer be done (the guest left, the bill closed, the balance was paid) declines it instead.
  const tooLate = approve && !CHANGES[a.change.name]?.(by, ...a.change.args);
  if (tooLate) { approve = false; note = `This could no longer be done when it was approved, so it was declined.${NOT_MONEY.includes(a.kind) ? "" : " Settle it at Finance."}`; }
  Object.assign(a, { status: approve ? "Approved" : "Declined", decidedBy: by, note }); changed();
  notify("approval.decided", { title: `${a.kind} ${approve ? "approved" : "declined"}: ${a.title}`, body: approve ? `${by} approved: ${a.detail}.${note ? ` ${note}` : ""}` : `${by}: ${note}`, people: [a.requestedBy] });
  return tooLate ? note : null;
};

/** Takes back a request nobody has answered, when it is no longer needed. */
export const withdrawApproval = (id: string) => { const i = LIST.findIndex(a => a.id === id && a.status === "Waiting"); if (i >= 0) { LIST.splice(i, 1); changed(); } };
export const approvalById = (id: string) => LIST.find(a => a.id === id);

/** Every request of the given kinds, newest first, decided or not. */
export const approvalsOf = (kinds: ApprovalKind[]) => LIST.filter(a => kinds.includes(a.kind));

/** The latest request of this kind for one record (a folio line, a bill line, a purchase order), if any. */
export const approvalFor = (kind: ApprovalKind, ref: string) => LIST.find(a => a.kind === kind && a.ref === ref);
/** Every request about one guest's bill (discounts on the stay, voids on its lines), newest first. */
export const approvalsForStay = (stayId: string) => LIST.filter(a => a.ref === stayId || a.ref.startsWith(`${stayId}/`));

keep("approvals", { APPROVERS, NAMED, LIST, get next() { return next; }, set next(v) { next = v; } });

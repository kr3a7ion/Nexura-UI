import { keep } from "../saved";
import { LOGIN_ACCOUNTS, type LoginAccount, type LoginKind } from "./staffLogin";
import { departmentOfRole, departmentsOn } from "../suite/departments";
import { unhire, clearStaff, hireStaff, isHrOrManager, staffRecord } from "./staff";

// Sign-in rules. shortcut: accounts live in browser memory; the hotel server checks them (hashed) once sign-in is wired.
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

const ACCOUNTS: LoginAccount[] = LOGIN_ACCOUNTS.map(a => ({ ...a }));
const FAILS = new Map<string, { fails: number; until: number }>();
const RESERVED = new Set<string>();
/** The owner's one-time recovery code, by username. Made at first-run setup; a new one replaces it each time it is used. */
const RECOVERY = new Map<string, string>();

const norm = (username: string) => username.trim().toLowerCase();
const find = (username: string) => ACCOUNTS.find(a => a.username === norm(username));

export const accountsAll = () => ACCOUNTS;

const countFail = (key: string, now: number) => {
  const fails = (FAILS.get(key)?.fails ?? 0) + 1;
  FAILS.set(key, fails >= MAX_ATTEMPTS ? { fails: 0, until: now + LOCK_MS } : { fails, until: 0 });
};

export type SignInResult = { ok: true; account: LoginAccount; mustChange: boolean } | { ok: false; reason: string };

export function signIn(username: string, password: string, kind: LoginKind, now = Date.now()): SignInResult {
  const key = norm(username);
  const state = FAILS.get(key);
  if (state && state.until > now) return { ok: false, reason: "This username is locked for 15 minutes" };
  const account = find(key);
  if (!account || account.password !== password) {
    countFail(key, now);
    return { ok: false, reason: "Wrong username or password" };
  }
  if (account.closed) return { ok: false, reason: "This account is closed" };
  // The owner of this hotel, made at first-run setup, may use either address and lands in their hotel.
  if (account.kind !== kind && !(kind === "cloud" && RECOVERY.has(key))) return { ok: false, reason: kind === "staff" ? "Owners sign in at the owner address" : "Staff sign in at the hotel terminal" };
  FAILS.delete(key);
  return { ok: true, account, mustChange: !!account.mustChange };
}

/** When the lock on a username ends, or 0 if it is not locked. */
export const lockedUntil = (username: string, now = Date.now()) => { const s = FAILS.get(norm(username)); return s && s.until > now ? s.until : 0; };

/** Usernames locked after too many wrong passwords, and when each opens again. */
export const lockedUsernames = (now = Date.now()) => [...FAILS].filter(([, s]) => s.until > now).map(([username, s]) => ({ username, until: s.until }));
/** IT or a manager opens a locked username before its 15 minutes are up. */
export const unlockUsername = (by: { name: string; role: string }, username: string): string | null => {
  if (by.role !== "IT" && by.role !== "MGT") return "Only IT or a manager unlocks a username.";
  if (!lockedUntil(username)) return `${norm(username)} is not locked.`;
  FAILS.delete(norm(username)); return null;
};
/** Tries left before the username locks. */
export const triesLeft = (username: string) => MAX_ATTEMPTS - (FAILS.get(norm(username))?.fails ?? 0);

export function changePassword(username: string, current: string, next: string): string | null {
  const account = find(username);
  if (!account || account.password !== current) return "Your current password is wrong";
  if (next === current) return account.mustChange ? "Choose a password different from the temporary one" : "Choose a new password";
  if (next.length < 8) return "Use at least 8 characters";
  if (!/\d/.test(next)) return "Include at least one number";
  account.password = next;
  account.mustChange = false;
  return null;
}

export const accountStatus = (username: string): "Waiting for first sign-in" | "Active" | "Closed" =>
  find(username)?.closed ? "Closed" : find(username)?.mustChange ? "Waiting for first sign-in" : "Active";

const randomText = (length: number) => Array.from(crypto.getRandomValues(new Uint8Array(length)), b => ALPHABET[b % ALPHABET.length]).join("");
const temporaryPassword = () => randomText(10);

const ROLES: Record<string, [roleName: string, dept: string]> = {
  MGT: ["Hotel Manager", "Management"], FD: ["Front Desk", "Front Desk"], RSV: ["Reservations", "Front Desk"], HK: ["Housekeeping", "Housekeeping"],
  MX: ["Maintenance", "Maintenance"], RT: ["Restaurant", "Restaurant"], FIN: ["Finance", "Finance"], STH: ["Store House", "Store house"],
  SEC: ["Security", "Security"], IT: ["IT Administrator", "IT"], FLT: ["Fleet", "Fleet"], DRV: ["Driver", "Fleet"], HR: ["HR Officer", "HR"],
};

/** Roles that can open accounts themselves, so only a manager gives them. */
const MANAGER_GIVES = ["MGT", "IT", "HR"];
/** The sign-in roles, for pickers: code and the name people see. Roles of a department that is switched off are left out. */
export const roleOptions = (on = departmentsOn().map(d => d.id as string)) => Object.entries(ROLES).map(([code, [name]]) => ({ code, name }))
  .filter(r => { const dept = departmentOfRole(r.code); return !dept || on.includes(dept.id); });

/** Holds a username for an account still being set up (the owner, during first-run setup). */
export const reserveUsername = (username: string) => { RESERVED.add(norm(username)); };
export const releaseUsername = (username: string) => { RESERVED.delete(norm(username)); };
export const accountExists = (username: string) => !!find(username);
const taken = (username: string) => !!find(username) || RESERVED.has(norm(username));

/** A manager approving at someone else's screen. Reads the live accounts, so new managers and changed passwords count. */
export const isManagerLogin = (username: string, password: string) => {
  const a = find(username);
  return !!a && a.role === "MGT" && a.password === password && !a.mustChange && !a.closed;
};

const canManageAccounts = (by: { name: string; role: string }) =>
  staffRecord(by.name)?.status !== "Left" && (by.role === "MGT" || by.role === "IT" || staffRecord(by.name)?.dept === "HR");

/** A temporary password and a sign-in in one role. The caller has checked who asks. */
const openAccount = (name: string, username: string, role: string): { reason: string } | { username: string; temporaryPassword: string } => {
  if (!/^[a-z0-9]+([._-][a-z0-9]+)*$/.test(username)) return { reason: "Use only letters, numbers and dots in a username, for example tola.bello" };
  if (taken(username)) return { reason: "That username is taken" };
  const password = temporaryPassword();
  ACCOUNTS.push({ username, password, name, role, roleName: ROLES[role][0], destination: "hms", branches: 1, kind: "staff", mustChange: true });
  return { username, temporaryPassword: password };
};
/** A sign-in for an outside company's guard, in Security only. guards.ts checks who asks. */
export const openGuardAccount = (name: string) => {
  const base = norm(name).replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, ""); let username = base, n = 2;
  while (taken(username)) username = `${base}${n++}`;
  return openAccount(name, username, "SEC");
};

export function createAccount(by: { name: string; role: string }, input: { name: string; username: string; role: string }): { reason: string } | { username: string; temporaryPassword: string } {
  if (!canManageAccounts(by)) return { reason: "Only HR, IT or a manager can create accounts" };
  const username = norm(input.username);
  if (!input.name.trim() || !username) return { reason: "Enter a name and username" };
  const role = ROLES[input.role];
  if (!role) return { reason: "Choose a role" };
  if (MANAGER_GIVES.includes(input.role) && by.role !== "MGT") return { reason: "Only a manager can create manager, IT or HR accounts" };
  const name = input.name.trim();
  if (staffRecord(name)?.agency && input.role !== "SEC") return { reason: "An outside company's guard works in Security only" };
  const made = openAccount(name, username, input.role); if ("reason" in made) return made;
  hireStaff({ name, role: role[0], dept: role[1], level: input.role === "MGT" ? "Manager" : "Staff" });
  return made;
}

/** Accounts nobody has signed in to yet, with their temporary passwords, for whoever is setting the hotel up. */
export const newAccounts = () => ACCOUNTS.filter(a => a.kind === "staff" && a.mustChange && !a.closed);
/** Takes back an account added by mistake during setup. Once the person has signed in, HR marks them as left instead. */
export function removeNewAccount(by: { name: string; role: string }, username: string): string | null {
  if (by.role !== "MGT") return "Only a manager removes an account";
  const a = newAccounts().find(x => x.username === norm(username));
  if (!a) return "That person has already signed in";
  ACCOUNTS.splice(ACCOUNTS.indexOf(a), 1); unhire(a.name);
  return null;
}

/** Someone forgot their password: HR, IT or a manager gives them a new temporary one, which they replace at sign-in. */
export function resetPassword(by: { name: string; role: string }, username: string): { reason: string } | { username: string; temporaryPassword: string } {
  if (!canManageAccounts(by)) return { reason: "Only HR, IT or a manager can reset passwords" };
  const a = find(username);
  if (!a || a.kind !== "staff") return { reason: "There is no staff account with that username" };
  if (a.closed) return { reason: "That account is closed" };
  if (a.name === by.name) return { reason: "Someone else resets your password" };
  if ((a.role === "MGT" || a.role === "IT") && by.role !== "MGT") return { reason: "Only a manager can reset a manager's or IT's password" };
  Object.assign(a, { password: temporaryPassword(), mustChange: true });
  FAILS.delete(a.username);
  return { username: a.username, temporaryPassword: a.password };
}

const newRecoveryCode = (username: string) => { const code = randomText(12).toUpperCase().match(/.{4}/g)!.join("-"); RECOVERY.set(norm(username), code); return code; };
/** The code without the dashes, which people leave out or type as spaces. */
const plain = (code: string) => code.replace(/[^a-z0-9]/gi, "").toUpperCase();
export const hasRecoveryCode = () => RECOVERY.size > 0;
/** The owner forgot their password and no other manager can reset it: the code from setup lets them choose a new one.
 *  Wrong codes count towards the same 15-minute lock as wrong passwords. */
export function recoverAccount(username: string, code: string, password: string, now = Date.now()): { reason: string } | { newCode: string } {
  const key = norm(username), a = find(key);
  if (lockedUntil(key, now)) return { reason: "This username is locked for 15 minutes" };
  if (password.length < 8 || !/\d/.test(password)) return { reason: "Use at least 8 characters, with a number" };
  if (!a || a.closed || !RECOVERY.has(key) || plain(RECOVERY.get(key)!) !== plain(code)) { countFail(key, now); return { reason: "Wrong username or recovery code" }; }
  Object.assign(a, { password, mustChange: false });
  FAILS.delete(key);
  return { newCode: newRecoveryCode(key) };
}

/** A person's staff sign-in, if they have one. */
export const accountOf = (name: string) => ACCOUNTS.find(a => a.name === name && a.kind === "staff");
const openManagers = () => ACCOUNTS.filter(a => a.kind === "staff" && a.role === "MGT" && !a.closed);
/** Would closing or moving this account leave the hotel with no manager? */
export const isLastManager = (username: string) => { const m = openManagers(); return m.length === 1 && m[0].username === norm(username); };

/** Stops an account signing in (HR marked the person as left). */
export const closeAccount = (username: string) => { const a = find(username); if (a) a.closed = true; };

/** HR or a manager moves someone to another sign-in role. It takes effect at their next sign-in. */
export function setAccountRole(by: { name: string; role: string }, username: string, role: string): string | null {
  if (!isHrOrManager(by) || accountOf(by.name)?.closed) return "Only HR or a manager can change roles.";
  const a = find(username);
  if (!a || a.kind !== "staff") return "There is no staff account with that username.";
  if (a.name === by.name) return "Nobody changes their own role.";
  if (a.closed) return "That account is closed.";
  const next = ROLES[role];
  if (!next) return "Choose a role.";
  if (staffRecord(a.name)?.agency && role !== "SEC") return "An outside company's guard works in Security only.";
  if ([role, a.role].some(r => MANAGER_GIVES.includes(r)) && by.role !== "MGT") return "Only a manager can give the manager, IT or HR role.";
  if (role !== "MGT" && isLastManager(a.username)) return "The hotel needs at least one manager account.";
  Object.assign(a, { role, roleName: next[0] });
  // The staff record follows the role, as when the account was made: their department, and level when it moves.
  const r = staffRecord(a.name);
  if (r && r.dept !== next[1]) Object.assign(r, { dept: next[1], level: role === "MGT" ? "Manager" : "Staff" });
  else if (r && role === "MGT") r.level = "Manager";
  return null;
}

/** Owner account made by first-run setup; the owner chose the password, so no change is forced. Returns their recovery code. */
export function addOwnerAccount(input: { name: string; username: string; password: string }): { reason: string } | { recoveryCode: string } {
  const username = norm(input.username);
  if (find(username)) return { reason: "That username is taken" };
  RESERVED.delete(username);
  ACCOUNTS.push({ username, password: input.password, name: input.name.trim(), role: "MGT", roleName: "Hotel Manager", destination: "hms", branches: 1, kind: "staff" });
  hireStaff({ name: input.name.trim(), role: "Hotel Manager", dept: "Management", level: "Manager" });
  return { recoveryCode: newRecoveryCode(username) };
}

/** Clears every account (first-run setup on a fresh server). */
export const clearAccounts = () => { ACCOUNTS.length = 0; FAILS.clear(); RESERVED.clear(); RECOVERY.clear(); clearStaff(); };

keep("accounts", { ACCOUNTS, FAILS, RESERVED, RECOVERY });

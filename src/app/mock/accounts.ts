import { LOGIN_ACCOUNTS, type LoginAccount, type LoginKind } from "./staffLogin";
import { staffRecord } from "./staff";

// Sign-in rules. shortcut: accounts live in browser memory; the hotel server checks them (hashed) once sign-in is wired.
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

const ACCOUNTS: LoginAccount[] = LOGIN_ACCOUNTS.map(a => ({ ...a }));
const FAILS = new Map<string, { fails: number; until: number }>();

const norm = (username: string) => username.trim().toLowerCase();
const find = (username: string) => ACCOUNTS.find(a => a.username === norm(username));

export const accountsAll = () => ACCOUNTS;

export type SignInResult = { ok: true; account: LoginAccount; mustChange: boolean } | { ok: false; reason: string };

export function signIn(username: string, password: string, kind: LoginKind, now = Date.now()): SignInResult {
  const key = norm(username);
  const state = FAILS.get(key);
  if (state && state.until > now) return { ok: false, reason: "This username is locked for 15 minutes" };
  const account = find(key);
  if (!account || account.password !== password) {
    const fails = (state?.fails ?? 0) + 1;
    FAILS.set(key, fails >= MAX_ATTEMPTS ? { fails: 0, until: now + LOCK_MS } : { fails, until: 0 });
    return { ok: false, reason: "Wrong username or password" };
  }
  if (account.kind !== kind) return { ok: false, reason: kind === "staff" ? "Owners sign in at the owner address" : "Staff sign in at the hotel terminal" };
  FAILS.delete(key);
  return { ok: true, account, mustChange: !!account.mustChange };
}

/** When the lock on a username ends, or 0 if it is not locked. */
export const lockedUntil = (username: string, now = Date.now()) => { const s = FAILS.get(norm(username)); return s && s.until > now ? s.until : 0; };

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

// "Closed" comes with HR's "mark as left" (PRD E3).
export const accountStatus = (username: string): "Waiting for first sign-in" | "Active" =>
  find(username)?.mustChange ? "Waiting for first sign-in" : "Active";

const temporaryPassword = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join("");
};

const ROLE_NAMES: Record<string, string> = { MGT: "Hotel Manager", FD: "Front Desk", RSV: "Reservations", HK: "Housekeeping", MX: "Maintenance", RT: "Restaurant", FIN: "Finance", STH: "Store House", SEC: "Security", IT: "IT Administrator", FLT: "Fleet", DRV: "Driver" };

export function createAccount(by: { name: string; role: string }, input: { name: string; username: string; role: string }): { reason: string } | { username: string; temporaryPassword: string } {
  const allowed = by.role === "MGT" || by.role === "IT" || staffRecord(by.name)?.dept === "HR";
  if (!allowed) return { reason: "Only HR, IT or a manager can create accounts" };
  const username = norm(input.username);
  if (!input.name.trim() || !username) return { reason: "Enter a name and username" };
  if (find(username)) return { reason: "That username is taken" };
  const password = temporaryPassword();
  ACCOUNTS.push({ username, password, name: input.name.trim(), role: input.role, roleName: ROLE_NAMES[input.role] ?? input.role, destination: "hms", branches: 1, kind: "staff", mustChange: true });
  return { username, temporaryPassword: password };
}

/** Owner account made by first-run setup; the owner chose the password, so no change is forced. */
export function addOwnerAccount(input: { name: string; username: string; password: string }) {
  ACCOUNTS.push({ username: norm(input.username), password: input.password, name: input.name.trim(), role: "MGT", roleName: "Hotel Manager", destination: "hms", branches: 1, kind: "staff" });
}

/** Clears every account (first-run setup on a fresh server). */
export const clearAccounts = () => { ACCOUNTS.length = 0; FAILS.clear(); };

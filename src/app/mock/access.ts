// Guest keys, as TTLock locks take them: cards encoded at the desk and door passcodes (phone eKeys come with the Android
// app). A key belongs to a stay. It is valid until the stay's departure day at its check-out time, worked out from the
// stay rather than stored, so a late check-out extends every key with no extra step. Check-out cancels them all.
// Every issue, cancel, loss and replacement is a line in an append-only key log that says who did it.
// Seeds use the business date and the stays in mock/frontOffice.ts; nothing here calls back into another department
// while loading.
import { keep } from "../saved";
import { EMPTY_HOTEL } from "../constants";
import { STAYS, stayDates } from "./frontOffice";
import { notify } from "./notify";
import { canChangeSetup, logSettings, SETUP_REFUSED } from "./settingsLog";
import { now } from "./maintenance";

/** Door Lock Settings. IT and hotel managers change them, under Setup; the check-out time
 *  (when guest keys stop) belongs to the property's setup. */
export type LockSettings = { cardsPerStay: number; passcodeLength: number; heldOpenMinutes: number; lowBattery: number };
const SETTINGS: LockSettings = { cardsPerStay: 4, passcodeLength: 6, heldOpenMinutes: 2, lowBattery: 20 };
export const lockSettings = () => SETTINGS;
const RANGE: Record<keyof LockSettings, [number, number, string]> = {
  cardsPerStay: [1, 8, "Cards per stay"], passcodeLength: [4, 8, "Passcode length"], heldOpenMinutes: [1, 10, "Held-open limit"], lowBattery: [5, 50, "Low battery level"],
};
export const setLockSettings = (by: string, role: string, next: LockSettings): string | null => {
  if (!canChangeSetup(role)) return SETUP_REFUSED;
  for (const k of Object.keys(RANGE) as (keyof LockSettings)[]) {
    const [lo, hi, label] = RANGE[k], v = next[k];
    if (!Number.isInteger(v) || v < lo || v > hi) return `${label} must be a whole number from ${lo} to ${hi}.`;
  }
  logSettings(by, "Locks and doors", (Object.keys(RANGE) as (keyof LockSettings)[]).map(k => [RANGE[k][2], String(SETTINGS[k]), String(next[k])]));
  Object.assign(SETTINGS, next); return null;
};
/** The lock system the property connects to, and how keys behave while it is unreachable. TTLock (cloud API, with a
 *  gateway for remote unlock and instant revoke) is the one HadaDesk is built for; the others are listed for properties
 *  that already own those locks. Nothing is sent to a lock system yet: that comes with the local server. */
export type LockProviderId = "ttlock" | "dormakaba" | "salto" | "onity" | "assa";
export type LockProvider = { id: LockProviderId; name: string; cards: boolean; pin: boolean; mobileKey: boolean; offline: boolean;
  remoteUnlock: boolean; auditRead: boolean; immediateRevoke: boolean; gateway: boolean; fields: { key: string; label: string; secret?: boolean }[] };
export const LOCK_PROVIDERS: LockProvider[] = [
  { id: "ttlock", name: "TTLock", cards: true, pin: true, mobileKey: true, offline: true, remoteUnlock: true, auditRead: true, immediateRevoke: true, gateway: true,
    fields: [{ key: "clientId", label: "Client ID" }, { key: "clientSecret", label: "Client secret", secret: true }, { key: "username", label: "TTLock account" }, { key: "password", label: "Account password", secret: true }] },
  { id: "dormakaba", name: "Dormakaba DCOM", cards: true, pin: true, mobileKey: true, offline: true, remoteUnlock: true, auditRead: true, immediateRevoke: true, gateway: true,
    fields: [{ key: "host", label: "Gateway host or IP" }, { key: "port", label: "Gateway port" }, { key: "username", label: "API username" }, { key: "password", label: "API password", secret: true }, { key: "hotelCode", label: "Hotel code" }] },
  { id: "salto", name: "Salto KS", cards: true, pin: true, mobileKey: true, offline: true, remoteUnlock: true, auditRead: true, immediateRevoke: false, gateway: false,
    fields: [{ key: "siteId", label: "Site ID" }, { key: "apiKey", label: "API key", secret: true }, { key: "siteSecret", label: "Site secret", secret: true }] },
  { id: "onity", name: "Onity HT24", cards: true, pin: false, mobileKey: false, offline: true, remoteUnlock: false, auditRead: false, immediateRevoke: false, gateway: false,
    fields: [{ key: "port", label: "Encoder port" }, { key: "interface", label: "Interface type" }] },
  { id: "assa", name: "ASSA ABLOY VingCard", cards: true, pin: true, mobileKey: true, offline: true, remoteUnlock: true, auditRead: true, immediateRevoke: true, gateway: true,
    fields: [{ key: "host", label: "Online server" }, { key: "port", label: "PMS interface port" }, { key: "propertyCode", label: "Property code" }, { key: "password", label: "System password", secret: true }] },
];
export type LockSystem = { provider: LockProviderId; credentials: Record<string, string>; queueWhenOffline: boolean; tellManagersOnOfflineStop: boolean; queueBufferMinutes: number };
const SYSTEM: LockSystem = { provider: "ttlock", credentials: { clientId: "", clientSecret: "", username: "", password: "" }, queueWhenOffline: true, tellManagersOnOfflineStop: true, queueBufferMinutes: 15 };
export const lockSystem = (): LockSystem => ({ ...SYSTEM, credentials: { ...SYSTEM.credentials } });
export const lockProvider = (id: LockProviderId = SYSTEM.provider) => LOCK_PROVIDERS.find(p => p.id === id)!;
/** The connection fields to show for a make: what was saved when it is the saved make, otherwise all empty. */
export const credentialsFor = (id: LockProviderId): Record<string, string> =>
  Object.fromEntries(lockProvider(id).fields.map(f => [f.key, id === SYSTEM.provider ? SYSTEM.credentials[f.key] ?? "" : ""]));
/** Saves the lock system. Same people as the key and lock rules; credentials keep only the fields that provider has. */
export const setLockSystem = (by: string, role: string, next: LockSystem): string | null => {
  if (!canChangeSetup(role)) return SETUP_REFUSED;
  const p = LOCK_PROVIDERS.find(x => x.id === next.provider);
  if (!p) return "Choose a lock system.";
  if (!Number.isInteger(next.queueBufferMinutes) || next.queueBufferMinutes < 0 || next.queueBufferMinutes > 120) return "The wait after check-out must be a whole number from 0 to 120 minutes.";
  if (SYSTEM.provider !== next.provider) logSettings(by, "Locks and doors", [["Lock system", LOCK_PROVIDERS.find(x => x.id === SYSTEM.provider)?.name ?? "None", p.name]]);
  const credentials = Object.fromEntries(p.fields.map(f => [f.key, (next.credentials[f.key] ?? "").trim()])), was = credentialsFor(next.provider), onOff = (v: boolean) => (v ? "On" : "Off");
  // A secret is never written to the record, only that it changed.
  logSettings(by, "Locks and doors", [
    ...p.fields.filter(f => was[f.key] !== credentials[f.key]).map(f => (f.secret ? [f.label, "Hidden", credentials[f.key] ? "New one saved" : "Removed"] : [f.label, was[f.key] || "Empty", credentials[f.key] || "Empty"]) as [string, string, string]),
    ["Queue keys while offline", onOff(SYSTEM.queueWhenOffline), onOff(next.queueWhenOffline)], ["Tell managers when a key can't be stopped", onOff(SYSTEM.tellManagersOnOfflineStop), onOff(next.tellManagersOnOfflineStop)],
    ["Wait after check-out", `${SYSTEM.queueBufferMinutes} minutes`, `${next.queueBufferMinutes} minutes`],
  ]);
  Object.assign(SYSTEM, { ...next, credentials });
  return null;
};
export type KeyKind = "Card" | "Passcode";
export type GuestKey = { id: string; kind: KeyKind; stayId: string; room: string; guest: string; serial?: string; code?: string;
  issuedAt: Date; issuedBy: string; status: "Active" | "Cancelled" | "Lost"; endedAt?: Date; endedBy?: string; reason?: string };
export type KeyEvent = "Issued" | "Cancelled" | "Reported lost";
export type KeyLogLine = { id: string; at: Date; keyId: string; kind: KeyKind; room: string; guest: string; event: KeyEvent; by: string; note?: string };

const KEYS: GuestKey[] = [];
const LOG: KeyLogLine[] = [];
let keySeq = 0, logSeq = 0;
const DEPARTED: Record<string, Date> = {}; // stays that have checked out: their keys stopped then
const DEPARTED_BY: Record<string, string> = {}; // who checked them out

/** The stay's departure: its check-out day ("24 Jun") at its check-out time ("11:00"). */
const departureOf = (stayId: string) => {
  const s = STAYS.find(x => x.id === stayId); if (!s) return DEPARTED[stayId];
  const d = stayDates(s).checkout, [h, m] = s.checkoutTime.split(":").map(Number); d.setHours(h, m);
  return isNaN(d.getTime()) ? undefined : d;
};
export const validUntil = (k: GuestKey) => k.endedAt ?? departureOf(k.stayId);
/** Active, or Expired once its stay's check-out time has passed without a check-out (the lock stops it either way). */
export const keyState = (k: GuestKey, t = now()) => k.status === "Active" && (validUntil(k)?.getTime() ?? Infinity) < t.getTime() ? "Expired" as const : k.status;

const log = (k: GuestKey, event: KeyEvent, by: string, note?: string, at = now()) =>
  LOG.unshift({ id: `KL-${String(++logSeq).padStart(4, "0")}`, at, keyId: k.id, kind: k.kind, room: k.room, guest: k.guest, event, by, note });
export const newPasscode = (room: string) => {
  // A passcode is unique among the active codes on that room's lock.
  const taken = new Set(KEYS.filter(k => k.room === room && k.kind === "Passcode" && k.status === "Active").map(k => k.code));
  const lo = 10 ** (SETTINGS.passcodeLength - 1);
  let code: string; do code = String(lo + crypto.getRandomValues(new Uint32Array(1))[0] % (9 * lo)); while (taken.has(code)); // opens a guest's door: not Math.random
  return code;
};
const issue = (stayId: string, kind: KeyKind, by: string, at = now(), note?: string) => {
  const s = STAYS.find(x => x.id === stayId)!;
  const cards = KEYS.filter(k => k.room === s.room && k.kind === "Card").length; // numbered by room across stays, so a serial names one card
  const k: GuestKey = { id: `KEY-${String(++keySeq).padStart(4, "0")}`, kind, stayId, room: s.room, guest: s.guest, issuedAt: at, issuedBy: by, status: "Active",
    ...(kind === "Card" ? { serial: `C-${s.room}-${cards + 1}` } : { code: newPasscode(s.room) }) };
  KEYS.push(k); log(k, "Issued", by, note, at); return k;
};
const end = (k: GuestKey, status: "Cancelled" | "Lost", by: string, reason?: string) => {
  Object.assign(k, { status, endedAt: now(), endedBy: by, reason }); log(k, status === "Lost" ? "Reported lost" : "Cancelled", by, reason);
};

// Every guest already in house has the card and passcode they were given at check-in.
for (const s of STAYS) { const at = stayDates(s).checkin; at.setHours(14); issue(s.id, "Card", "Front desk", at); issue(s.id, "Passcode", "Front desk", at); }

export const keys = () => KEYS;
export const keysFor = (stayId: string) => KEYS.filter(k => k.stayId === stayId);
export const keyById = (id: string) => KEYS.find(k => k.id === id);
/** When and by whom a stay was checked out (its keys stopped then); undefined while the guest is in house. */
export const checkOutRecord = (stayId: string) => DEPARTED[stayId] ? { at: DEPARTED[stayId], by: DEPARTED_BY[stayId] ?? "Front desk" } : undefined;
export const activeKeysFor = (stayId: string) => keysFor(stayId).filter(k => keyState(k) === "Active");
export const keyLog = () => LOG;

export type KeyChoice = { cards: number; passcode: boolean; code?: string };
/** At check-in: the cards encoded and the door passcode the desk chose, all until the departure check-out time.
 *  The code the guest was shown is kept, unless another active code on that lock already has it. */
export const issueStayKeys = (stayId: string, by: string, c: KeyChoice = { cards: 1, passcode: true }) => {
  const out = Array.from({ length: Math.min(Math.max(c.cards, 0), SETTINGS.cardsPerStay) }, () => issue(stayId, "Card", by));
  if (c.passcode) { const k = issue(stayId, "Passcode", by); const room = k.room;
    if (c.code && c.code.length === SETTINGS.passcodeLength && /^\d+$/.test(c.code) && !KEYS.some(x => x !== k && x.room === room && x.kind === "Passcode" && x.status === "Active" && x.code === c.code)) k.code = c.code;
    out.push(k); }
  return out;
};

export const addCard = (stayId: string, by: string): GuestKey | string => {
  if (!STAYS.some(s => s.id === stayId)) return "That guest is not in house.";
  if (activeKeysFor(stayId).filter(k => k.kind === "Card").length >= SETTINGS.cardsPerStay) return `A stay can hold ${SETTINGS.cardsPerStay} cards at once. Cancel one first.`;
  return issue(stayId, "Card", by);
};
const FEE = { lostCard: EMPTY_HOTEL ? 0 : 2000 };
/** What a guest pays for a lost card, before VAT; 0 when the hotel doesn't charge. Set in Front Office Setup. */
export const lostCardFee = () => FEE.lostCard;
export const setLostCardFee = (n: number) => { FEE.lostCard = n; };
/** A lost card stops working at once and a new one is encoded in its place. */
export const reportLost = (keyId: string, by: string, note?: string): GuestKey | string => {
  const k = KEYS.find(x => x.id === keyId);
  if (!k || keyState(k) !== "Active" || k.kind !== "Card") return "Only an active card can be reported lost.";
  end(k, "Lost", by, note?.trim() || undefined);
  notify("key.lost", { title: `Card for room ${k.room} reported lost`, body: `${k.serial} stopped. A new card was encoded for ${k.guest}.`, link: { screen: "key-card-log", label: "Key Log" } });
  return issue(k.stayId, "Card", by, now(), `In place of ${k.serial}`);
};
/** A new passcode for the stay; the old one stops at once (the guest shared it, or asked for a new one). */
export const replacePasscode = (stayId: string, by: string): GuestKey | string => {
  if (!STAYS.some(s => s.id === stayId)) return "That guest is not in house.";
  activeKeysFor(stayId).filter(k => k.kind === "Passcode").forEach(k => end(k, "Cancelled", by, "Replaced with a new passcode"));
  return issue(stayId, "Passcode", by);
};
export const cancelKey = (keyId: string, by: string, reason: string): string | null => {
  const k = KEYS.find(x => x.id === keyId);
  if (!k || keyState(k) !== "Active") return "That key is not active.";
  if (reason.trim().length < 3) return "Say why the key is being cancelled.";
  end(k, "Cancelled", by, reason.trim()); return null;
};
/** At check-out, in the same step: every key the stay holds stops. */
/** A room move: the old room's keys stop and the same set is issued for the new room. */
export const rekeyStay = (stayId: string, by: string, reason: string) => {
  const live = activeKeysFor(stayId);
  live.forEach(k => end(k, "Cancelled", by, reason));
  return issueStayKeys(stayId, by, { cards: Math.max(1, live.filter(k => k.kind === "Card").length), passcode: live.some(k => k.kind === "Passcode") || !live.length });
};
export const cancelStayKeys = (stayId: string, by: string) => {
  DEPARTED[stayId] = now();
  DEPARTED_BY[stayId] = by;
  keysFor(stayId).filter(k => k.status === "Active").forEach(k => end(k, "Cancelled", by, "Checked out"));
};
/** Stop every key a guest still in house holds, at once (a dispute, a safety matter). Says why; managers and the desk are told. */
export const stopAllKeys = (stayId: string, by: string, reason: string): number | string => {
  const live = activeKeysFor(stayId);
  if (!live.length) return "This guest has no active keys.";
  if (reason.trim().length < 3) return "Say why every key is being stopped.";
  live.forEach(k => end(k, "Cancelled", by, reason.trim()));
  notify("key.revoked", { title: `Every key for room ${live[0].room} stopped`, body: `${live[0].guest}. ${reason.trim()}`, link: { screen: "key-card", label: "Guest Keys" } });
  return live.length;
};

keep("access", { FEE, SETTINGS, SYSTEM, KEYS, LOG, DEPARTED, DEPARTED_BY, get keySeq() { return keySeq; }, set keySeq(v) { keySeq = v; }, get logSeq() { return logSeq; }, set logSeq(v) { logSeq = v; } });

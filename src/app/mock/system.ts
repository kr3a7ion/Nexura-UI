// The hotel server and its backups (PRD E7). Decision 3: the app shows the backups and runs one; a restore is done on
// the hotel server by IT with a manager there, so there is no restore here.
// shortcut: the server's readings are seeded; the hotel server reports them once it exists.
import { keep } from "../saved";
import { EMPTY_HOTEL } from "../constants";
import { now } from "./maintenance";
import { notify } from "./notify";

export const SERVER_VERSION = "2.14.1";
/** Above this share of the disk used, a backup is refused and IT is warned. */
export const DISK_FULL_PCT = 95;
export const DISK_WARN_PCT = 85;
const HOUR = 3_600_000;

const SERVER = { connected: !EMPTY_HOTEL, upSince: EMPTY_HOTEL ? now() : new Date(now().getTime() - 12 * 24 * HOUR), version: SERVER_VERSION, diskUsedPct: EMPTY_HOTEL ? 8 : 61, databaseMb: EMPTY_HOTEL ? 12 : 1840, waitingToSync: EMPTY_HOTEL ? 0 : 36 };
export const server = () => SERVER;

export type Backup = { id: number; at: Date; ok: boolean; sizeMb: number; by: string; reason?: string };
let seq = 0;
const at2am = (daysAgo: number) => { const d = new Date(now()); d.setDate(d.getDate() - daysAgo); d.setHours(2, 0, 0, 0); return d; };
// The demo keeps 30 nightly backups; last night's stopped because the backup drive was full.
const BACKUPS: Backup[] = EMPTY_HOTEL ? [] : Array.from({ length: 30 }, (_, i) => 30 - i).map(days => ({ id: ++seq, at: at2am(days), ok: days !== 0, sizeMb: 1700 + (30 - days) * 4, by: "Nightly" }));
if (!EMPTY_HOTEL) BACKUPS.push({ id: ++seq, at: at2am(0), ok: false, sizeMb: 0, by: "Nightly", reason: "The backup drive was full." });

/** Newest first. */
export const backups = () => BACKUPS.slice().reverse();
export const lastGoodBackup = () => backups().find(b => b.ok);
/** Hours since the last good backup, or null when there has never been one. */
export const backupAge = (t = now()) => { const b = lastGoodBackup(); return b ? (t.getTime() - b.at.getTime()) / HOUR : null; };

export const runBackup = (by: { name: string; role: string }): Backup | string => {
  if (by.role !== "IT" && by.role !== "MGT") return "Only IT or a manager runs a backup.";
  if (SERVER.diskUsedPct >= DISK_FULL_PCT) return `The server disk is ${SERVER.diskUsedPct}% full. Make room before backing up.`;
  const b: Backup = { id: ++seq, at: now(), ok: true, sizeMb: SERVER.databaseMb, by: by.name };
  BACKUPS.push(b); return b;
};
/** The server reports a backup that stopped; IT is told. */
export const recordFailedBackup = (reason: string) => {
  const b: Backup = { id: ++seq, at: now(), ok: false, sizeMb: 0, by: "Nightly", reason };
  BACKUPS.push(b);
  notify("backup.failed", { title: "The backup did not finish", body: reason, link: { screen: "backup-restore", label: "Server and backups" }, by: "Hotel server" });
  return b;
};
export const setDiskUsed = (pct: number) => { SERVER.diskUsedPct = Math.max(0, Math.min(100, Math.round(pct))); };

keep("system", { SERVER, BACKUPS, get seq() { return seq; }, set seq(v) { seq = v; } });

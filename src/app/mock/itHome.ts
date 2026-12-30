// IT's one list (PRD E7, concept A): everything that needs IT, most urgent first, read from the locks, sign-ins, backups,
// the server, devices and errors. Acceptance: a lock going offline is first, as Urgent.
import type { Screen } from "../constants";
import { accountStatus, accountsAll, lockedUsernames } from "./accounts";
import { NOT_SEEN_MIN, devices, deviceState, minutesSince } from "./devices";
import { doorEvents, locks, locksConnected, lowBattery, openAlarms } from "./doors";
import { errorsLog } from "./errors";
import { now } from "./maintenance";
import { LEVEL_ORDER, type Level } from "./notify";
import { DISK_FULL_PCT, DISK_WARN_PCT, backupAge, backups, lastGoodBackup, server } from "./system";

export type AttentionItem = { key: string; level: Level; title: string; detail: string; since?: Date; screen: Screen; label: string; target?: string };
const clock = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const lastEvent = (room: string, kind: string) => doorEvents(room).find(e => e.kind === kind)?.at;

export const itAttention = (t = now()): AttentionItem[] => {
  const items: AttentionItem[] = [];
  for (const l of locks()) {
    if (!l.online) items.push({ key: `lock-off-${l.room}`, level: "Urgent", title: `Room ${l.room} lock is offline`, detail: "Keys still open it, but remote unlock and new keys wait until it is back. Security has been told.", since: lastEvent(l.room, "Offline"), screen: "it-locks", label: "Locks", target: l.room });
    else if (l.battery < lowBattery()) items.push({ key: `lock-bat-${l.room}`, level: "High", title: `Room ${l.room} lock battery at ${l.battery}%`, detail: `Below the ${lowBattery()}% warning. Maintenance has a job to change it.`, since: lastEvent(l.room, "Low battery"), screen: "it-locks", label: "Locks", target: l.room });
  }
  for (const u of lockedUsernames()) // sign-ins run on the real clock
    items.push({ key: `user-${u.username}`, level: "High", title: `Username ${u.username} is locked`, detail: `Too many wrong passwords. It opens again at ${clock(new Date(u.until))}, or unlock it now.`, screen: "user-management", label: "Staff accounts", target: u.username });
  const age = backupAge(t), last = backups()[0];
  if (age === null) items.push({ key: "backup", level: "High", title: "No backup yet", detail: "Run the first backup now. After that the server backs up every night at 02:00.", screen: "backup-restore", label: "Server and backups" });
  else if (last && !last.ok) items.push({ key: "backup", level: "High", title: "The last backup did not finish", detail: `${last.reason ?? "It stopped."} The last good one is ${Math.round(age)} hours old.`, since: last.at, screen: "backup-restore", label: "Server and backups" });
  else if (age > 24) items.push({ key: "backup", level: "High", title: `Last backup is ${Math.round(age)} hours old`, detail: "Run a backup now.", screen: "backup-restore", label: "Server and backups" });
  const s = server();
  if (s.diskUsedPct >= DISK_WARN_PCT) items.push({ key: "disk", level: "High", title: `Server disk ${s.diskUsedPct}% full`, detail: "Backups stop when it is full. Clear old files or add a drive.", screen: "backup-restore", label: "Server and backups" });
  for (const d of devices()) {
    const st = deviceState(d, t);
    if (st === "To collect") items.push({ key: `dev-${d.id}`, level: "Normal", title: `Collect ${d.name} from ${d.givenTo}`, detail: `${d.givenTo} has left. Take the device back and give it to someone else.`, screen: "device-management", label: "Devices", target: d.id });
    else if (st === "Not seen") items.push({ key: `dev-${d.id}`, level: "Normal", title: `${d.name} not seen for ${minutesSince(d, t) >= 120 ? `${Math.floor(minutesSince(d, t) / 60)} hours` : `${minutesSince(d, t)} minutes`}`, detail: d.givenTo ? `Given to ${d.givenTo}.` : `Kept at ${d.place}, not given to anyone.`, since: d.lastSeen, screen: "device-management", label: "Devices", target: d.id });
    else if (st === "Old version") items.push({ key: `dev-${d.id}`, level: "Normal", title: `${d.name} on an old app version`, detail: `v${d.version} while the server runs v${s.version}. It updates when restarted.`, screen: "device-management", label: "Devices", target: d.id });
  }
  const today = errorsLog().filter(e => t.getTime() - e.at.getTime() < 24 * 3_600_000);
  if (today.length) items.push({ key: "errors", level: "Normal", title: `${today.length} screen ${today.length === 1 ? "error" : "errors"} in the last day`, detail: `Last on ${today[0].screen}: ${today[0].message}`, since: today[0].at, screen: "error-log", label: "Error log" });
  // Within a level the newest comes first, so what just happened is on top; items with no time go last.
  return items.sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level) || (b.since?.getTime() ?? 0) - (a.since?.getTime() ?? 0));
};

// Concept B: the system in layers, from the server out to the doors. A layer is amber ("warn") or red ("bad") when
// something in it is on IT's list; the home's "at a glance" column reads the same layers.
export type Tone = "ok" | "warn" | "bad";
export type Layer = { name: string; tone: Tone; headline: string; sub: string; figures: { value: string; label: string }[]; note: string; screen: Screen; label: string };
/** Sizes under 1 GB in MB, so a new server doesn't read "0.0 GB". */
export const size = (mb: number) => (mb < 1000 ? `${Math.round(mb)} MB` : `${(mb / 1000).toFixed(1)} GB`);
const hours = (h: number) => (h < 1 ? "under an hour" : `${Math.round(h)} ${Math.round(h) === 1 ? "hour" : "hours"}`);

export const itLayers = (t = now()): Layer[] => {
  const s = server(), upDays = Math.floor((t.getTime() - s.upSince.getTime()) / 86_400_000);
  const age = backupAge(t), last = backups()[0], good = lastGoodBackup(), kept = backups().filter(b => b.ok).length;
  const all = locks(), off = all.filter(l => !l.online), low = all.filter(l => l.online && l.battery < lowBattery()), alarms = openAlarms().length;
  const inUse = devices().filter(d => d.status === "In use"), states = inUse.map(d => deviceState(d, t));
  const seen = states.filter(x => x === "Seen" || x === "Old version").length, old = states.filter(x => x === "Old version").length;
  const unseen = inUse.filter(d => deviceState(d, t) === "Not seen"), lost = devices().filter(d => d.status === "Lost").length;
  const staff = accountsAll().filter(a => a.kind === "staff"), locked = lockedUsernames();
  const active = staff.filter(a => accountStatus(a.username) === "Active").length, firstDue = staff.filter(a => accountStatus(a.username) === "Waiting for first sign-in").length;
  const backupBad = age === null || !last?.ok || age > 24;
  const none = "Not connected yet", nothing = [{ value: "None", label: "readings yet" }];
  const layers: Layer[] = [
    { name: "Hotel server", tone: s.diskUsedPct >= DISK_FULL_PCT ? "bad" : s.diskUsedPct >= DISK_WARN_PCT ? "warn" : "ok",
      headline: upDays ? `Up ${upDays} ${upDays === 1 ? "day" : "days"}` : "Up since today", sub: `Disk ${s.diskUsedPct}% full, database ${size(s.databaseMb)}`,
      figures: [{ value: upDays ? `${upDays} ${upDays === 1 ? "day" : "days"}` : "Today", label: upDays ? "up" : "up since" }, { value: `${s.diskUsedPct}%`, label: "disk used" }, { value: `${size(s.databaseMb)}`, label: "database" }],
      note: `Version ${s.version}. ${s.waitingToSync ? `${s.waitingToSync} changes waiting to sync to head office, sent when online.` : "Nothing waiting to sync to head office."}`, screen: "backup-restore", label: "Server and backups" },
    { name: "Backups", tone: s.diskUsedPct >= DISK_FULL_PCT ? "bad" : backupBad ? "warn" : "ok",
      headline: age === null ? "None yet" : `${hours(age)} ago`, sub: `Next at 02:00, ${kept} kept`,
      figures: [{ value: age === null ? "None" : `${Math.round(age)} h`, label: "since the last" }, { value: String(kept), label: "kept" }, { value: "02:00", label: "next" }],
      note: (s.diskUsedPct >= DISK_FULL_PCT ? `Backups are stopped: the server disk is ${s.diskUsedPct}% full. Make room first. ` : "") + (age === null ? "No backup yet. Run the first one now." : last && !last.ok ? `The last backup stopped. ${last.reason ?? ""} The last good one finished ${good ? good.at.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}.` : age > 24 ? "The last good backup is more than a day old. Run one now." : `The last backup finished ${good!.at.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, ${size(good!.sizeMb)}.`),
      screen: "backup-restore", label: "Server and backups" },
    { name: "Door locks", tone: off.length || alarms ? "bad" : low.length ? "warn" : "ok",
      headline: `${all.length - off.length} of ${all.length} online`, sub: low.length ? `${low.length} ${low.length === 1 ? "battery" : "batteries"} below ${lowBattery()}%` : "Batteries fine",
      figures: [{ value: `${all.length - off.length} / ${all.length}`, label: "online" }, { value: String(low.length), label: "low battery" }, { value: String(alarms), label: "door alarms" }],
      note: off.length ? `${off.map(l => `Room ${l.room}`).join(", ")} ${off.length === 1 ? "is" : "are"} offline. Keys still open ${off.length === 1 ? "it" : "them"}; remote unlock waits.` : all.length ? "Every lock is reporting." : "No rooms set up yet.",
      screen: "it-locks", label: "Locks" },
    { name: "Devices", tone: states.some(x => x !== "Seen") ? "warn" : "ok",
      headline: `${seen} of ${inUse.length} seen`, sub: `In the last ${NOT_SEEN_MIN} minutes`,
      figures: [{ value: `${seen} / ${inUse.length}`, label: "seen lately" }, { value: String(old), label: "old version" }, { value: String(lost), label: "lost" }],
      note: unseen.length ? `${unseen.map(d => d.name).join(", ")} not seen lately.` : inUse.length ? "Every device in use has reported lately." : "No devices yet. Add the hotel's terminals, tablets and phones.",
      screen: "device-management", label: "Devices" },
    { name: "Sign-ins", tone: locked.length ? "warn" : "ok",
      headline: `${active} active ${active === 1 ? "account" : "accounts"}`, sub: locked.length ? `${locked.length} ${locked.length === 1 ? "username" : "usernames"} locked` : "No usernames locked",
      figures: [{ value: String(active), label: "active" }, { value: String(locked.length), label: "locked" }, { value: String(firstDue), label: "first sign-in due" }],
      note: locked.length ? `${locked.map(u => u.username).join(", ")} locked after too many wrong passwords.` : "Nobody is locked out.", screen: "user-management", label: "Staff accounts" },
  ];
  // A new hotel's server and locks have not reported, so their layers say that instead of made-up readings.
  return layers.map(l => l.name === "Hotel server" && !s.connected ? { ...l, headline: none, sub: "The hotel runs in this browser for now", figures: nothing, note: "Uptime and disk space show here once the hotel server is installed." }
    : l.name === "Door locks" && !locksConnected() ? { ...l, headline: none, sub: `${all.length} rooms`, figures: nothing, note: "Connect the lock system in Access & Security, Setup." } : l);
};

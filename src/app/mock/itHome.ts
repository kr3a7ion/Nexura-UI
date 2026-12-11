// IT's one list (PRD E7, concept A): everything that needs IT, most urgent first, read from the locks, sign-ins, backups,
// the server, devices and errors. Acceptance: a lock going offline is first, as Urgent.
import type { Screen } from "../constants";
import { lockedUsernames } from "./accounts";
import { devices, deviceState, minutesSince } from "./devices";
import { doorEvents, locks, lowBattery } from "./doors";
import { errorsLog } from "./errors";
import { now } from "./maintenance";
import { LEVEL_ORDER, type Level } from "./notify";
import { DISK_WARN_PCT, backupAge, backups, server } from "./system";

export type AttentionItem = { key: string; level: Level; title: string; detail: string; since?: Date; screen: Screen; label: string; target?: string };
const clock = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const lastEvent = (room: string, kind: string) => doorEvents(room).find(e => e.kind === kind)?.at;

export const itAttention = (t = now()): AttentionItem[] => {
  const items: AttentionItem[] = [];
  for (const l of locks()) {
    if (!l.online) items.push({ key: `lock-off-${l.room}`, level: "Urgent", title: `Room ${l.room} lock is offline`, detail: "Keys still open it, but remote unlock and new keys wait until it is back. Security has been told.", since: lastEvent(l.room, "Offline"), screen: "room-access" as Screen, label: "Locks", target: l.room });
    else if (l.battery < lowBattery()) items.push({ key: `lock-bat-${l.room}`, level: "High", title: `Room ${l.room} lock battery at ${l.battery}%`, detail: `Below the ${lowBattery()}% warning. Maintenance has a job to change it.`, since: lastEvent(l.room, "Low battery"), screen: "room-access" as Screen, label: "Locks", target: l.room });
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
  return items.sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level) || (a.since?.getTime() ?? 0) - (b.since?.getTime() ?? 0));
};

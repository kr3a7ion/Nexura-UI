// The hotel's devices (PRD E7): terminals, tablets, phones, printers and the key encoder. Each is given to a person on
// HR's staff list or kept at a place (a department). IT sees when each last reported and on which app version.
// shortcut: devices report to the hotel server; here the demo seeds their last report and a screen can send one.
import { keep } from "../saved";
import { EMPTY_HOTEL } from "../constants";
import { now } from "./maintenance";
import { notify } from "./notify";
import { staffRecord } from "./staff";
import { SERVER_VERSION } from "./system";

export type DeviceKind = "Terminal" | "Tablet" | "Phone" | "Printer" | "Key encoder" | "Kitchen screen";
export type Device = { id: string; name: string; kind: DeviceKind; place: string; givenTo?: string; version: string; lastSeen: Date; status: "In use" | "Lost" | "Retired"; note?: string };
export type DeviceState = "Seen" | "Not seen" | "Old version" | "Lost" | "Retired" | "To collect";
/** A device that hasn't reported for this long is "Not seen". */
export const NOT_SEEN_MIN = 15;

type By = { name: string; role: string };
const it = (by: By) => by.role === "IT" || by.role === "MGT";
const ago = (min: number) => new Date(now().getTime() - min * 60_000);
const DEVICES: Device[] = EMPTY_HOTEL ? [] : ([
  ["FD-Terminal-01", "Terminal", "Front Office", undefined, "2.14.1", 1],
  ["FD-Terminal-02", "Terminal", "Front Office", undefined, "2.14.1", 2],
  ["Key encoder", "Key encoder", "Front Office", undefined, "2.14.1", 3],
  ["Receipt printer", "Printer", "Front Office", undefined, "2.14.1", 4],
  ["Bar terminal", "Terminal", "Restaurant", undefined, "2.12.0", 2],
  ["Kitchen screen", "Kitchen screen", "Restaurant", undefined, "2.14.1", 1],
  ["MGT-iPad-01", "Tablet", "Management", "Adaeze Okonkwo", "2.14.1", 5],
  ["HK-Mobile-01", "Phone", "Housekeeping", "Fatima Musa", "2.14.1", 6],
  ["HK-Mobile-02", "Phone", "Housekeeping", undefined, "2.14.0", 180],
  ["MX-PDA-01", "Phone", "Maintenance", "Emeka Obi", "2.14.1", 9],
  ["Driver phone", "Phone", "Fleet", "Uche Obi", "2.14.1", 4],
] as const).map(([name, kind, place, givenTo, version, minAgo], i) => ({ id: `DEV-${String(i + 1).padStart(3, "0")}`, name, kind, place, givenTo, version, lastSeen: ago(minAgo), status: "In use" as const }));

export const devices = () => DEVICES;
export const device = (id: string) => DEVICES.find(d => d.id === id);
const older = (v: string) => { const [a, b] = v.split(".").map(Number), [x, y] = SERVER_VERSION.split(".").map(Number); return a < x || (a === x && b < y); };
export const minutesSince = (d: Device, t = now()) => Math.max(0, Math.round((t.getTime() - d.lastSeen.getTime()) / 60_000));
export const deviceState = (d: Device, t = now()): DeviceState => {
  if (d.status === "Retired") return "Retired";
  if (d.status === "Lost") return "Lost";
  if (d.givenTo && staffRecord(d.givenTo)?.status === "Left") return "To collect";
  if (minutesSince(d, t) > NOT_SEEN_MIN) return "Not seen";
  return older(d.version) ? "Old version" : "Seen";
};

export const addDevice = (by: By, x: { name: string; kind: DeviceKind; place: string }): Device | string => {
  if (!it(by)) return "Only IT adds a device.";
  const name = x.name.trim(); if (name.length < 2) return "Give the device a name.";
  if (DEVICES.some(d => d.name.toLowerCase() === name.toLowerCase() && d.status !== "Retired")) return `There is already a device called ${name}.`;
  const d: Device = { id: `DEV-${String(DEVICES.length + 1).padStart(3, "0")}`, name, kind: x.kind, place: x.place, version: SERVER_VERSION, lastSeen: now(), status: "In use" };
  DEVICES.push(d); return d;
};
/** Give a device to someone on the staff list, or back to its place (`to` empty). */
export const giveDevice = (id: string, to: string, by: By): string | null => {
  const d = device(id); if (!d) return "There is no such device.";
  if (!it(by)) return "Only IT gives out devices.";
  if (d.status !== "In use") return `${d.name} is ${d.status.toLowerCase()}, so it can't be given out.`;
  if (to) { const s = staffRecord(to); if (!s) return `${to} is not on the staff list.`; if (s.status === "Left") return `${to} has left.`; }
  d.givenTo = to || undefined; return null;
};
export const markLost = (id: string, by: By, note: string): string | null => {
  const d = device(id); if (!d) return "There is no such device.";
  if (!it(by)) return "Only IT marks a device lost.";
  if (d.status !== "In use") return `${d.name} is already ${d.status.toLowerCase()}.`;
  if (note.trim().length < 3) return "Say where it was last seen.";
  Object.assign(d, { status: "Lost", note: note.trim() });
  notify("device.lost", { title: `${d.name} marked lost`, body: `${note.trim()}. It can't sign in until it is found.`, link: { screen: "device-management", label: "Devices" }, by: by.name });
  return null;
};
export const markFound = (id: string, by: By): string | null => {
  const d = device(id); if (!d) return "There is no such device.";
  if (!it(by)) return "Only IT marks a device found.";
  if (d.status !== "Lost") return `${d.name} is not lost.`;
  Object.assign(d, { status: "In use", note: undefined, givenTo: undefined }); return null;
};
export const retireDevice = (id: string, by: By): string | null => {
  const d = device(id); if (!d) return "There is no such device.";
  if (!it(by)) return "Only IT retires a device.";
  if (d.status === "Retired") return `${d.name} is already retired.`;
  Object.assign(d, { status: "Retired", givenTo: undefined }); return null;
};
/** What a device sends when it reports in. */
export const heartbeat = (id: string, version?: string) => { const d = device(id); if (d && d.status === "In use") Object.assign(d, { lastSeen: now(), version: version ?? d.version }); };

keep("devices", { DEVICES });

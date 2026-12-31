// The security log: one daily book every post writes in, and the system adds the gate's handovers. Nothing is changed or
// removed once written; a mistake is put right by writing again. The gate reads only its own lines, because the rest may
// name a guest or a room.
import { keep } from "../saved";
import { sample } from "../constants";
import { dayKey } from "./roster";
import { businessDay } from "./day";
import { now } from "./maintenance";
import { PLACES, postAllows, type Place } from "./posts";

export type LogLine = { id: string; at: Date; place: Place; by: string; text: string; system?: true };
type By = { name: string; role: string };

const at = (h: number, m: number) => { const d = businessDay(); d.setHours(h, m); return d; };
const LINES: LogLine[] = sample([
  { id: "SL-0004", at: at(9, 40), place: "Main gate", by: "Kemi Adebayo", text: "Delivery van waited 20 minutes for the store house." },
  { id: "SL-0003", at: at(8, 15), place: "Control room", by: "Grace Effiong", text: "Smoke alarm test on floor 2, told by Maintenance." },
  { id: "SL-0002", at: at(6, 55), place: "Main gate", by: "Kemi Adebayo", text: "Kemi Adebayo took over from Peter Udo. 60 cards in the box, 0 with drivers.", system: true },
  { id: "SL-0001", at: at(2, 30), place: "Patrol", by: "Musa Kolo", text: "Pool gate found open and locked again." },
]);
let seq = LINES.length;

const readsAll = (by: By) => by.role === "MGT" || postAllows(by.name, by.role, "keys") || postAllows(by.name, by.role, "alarms");
/** What this person may read, newest first: the whole book, or a gate officer's own post. */
export const securityLog = (by: By): readonly LogLine[] => readsAll(by) ? LINES : postAllows(by.name, by.role, "gate") ? LINES.filter(l => l.place === "Main gate") : [];
export const logDay = (l: LogLine) => dayKey(l.at);
/** The places this person may write for. */
export const placesToWrite = (by: By): readonly Place[] => readsAll(by) ? PLACES : ["Main gate"];

/** Low level: a line the system writes. */
export const recordInLog = (place: Place, by: string, text: string, system: true | undefined = true) => {
  const line: LogLine = { id: `SL-${String(++seq).padStart(4, "0")}`, at: now(), place, by, text, ...(system ? { system } : {}) };
  LINES.unshift(line); return line;
};
export const writeInLog = (by: By, place: Place, text: string): string | null => {
  if (by.role !== "MGT" && by.role !== "SEC") return "Only Security writes in its log.";
  if (!placesToWrite(by).includes(place)) return "You can write only for the main gate.";
  if (text.trim().length < 5) return "Write what happened.";
  recordInLog(place, by.name, text.trim(), undefined); return null;
};

keep("securityLog", { LINES, get seq() { return seq; }, set seq(v) { seq = v; } });

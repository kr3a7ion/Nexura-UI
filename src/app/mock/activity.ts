// The activity log (PRD E7): who did what, read from the records the other modules already keep — every notice (bookings,
// approvals asked and decided, faults, trips, stock), what each door reported, every guest key issued or stopped, and every change to the hotel's rules.
// Nothing is copied here, so the log can't disagree with the records.
import { keyLog } from "./access";
import { doorEvents } from "./doors";
import { demoTime, now } from "./maintenance";
import { notices } from "./notify";
import { settingsLog } from "./settings";

export type ActivitySource = "Notices" | "Doors" | "Keys" | "Settings";
export type ActivityLine = { at: Date; who: string; what: string; where: string; source: ActivitySource };

export const activity = (f: { who?: string; source?: ActivitySource; from?: Date; to?: Date; text?: string } = {}): ActivityLine[] => {
  const lines: ActivityLine[] = [
    ...notices().map(n => ({ at: demoTime(n.at), who: n.by || "System", what: n.title, where: n.link?.label ?? "", source: "Notices" as const })),
    ...doorEvents().map(e => ({ at: e.at, who: e.by ?? "Door lock", what: `${e.kind}${e.note ? `, ${e.note}` : ""}${e.clearedBy ? ` (cleared by ${e.clearedBy})` : ""}`, where: `Room ${e.room}`, source: "Doors" as const })),
    ...settingsLog().map(c => ({ at: c.at, who: c.by, what: `${c.what}: ${c.after}`, where: `Settings, ${c.area}`, source: "Settings" as const })),
    ...keyLog().map(k => ({ at: k.at, who: k.by, what: `${k.kind} ${k.event.toLowerCase()} for ${k.guest}`, where: `Room ${k.room}`, source: "Keys" as const })),
  ];
  // Nothing after the demo clock: seeded records can carry a later time on the same day.
  const until = f.to && f.to < now() ? f.to : now();
  const q = f.text?.trim().toLowerCase(), who = f.who?.trim().toLowerCase();
  return lines.filter(l => (!f.source || l.source === f.source) && (!who || l.who.toLowerCase().includes(who))
    && (!f.from || l.at >= f.from) && l.at <= until && (!q || `${l.what} ${l.where} ${l.who}`.toLowerCase().includes(q)))
    .sort((a, b) => b.at.getTime() - a.at.getTime());
};

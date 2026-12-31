// Maintenance Setup as one flat list of settings, so Setup's record can say what changed, from what and to what. The
// settings live in three record files; comparing the list before and after a save covers all of them the same way.
import { HOLD_REASONS, PRIORITIES, WO_CATEGORIES, describeRule, slaRules, type WOPriority } from "./maintenance";
import { asset } from "./ppm";
import { patterns, staffList, teams } from "./roster";
import { logSettings } from "./settingsLog";
import { gensets, money, supplies, tanks } from "./setup";

export type SettingsList = Record<string, string>;
const NONE = "None", minutes = (n?: number) => (n ? `${n} min` : "the priority's");

/** Every setting on the page, by its label, as it stands now. */
export const maintenanceSettings = (): SettingsList => {
  const m = money();
  return Object.fromEntries([
    ...staffList().map(s => [s.name, `${s.trade}, ${s.team ?? "no team"}, ${s.role}`]),
    ...teams().map(t => [`Team ${t.name}`, `Lead ${t.lead}, supervisor ${t.supervisor}`]),
    ...patterns().map(p => [`Shift ${p.name}`, `${p.start} to ${p.end}`]),
    ...(Object.keys(PRIORITIES) as WOPriority[]).map(p => [`${p} target`, `Respond ${PRIORITIES[p].respondMin} min, resolve ${PRIORITIES[p].resolveMin} min`]),
    ...slaRules().map(r => [`Deadline rule ${r.id}`, [describeRule(r), `respond ${minutes(r.respondMin)}`, `resolve ${minutes(r.resolveMin)}`, r.escalateTo && `also tells ${r.escalateTo}`, r.note].filter(Boolean).join(", ")]),
    ["Trades", WO_CATEGORIES.join(", ")], ["Hold reasons", HOLD_REASONS.join(", ")],
    ...gensets().map(g => [asset(g.assetId)?.name ?? g.assetId, `${g.kva} kVA, burn ${[25, 50, 75, 100].map(l => g.burnAt[l as 25]).join("/")} L/h, service every ${g.serviceHours} hours, high burn ${g.highBurnPct}%, coolant ${g.coolantMin} to ${g.coolantMax} °C, oil ${g.oilMin} bar, battery ${g.batteryMin} V, ${g.nominalVolts} V, ${g.nominalHz} Hz, day tank ${g.dayTankMin ?? 0} L`]),
    ...tanks().map(t => [`Tank ${t.name}`, `${t.kind}, ${t.capacity} L, order below ${t.minimum} L`]),
    ...supplies().map(s => [`Supply ${s.name}`, `${s.kind}, ${s.phases} phase, ${s.volts} V, power factor ${s.pf}`]),
    ["Fuel variance tolerance", `${m.fuelTolerancePct}%`], ["Grid tariff", `₦${m.gridTariff} per kWh`], ["Supervisor's approval limit", `₦${m.supervisorLimit}`], ["Labour rate", `₦${m.labourRate} per hour`],
  ]);
};

/** Writes one line for each setting that differs from `before`, and returns the list as it now stands. */
export const logMaintenance = (by: string, before: SettingsList): SettingsList => {
  const now = maintenanceSettings();
  logSettings(by, "Maintenance setup", [...new Set([...Object.keys(before), ...Object.keys(now)])].map(k => [k, before[k] ?? NONE, now[k] ?? NONE]));
  return now;
};

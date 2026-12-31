// The record of every change to the hotel's setup, and who may make one. It knows nothing about the settings
// themselves, so any record file can write to it: the hotel's rules (settings.ts), a department's setup, tax, locks,
// printers and sync. shortcut: kept in memory; the hotel server stores it and checks the same rule.
import { keep } from "../saved";

export type By = { name: string; role: string };
export type SettingChange = { at: Date; by: string; area: string; what: string; before: string; after: string };

/** IT and hotel managers set the hotel up. Department managers read their own page and ask IT (mock/setupAsks.ts). */
export const canChangeSetup = (role: string) => role === "IT" || role === "MGT";
export const SETUP_REFUSED = "Only IT and hotel managers change the hotel's setup.";

let LOG: SettingChange[] = [];
const clock = { now: () => new Date() };
/** settings.ts hands over the hotel's clock. Importing it here would tie the first files to load in a circle. */
export const useHotelClock = (now: () => Date) => { clock.now = now; };

export const logSetting = (c: Omit<SettingChange, "at">) => { LOG = [{ ...c, at: clock.now() }, ...LOG]; };
/** One line for each setting that really changed. */
export const logSettings = (by: string, area: string, rows: [what: string, before: string, after: string][]) =>
  rows.filter(([, before, after]) => before !== after).forEach(([what, before, after]) => logSetting({ by, area, what, before, after }));
/** Every change to the hotel's setup, newest first. */
export const settingsLog = () => LOG;
/** Empties the log (tests). */
export const resetSettingsLog = () => { LOG = []; };

keep("settings", { get LOG() { return LOG; }, set LOG(v) { LOG = v; } });

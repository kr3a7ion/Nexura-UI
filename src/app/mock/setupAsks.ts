// A department's manager can't change its setup, so they ask IT here. IT makes the change on the page and marks the
// ask done, or turns it down with a reason. shortcut: kept in this browser until the hotel server carries it to IT.
import { keep } from "../saved";
import type { Screen } from "../constants";
import { now } from "./maintenance";
import { notify } from "./notify";
import { canChangeSetup, SETUP_REFUSED, type By } from "./settingsLog";

export type SetupAsk = { id: number; screen: Screen; page: string; text: string; by: string; at: Date; status: "Waiting" | "Done" | "Turned down"; answeredBy?: string; reason?: string };
const ASKS: SetupAsk[] = [];

export const setupAsks = () => ASKS;
export const waitingAsks = () => ASKS.filter(a => a.status === "Waiting");
/** What this person has asked for on one page, newest first. */
export const asksOf = (name: string, screen: string) => ASKS.filter(a => a.by === name && a.screen === screen);

export const askForChange = (by: By, screen: Screen, page: string, text: string): string | null => {
  if (canChangeSetup(by.role)) return "You can make this change yourself.";
  if (text.trim().length < 5) return "Say what should change, for example: check-in at 13:00.";
  ASKS.unshift({ id: ASKS.reduce((n, a) => Math.max(n, a.id), 0) + 1, screen, page, text: text.trim(), by: by.name, at: now(), status: "Waiting" });
  notify("setup.asked", { title: `${by.name} asks for a change to ${page}`, body: text.trim(), link: { screen: "setup", label: "Setup" }, by: by.name });
  return null;
};

export const answerAsk = (by: By, id: number, done: boolean, reason = ""): string | null => {
  if (!canChangeSetup(by.role)) return SETUP_REFUSED;
  const a = ASKS.find(x => x.id === id);
  if (!a || a.status !== "Waiting") return "This has already been answered.";
  if (!done && reason.trim().length < 3) return "Say why, so the manager knows.";
  Object.assign(a, { status: done ? "Done" : "Turned down", answeredBy: by.name, reason: reason.trim() || undefined });
  notify("setup.answered", { title: done ? `${a.page}: your change is made` : `${a.page}: your change was turned down`, body: done ? a.text : `${a.text}. ${reason.trim()}`, people: [a.by], link: { screen: a.screen, label: a.page }, by: by.name });
  return null;
};

keep("setupAsks", { ASKS });

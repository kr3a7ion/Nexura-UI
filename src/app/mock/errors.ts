// Errors a screen hit (PRD E7): the screen error boundary in App.tsx records each one, so IT sees what broke and where.
// shortcut: kept in this browser tab; the hotel server collects them from every device.
import { keep } from "../saved";
import { now } from "./maintenance";

export type ErrorLine = { id: number; at: Date; screen: string; message: string; who?: string };
const LOG: ErrorLine[] = [];
let seq = 0;
const KEEP = 200;

export const recordError = (screen: string, message: string, who?: string) => {
  LOG.unshift({ id: ++seq, at: now(), screen, message: message.slice(0, 300), who });
  LOG.length = Math.min(LOG.length, KEEP);
};
/** Newest first. */
export const errorsLog = () => LOG;

keep("errors", { LOG, get seq() { return seq; }, set seq(v) { seq = v; } });

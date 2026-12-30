// The business day: the one date every screen reads. The night audit closes it and starts the next, so check-outs,
// arrivals, bills and reports all move on together. Records made today also carry the day number, so "today" is the
// records of the current day, however long the session has run.
import { keep } from "../saved";
import { BUSINESS_DATE } from "../constants";

let day = 0;
const STARTED: number[] = []; // when (real clock) each day after the first began
export const dayNo = () => day;
/** Today as a fresh date at midnight, safe to keep: the business date itself moves on at every night audit. */
export const businessDay = () => new Date(BUSINESS_DATE.getFullYear(), BUSINESS_DATE.getMonth(), BUSINESS_DATE.getDate());
/** Which business day a real-clock moment (Date.now()) fell on. */
export const dayNoAt = (ms: number) => STARTED.filter(at => at <= ms).length;
/** Only the night audit calls this. */
export const startNextDay = () => { day += 1; STARTED.push(Date.now()); BUSINESS_DATE.setDate(BUSINESS_DATE.getDate() + 1); };

keep("day", { STARTED, get day() { return day; }, set day(v) { day = v; } });

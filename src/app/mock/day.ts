// The business day. Day 0 is the demo's date; each night audit closes the day and starts the next. Records made today
// carry the day number, so "today" is the records of the current day, however long the session has run.
// shortcut: the demo's own records (stays, check-out dates, jobs) keep their dates; re-dating them needs the hotel server.
import { BUSINESS_DATE } from "../constants";

let day = 0;
export const dayNo = () => day;
export const businessDay = () => new Date(BUSINESS_DATE.getFullYear(), BUSINESS_DATE.getMonth(), BUSINESS_DATE.getDate() + day);
/** Only the night audit calls this. */
export const startNextDay = () => { day += 1; };

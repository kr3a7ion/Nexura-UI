// HR's jobs that reach past the staff list (PRD E3). Marking someone as left closes their sign-in and stops
// any staff key they hold, in one step, so nothing is left open by a person who no longer works here.
import { accountOf, closeAccount, isLastManager } from "./accounts";
import { notify } from "./notify";
import { isEmployed, isHrOrManager, staffRecord } from "./staff";
import { roomsFor, updateRoom } from "./housekeeping";
import { checkStaffKeys } from "./staffKeys";
import { businessDay } from "./day";

type By = { name: string; role: string };
const LATEST_AHEAD_DAYS = 90;

/** Marks a person as left on their last day. Returns why not, or null. */
export function markLeft(by: By, target: string, input: { date: string; reason: string }): string | null {
  if (!isHrOrManager(by) || accountOf(by.name)?.closed) return "Only HR or a manager can mark someone as left.";
  if (by.name === target) return "Nobody records themselves as leaving.";
  if (!isEmployed(target)) return "That person is not on the staff list.";
  if (staffRecord(target)!.agency) return "Security stops an outside company's guard, on the Guards page.";
  if (!input.reason.trim()) return "Give a reason for leaving.";
  const [y, m, d] = input.date.split("-").map(Number), day = new Date(y, m - 1, d);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || day.getMonth() !== m - 1 || day.getDate() !== d) return "Enter the last day as YYYY-MM-DD.";
  if (day.getTime() - businessDay().getTime() > LATEST_AHEAD_DAYS * 86400000) return `Mark someone as left at most ${LATEST_AHEAD_DAYS} days ahead.`;
  const account = accountOf(target);
  if (account && isLastManager(account.username)) return "The hotel needs at least one manager account.";
  Object.assign(staffRecord(target)!, { status: "Left", leftOn: input.date, leftReason: input.reason.trim() });
  if (account) closeAccount(account.username);
  roomsFor(target).forEach(r => updateRoom(r.id, { attendant: null })); // their rooms go back to be given out
  checkStaffKeys(); // stops any key they still hold and tells Security
  notify("hr.left", { title: `${target} has left`, body: `Last day ${input.date}. ${account ? "Their sign-in is closed." : "They had no sign-in."}`, link: { screen: "staff-directory", label: "Staff" }, by: by.name });
  return null;
}

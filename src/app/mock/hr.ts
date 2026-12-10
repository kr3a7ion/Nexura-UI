// HR's jobs that reach past the staff list (PRD E3). Marking someone as left closes their sign-in and stops
// any staff key they hold, in one step, so nothing is left open by a person who no longer works here.
import { accountOf, closeAccount, isLastManager } from "./accounts";
import { notify } from "./notify";
import { isEmployed, staffRecord } from "./staff";
import { checkStaffKeys } from "./staffKeys";

type By = { name: string; role: string };

/** Marks a person as left on their last day. Returns why not, or null. */
export function markLeft(by: By, target: string, input: { date: string; reason: string }): string | null {
  if (by.role !== "MGT" && staffRecord(by.name)?.dept !== "HR") return "Only HR or a manager can mark someone as left.";
  if (by.name === target) return "Nobody records themselves as leaving.";
  if (!isEmployed(target)) return "That person is not on the staff list.";
  if (!input.reason.trim()) return "Give a reason for leaving.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) return "Enter the last day as YYYY-MM-DD.";
  const account = accountOf(target);
  if (account && isLastManager(account.username)) return "The hotel needs at least one manager account.";
  Object.assign(staffRecord(target)!, { status: "Left", leftOn: input.date, leftReason: input.reason.trim() });
  if (account) closeAccount(account.username);
  checkStaffKeys(); // stops any key they still hold and tells Security
  notify("hr.left", { title: `${target} has left`, body: `Last day ${input.date}. ${account ? "Their sign-in is closed." : "They had no sign-in."}`, link: { screen: "staff-directory", label: "Staff" }, by: by.name });
  return null;
}

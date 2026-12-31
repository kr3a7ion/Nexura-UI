import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { hangPicture, takePicture } from "../saved";
import { accountOf, createAccount, setAccountRole } from "./accounts";
import { clockIn } from "./attendance";
import { addGuard, agreedInWeek, checkGuardPapers, countOf, guardShifts, monthsToSend, papersEnding, recordGuardShifts, saveGuardSetup, sendMonth, settleShift, stopGuard } from "./guards";
import { guardCompany, guardRules, guards, provider } from "./guardCompany";
import { addStaff, hotelStaff, setLevel, staffRecord } from "./staff";
import { hrToday } from "./hrHome";
import { markLeft } from "./hr";
import { requestLeave } from "./leave";
import { noticesFor } from "./notify";
import { bills, enterGuardBill, guardMonthsToBill, payBill } from "./payables";
import { canStandAt, gateOnly, postOpens, setPost } from "./posts";
import { addDays, parseDay, weekStart } from "./roster";
import { assign, at, offers, swapIn, takeOff } from "./securityRoster";
import { signOutKey, staffKeys } from "./staffKeys";
import { cell, today } from "./teamRoster";

const BOSS = { name: "Ibrahim Danladi", role: "SEC" }, YUSUF = { name: "Yusuf Ali", role: "SEC" }, IT = { name: "Tunde Afolabi", role: "IT" }, HR = { name: "Blessing Nwankwo", role: "HR" };
const FIN = "Ngozi Eze", CO = "Palm Shield Guards Ltd", MON = weekStart(today()), SAT = addDays(MON, 5);
const setup = (p: Partial<Parameters<typeof saveGuardSetup>[1]> = {}) => ({ provider: provider(), company: { ...guardCompany() }, rules: { ...guardRules() }, ...p });
const NEW = { name: "Chika Eme", badge: "P-120", phone: "0803 555 0199", post: "Gate officer" as const, shift: "Morning" as const };

// Each test starts from the same hotel.
const start = JSON.parse(JSON.stringify(takePicture(false, 1).picture)) as ReturnType<typeof takePicture>["picture"];
beforeEach(() => hangPicture(start)); afterEach(() => hangPicture(start));

describe("an outside company's guards are not the hotel's staff", () => {
  test("HR sees them but does not count, move, promote, pay leave to or remove them", () => {
    expect(hotelStaff().some(s => s.agency)).toBe(false);
    expect(hrToday().groups.flatMap(g => g.people).some(p => guards().some(g => g.name === p.name))).toBe(false);
    expect(setLevel(HR.name, "HR", "Sani Bello", "Supervisor")).toMatch(/employs them/);
    expect(markLeft(HR, "Sani Bello", { date: today(), reason: "Gone" })).toMatch(/Guards page/);
    expect(requestLeave({ staff: "Sani Bello", type: "Annual", from: today(), to: today(), reason: "Trip" }, HR.name, "HR")).toMatch(/plans their leave/);
    expect(setAccountRole(HR, "sani.bello", "FD")).toMatch(/Security only/);
  });
  test("they work the gate and the patrol, never as supervisor, and never hold a master key", () => {
    expect(canStandAt("Sani Bello", "Main gate")).toBe(true);
    expect(canStandAt("Sani Bello", "Supervisor")).toBe(false);
    expect(setPost(IT, "Sani Bello", "Control room")).toMatch(/gate and the patrol only/);
    expect(saveGuardSetup(IT, setup({ rules: { control: true, plans: true } }))).toBeNull();
    expect(setPost(IT, "Sani Bello", "Control room")).toBeNull();
    expect(canStandAt("Sani Bello", "Control room")).toBe(true);
    const master = staffKeys().find(k => k.kind === "Master" && k.status === "In")!;
    expect(signOutKey(master.id, "Sani Bello", BOSS.name, "SEC")).toMatch(/master key never/);
    expect(saveGuardSetup(IT, setup({ rules: { control: false, plans: true } }))).toMatch(/Sani Bello still works in the control room/);
  });
});

describe("the company's supervisor", () => {
  const gap = { date: SAT, shift: "Night" as const, place: "Main gate" as const };
  test("moves the company's guards only, and the hotel's supervisor is told", () => {
    expect(assign(YUSUF, gap, "Peter Udo")).toBeNull();
    expect(at(gap)).toEqual(["Peter Udo"]);
    expect(noticesFor(BOSS.name, "SEC").some(n => n.title === "Yusuf Ali moved Peter Udo")).toBe(true);
    expect(assign(YUSUF, gap, "Hassan Lawan")).toMatch(/Only Security/);
    expect(offers(YUSUF, gap).find(o => o.person === "Hassan Lawan")?.why).toMatch(/hotel's own staff/);
  });
  test("cannot push one of the hotel's own off a post", () => {
    const s = { date: SAT, shift: "Morning" as const, place: "Main gate" as const };
    expect(at(s)).toEqual(["Kemi Adebayo"]);
    expect(swapIn(YUSUF, s, "Musa Kolo")).toMatch(/works for the hotel/);
    expect(at(s)).toEqual(["Kemi Adebayo"]);
  });
  test("does not plan when IT turns it off, and never runs the guards' list or the count", () => {
    expect(addGuard(YUSUF, NEW)).toMatch(/hotel's Security supervisors/);
    expect(sendMonth(YUSUF, "2026-05", CO)).toMatch(/hotel's Security supervisors/);
    expect(postOpens(YUSUF.name, "SEC", "sec-guards")).toBe(false);
    saveGuardSetup(IT, setup({ rules: { control: false, plans: false } }));
    expect(takeOff(YUSUF, { ...gap, shift: "Night" }, "Musa Kolo")).toMatch(/Only Security/);
  });
});

describe("adding and stopping a guard", () => {
  test("a new guard gets a sign-in for the gate and nothing else; stopping them closes it", () => {
    const made = addGuard(BOSS, NEW); if (typeof made === "string") throw new Error(made);
    expect(made.username).toBe("chika.eme");
    expect(gateOnly("Chika Eme", accountOf("Chika Eme")!.role)).toBe(true);
    expect(addGuard(BOSS, { ...NEW, name: "Other Person" })).toMatch(/badge/);
    expect(stopGuard(BOSS, "Chika Eme", "Sent back to the company")).toBeNull();
    expect(accountOf("Chika Eme")!.closed).toBe(true);
    expect(guards().some(g => g.name === "Chika Eme")).toBe(false);
  });
  test("a guard stopped during a shift they came to is still counted for it", () => {
    const made = addGuard(BOSS, NEW); if (typeof made === "string") throw new Error(made);
    const day = today(), n = guardShifts("2026-06").length;
    if (cell("access-security", "Chika Eme", day).shift !== "Morning") expect(assign(BOSS, { date: day, shift: "Morning", place: "Patrol" }, "Chika Eme")).toBeNull();
    expect(clockIn("Chika Eme", new Date(), BOSS)).toBeNull();
    stopGuard(BOSS, "Chika Eme", "Asked to leave");
    expect(guardShifts("2026-06").length).toBe(n + 1);
  });
  test("a new company stops every guard of the old one, whose months can still be paid; a corrected name does not", () => {
    expect(saveGuardSetup(IT, setup({ company: { ...guardCompany(), name: "Palm Shield Guards Limited" } }))).toBeNull();
    expect(guards()).toHaveLength(5);
    expect(guardShifts("2026-06").length).toBe(79);
    expect(saveGuardSetup(IT, setup({ company: { ...guardCompany(), name: "Eagle Eye Security" }, newCompany: true }))).toBeNull();
    expect(guards()).toHaveLength(0);
    expect(accountOf("Sani Bello")!.closed).toBe(true);
    expect(monthsToSend()[0]).toEqual({ month: "2026-05", company: "Palm Shield Guards Limited" });
  });
  test("only IT and hotel managers set the company up, and it needs a licence", () => {
    expect(saveGuardSetup(BOSS, setup())).toMatch(/Only IT/);
    expect(saveGuardSetup(IT, setup({ company: { ...guardCompany(), licence: "" } }))).toMatch(/NSCDC/);
  });
});

describe("the shifts worked", () => {
  test("June so far, as drawn: 79 agreed, 76 worked, 3 missed", () => {
    expect(countOf(guardShifts("2026-06"))).toMatchObject({ agreed: 79, worked: 76, missed: 3 });
    expect(agreedInWeek(MON)).toBeGreaterThan(0);
  });
  test("a finished shift is written down once, and waits when nobody marked the guard", () => {
    const night = parseDay(today()); night.setDate(night.getDate() + 1); night.setHours(8, 0);
    recordGuardShifts(night); const n = guardShifts("2026-06").length; recordGuardShifts(night);
    expect(guardShifts("2026-06").length).toBe(n);
    const today_ = guardShifts("2026-06").filter(l => l.date === today());
    expect(today_.length).toBeGreaterThan(0);
    expect(today_.every(l => l.worked === null)).toBe(true);
  });
  test("a month goes to Finance only when it is over and every shift is settled; Finance then enters and pays the bill", () => {
    expect(sendMonth(BOSS, "2026-06", CO)).toMatch(/not over/);
    expect(sendMonth(BOSS, "2026-05", CO)).toMatch(/one shift/);
    expect(enterGuardBill(FIN, "FIN", "2026-05", CO, 900000)).toMatch(/not confirmed/);
    const [open] = countOf(guardShifts("2026-05")).toCheck;
    expect(settleShift(BOSS, open.id, true)).toBeNull();
    expect(sendMonth(BOSS, "2026-05", CO)).toBeNull();
    expect(settleShift(BOSS, open.id, false)).toMatch(/gone to Finance/);
    expect(noticesFor(FIN, "FIN").some(n => /shifts to pay/.test(n.title))).toBe(true);
    expect(guardMonthsToBill()).toHaveLength(1);
    expect(enterGuardBill(BOSS.name, "SEC", "2026-05", CO, 900000)).toMatch(/Only Finance/);
    expect(enterGuardBill(FIN, "FIN", "2026-05", CO, 900000)).toBeNull();
    expect(guardMonthsToBill()).toHaveLength(0);
    const b = bills().find(x => x.supplier === CO)!;
    expect(b).toMatchObject({ total: 900000, owed: 900000, status: "Due" });
    expect(payBill(FIN, "FIN", b.id, 900000, "Transfer", "TRF-1")).toBeNull();
    expect(bills().find(x => x.id === b.id)!.status).toBe("Paid");
  });
});

describe("a company that is renamed or has gone", () => {
  const settled = () => { for (const l of countOf(guardShifts("2026-05")).toCheck) settleShift(BOSS, l.id, true); };
  test("putting the name right after a month was sent and billed does not ask for either again", () => {
    settled(); expect(sendMonth(BOSS, "2026-05", CO)).toBeNull(); expect(enterGuardBill(FIN, "FIN", "2026-05", CO, 900000)).toBeNull();
    expect(saveGuardSetup(IT, setup({ company: { ...guardCompany(), name: "Palm Shield Security Ltd" } }))).toBeNull();
    expect(monthsToSend()).toEqual([]); expect(guardMonthsToBill()).toEqual([]);
    expect(enterGuardBill(FIN, "FIN", "2026-05", "Palm Shield Security Ltd", 900000)).toMatch(/already entered/);
    expect(bills().filter(b => b.guards)).toEqual([expect.objectContaining({ supplier: "Palm Shield Security Ltd", total: 900000 })]);
  });
  test("a paid month stays paid after a rename, and never pays another company's bill for the same month", () => {
    settled(); sendMonth(BOSS, "2026-05", CO); enterGuardBill(FIN, "FIN", "2026-05", CO, 900000);
    const paid = bills().find(b => b.guards)!;
    expect(payBill(FIN, "FIN", paid.id, 900000, "Transfer", "TRF-2")).toBeNull();
    expect(saveGuardSetup(IT, setup({ company: { ...guardCompany(), name: "Palm Shield Security Ltd" } }))).toBeNull();
    const after = bills().find(b => b.id === paid.id)!;
    expect(after).toMatchObject({ status: "Paid", supplier: "Palm Shield Security Ltd" });
    expect(after.po).toBe(paid.po); // the key its payments are saved under
    expect(paid.po).toContain(CO);
  });
  test("after the hotel goes back to its own staff, the last month can still be sent and paid", () => {
    expect(saveGuardSetup(IT, setup({ provider: "own" }))).toBeNull();
    expect(postOpens(BOSS.name, "SEC", "sec-guards")).toBe(true); expect(postOpens("Kemi Adebayo", "SEC", "sec-guards")).toBe(false);
    settled(); expect(sendMonth(BOSS, "2026-05", CO)).toBeNull(); expect(enterGuardBill(FIN, "FIN", "2026-05", CO, 900000)).toBeNull();
  });
});

test("HR is told once that the licence ends within 30 days", () => {
  expect(papersEnding()).toEqual([expect.objectContaining({ id: "licence", days: 24 })]);
  const told = () => noticesFor(HR.name, "HR").filter(n => /licence/.test(n.title)).length, was = told();
  checkGuardPapers(); checkGuardPapers();
  expect(told()).toBe(was + 1);
});

test("someone hired by HR is the hotel's own, and an account in another department is refused for a guard", () => {
  const r = addStaff(HR, { name: "Dele Ojo", jobTitle: "Security Officer", dept: "Security", phone: "0803 555 0111", empType: "Full-time", hireDate: today(), shift: "" });
  expect(typeof r).toBe("object"); expect(staffRecord("Dele Ojo")!.agency).toBeUndefined();
  expect(createAccount(IT, { name: "Musa Kolo", username: "musa.kolo", role: "FD" })).toHaveProperty("reason");
});

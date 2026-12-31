import { afterEach, describe, expect, test } from "vitest";
import { noticesFor } from "./notify";
import { placeNeed, securityNeed, setPlaceNeed } from "./posts";
import { addDays, parseDay, weekStart } from "./roster";
import { assign, at, cannotCome, checkPlaces, gapAt, gaps, keepOn, nextAt, offers, planDemoWeek, sayCannotCome, slotNow, takeOff } from "./securityRoster";
import { securityLog, writeInLog } from "./securityLog";
import { need, setShift, today } from "./teamRoster";
import { acknowledgeTeamHandover, countRule, submitTeamHandover, takersFor } from "./teamHandover";

const T = today(), MON = weekStart(T), day = (i: number) => addDays(MON, i), SAT = day(5);
const BOSS = { name: "Ibrahim Danladi", role: "SEC" }, KEMI = { name: "Kemi Adebayo", role: "SEC" }, SANI = { name: "Sani Bello", role: "SEC" }, IT = { name: "Tunde Afolabi", role: "IT" };
const gate = (date: string, shift: "Morning" | "Afternoon" | "Night") => ({ date, shift, place: "Main gate" as const });

describe("Security's roster by place", () => {
  afterEach(planDemoWeek);

  test("the one empty place this week is the main gate on Saturday night", () => {
    expect(gaps(MON, day(6))).toEqual([{ ...gate(SAT, "Night"), have: 0, need: 1 }]);
    expect(at(gate(T, "Morning"))).toEqual(["Kemi Adebayo"]);
    expect(nextAt("Main gate")).toMatchObject({ shift: "Afternoon", people: ["Sani Bello"] });
  });

  test("filling the gap clears it and tells the person where to stand", () => {
    expect(assign(BOSS, gate(SAT, "Night"), "Peter Udo")).toBeNull();
    expect(gapAt(gate(SAT, "Night"))).toBeNull();
    expect(noticesFor("Peter Udo", "SEC").some(n => /night shift Saturday.*main gate/.test(n.title))).toBe(true);
  });

  test("someone moved from another place leaves a gap behind them", () => {
    expect(assign(BOSS, { date: SAT, shift: "Afternoon", place: "Patrol" }, "Joy Okoro")).toBeNull();
    expect(gapAt(gate(SAT, "Afternoon"))).toMatchObject({ have: 0, need: 1 });
  });

  test("nobody works a morning straight after a night, either way round", () => {
    expect(assign(BOSS, gate(day(5), "Morning"), "Peter Udo")).toMatch(/not have slept/); // on Friday night
    expect(assign(BOSS, gate(SAT, "Night"), "Kemi Adebayo")).toMatch(/not have slept/);   // on Sunday morning
    expect(setShift(BOSS, "access-security", "Kemi Adebayo", SAT, "Night")).toMatch(/not have slept/); // the by-person view too
  });

  test("a place goes only to someone whose post opens what it needs", () => {
    expect(assign(BOSS, gate(SAT, "Night"), "Yusuf Ali")).toMatch(/can't work at the main gate/);
    expect(offers(BOSS, gate(SAT, "Night")).filter(o => !o.why).map(o => o.person)).toEqual(expect.arrayContaining(["Peter Udo", "Hassan Lawan"]));
    expect(offers(BOSS, gate(SAT, "Night")).find(o => o.person === "Kemi Adebayo")?.why).toMatch(/slept/);
  });

  test("a gate officer can't plan the roster", () => {
    expect(assign(KEMI, gate(SAT, "Night"), "Peter Udo")).toMatch(/supervisors and managers/);
  });

  test("IT sets how many people a place needs, Security does not, and the shared roster counts the same", () => {
    expect(setPlaceNeed(BOSS, "Main gate", "Morning", 2)).toMatch(/Only IT/);
    const before = securityNeed("Morning");
    expect(setPlaceNeed(IT, "Main gate", "Morning", 2)).toBeNull();
    expect(need("access-security", "Morning")).toBe(before + 1);
    expect(gapAt(gate(T, "Morning"))).toMatchObject({ have: 1, need: 2 });
    expect(setPlaceNeed(IT, "Main gate", "Morning", 1)).toBeNull();
    expect(placeNeed("Main gate", "Morning")).toBe(1);
  });

  test("after midnight the night still belongs to the day it started", () => {
    const t = parseDay(SAT); t.setHours(2);
    expect(slotNow(t)).toEqual({ date: day(4), shift: "Night" });
  });

  test("an empty place is told once, to supervisors and not to gate officers", () => {
    const t = parseDay(SAT); t.setHours(16); checkPlaces(t); checkPlaces(t);
    const told = (n: string) => noticesFor(n, "SEC").filter(x => x.event === "post.empty").length;
    expect(told("Ibrahim Danladi")).toBe(1); expect(told("Kemi Adebayo")).toBe(0);
  });

  test("a guard says early they can't come; it stays open until the shift is given away or kept", () => {
    expect(sayCannotCome(KEMI, day(3), "Family matter")).toMatch(/no shift/);
    expect(sayCannotCome(KEMI, SAT, "Family matter")).toBeNull();
    expect(sayCannotCome(KEMI, SAT, "Family matter")).toMatch(/already knows/);
    expect(noticesFor("Ibrahim Danladi", "SEC").some(n => n.event === "roster.cannotCome")).toBe(true);
    expect(takeOff(BOSS, gate(SAT, "Morning"), "Kemi Adebayo")).toBeNull();
    expect(cannotCome()).toEqual([]);
    planDemoWeek();
    expect(keepOn(KEMI, cannotCome()[0].id)).toMatch(/supervisors/);
    expect(keepOn(BOSS, cannotCome()[0].id)).toBeNull();
    expect(cannotCome()).toEqual([]);
  });
});

describe("the gate hands over by itself", () => {
  test("the cards are counted, a difference needs a reason and reaches the supervisor, and the next officer accepts", () => {
    const box = countRule("access-security", "Main gate")!.expected();
    expect(box).toBe(52);
    expect(takersFor("access-security", "Kemi Adebayo", "Main gate")[0]).toBe("Sani Bello");
    expect(takersFor("access-security", "Kemi Adebayo", "Main gate")).not.toContain("Grace Effiong");
    const hand = (f: object) => submitTeamHandover(KEMI, "access-security", { to: "Sani Bello", notes: "", place: "Main gate", ...f });
    expect(hand({ counted: 51 })).toMatch(/1 short/);
    const h = hand({ counted: 51, countNote: "Card 17 broke, the supervisor has it" });
    if (typeof h === "string") throw new Error(h);
    expect(JSON.stringify(h.items)).not.toMatch(/key|Room/);
    expect(noticesFor("Ibrahim Danladi", "SEC").some(n => /1 card short/.test(n.title))).toBe(true);
    expect(acknowledgeTeamHandover(h.id, SANI)).toBeNull();
    expect(securityLog(SANI)[0]).toMatchObject({ place: "Main gate", system: true, text: expect.stringMatching(/took over from Kemi Adebayo\. 51 cards/) });
  });
  test("someone who doesn't work the gate can't take it over", () =>
    expect(submitTeamHandover(KEMI, "access-security", { to: "Grace Effiong", notes: "", place: "Main gate", counted: 52 })).toMatch(/work the gate/));
});

test("Security's whole handover, with keys and rooms, never goes to a gate officer", () => {
  expect(takersFor("access-security", "Ibrahim Danladi")).not.toContain("Kemi Adebayo");
  expect(submitTeamHandover(BOSS, "access-security", { to: "Kemi Adebayo", notes: "All quiet today", counted: 0 })).toMatch(/does not open/);
});

describe("the security log", () => {
  test("the gate reads and writes only its own lines; other departments see nothing", () => {
    expect(securityLog(KEMI).every(l => l.place === "Main gate")).toBe(true);
    expect(writeInLog(KEMI, "Control room", "Someone at the back")).toMatch(/only for the main gate/);
    expect(writeInLog(KEMI, "Main gate", "Barrier is slow")).toBeNull();
    expect(securityLog(BOSS)[0]).toMatchObject({ by: "Kemi Adebayo", text: "Barrier is slow" });
    expect(securityLog({ name: "Chioma Nwosu", role: "FD" })).toEqual([]);
    expect(writeInLog({ name: "Chioma Nwosu", role: "FD" }, "Main gate", "Hello there")).toMatch(/Only Security/);
  });
});

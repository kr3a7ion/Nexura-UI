import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { approvalById, decide, waitingFor } from "./approvals";
import { STAYS } from "./frontOffice";
import { notices } from "./notify";
import { askToEnter, cancelEntry, enterForDanger, entryManagers, entryState, goIn, isLate, needsReview, recordEntry, reviewEntry, settleEntries, type RoomEntry } from "./roomEntry";
import { setDnd, welfareDue } from "./roomSignals";
import { incidentsIn } from "./safety";
import { roleReaches } from "../suite/departments";
import { BUSINESS_DATE } from "../constants";

const DESK = "Chioma Nwosu", GUARD = "Ibrahim Danladi", MANAGER = "Adaeze Okonkwo", STAY = "BK-2845";
const stay = () => STAYS.find(s => s.id === STAY)!;
const ask = (saw = "Knocked and called twice.") => { const e = askToEnter(STAY, "No answer to the checks", saw, DESK); if (typeof e === "string") throw new Error(e); return e; };
const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * 60_000);
const answer = (e: RoomEntry, yes: boolean, note = "") => decide(e.approval!, yes, MANAGER, "MGT", note);
const open: RoomEntry[] = [];
const kept = (e: RoomEntry) => { open.push(e); return e; };

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); if (!stay().dnd) setDnd(stay().room, true); });
afterEach(() => { open.splice(0).forEach(e => cancelEntry(e.id, DESK)); vi.useRealTimers(); });

describe("going into a Do not disturb room", () => {
  it("the desk can open the log it asks from", () => { expect(["FD", "HK", "MGT"].every(r => roleReaches(r as "FD", "dnd-log"))).toBe(true); });

  it("waits for a manager on their own screen, then two people go in and record it", () => {
    expect(askToEnter(STAY, "Something else", "", DESK)).toMatch(/what you did/);
    const e = ask();
    expect(entryState(e)).toBe("Waiting");
    expect(entryManagers(DESK)).toContain(MANAGER);
    expect(waitingFor("MGT", MANAGER).some(a => a.id === e.approval)).toBe(true);
    expect(waitingFor("FD", DESK).some(a => a.id === e.approval)).toBe(false);
    expect(askToEnter(STAY, "Something else", "Knocked again.", DESK)).toMatch(/already asked/);
    expect(goIn(e.id, [DESK, GUARD])).toMatch(/Ask a manager/);
    expect(answer(e, true, "Take Security with you")).toBeNull();
    expect(entryState(e)).toBe("Approved");
    expect(goIn(e.id, [DESK, ""])).toMatch(/two people/);
    expect(goIn(e.id, [DESK, DESK])).toMatch(/different/);
    expect(goIn(e.id, [DESK, GUARD])).toBeNull();
    later(40); settleEntries();
    expect(entryState(e)).toBe("Inside"); // once inside, the approval no longer runs out
    expect(recordEntry(e.id, DESK, e.people, "The guest is well", "Asleep, phone was off.")).toBeNull();
    expect(welfareDue(stay())).toBe(false);
    expect(recordEntry(e.id, DESK, e.people, "Nobody was in the room", "Changed my mind.")).toMatch(/already/);
    expect(needsReview(e)).toBe(false);
  });

  it("nobody approves their own request", () => {
    const e = askToEnter(STAY, "No answer to the checks", "Knocked twice.", MANAGER) as RoomEntry; kept(e);
    expect(answer(e, true)).toMatch(/Someone else/);
  });

  it("a no needs something new before asking again", () => {
    const e = ask("Knocked once only.");
    expect(answer(e, false, "Call the guest's phone first")).toBeNull();
    expect(entryState(e)).toBe("Declined");
    expect(askToEnter(STAY, "No answer to the checks", "Knocked once only.", DESK)).toMatch(/changed since/);
    kept(ask("Called the phone, no answer."));
  });

  it("tells managers again after 5 minutes, once", () => {
    const e = kept(ask("Knocked, no reply at all."));
    const told = () => notices().filter(n => n.event === "dnd.entry" && n.title.includes("no manager has answered")).length, before = told();
    later(4); settleEntries(); expect([isLate(e), told() - before]).toEqual([false, 0]);
    later(2); settleEntries(); settleEntries(); expect([isLate(e), told() - before]).toEqual([true, 1]);
  });

  it("an unused approval ends after 30 minutes", () => {
    const e = ask("Water under the door."); answer(e, true);
    later(31); settleEntries(); expect(entryState(e)).toBe("Closed");
    expect(goIn(e.id, [DESK, GUARD])).toMatch(/ended/);
  });

  it("closes by itself when the guest turns Do not disturb off", () => {
    const e = ask("Knocked three times.");
    setDnd(stay().room, false);
    expect(answer(e, true)).toMatch(/could no longer be done/);
    const again = (setDnd(stay().room, true), ask("Knocked four times."));
    setDnd(stay().room, false); settleEntries();
    expect(again.closed).toMatch(/off/);
    expect(approvalById(again.approval!)).toBeUndefined(); // gone from the manager's list
  });

  it("danger does not wait, and a manager who took no part reviews it", () => {
    const e = ask("Shouting from inside."), asked = e.approval!;
    expect(enterForDanger(STAY, DESK)).toBe(e);
    expect(entryState(e)).toBe("Inside");
    expect(approvalById(asked)).toBeUndefined();
    expect(notices()[0]).toMatchObject({ event: "dnd.overridden", level: "Urgent" });
    const before = incidentsIn(BUSINESS_DATE.getFullYear(), BUSINESS_DATE.getMonth()).length;
    expect(recordEntry(e.id, DESK, [MANAGER, GUARD], "The guest needs help", "Fell in the bathroom.")).toBeNull();
    expect(incidentsIn(BUSINESS_DATE.getFullYear(), BUSINESS_DATE.getMonth()).length).toBe(before + 1);
    expect(reviewEntry(e.id, DESK, "FD")).toMatch(/Only a manager/);
    expect(reviewEntry(e.id, MANAGER, "MGT")).toMatch(/Another manager/);
    expect(reviewEntry(e.id, "Second Manager", "MGT")).toBeNull();
  });
});

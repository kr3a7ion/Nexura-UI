import { afterEach, describe, expect, test } from "vitest";
import { addDays, weekStart } from "./roster";
import { markAbsent } from "./attendance";
import { noticesFor } from "./notify";
import {
  canPlan,
  cell,
  onShift,
  resetRoster,
  setShift,
  shortShifts,
  teamPeople,
  today,
} from "./teamRoster";
import { TEAMS, teamScreen } from "./teams";

const T = today();
const MGR = { name: "Adaeze Okonkwo", role: "MGT" };
const week = (from = weekStart(T)) => [from, addDays(from, 6)] as const;

describe("department roster (guide v2.1, 5.1)", () => {
  afterEach(() => resetRoster());

  test("each roster shows only that department's people from HR", () => {
    expect(teamPeople("front-office").map((p) => p.name)).toContain(
      "Chioma Nwosu",
    );
    expect(teamPeople("front-office").map((p) => p.name)).not.toContain(
      "Amaka Osei",
    );
    expect(
      teamPeople("access-security").every((p) => p.dept === "Security"),
    ).toBe(true);
    // Someone inactive in HR is not on any roster.
    expect(
      TEAMS.flatMap((t) => teamPeople(t.id)).map((p) => p.name),
    ).not.toContain("Chidinma Eze");
  });

  test("leave from HR takes the person off every shift it covers, and the roster cannot put them back", () => {
    expect(cell("housekeeping", "Ngozi Okonkwo", T).state).toBe("On leave");
    expect(
      setShift(MGR, "housekeeping", "Ngozi Okonkwo", T, "Morning"),
    ).toMatch(/HR changes leave/);
  });

  test("a shift with fewer people than the department needs is short", () => {
    const [from, to] = week();
    const before = shortShifts("finance", from, to).length;
    // Take everyone in Finance off on one future day: the morning is now short.
    const day = addDays(T, 1);
    for (const p of teamPeople("finance"))
      expect(setShift(MGR, "finance", p.name, day, null)).toBeNull();
    const short = shortShifts("finance", from, to);
    expect(short.length).toBe(before + 1);
    expect(short).toContainEqual({
      date: day,
      shift: "Morning",
      have: 0,
      need: 1,
    });
    // A shift that does not run (need 0) is never short.
    expect(short.some((s) => s.shift === "Night")).toBe(false);
  });

  test("someone marked absent today stops counting towards their shift", () => {
    const person = "Zainab Lawal"; // night auditor, due at 23:00, so not in yet
    expect(onShift("front-office", T, "Night")).toContain(person);
    expect(markAbsent(person, { name: "Fatima Ibrahim", role: "FD" }, "Sick")).toBeNull();
    expect(cell("front-office", person, T).state).toBe("Absent");
    expect(onShift("front-office", T, "Night")).not.toContain(person);
    expect(shortShifts("front-office", T, T)).toContainEqual({ date: T, shift: "Night", have: 0, need: 1 });
  });

  test("only the department's supervisors and managers plan it, nobody plans their own shifts, and past days are fixed", () => {
    expect(
      canPlan({ name: "Fatima Ibrahim", role: "FD" }, "front-office"),
    ).toBe(true); // Reservations Manager
    expect(canPlan({ name: "Chioma Nwosu", role: "FD" }, "front-office")).toBe(
      false,
    ); // front desk officer
    expect(
      canPlan({ name: "Fatima Ibrahim", role: "FD" }, "housekeeping"),
    ).toBe(false); // another department
    const tomorrow = addDays(T, 1);
    expect(
      setShift(
        { name: "Chioma Nwosu", role: "FD" },
        "front-office",
        "John Abubakar",
        tomorrow,
        "Night",
      ),
    ).toMatch(/supervisors and managers/);
    expect(
      setShift(
        { name: "Fatima Ibrahim", role: "FD" },
        "front-office",
        "Fatima Ibrahim",
        tomorrow,
        "Night",
      ),
    ).toMatch(/own shifts/);
    expect(
      setShift(MGR, "front-office", "John Abubakar", addDays(T, -1), "Night"),
    ).toMatch(/Past days/);
    expect(
      setShift(MGR, "front-office", "Amaka Osei", tomorrow, "Night"),
    ).toMatch(/not in Front Office/);
  });

  test("a change lands on the roster and tells the person", () => {
    const tomorrow = addDays(T, 1);
    expect(
      setShift(
        { name: "Fatima Ibrahim", role: "FD" },
        "front-office",
        "John Abubakar",
        tomorrow,
        "Night",
      ),
    ).toBeNull();
    expect(cell("front-office", "John Abubakar", tomorrow)).toMatchObject({
      shift: "Night",
      state: "On",
      changedBy: "Fatima Ibrahim",
    });
    expect(onShift("front-office", tomorrow, "Night")).toContain(
      "John Abubakar",
    );
    expect(
      noticesFor("John Abubakar", "FD").some(
        (n) => n.event === "roster.changed" && /night shift/.test(n.title),
      ),
    ).toBe(true);
  });

  test("every department has its own three screens", () => {
    expect(TEAMS).toHaveLength(7);
    expect(
      new Set(TEAMS.flatMap((t) => [t.roster, t.handover, t.setup])).size,
    ).toBe(21);
    expect(teamScreen("sec-roster")).toMatchObject({
      team: { id: "access-security" },
      kind: "roster",
    });
    expect(teamScreen("mx-roster")).toBeNull(); // Maintenance keeps its own
  });
});

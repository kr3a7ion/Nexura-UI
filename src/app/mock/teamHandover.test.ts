import { describe, expect, test } from "vitest";
import { attendanceToday, markAbsent } from "./attendance";
import { noticesFor } from "./notify";
import { signBackKey, signOutKey, staffKeys } from "./staffKeys";
import {
  acknowledgeTeamHandover,
  countRule,
  openItems,
  submitTeamHandover,
  takersFor,
  teamHandovers,
  waitingFor,
} from "./teamHandover";

const SEC = { name: "Ibrahim Danladi", role: "SEC" };
const FD = (name: string) => ({ name, role: "FD" });

describe("department shift handover (guide v2.1, 5.2)", () => {
  test("open items come from live records: a staff key signed out shows up, a master key as an alert", () => {
    expect(signOutKey("MK-01", "Amaka Osei", SEC.name, SEC.role)).toBeNull();
    const item = openItems("access-security").find((i) => i.id === "MK-01");
    expect(item).toMatchObject({ alert: true });
    expect(item!.text).toMatch(/master key MK-01 with Amaka Osei/);
    signBackKey("MK-01", SEC.name, SEC.role);
    expect(openItems("access-security").some((i) => i.id === "MK-01")).toBe(
      false,
    );
  });

  test("someone marked absent today cannot be chosen to take over", () => {
    const to = takersFor("access-security", SEC.name).find((n) => !attendanceToday().find((a) => a.name === n)?.inAt)!;
    expect(to).toBeTruthy();
    expect(markAbsent(to, SEC, "Called in sick")).toBeNull();
    expect(takersFor("access-security", SEC.name)).not.toContain(to);
    expect(submitTeamHandover(SEC, "access-security", { to, notes: "All quiet" })).toMatch(/not at work today/);
  });

  test("the keys count expects every key not signed out, and a count that is off needs a reason", () => {
    const expected = staffKeys().filter((k) => k.status === "In").length;
    expect(countRule("access-security")!.expected()).toBe(expected);
    const base = { to: "Grace Effiong", notes: "Rounds done, all quiet." };
    expect(
      submitTeamHandover(
        SEC,
        "access-security",
        base,
      ),
    ).toMatch(/Count the staff keys/);
    expect(
      submitTeamHandover(
        SEC,
        "access-security",
        { ...base, counted: expected - 1 },
      ),
    ).toMatch(/1 short\. Say why/);
  });

  test("you cannot hand over to yourself, to someone outside the department, or to someone not at work", () => {
    const f = {
      notes: "Nothing unusual tonight.",
      counted: countRule("front-office")!.expected(),
    };
    expect(
      submitTeamHandover(FD("John Abubakar"), "front-office", {
        ...f,
        to: "John Abubakar",
      }),
    ).toMatch(/yourself/);
    expect(
      submitTeamHandover(FD("John Abubakar"), "front-office", {
        ...f,
        to: "Amaka Osei",
      }),
    ).toMatch(/not in Front Office/);
    expect(
      submitTeamHandover(FD("Amaka Osei"), "front-office", {
        ...f,
        to: "John Abubakar",
      }),
    ).toMatch(/Only people in Front Office/);
    expect(takersFor("front-office", "John Abubakar")).not.toContain(
      "John Abubakar",
    );
  });

  test("dual sign-off: the incoming person acknowledges, the writer never can, and only once", () => {
    const h = submitTeamHandover(FD("Ada Okonkwo"), "front-office", {
      to: "John Abubakar",
      notes: "Room 204 wants a late check-out; agreed until 14:00.",
      counted: countRule("front-office")!.expected(),
    });
    if (typeof h === "string") throw new Error(h);
    expect(h).toMatchObject({
      status: "Waiting",
      shift: expect.any(String),
      from: "Ada Okonkwo",
    });
    expect(waitingFor("front-office", "John Abubakar")?.id).toBe(h.id);
    expect(
      noticesFor("John Abubakar", "FD").some(
        (n) => n.event === "handover.submitted",
      ),
    ).toBe(true);
    expect(acknowledgeTeamHandover(h.id, FD("Ada Okonkwo"))).toMatch(
      /You wrote this handover/,
    );
    expect(acknowledgeTeamHandover(h.id, FD("Chioma Nwosu"))).toMatch(
      /Only they can/,
    );
    expect(acknowledgeTeamHandover(h.id, FD("John Abubakar"))).toBeNull();
    expect(
      teamHandovers("front-office").find((x) => x.id === h.id),
    ).toMatchObject({
      status: "Acknowledged",
      acknowledgedBy: "John Abubakar",
    });
    expect(acknowledgeTeamHandover(h.id, FD("John Abubakar"))).toMatch(
      /already acknowledged/,
    );
    expect(
      noticesFor("Ada Okonkwo", "FD").some(
        (n) => n.event === "handover.acknowledged",
      ),
    ).toBe(true);
  });

  test("the demo morning has night handovers waiting for the front desk and security", () => {
    expect(waitingFor("front-office", "Chioma Nwosu")?.from).toBe(
      "Zainab Lawal",
    );
    expect(waitingFor("access-security", "Ibrahim Danladi")?.from).toBe(
      "Samuel Okafor",
    );
  });
});

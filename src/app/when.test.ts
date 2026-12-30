import { afterEach, describe, expect, it } from "vitest";
import { written } from "./when";
import { NOTICE_EVENTS } from "./mock/hotelPrefs";
import { ROUTES, noticesFor, notify, setCurrentUser, setMyNotices, unreadCount } from "./mock/notify";

const usual = { dateFormat: "24 Jun 2026", timeFormat: "24-hour" };

describe("dates and times in the person's own format", () => {
  it("leaves text alone in the usual formats", () => {
    expect(written("24 Jun 2026, 14:22", usual)).toBe("24 Jun 2026, 14:22");
  });
  it("rewrites whole dates, short dates and ranges", () => {
    const uk = { ...usual, dateFormat: "DD/MM/YYYY" };
    expect(written("Leaves 4 Jun 2026", uk)).toBe("Leaves 04/06/2026");
    expect(written("Wed 24 Jun", { ...usual, dateFormat: "MM/DD/YYYY" })).toBe("Wed 06/24");
    expect(written("24 to 27 Jun 2026", { ...usual, dateFormat: "YYYY-MM-DD" })).toBe("2026-06-24 to 2026-06-27");
    expect(written(written("4 Jun 2026", uk), uk)).toBe("04/06/2026");
    expect(written("24 June", uk)).toBe("24 June");
  });
  it("rewrites clock times but not device addresses, stopwatches or its own output", () => {
    const am = { ...usual, timeFormat: "12-hour (AM/PM)" };
    expect(written("00:05 and 14:22", am)).toBe("12:05 AM and 2:22 PM");
    expect(written("2:22 PM", am)).toBe("2:22 PM");
    expect(written("A4:12:30:9F:11:02", am)).toBe("A4:12:30:9F:11:02");
    expect(written("01:23:45", am)).toBe("01:23:45");
  });
});

describe("notices the person turned off", () => {
  afterEach(() => setMyNotices({ inApp: true, muted: [] }));
  it("every choice covers a notice the hotel sends", () => {
    Object.values(NOTICE_EVENTS).flat().forEach(e => expect(ROUTES).toHaveProperty([e]));
  });
  it("lists a muted notice without counting it, and never quiets an Urgent one", () => {
    setCurrentUser("Ada Desk", "FD");
    const before = unreadCount("Ada Desk", "FD");
    notify("booking.made", { title: "New booking", by: "Someone" });
    notify("door.alarm", { title: "Door forced", by: "Someone", people: ["Ada Desk"] });
    expect(unreadCount("Ada Desk", "FD")).toBe(before + 2);
    setMyNotices({ inApp: true, muted: ["New reservation"] });
    expect(noticesFor("Ada Desk", "FD").find(n => n.title === "New booking")?.level).toBe("Low");
    setMyNotices({ inApp: false, muted: [] });
    expect(unreadCount("Ada Desk", "FD")).toBe(1);
    expect(noticesFor("Ada Desk", "FD")[0]).toMatchObject({ title: "Door forced", level: "Urgent" });
  });
});

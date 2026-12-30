// Cases from the separate review of Communications (#100, #101).
import { describe, expect, it } from "vitest";
import { announcementsFor, markSeen, postAnnouncement, seenBy } from "./announcements";
import { inboxFor, inboxUnread, markAllInboxRead } from "./inbox";
import { messagesIn, reply, sendToDepartment, teamDepartments, threadOf } from "./messages";
import { isRead, noticesFor } from "./notify";
import { roleReaches } from "../suite/departments";

const CHIOMA = { name: "Chioma Nwosu", role: "FD" as const };

describe("only teams have threads", () => {
  it("nobody writes into Communications, HR or Reports", () => {
    expect(threadOf("dept:communications")).toBeUndefined();
    expect(reply(CHIOMA, "dept:communications", "hello all")).toBe("You can't write in that conversation.");
    expect(reply({ name: "Adaeze Okonkwo", role: "MGT" }, "dept:hr", "hi")).toBe("You can't write in that conversation.");
    expect(messagesIn("dept:reports", "Adaeze Okonkwo", "MGT")).toEqual([]);
    expect(teamDepartments().map(d => d.id)).not.toContain("communications");
  });
});

describe("security and the store house reach their inbox", () => {
  it("SEC and STH can open the inbox and announcements", () => {
    for (const role of ["SEC", "STH"] as const) {
      expect(roleReaches(role, "inbox")).toBe(true);
      expect(roleReaches(role, "announcements")).toBe(true);
    }
  });
  it("screens off the menu stay with their department, not open to all", () => {
    expect(roleReaches("SEC", "complaint-management")).toBe(true); // SEC is in Communications now
    expect(roleReaches("STH", "payroll")).toBe(false);
    expect(roleReaches("FD", "shift-scheduler")).toBe(false);
    expect(roleReaches("HK", "internal-chat")).toBe(true);
  });
});

describe("announcements: seen and read together", () => {
  it("seeing an announcement reads its notice; someone it wasn't for doesn't count", () => {
    const a = postAnnouncement({ name: "Adaeze Okonkwo", role: "MGT" }, { title: "Housekeeping briefing at 3", body: "", to: ["housekeeping"] });
    if (typeof a === "string") throw new Error(a);
    const notice = () => noticesFor("Fatima Musa", "HK").find(n => n.link?.param === String(a.id))!;
    expect(isRead(notice(), "Fatima Musa")).toBe(false);
    markSeen(a.id, "Fatima Musa", "HK");
    expect(isRead(notice(), "Fatima Musa")).toBe(true);
    markSeen(a.id, "Chioma Nwosu", "FD"); // not for Front Office
    expect(seenBy(a.id)).toEqual(["Fatima Musa"]);
  });
  it("refuses a title over 120 characters", () => {
    expect(postAnnouncement({ name: "Adaeze Okonkwo", role: "MGT" }, { title: "x".repeat(121), body: "", to: "everyone" })).toBe("Keep the title under 120 characters.");
  });
  it("the demo's announcement reaches people's inbox", () => {
    expect(announcementsFor("Chioma Nwosu", "FD").some(a => a.title.startsWith("Night audit moves"))).toBe(true);
    expect(inboxFor("Chioma Nwosu", "FD").some(i => i.kind === "notice" && i.notice.title.startsWith("Night audit moves"))).toBe(true);
  });
});

describe("marking the whole inbox read", () => {
  it("clears notices and messages", () => {
    sendToDepartment(CHIOMA, "housekeeping", "Towels for 204");
    expect(inboxUnread("Fatima Musa", "HK")).toBeGreaterThan(0);
    markAllInboxRead("Fatima Musa", "HK");
    expect(inboxUnread("Fatima Musa", "HK")).toBe(0);
  });
});

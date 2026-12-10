import { describe, expect, it } from "vitest";
import { announcementsFor, markSeen, postAnnouncement, seenBy } from "./announcements";
import { inboxFor } from "./inbox";

describe("announcements", () => {
  it("staff can't post; a team lead posts to their own team only", () => {
    expect(postAnnouncement({ name: "Chioma Nwosu", role: "FD" }, { title: "Hello", body: "", to: ["front-office"] })).toBe("Only a manager or team lead posts announcements.");
    const ngozi = { name: "Ngozi Okonkwo", role: "HK" as const };
    expect(postAnnouncement(ngozi, { title: "Finance news", body: "", to: ["finance"] })).toBe("You can post to your own department only.");
    expect(postAnnouncement(ngozi, { title: "To all", body: "", to: "everyone" })).toBe("You can post to your own department only.");
    expect(typeof postAnnouncement(ngozi, { title: "Linen count Friday", body: "Bring spare linen to the store by 10.", to: ["housekeeping"] })).not.toBe("string");
  });

  it("reaches the team's inbox as a notice, and not other teams", () => {
    expect(inboxFor("Fatima Musa", "HK").some(i => i.kind === "notice" && i.notice.title === "Linen count Friday")).toBe(true);
    expect(inboxFor("Chioma Nwosu", "FD").some(i => i.kind === "notice" && i.notice.title === "Linen count Friday")).toBe(false);
    expect(announcementsFor("Chioma Nwosu", "FD").some(a => a.title === "Linen count Friday")).toBe(false);
  });

  it("records who has seen it", () => {
    const a = announcementsFor("Fatima Musa", "HK").find(x => x.title === "Linen count Friday")!;
    expect(seenBy(a.id)).toEqual([]);
    markSeen(a.id, "Fatima Musa", "HK");
    expect(seenBy(a.id)).toEqual(["Fatima Musa"]);
  });

  it("a manager posts to everyone", () => {
    expect(typeof postAnnouncement({ name: "Adaeze Okonkwo", role: "MGT" }, { title: "Staff party on Friday", body: "", to: "everyone" })).not.toBe("string");
    expect(inboxFor("Chioma Nwosu", "FD").some(i => i.kind === "notice" && i.notice.title === "Staff party on Friday")).toBe(true);
  });
});

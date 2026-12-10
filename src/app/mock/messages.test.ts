import { describe, expect, it } from "vitest";
import { inboxFor, inboxUnread, markItemRead } from "./inbox";
import { markThreadRead, messagesIn, reply, sendToDepartment, sendToPerson, threadsFor } from "./messages";
import { noticesFor, isRead, notify } from "./notify";
import { markLeft } from "./hr";

const CHIOMA = { name: "Chioma Nwosu", role: "FD" as const };
const AMINA = { name: "Amina Yusuf", role: "RSV" as const };
const FATIMA = { name: "Fatima Musa", role: "HK" as const };
const ADAEZE = { name: "Adaeze Okonkwo", role: "MGT" as const };

describe("one inbox for chat and the bell", () => {
  it("a message to Housekeeping shows in Fatima's inbox, unread, beside her notices (PRD E4)", () => {
    const before = inboxUnread(FATIMA.name, FATIMA.role);
    const m = sendToDepartment(CHIOMA, "housekeeping", "Room 204 needs towels");
    expect(typeof m).not.toBe("string");
    const item = inboxFor(FATIMA.name, FATIMA.role).find(i => i.kind === "message" && i.message.text === "Room 204 needs towels");
    expect(item?.unread).toBe(true);
    expect(item?.kind === "message" && item.title).toBe("Housekeeping");
    expect(inboxUnread(FATIMA.name, FATIMA.role)).toBe(before + 1);
    expect(inboxFor(CHIOMA.name, CHIOMA.role).some(i => i.kind === "message" && i.message.text === "Room 204 needs towels")).toBe(false);
  });

  it("the bell's count is unread notices plus unread messages", () => {
    notify("guest.checkedOut", { title: "Room 101 checked out", by: "Chioma Nwosu" });
    const items = inboxFor(FATIMA.name, FATIMA.role);
    const notices = noticesFor(FATIMA.name, FATIMA.role).filter(n => n.level !== "Low" && !isRead(n, FATIMA.name)).length;
    const messages = items.filter(i => i.kind === "message" && i.unread).length;
    expect(inboxUnread(FATIMA.name, FATIMA.role)).toBe(notices + messages);
  });

  it("opening a message marks it read and the count drops", () => {
    const item = inboxFor(FATIMA.name, FATIMA.role).find(i => i.kind === "message" && i.unread)!;
    const before = inboxUnread(FATIMA.name, FATIMA.role);
    markItemRead(item, FATIMA.name);
    expect(inboxUnread(FATIMA.name, FATIMA.role)).toBeLessThan(before);
  });
});

describe("each person reads for themselves", () => {
  it("Chioma reading a Front Office message leaves it unread for Amina", () => {
    sendToDepartment({ name: "Emeka Obi", role: "MX" }, "front-office", "Lift B is fixed");
    markThreadRead("dept:front-office", CHIOMA.name);
    const forAmina = inboxFor(AMINA.name, AMINA.role).find(i => i.kind === "message" && i.message.text === "Lift B is fixed");
    expect(forAmina?.unread).toBe(true);
  });

  it("a manager can read every team thread, but only messages to them count", () => {
    const before = inboxUnread(ADAEZE.name, ADAEZE.role);
    sendToDepartment(CHIOMA, "housekeeping", "One more towel please");
    expect(messagesIn("dept:housekeeping", ADAEZE.name, ADAEZE.role).some(m => m.text === "One more towel please")).toBe(true);
    expect(inboxUnread(ADAEZE.name, ADAEZE.role)).toBe(before);
    sendToPerson(CHIOMA, ADAEZE.name, "Can I take Friday off?");
    expect(inboxUnread(ADAEZE.name, ADAEZE.role)).toBe(before + 1);
  });

  it("someone outside a team can't read its thread, unless they wrote in it", () => {
    expect(messagesIn("dept:finance", FATIMA.name, FATIMA.role)).toEqual([]);
    expect(messagesIn("dept:housekeeping", CHIOMA.name, CHIOMA.role).length).toBeGreaterThan(0); // she wrote there
    expect(threadsFor(CHIOMA.name, CHIOMA.role).some(t => t.thread.id === "dept:housekeeping")).toBe(true);
    expect(reply(FATIMA, "dept:finance", "hello")).toBe("You can't write in that conversation.");
  });
});

describe("what can be sent", () => {
  it("refuses empty, too long, yourself, unknown people and departments that aren't teams", () => {
    expect(sendToDepartment(CHIOMA, "housekeeping", "  ")).toBe("Write a message first.");
    expect(sendToDepartment(CHIOMA, "housekeeping", "x".repeat(2001))).toBe("Keep a message under 2,000 characters.");
    expect(sendToPerson(CHIOMA, CHIOMA.name, "hi")).toBe("Choose someone other than yourself.");
    expect(sendToPerson(CHIOMA, "Nobody Here", "hi")).toBe("Choose someone on the staff list.");
    expect(sendToDepartment(CHIOMA, "reports", "hi")).toBe("Choose a department to write to.");
  });

  it("nobody messages someone who left, and a leaver can't send", () => {
    expect(markLeft(ADAEZE, "Amaka Osei", { date: "2026-06-24", reason: "Resigned" })).toBeNull();
    expect(sendToPerson(CHIOMA, "Amaka Osei", "hi")).toBe("Amaka Osei has left and can't be messaged.");
    expect(sendToDepartment({ name: "Amaka Osei", role: "HK" }, "housekeeping", "bye")).toBe("You are no longer on the staff list.");
    // Her old messages stay, under her name.
    expect(messagesIn("dept:housekeeping", FATIMA.name, FATIMA.role).some(m => m.by === "Amaka Osei")).toBe(true);
  });
});

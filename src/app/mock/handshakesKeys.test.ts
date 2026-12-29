import { describe, expect, it } from "vitest";
import { checkOut } from "./hotel";
import { issueStayKeys, keyLog } from "./access";
import {
  checkOutFromRoom,
  originOfCheckOut,
  originOfStaffKey,
} from "./handshake";
import { keysHeldBy, signBackKey, staffKeys } from "./staffKeys";
import { openItems } from "./teamHandover";
import { ROUTES } from "./notify";
import { updateRoom } from "./housekeeping";

const SEC = { name: "Ibrahim Danladi", role: "SEC" };

describe("H11 a staff key not back after the shift", () => {
  it("the holder's own department sees it in its handover, as an alert with a From: Access & Security chip", () => {
    const k = staffKeys().find((x) => x.id === "MK-03")!;
    expect(k).toMatchObject({
      status: "Out",
      holder: "Zainab Lawal",
      flagged: true,
    }); // the night auditor's, due back 07:00
    const item = openItems("front-office").find((i) => i.id === "key-MK-03");
    expect(item).toMatchObject({ alert: true });
    expect(item!.text).toMatch(
      /Unreturned master key MK-03 with Zainab Lawal, due back 07:00/,
    );
    expect(originOfStaffKey(item!.key!)).toMatchObject({
      dept: "Access & Security",
      detail: "MK-03",
    });
    expect(openItems("housekeeping").some((i) => i.id === "key-MK-03")).toBe(
      false,
    ); // not their person
    expect(
      openItems("access-security").filter((i) => i.id.endsWith("MK-03")),
    ).toHaveLength(1); // Security's own row, once
  });

  it("HR sees it on the person's record, managers are told, and it clears once signed back", () => {
    expect(keysHeldBy("Zainab Lawal").map((k) => k.id)).toEqual(["MK-03"]);
    expect(ROUTES["staffkey.overdue"].roles).toContain("MGT");
    expect(signBackKey("MK-03", SEC.name, SEC.role)).toBeNull();
    expect(keysHeldBy("Zainab Lawal")).toHaveLength(0);
    expect(openItems("front-office").some((i) => i.id === "key-MK-03")).toBe(
      false,
    );
  });
});

describe("H2 check-out reaches Housekeeping and Security with its chip", () => {
  it("a dirty room and its stopped keys both point back to the check-out", () => {
    const stay = "BK-2852"; // Tunde Lawal, room 118, leaves today
    issueStayKeys(stay, "Chioma Nwosu", { cards: 1, passcode: false });
    expect(checkOutFromRoom("118")).toBeUndefined();
    expect(checkOut(stay, "Chioma Nwosu")).toBeTruthy();
    expect(checkOutFromRoom("118")).toBe(stay);
    const o = originOfCheckOut(stay)!;
    expect(o).toMatchObject({
      dept: "Front Office",
      title: "Check-out, room 118",
    });
    expect(o.detail).toMatch(/^Check-out \d\d:\d\d$/);
    expect(o.rows).toContainEqual([
      "Checked out by",
      expect.stringMatching(/^Chioma Nwosu, /),
    ]);
    expect(
      keyLog().some(
        (l) =>
          l.room === "118" &&
          l.event === "Cancelled" &&
          l.note === "Checked out",
      ),
    ).toBe(true);
  });
});

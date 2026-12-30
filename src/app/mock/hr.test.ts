import { describe, expect, it } from "vitest";
import { accountOf, createAccount, setAccountRole, signIn } from "./accounts";
import { markLeft } from "./hr";
import { hireStaff, staffRecord } from "./staff";
import { signOutKey, staffKeys } from "./staffKeys";

const MANAGER = { name: "Adaeze Okonkwo", role: "MGT" };
const make = (name: string, username: string, role = "HK", by = MANAGER) => {
  const r = createAccount(by, { name, username, role });
  if ("reason" in r) throw new Error(r.reason);
  return r;
};
const LEAVING = { date: "2026-06-24", reason: "Resigned" };

describe("marking someone as left", () => {
  it("closes their sign-in", () => {
    const { temporaryPassword } = make("Test User", "test.user");
    expect(markLeft(MANAGER, "Test User", LEAVING)).toBeNull();
    expect(signIn("test.user", temporaryPassword, "staff")).toEqual({ ok: false, reason: "This account is closed" });
    expect(staffRecord("Test User")?.status).toBe("Left");
  });

  it("still says wrong password to someone who doesn't know it", () => {
    make("Wrong Pass", "wrong.pass");
    markLeft(MANAGER, "Wrong Pass", LEAVING);
    expect(signIn("wrong.pass", "nope", "staff")).toEqual({ ok: false, reason: "Wrong username or password" });
  });

  it("stops a key they still hold", () => {
    make("Key Holder", "key.holder");
    expect(signOutKey("MK-02", "Key Holder", "Ibrahim Danladi", "SEC")).toBeNull();
    markLeft(MANAGER, "Key Holder", LEAVING);
    expect(staffKeys().find(k => k.id === "MK-02")?.status).toBe("Stopped");
  });

  it("refuses yourself, a missing reason, a bad date and someone not on staff", () => {
    expect(markLeft(MANAGER, "Adaeze Okonkwo", LEAVING)).toBe("Nobody records themselves as leaving.");
    expect(markLeft(MANAGER, "Emeka Obi", { date: "2026-06-24", reason: " " })).toBe("Give a reason for leaving.");
    expect(markLeft(MANAGER, "Emeka Obi", { date: "24/06/2026", reason: "Resigned" })).toBe("Enter the last day as YYYY-MM-DD.");
    expect(markLeft(MANAGER, "Nobody Here", LEAVING)).toBe("That person is not on the staff list.");
  });

  it("only HR or a manager marks someone as left", () => {
    expect(markLeft({ name: "Chioma Nwosu", role: "FD" }, "Emeka Obi", LEAVING)).toBe("Only HR or a manager can mark someone as left.");
  });

  it("never closes the last manager account", () => {
    make("Second Manager", "second.manager", "MGT");
    expect(markLeft({ name: "Second Manager", role: "MGT" }, "Adaeze Okonkwo", LEAVING)).toBeNull();
    // Second Manager is now the only manager; HR can't remove them either.
    expect(markLeft({ name: "Amina Yusuf", role: "MGT" }, "Second Manager", LEAVING)).toBe("The hotel needs at least one manager account.");
  });
});

describe("sign-in roles", () => {
  it("HR or a manager changes someone's role", () => {
    make("Role Change", "role.change", "HK", { name: "Second Manager", role: "MGT" }); // Adaeze has left by now
    expect(setAccountRole({ name: "Second Manager", role: "MGT" }, "role.change", "FD")).toBeNull();
    expect(accountOf("Role Change")?.role).toBe("FD");
    expect(accountOf("Role Change")?.roleName).toBe("Front Desk");
  });

  it("refuses others, your own role, manager or IT from non-managers, and unknown roles", () => {
    expect(setAccountRole({ name: "Chioma Nwosu", role: "FD" }, "role.change", "HK")).toBe("Only HR or a manager can change roles.");
    expect(setAccountRole({ name: "Second Manager", role: "MGT" }, "second.manager", "FD")).toBe("Nobody changes their own role.");
    hireStaff({ name: "Hr Person", role: "HR Officer", dept: "HR" });
    expect(setAccountRole({ name: "Hr Person", role: "FD" }, "role.change", "MGT")).toBe("Only a manager can give the manager, IT or HR role.");
    expect(setAccountRole({ name: "Hr Person", role: "FD" }, "role.change", "RT")).toBeNull();
    expect(setAccountRole({ name: "Second Manager", role: "MGT" }, "role.change", "XX")).toBe("Choose a role.");
  });

  it("can't change a closed account's role", () => {
    expect(setAccountRole({ name: "Second Manager", role: "MGT" }, "test.user", "FD")).toBe("That account is closed.");
  });
});

import { describe, expect, it } from "vitest";
import { accountStatus, changePassword, createAccount, isManagerLogin, reserveUsername, signIn } from "./accounts";
import { atWork, staffRecord } from "./staff";

const MANAGER = { name: "Adaeze Okonkwo", role: "MGT" };

describe("sign-in", () => {
  it("signs in ignoring case and spaces", () => {
    expect(signIn(" Halima.Bako ", "demo123", "staff").ok).toBe(true);
  });

  it("locks a username after five wrong tries", () => {
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) signIn("halima.bako", "x", "staff", t);
    expect(signIn("halima.bako", "demo123", "staff", t)).toEqual({ ok: false, reason: "This username is locked for 15 minutes" });
    expect(signIn(" HALIMA.BAKO", "demo123", "staff", t).ok).toBe(false);
    expect(signIn("halima.bako", "demo123", "staff", t + 15 * 60 * 1000).ok).toBe(true);
  });

  it("a locked username does not lock others", () => {
    const t = 2_000_000;
    for (let i = 0; i < 5; i++) signIn("fatima.musa", "x", "staff", t);
    expect(signIn("emeka.obi", "demo123", "staff", t).ok).toBe(true);
  });

  it("wrong password and unknown username give the same reason", () => {
    expect(signIn("emeka.obi", "nope", "staff")).toEqual({ ok: false, reason: "Wrong username or password" });
    expect(signIn("nobody.here", "nope", "staff")).toEqual({ ok: false, reason: "Wrong username or password" });
  });

  it("wrong kind is refused", () => {
    expect(signIn("musa.ibrahim", "demo123", "staff")).toEqual({ ok: false, reason: "Owners sign in at the owner address" });
  });
});

describe("staff accounts", () => {
  let temp = "";

  it("only HR, IT or a manager can create accounts", () => {
    expect(createAccount({ name: "Fatima Musa", role: "HK" }, { name: "X", username: "x.y", role: "HK" })).toEqual({ reason: "Only HR, IT or a manager can create accounts" });
    expect(createAccount(MANAGER, { name: " ", username: "", role: "HK" })).toEqual({ reason: "Enter a name and username" });
  });

  it("new account must change password", () => {
    const made = createAccount(MANAGER, { name: "Test User", username: "test.user", role: "HK" });
    if ("reason" in made) throw new Error(made.reason);
    temp = made.temporaryPassword;
    expect(temp).toHaveLength(10);
    expect(accountStatus("test.user")).toBe("Waiting for first sign-in");
    const result = signIn("test.user", temp, "staff");
    expect(result.ok && result.mustChange).toBe(true);
  });

  it("temporary password cannot be reused", () => {
    expect(changePassword("test.user", temp, temp)).toBe("Choose a password different from the temporary one");
  });

  it("changing password activates the account", () => {
    expect(changePassword("test.user", temp, "newpass123")).toBeNull();
    expect(accountStatus("test.user")).toBe("Active");
    const result = signIn("test.user", "newpass123", "staff");
    expect(result.ok && result.mustChange).toBe(false);
  });

  it("duplicate username refused", () => {
    expect(createAccount(MANAGER, { name: "Halima Two", username: " Halima.Bako", role: "STH" })).toEqual({ reason: "That username is taken" });
  });
});

describe("review fixes", () => {
  it("only a manager makes manager or IT accounts, and the role must exist", () => {
    expect(createAccount({ name: "Tunde Afolabi", role: "IT" }, { name: "New Boss", username: "new.boss", role: "MGT" })).toEqual({ reason: "Only a manager can create manager, IT or HR accounts" });
    expect(createAccount(MANAGER, { name: "Odd Role", username: "odd.role", role: "XYZ" })).toEqual({ reason: "Choose a role" });
  });

  it("a new account gets an HR staff record, at work", () => {
    const made = createAccount(MANAGER, { name: "Bisi Okon", username: "bisi.okon", role: "FD" });
    expect("username" in made).toBe(true);
    expect(staffRecord("Bisi Okon")?.dept).toBe("Front Desk");
    expect(atWork("Bisi Okon")).toBe(true);
  });

  it("a reserved username cannot be given to staff", () => {
    reserveUsername("kemi");
    expect(createAccount(MANAGER, { name: "Kemi Two", username: " KEMI ", role: "HK" })).toEqual({ reason: "That username is taken" });
  });

  it("manager check reads the live accounts", () => {
    const made = createAccount(MANAGER, { name: "Second Manager", username: "second.mgr", role: "MGT" });
    if ("reason" in made) throw new Error(made.reason);
    expect(changePassword("second.mgr", made.temporaryPassword, "manager123")).toBeNull();
    expect(isManagerLogin("second.mgr", "manager123")).toBe(true);
    expect(isManagerLogin("second.mgr", made.temporaryPassword)).toBe(false);
  });
});

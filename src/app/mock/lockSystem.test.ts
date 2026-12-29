import { describe, expect, test } from "vitest";
import { LOCK_PROVIDERS, credentialsFor, lockProvider, lockSystem, setLockSystem } from "./access";

describe("Door Lock Settings: the lock system", () => {
  test("TTLock is the lock system a new property starts on", () => {
    expect(lockSystem().provider).toBe("ttlock");
    expect(lockProvider().fields.map(f => f.key)).toEqual(["clientId", "clientSecret", "username", "password"]);
    expect(LOCK_PROVIDERS[0].id).toBe("ttlock");
  });

  test("only Security's supervisors and managers, or a hotel manager, can change it", () => {
    expect(setLockSystem("Samuel Okafor", "SEC", { ...lockSystem(), queueBufferMinutes: 30 })).toMatch(/Only Security's supervisors/);
    expect(lockSystem().queueBufferMinutes).toBe(15);
  });

  test("a save keeps only the chosen provider's fields, trimmed, and checks the wait after check-out", () => {
    expect(setLockSystem("Adaeze Okonkwo", "MGT", { ...lockSystem(), queueBufferMinutes: 500 })).toMatch(/0 to 120/);
    const r = setLockSystem("Adaeze Okonkwo", "MGT", { ...lockSystem(), provider: "salto", credentials: { siteId: "  site-9 ", clientId: "left over" }, queueBufferMinutes: 20 });
    expect(r).toBeNull();
    expect(lockSystem()).toMatchObject({ provider: "salto", queueBufferMinutes: 20, credentials: { siteId: "site-9", apiKey: "", siteSecret: "" } });
    expect(lockSystem().credentials.clientId).toBeUndefined();
  });

  test("what you read back is a copy, so editing it changes nothing until saved", () => {
    const copy = lockSystem();
    copy.credentials.siteId = "changed";
    expect(lockSystem().credentials.siteId).not.toBe("changed");
  });

  test("switching make never carries one make's username or password into another's", () => {
    expect(setLockSystem("Adaeze Okonkwo", "MGT", { ...lockSystem(), provider: "ttlock", credentials: { clientId: "c1", clientSecret: "s1", username: "front@hotel", password: "pw" } })).toBeNull();
    expect(credentialsFor("dormakaba")).toEqual({ host: "", port: "", username: "", password: "", hotelCode: "" });
    expect(credentialsFor("ttlock")).toEqual({ clientId: "c1", clientSecret: "s1", username: "front@hotel", password: "pw" });
  });
});

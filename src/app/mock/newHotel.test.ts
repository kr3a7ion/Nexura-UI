// A new hotel server (#fresh) must start with nothing of the demo hotel's, and must have a way to add each first record.
import { beforeAll, describe, expect, it, vi } from "vitest";

let hotel: Awaited<ReturnType<typeof load>>;
// One at a time: these modules import each other, and loading them side by side never settles.
const load = async () => {
  vi.stubGlobal("window", { location: { hash: "#fresh", search: "" } });
  return {
    setup: await import("./hotelSetup"),
    property: await import("./property"),
    rooms: await import("./hotel"),
    desk: await import("./frontOffice"),
    restaurant: await import("./restaurant"),
    finance: await import("./finance"),
    ppm: await import("./ppm"),
    stores: await import("./stores"),
    accounts: await import("./accounts"),
    teams: await import("./teams"),
    home: await import("./suiteHome"),
    work: await import("./maintenance"),
    groups: (await import("./groups")).GROUPS,
    waitlist: (await import("./waitlist")).WAITLIST,
  };
};
let code = "";
beforeAll(async () => {
  hotel = await load();
  const { setup } = hotel;
  setup.startFresh();
  setup.saveOwner({ name: "Kemi Adebayo", username: "kemi.adebayo", password: "palmview2026" });
  setup.saveProperty({ name: "Palm View Lodge", address: "Wuse 2, Abuja", currency: "NGN", businessDate: "2026-12-10" });
  setup.saveRooms([{ name: "Standard", base: 25000, rooms: ["101", "102", "G01"] }, { name: "Suite", base: 70000, rooms: ["201"] }]);
  setup.saveDepartments(["front-office", "housekeeping"], [{ name: "Morning", start: "06:00", end: "14:00" }, { name: "Afternoon", start: "14:00", end: "22:00" }, { name: "Night", start: "22:00", end: "06:00" }]);
  expect(setup.finishSetup()).toBeNull();
  code = setup.ownerRecoveryCode();
});

describe("a new hotel", () => {
  it("starts with none of the sample hotel's records", () => {
    const { desk, restaurant, finance, ppm, stores, work, groups, waitlist } = hotel;
    for (const list of [desk.STAYS, desk.ARRIVALS, desk.reservations(), restaurant.menu(), restaurant.tables(), finance.accounts(), ppm.assets(), ppm.schedules(), stores.items(), work.workOrders(), groups.value, waitlist.value]) expect(list).toHaveLength(0);
    expect(Object.values(desk.CHARGES).flat()).toHaveLength(0);
  });

  it("shows zero, not sample figures, on every role's home", () => {
    for (const role of ["MGT", "FD", "RSV", "HK", "MX", "RT", "FIN", "IT", "FLT", "DRV", "STH", "SEC"] as const) {
      const { stats } = hotel.home.homeToday(role, "Kemi Adebayo");
      expect(stats.length, role).toBeGreaterThan(0);
      for (const s of stats) expect(`${s.value} ${s.sub}`, `${role}: ${s.label}`).not.toMatch(/NaN|Infinity|undefined|₦[1-9]/);
    }
  });

  it("sells its own rooms at the prices from setup", () => {
    const { RATE_PLANS, planRate } = hotel.property;
    expect(RATE_PLANS.map(p => p.name)).toEqual(["Standard Rate"]);
    expect(planRate(RATE_PLANS[0], "Standard")).toBe(25000);
    expect(planRate(RATE_PLANS[0], "Suite")).toBe(70000);
  });

  it("works the shift hours from setup", () => {
    expect(hotel.teams.SHIFTS.map(s => s.start)).toEqual(["06:00", "14:00", "22:00"]);
  });

  it("adds and removes a room, but never twice", () => {
    expect(hotel.property.addRoom("103", "Standard")).toBeNull();
    expect(hotel.property.addRoom("103", "Suite")).toBeTruthy();
    expect(hotel.rooms.removeRoom("103")).toBeNull();
    expect(hotel.property.ROOMS.some(r => r.id === "103")).toBe(false);
  });

  it("adds the first dish, table, company account and asset", () => {
    const { restaurant, finance, ppm } = hotel;
    expect(restaurant.addMenuItem("Kemi Adebayo", "RT", { name: "Jollof rice", cat: "Mains", price: 4500 })).toMatch(/supervisors/);
    expect(restaurant.addMenuItem("Kemi Adebayo", "MGT", { name: "Jollof rice", cat: "Mains", price: 4500 })).toBeNull();
    expect(restaurant.addMenuItem("Kemi Adebayo", "MGT", { name: "jollof RICE", cat: "Mains", price: 4500 })).toMatch(/already/);
    for (const t of ["1", "2", "3", "4", "5"]) expect(restaurant.addTable("Kemi Adebayo", "MGT", t, 4)).toBeNull();
    expect(new Set(restaurant.tables().map(t => `${t.x},${t.y}`)).size).toBe(5);
    expect(typeof restaurant.openOrder("Kemi Adebayo", { table: "5", covers: 2 })).toBe("object");
    expect(finance.addAccount("Kemi Adebayo", "FD", { name: "Coal City Ltd", contact: "Mrs Eze", creditLimit: 500000 })).toMatch(/Finance/);
    expect(finance.addAccount("Kemi Adebayo", "MGT", { name: "Coal City Ltd", contact: "Mrs Eze", creditLimit: 500000 })).toBeNull();
    expect(ppm.addAsset({ name: "Lift", cat: "Mechanical", location: "Lobby", criticality: "High", supplier: "", purchased: "", warranty: "", cost: 0 })).toBeNull();
    expect(ppm.assets()[0]).toMatchObject({ id: "AST-001", status: "Operational", supplier: "Not recorded" });
  });

  it("lets a manager reset a password, and the owner recover with the code", () => {
    const { createAccount, resetPassword, signIn, recoverAccount } = hotel.accounts, owner = { name: "Kemi Adebayo", role: "MGT" };
    expect(createAccount(owner, { name: "Bisi Ade", username: "bisi.ade", role: "FD" })).toHaveProperty("temporaryPassword");
    expect(resetPassword({ name: "Bisi Ade", role: "FD" }, "kemi.adebayo")).toHaveProperty("reason");
    const reset = resetPassword(owner, "bisi.ade");
    if (!("temporaryPassword" in reset)) throw new Error(reset.reason);
    expect(signIn("bisi.ade", reset.temporaryPassword, "staff")).toMatchObject({ ok: true, mustChange: true });
    expect(recoverAccount("kemi.adebayo", "WRONG-CODE", "newpalm2026")).toHaveProperty("reason");
    expect(recoverAccount("kemi.adebayo", code, "newpalm2026")).toHaveProperty("newCode");
    expect(recoverAccount("kemi.adebayo", code, "another2026")).toHaveProperty("reason"); // a code works once
    expect(signIn("kemi.adebayo", "newpalm2026", "staff").ok).toBe(true);
  });
});

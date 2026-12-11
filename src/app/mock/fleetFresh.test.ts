// A fresh hotel (#fresh) starts with an empty fleet: no demo trips, vehicles, fills or workshop jobs.
import { expect, it, vi } from "vitest";

it("a fresh hotel has no demo trips, vehicles, fuel fills or workshop jobs", async () => {
  vi.resetModules();
  vi.doMock("../constants", async orig => ({ ...(await orig<typeof import("../constants")>()), EMPTY_HOTEL: true }));
  const { trips } = await import("./fleet");
  const { vehicles, vehicleState } = await import("./vehicles");
  const { fills } = await import("./fuel");
  const { tripsCsv } = await import("./dispatch");
  const { workOrders } = await import("./maintenance");
  expect(trips()).toEqual([]);
  expect(vehicles()).toEqual([]);
  expect(fills()).toEqual([]);
  expect(workOrders().filter(w => w.asset?.startsWith("ABJ-"))).toEqual([]);
  expect(vehicleState("ABJ-002E")).toBe("Available");
  expect(tripsCsv().trim().split("\n")).toHaveLength(1);
  vi.doUnmock("../constants");
});

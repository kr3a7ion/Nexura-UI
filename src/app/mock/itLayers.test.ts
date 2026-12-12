// IT & System, concept B (Server and backups): the system in layers, read from the same records as IT's list.
import { describe, expect, it } from "vitest";
import { signIn, unlockUsername } from "./accounts";
import { recordDoorEvent } from "./doors";
import { itLayers } from "./itHome";

const TUNDE = { name: "Tunde Afolabi", role: "IT" };
describe("the system in layers (concept B)", () => {
  it("each layer turns amber or red with what is on IT's list, and the home reads the same layers", () => {
    const byName = () => Object.fromEntries(itLayers().map(l => [l.name, l]));
    expect(Object.keys(byName())).toEqual(["Hotel server", "Backups", "Door locks", "Devices", "Sign-ins"]);
    recordDoorEvent("306", "Offline");
    expect(byName()["Door locks"].tone).toBe("bad");
    expect(byName()["Door locks"].note).toContain("Room 306");
    recordDoorEvent("306", "Back online");
    for (let i = 0; i < 5; i++) signIn("fatima.musa", "wrong", "staff");
    expect(byName()["Sign-ins"].tone).toBe("warn");
    expect(byName()["Sign-ins"].figures.find(f => f.label === "locked")?.value).toBe("1");
    unlockUsername(TUNDE, "fatima.musa");
    expect(byName()["Sign-ins"].tone).toBe("ok");
    expect(byName()["Door locks"].screen).toBe("it-locks");
  });
});

describe("review fixes", () => {
  it("the activity log shows nothing later than the demo clock", async () => {
    const { activity } = await import("./activity");
    const { now } = await import("./maintenance");
    expect(activity().every(l => l.at <= now())).toBe(true);
  });
  it("sizes under 1 GB read in MB", async () => {
    const { size } = await import("./itHome");
    expect(size(12)).toBe("12 MB");
    expect(size(1840)).toBe("1.8 GB");
  });
  it("the demo's offline lock says since when it went offline", async () => {
    const { itAttention } = await import("./itHome");
    const off = itAttention().filter(i => i.key.startsWith("lock-off"));
    expect(off.length).toBeGreaterThan(0);
    expect(off.every(i => i.since instanceof Date)).toBe(true);
  });
});

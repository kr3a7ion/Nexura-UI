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

// Fleet's register: a new hotel can add its first vehicle and record its drivers' licences.
import { describe, expect, it } from "vitest";
import { addVehicle, licenceOf, setLicence, updatePapers, vehicle, vehicleState, fleetDrivers } from "./vehicles";

const fleet = { name: "Kunle Bello", role: "FLT" };
const papers = { licence: "2027-08-01", insurance: "2027-08-01", roadworthiness: "2027-08-01" };
const base = { plate: "abj  555 qq", make: "Toyota", model: "Corolla", type: "Saloon", seats: 4, odometer: 1200, papers };

describe("adding a vehicle", () => {
  it("adds it with a tidy plate, and it starts free", () => {
    const v = addVehicle(fleet, base);
    expect(typeof v).not.toBe("string");
    if (typeof v === "string") return;
    expect(v.plate).toBe("ABJ 555 QQ");
    expect(vehicle(v.id)).toBe(v);
    expect(vehicleState(v.id)).toBe("Available");
  });
  it("refuses the same plate twice, ignoring spaces and case", () => {
    expect(addVehicle(fleet, { ...base, plate: "ABJ555QQ" })).toMatch(/already on the register/);
  });
  it("only Fleet or a manager adds one", () => {
    expect(addVehicle({ name: "Amaka Osei", role: "HK" }, { ...base, plate: "ABJ 556 QQ" })).toMatch(/Only Fleet/);
  });
  it("checks seats and paper dates", () => {
    expect(addVehicle(fleet, { ...base, plate: "ABJ 557 QQ", seats: 0 })).toMatch(/Seats/);
    expect(addVehicle(fleet, { ...base, plate: "ABJ 558 QQ", papers: { ...papers, insurance: "" } })).toMatch(/insurance/);
  });
  it("renews papers", () => {
    const v = addVehicle(fleet, { ...base, plate: "ABJ 559 QQ" });
    if (typeof v === "string") throw new Error(v);
    expect(updatePapers(fleet, v.id, { ...papers, insurance: "2028-01-31" })).toBeNull();
    expect(vehicle(v.id)?.papers.insurance).toBe("2028-01-31");
  });
});

describe("driving licences", () => {
  it("records a licence for one of Fleet's drivers", () => {
    const d = fleetDrivers()[0];
    expect(setLicence(fleet, d, "fct/dl/2026/00001", "2029-01-01")).toBeNull();
    expect(licenceOf(d)).toEqual({ no: "FCT/DL/2026/00001", expires: "2029-01-01" });
  });
  it("refuses someone who is not a Fleet driver", () => {
    expect(setLicence(fleet, "Amaka Osei", "FCT/DL/2026/00002", "2029-01-01")).toMatch(/not one of Fleet's drivers/);
  });
});

// Dispatch, vehicles, drivers, the workshop and fuel (PRD E5). The steps run in order on the demo's fleet.
import { describe, expect, it } from "vitest";
import { clockIn } from "./attendance";
import { businessDay } from "./day";
import { assignTrip, cancelTrip, completeTrip, dispatchTrip, distanceKm, today, tripsCsv } from "./dispatch";
import { fleetDecide, requestTrip, trip, trips } from "./fleet";
import { costPerKm, fuelCsv, logFuel } from "./fuel";
import { addWorkOrder, moveWorkOrder } from "./maintenance";
import { noticesFor } from "./notify";
import { driversToday, sendToWorkshop, vehicle, vehicleState, workshopJob } from "./vehicles";

const KUNLE = { name: "Kunle Bello", role: "FLT" };
const approved = (pax = 2) => {
  const t = requestTrip({ serviceL: "Airport Transfer", priority: "Normal", guest: "Mr Test", pickup: "Hotel", dropoff: "Airport", scheduledTime: "16:00", pax, tripMode: "one-way", chargeType: "folio", quotedFare: 25000 }, "Chioma Nwosu", "FD");
  expect(fleetDecide(t.id, "Adaeze Okonkwo", "MGT", true)).toBeNull();
  return t.id;
};
let first = "";

describe("dispatch (PRD E5)", () => {
  it("dispatching an approved request marks the vehicle Out, and the export has the trip", () => {
    first = approved();
    expect(assignTrip(first, "ABJ-001E", "Uche Obi", KUNLE)).toBe("ABJ 123 XA is already given to TRP-0040.");
    expect(cancelTrip("TRP-0040", "Guest changed plans", KUNLE)).toBeNull();
    expect(vehicleState("ABJ-001E")).toBe("Available");
    expect(assignTrip(first, "ABJ-001E", "Uche Obi", KUNLE)).toBeNull();
    expect(vehicleState("ABJ-001E")).toBe("Assigned");
    expect(dispatchTrip(first, 48000, KUNLE)).toBeNull();
    expect(vehicleState("ABJ-001E")).toBe("Out");
    expect(tripsCsv()).toMatch(new RegExp(`${first},${today()},dispatched,.*,ABJ 123 XA,Uche Obi,48000,`));
  });

  it("refuses busy vehicles, the workshop, and drivers who can't drive", () => {
    const id = approved();
    expect(assignTrip("TRP-0035", "ABJ-002E", "Blessing Okafor", KUNLE)).toBe("Only an approved request can be given a vehicle.");
    expect(assignTrip(id, "ABJ-003V", "Blessing Okafor", KUNLE)).toBe("ABJ 789 ZC is out on TRP-0038.");
    expect(assignTrip(id, "ABJ-004V", "Blessing Okafor", KUNLE)).toBe("ABJ 321 WD is in maintenance: brake pads worn.");
    expect(completeTrip("TRP-0039", 90992, KUNLE)).toBeNull(); // frees the van
    expect(assignTrip(id, "ABJ-002E", "Sani Abdullahi", KUNLE)).toBe("Sani Abdullahi is not in today. HR's attendance shows who is.");
    expect(driversToday().find(d => d.name === "Sani Abdullahi")?.state).toBe("Not in");
    expect(clockIn("Sani Abdullahi", businessDay(), { name: "Adaeze Okonkwo", role: "MGT" })).toBeNull(); // came in late
    expect(assignTrip(id, "ABJ-002E", "Sani Abdullahi", KUNLE)).toBe("Sani Abdullahi's driving licence expired on 2026-04-02.");
    expect(assignTrip(id, "ABJ-002E", "Uche Obi", KUNLE)).toBe(`Uche Obi is out on ${first}.`);
    expect(assignTrip(id, "ABJ-002E", "Musa Danladi", KUNLE)).toBe("Musa Danladi is not one of Fleet's drivers.");
    expect(assignTrip(approved(20), "ABJ-002E", "Blessing Okafor", KUNLE)).toBe("ABJ 456 YB seats 12; this trip is for 20.");
    expect(assignTrip(id, "ABJ-002E", "Blessing Okafor", { name: "Chioma Nwosu", role: "FD" })).toBe("Only Fleet gives a request a vehicle.");
    expect(driversToday().find(d => d.name === "Sani Abdullahi")?.state).toBe("Can't drive");
  });

  it("checks the readings, and only Fleet or the trip's driver starts and closes it", () => {
    expect(completeTrip("TRP-0038", 31405, KUNLE)).toBeNull(); // Blessing is free again
    const id = approved();
    expect(assignTrip(id, "ABJ-002E", "Blessing Okafor", KUNLE)).toBeNull();
    expect(dispatchTrip(id, 91000, { name: "Uche Obi", role: "DRV" })).toBe("Only Fleet or the trip's driver can start it.");
    expect(dispatchTrip(id, 90000, KUNLE)).toBe("The start reading can't be below the vehicle's last reading (90,992 km).");
    expect(dispatchTrip(id, 91000, { name: "Blessing Okafor", role: "DRV" })).toBeNull();
    expect(completeTrip(id, 90990, KUNLE)).toBe("The end reading can't be below the vehicle's last reading (91,000 km).");
    expect(completeTrip(id, 99000, KUNLE)).toBe("That end reading is 8,000 km past 91,000 km. Check the number.");
    expect(completeTrip(id, 91040, { name: "Blessing Okafor", role: "DRV" })).toBeNull();
    expect(vehicleState("ABJ-002E")).toBe("Available");
    expect(vehicle("ABJ-002E")?.odometer).toBe(91040);
    expect(distanceKm(trip(id)!)).toBe(40);
  });

  it("cancelling a trip that is out frees the vehicle and tells the requester", () => {
    expect(cancelTrip(first, "Flight cancelled", KUNLE)).toBeNull();
    expect(vehicleState("ABJ-001E")).toBe("Available");
    expect(noticesFor("Chioma Nwosu", "FD").some(n => n.title === `${first} cancelled`)).toBe(true);
    expect(cancelTrip(first, "again", KUNLE)).toBe("This trip is already finished.");
  });

  it("keeps a note with a comma and quotes in one CSV row", () => {
    const id = approved();
    trip(id)!.notes = 'Bags, "fragile"';
    expect(assignTrip(id, "ABJ-001E", "Uche Obi", KUNLE)).toBeNull();
    expect(tripsCsv()).toContain('"Bags, ""fragile"""');
    trip(id)!.notes = "Two bags\nand a box";
    expect(cancelTrip(id, "Flight moved", KUNLE)).toBeNull();
    expect(tripsCsv()).toContain('"Two bags\nand a box / Flight moved"');
    expect(assignTrip(approved(), "ABJ-001E", "Uche Obi", KUNLE)).toBeNull(); // the camry again, for the workshop tests
  });
});

describe("the workshop (decision 2)", () => {
  it("sending a vehicle raises a Maintenance job; it's back when the job is cancelled or done", () => {
    expect(sendToWorkshop("ABJ-003V", "Aircon not cooling", KUNLE)).toBeNull();
    expect(vehicleState("ABJ-003V")).toBe("Maintenance");
    const job = workshopJob("ABJ-003V")!;
    expect(job.asset).toBe("ABJ-003V");
    expect(job.cat).toBe("Mechanical");
    expect(moveWorkOrder(job.id, "Cancelled", { by: "Yusuf Garba", note: "Fixed on the spot" })).toBeNull();
    expect(vehicleState("ABJ-003V")).toBe("Available");
  });
  it("a vehicle that is out can't be sent", () => {
    const t = tripsCsv().split("\n").find(r => r.includes("ABJ 123 XA,Uche Obi") && r.includes(",assigned,"))!.split(",")[0];
    expect(dispatchTrip(t, 48000, KUNLE)).toBeNull();
    expect(sendToWorkshop("ABJ-001E", "Noise", KUNLE)).toBe("Bring ABJ 123 XA back before sending it to the workshop.");
  });
});

describe("the workshop and a trip waiting to go", () => {
  it("won't take a vehicle that is given to a trip, and a vehicle in the workshop can't go out", () => {
    const id = approved();
    expect(assignTrip(id, "ABJ-002E", "Emeka Eze", KUNLE)).toBeNull();
    expect(sendToWorkshop("ABJ-002E", "Tyre flat", KUNLE)).toBe(`ABJ 456 YB is given to ${id}. Cancel that trip or give it another vehicle first.`);
    addWorkOrder({ title: "HiAce: tyre", location: "Fleet yard", cat: "Mechanical", priority: "P3", reportedBy: "Yusuf Garba", desc: "Flat", asset: "ABJ-002E" }); // Maintenance raised it themselves
    expect(dispatchTrip(id, 91100, KUNLE)).toBe("ABJ 456 YB is in the workshop. Give the trip another vehicle.");
  });
  it("a requester can cancel before the trip goes out, not after, and isn't told about their own cancel", () => {
    const t = requestTrip({ serviceL: "Staff & Logistics", priority: "Normal", pickup: "Hotel", dropoff: "Market", scheduledTime: "17:00", pax: 1, tripMode: "one-way", chargeType: "cost-centre", quotedFare: 0 }, "Adaeze Okonkwo", "MGT");
    expect(cancelTrip(t.id, "Not needed", { name: "Adaeze Okonkwo", role: "MGT" })).toBeNull();
    expect(noticesFor("Adaeze Okonkwo", "MGT").some(n => n.title === `${t.id} cancelled`)).toBe(false);
    const out = trips().find(x => x.status === "dispatched" && x.requestedBy)!;
    expect(cancelTrip(out.id, "Changed my mind", { name: out.requestedBy!, role: "FD" })).toBe("Only Fleet can cancel a trip that is out.");
  });
});

describe("fuel", () => {
  it("checks a fill, works out cost per km, and exports it", () => {
    expect(logFuel(KUNLE, { vehicle: "ABJ-002E", litres: 0, pricePerLitre: 1000, odometer: 91040 })).toBe("Enter the litres filled.");
    expect(logFuel(KUNLE, { vehicle: "ABJ-002E", litres: 20, pricePerLitre: 0, odometer: 91040 })).toBe("Enter the price per litre.");
    expect(logFuel(KUNLE, { vehicle: "ABJ-002E", litres: 20, pricePerLitre: 1000, odometer: 90000 })).toBe("The odometer reading can't be below the vehicle's last reading (91,040 km).");
    expect(logFuel(KUNLE, { vehicle: "ABJ-002E", litres: 20, pricePerLitre: 1000, odometer: 910400 })).toMatch(/Check the number/);
    const fill = logFuel(KUNLE, { vehicle: "ABJ-002E", litres: 20, pricePerLitre: 1000, odometer: 91040, station: "NNPC Wuse" });
    expect(typeof fill !== "string" && fill.total).toBe(20000);
    expect(costPerKm("ABJ-002E")).toBe(286); // ₦20,000 over 30 + 40 km of finished trips
    expect(fuelCsv()).toContain("ABJ 456 YB,20,1000,20000,91040,NNPC Wuse,Kunle Bello");
    expect(costPerKm("ABJ-003V")).toBeNull(); // trips finished, no fill yet: no figure rather than ₦0
    expect(logFuel({ name: "Chioma Nwosu", role: "FD" }, { vehicle: "ABJ-002E", litres: 5, pricePerLitre: 1000, odometer: 91040 })).toBe("Only Fleet records fuel.");
  });
});

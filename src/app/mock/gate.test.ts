import { describe, expect, it } from "vitest";
import { ARRIVALS, CHARGES, STAYS, setBookingDetails } from "./frontOffice";
import { answerDesk, askGate, bookingOf, carIn, carOfBooking, carOut, checkGate, closeCars, differs, dropQuestion, expectedToday, findCars, freeCards, gateRules, holdCar, plateDays, platesPast, setPlateDays, insideList, insideWith, nearlySame, openQuestions, plateShown, releaseCar, settleCar, setGateRules, stoppedCards, visit, viewForGate, visits, wrongCardTyped, type Visit } from "./gate";
import { checkOut } from "./hotel";
import { noticesFor, notices } from "./notify";
import { gateOnly, postAllows, postHears, postOpens, setPost, setPostRight } from "./posts";

const officer = { name: "Kemi Adebayo", role: "SEC" }, boss = { name: "Ibrahim Danladi", role: "SEC" }, desk = "Chioma Nwosu";
const enter = (plate: string, kind: Visit["kind"] = "Guest", colour = "Black", make = "Toyota") => carIn({ plate, kind, colour, make, card: freeCards()[0] }, officer) as Visit;
const told = (name: string, event: string) => noticesFor(name, "SEC").filter(n => n.event === event);

describe("cars in and out", () => {
  it("writes a car in with a free card, however the plate is typed", () => {
    const card = freeCards()[0], v = enter("bdg-551ha");
    expect(v.plate).toBe("BDG 551 HA"); expect(v.card).toBe(card); expect(freeCards()).not.toContain(card);
    expect(insideWith("BDG551HA")).toBe(v);
  });
  it("frees the card when the car leaves", () => {
    const v = enter("BDG 552 HA"); expect(carOut(v.id, officer)).toBeNull();
    expect(freeCards()).toContain(v.card); expect(carOut(v.id, officer)).toBe("That car is not inside.");
  });
  it("stops a plate that is already inside, and tells the supervisor", () => {
    enter("BDG 553 HA"); const n = told(boss.name, "gate.held").length, r = carIn({ plate: "bdg553ha", make: "Kia", colour: "Red", kind: "Guest", card: freeCards()[0] }, officer);
    expect(r).toContain("already inside"); expect(told(boss.name, "gate.held").length).toBe(n + 1);
  });
  it("refuses a card that is out, a short plate and a person who does not work the gate", () => {
    const v = enter("BDG 554 HA");
    expect(carIn({ plate: "BDG 555 HA", make: "Kia", colour: "Red", kind: "Guest", card: v.card }, officer)).toContain("not free");
    expect(carIn({ plate: "BD", make: "Kia", colour: "Red", kind: "Guest", card: freeCards()[0] }, officer)).toContain("whole plate");
    expect(carIn({ plate: "BDG 555 HA", make: "Kia", colour: "Red", kind: "Guest", card: freeCards()[0] }, { name: desk, role: "FD" })).toContain("Only the gate");
  });
});

describe("a car held on the way out", () => {
  it("only a supervisor lets it out, with a reason", () => {
    const v = enter("HLD 100 AA"); holdCar(v.id, "Plate and card differ", officer);
    expect(carOut(v.id, officer)).toContain("held"); expect(releaseCar(v.id, "Cards were swapped", officer)).toContain("supervisor");
    expect(releaseCar(v.id, "", boss)).toContain("why"); expect(releaseCar(v.id, "Cards were swapped", boss)).toBeNull();
    expect(visit(v.id)).toMatchObject({ outBy: boss.name, outReason: "Cards were swapped" });
  });
  it("the officer clears a wrong card typed, but not a lost card", () => {
    const v = enter("HLD 101 AA"); holdCar(v.id, "Plate and card differ", officer); expect(wrongCardTyped(v.id, officer)).toBeNull(); expect(v.held).toBeUndefined();
    holdCar(v.id, "Card lost", officer); expect(wrongCardTyped(v.id, officer)).toContain("supervisor");
  });
  it("a lost card stops working and its fee goes on the guest's bill", () => {
    const s = STAYS[0], v = enter("LST 200 AA"); settleCar(s.id, { visitId: v.id });
    holdCar(v.id, "Card lost", officer); expect(releaseCar(v.id, "Driver's licence seen", boss, true)).toBeNull();
    expect(stoppedCards()).toContain(v.card); expect(freeCards()).not.toContain(v.card);
    expect(CHARGES[s.id].at(-1)).toMatchObject({ desc: `Lost gate card ${v.card}`, amount: 5000 });
  });
  it("says so when there is no bill to charge, and changes nothing", () => {
    const v = enter("LST 201 AA", "Visitor"); holdCar(v.id, "Card lost", officer);
    expect(releaseCar(v.id, "Licence seen", boss, true)).toContain("no guest bill"); expect(v.outAt).toBeUndefined(); expect(stoppedCards()).not.toContain(v.card);
  });
});

describe("the front desk finds the car", () => {
  it("by the first few characters, and never staff or delivery cars", () => {
    const g = enter("FND 300 AA"), s = enter("FND 301 AA", "Staff");
    expect(findCars("f")).toEqual([]); expect(findCars("fnd")).toContain(g); expect(findCars("fnd")).not.toContain(s);
  });
  it("offers a car with one character wrong", () => {
    const v = enter("CLS 400 KL"); expect(closeCars("CLS 400 KJ")).toContain(v); expect(differs("CLS 400 KJ", v.plate)).toBe("Only the last letter is different.");
    expect(nearlySame("ABC123", "ABC132")).toBe(true); expect(nearlySame("ABC123", "ABC12")).toBe(true); expect(nearlySame("ABC123", "ABD124")).toBe(false);
  });
  it("a car given to one guest is not offered to, or taken by, another", () => {
    const v = enter("ONE 500 AA"), [a, b] = STAYS.slice(1, 3); expect(settleCar(a.id, { visitId: v.id })).toBeNull();
    expect(findCars("one500")).toEqual([]); expect(settleCar(b.id, { visitId: v.id })).toContain("another guest"); expect(carOfBooking(a.id)).toBe(v);
    expect(a.details?.vehicle).toBe("ONE 500 AA");
  });
  it("stays on the booking when the guest goes out and comes back", () => {
    const s = STAYS[1], v = carOfBooking(s.id)!; carOut(v.id, officer); expect(carOfBooking(s.id)).toBeUndefined();
    expect(bookingOf(enter(v.plate))).toBe(s.id);
  });
  it("tells the gate a car is expected, and only that", () => {
    setBookingDetails(ARRIVALS[0].id, { vehicle: "exp 600 aa" }); expect(expectedToday("EXP600AA")).toBe(true);
    expect(Object.keys(viewForGate(enter("EXP 600 AA")))).toEqual(["checkedOut"]);
  });
  it("shows the gate that the guest has checked out", () => {
    const s = STAYS[STAYS.length - 1], v = enter("OUT 700 AA"); settleCar(s.id, { visitId: v.id }); expect(viewForGate(v).checkedOut).toBe(false);
    checkOut(s.id, desk); if (!STAYS.includes(s)) expect(viewForGate(v).checkedOut).toBe(true); else throw new Error("the stay did not end");
  });
});

describe("the desk asks the gate", () => {
  const ask = (plate: string, id?: string) => { const q = askGate({ plate, make: "Suzuki", colour: "Black" }, desk, id); if (typeof q === "string") throw new Error(q); return q; };
  it("the alert names the car and never the guest", () => {
    const a = ARRIVALS[0], q = ask("ASK 800 AA", a.id), n = told(boss.name, "gate.asked")[0];
    expect(n.body).toContain("ASK 800 AA, Black Suzuki"); expect(JSON.stringify(n)).not.toContain(a.guest); dropQuestion(q.id); expect(openQuestions()).not.toContain(q);
  });
  it("found: the plate is corrected and the car joins the booking, even after check-in finished", () => {
    const v = enter("ASK 801 KL"), q = ask("ASK 801 KJ"), s = STAYS[3]; settleCar(s.id, { questionId: q.id });
    expect(answerDesk(q.id, { answer: "found", visitId: v.id }, officer)).toBeNull(); expect(v.plate).toBe("ASK 801 KJ"); expect(v.bookingId).toBe(s.id);
    expect(noticesFor(desk, "FD").some(n => n.event === "gate.answered" && n.title.includes("ASK 801 KJ"))).toBe(true);
    expect(answerDesk(q.id, { answer: "none" }, officer)).toContain("already answered");
  });
  it("not written down: it is logged now, marked late, with a card", () => {
    const q = ask("ASK 802 AA"), card = freeCards()[0]; expect(answerDesk(q.id, { answer: "late", card }, officer)).toBeNull(); expect(visit(q.visitId)).toMatchObject({ late: true, card, plate: "ASK 802 AA" });
  });
  it("no such car: the supervisor is told too", () => {
    const q = ask("ASK 803 AA"), n = told(boss.name, "gate.noCar").length; answerDesk(q.id, { answer: "none" }, officer); expect(told(boss.name, "gate.noCar").length).toBe(n + 1);
  });
  it("no answer in time goes to the supervisor once", () => {
    const q = ask("ASK 804 AA"), n = told(boss.name, "gate.unanswered").length, later = new Date(q.at.getTime() + gateRules().answerMinutes * 60000);
    checkGate(new Date(later.getTime() - 1000)); expect(told(boss.name, "gate.unanswered").length).toBe(n); checkGate(later); checkGate(later); expect(told(boss.name, "gate.unanswered").length).toBe(n + 1);
  });
  it("a visitor inside after 22:00 is reported once", () => {
    const v = visits().find(x => x.kind === "Visitor" && !x.outAt && !x.held)!, n = told(boss.name, "gate.stillInside").length, t = new Date(v.inAt); t.setHours(22, 0, 0, 0);
    if (v.inAt < t) { checkGate(t); checkGate(t); expect(told(boss.name, "gate.stillInside").filter(x => x.title.includes(v.plate)).length).toBe(1); expect(told(boss.name, "gate.stillInside").length).toBeGreaterThan(n); }
    expect(insideList().length).toBeGreaterThan(0);
  });
});

describe("posts", () => {
  it("a gate officer opens the gate and nothing about guests, keys or doors", () => {
    expect(gateOnly(officer.name, "SEC")).toBe(true); expect(postOpens(officer.name, "SEC", "gate")).toBe(true);
    for (const s of ["key-card", "staff-keys", "vehicle-log", "door-history", "room-access", "dept-access-security"]) expect(postOpens(officer.name, "SEC", s)).toBe(false);
    expect(postHears(officer.name, "SEC", "door.alarm")).toBe(false); expect(postHears(officer.name, "SEC", "gate.asked")).toBe(true);
  });
  it("other departments and hotel managers are untouched", () => { expect(postOpens(desk, "FD", "key-card")).toBe(true); expect(postAllows("Adaeze Okonkwo", "MGT", "release")).toBe(true); expect(postAllows(desk, "FD", "gate")).toBe(false); });
  it("only IT and hotel managers set posts, and someone can always release a car", () => {
    expect(setPost({ role: "SEC" }, officer.name, "Control room")).toContain("Only IT"); expect(setPost({ role: "IT" }, "Chioma Nwosu", "Gate officer")).toContain("Security");
    expect(setPostRight({ role: "IT" }, "Security manager", "release", false)).toBeNull(); expect(setPostRight({ role: "IT" }, "Security supervisor", "release", false)).toContain("At least one");
    setPostRight({ role: "IT" }, "Security manager", "release", true);
  });
  it("the gate's rules are checked", () => { expect(setGateRules({ role: "SEC" }, { ...gateRules() })).toContain("Only IT"); expect(setGateRules({ role: "IT" }, { ...gateRules(), lastCard: 0 })).toContain("Cards"); expect(setGateRules({ role: "IT" }, { ...gateRules() })).toBeNull(); });
  it("shows plates one way", () => expect(plateShown(" lnd204kl ")).toBe("LND 204 KL"));
});

describe("how long plates are kept", () => {
  const it_ = { name: "Tunde Afolabi", role: "IT" }, DAY = 86400000;
  const leftDaysAgo = (plate: string, days: number) => { const v = enter(plate); carOut(v.id, officer); v.outAt = new Date(v.outAt!.getTime() - days * DAY); return v; };
  it("starts at 90 days, and only IT and hotel managers change it", () => {
    expect(plateDays()).toBe(90); expect(setPlateDays(boss, 30)).toContain("Only IT"); expect(setPlateDays(it_, 7 as 30)).toContain("Choose"); expect(plateDays()).toBe(90);
  });
  it("removes the plate and keeps the visit; a car still inside keeps its plate", () => {
    const old = leftDaysAgo("OLD 100 AA", 91), young = leftDaysAgo("NEW 100 AA", 89), inside = enter("STY 100 AA"); inside.inAt = new Date(inside.inAt.getTime() - 200 * DAY);
    checkGate();
    expect(old.plate).toBe(""); expect(visits()).toContain(old); expect(old.outBy).toBe(officer.name); expect(bookingOf(old)).toBeUndefined();
    expect(young.plate).toBe("NEW 100 AA"); expect(inside.plate).toBe("STY 100 AA");
  });
  it("30 days removes more at once, forever removes nothing", () => {
    setPlateDays(it_, 0); const v = leftDaysAgo("FOR 100 AA", 400), w = leftDaysAgo("FOR 200 AA", 31);
    checkGate(); expect(v.plate).toBe("FOR 100 AA"); expect(platesPast(30)).toEqual(expect.arrayContaining([v, w]));
    expect(setPlateDays(it_, 30)).toBeNull(); expect(v.plate).toBe(""); expect(w.plate).toBe("");
    setPlateDays(it_, 90);
  });
  it("old questions and alerts that name a plate go too", () => {
    const q = askGate({ plate: "QUE 100 AA", make: "Kia", colour: "Red" }, desk) as { id: number; at: Date }, n = notices().find(x => x.body.includes("QUE 100 AA"))!;
    q.at = new Date(q.at.getTime() - 95 * DAY); n.at -= 95 * DAY; checkGate();
    expect(openQuestions().some(x => x.id === q.id)).toBe(false); expect(notices().some(x => x.body.includes("QUE 100 AA"))).toBe(false);
  });
});

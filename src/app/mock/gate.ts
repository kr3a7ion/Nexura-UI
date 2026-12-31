// The gate's car log: who drove in, which numbered card the driver was given, and who drove out. The front desk finds a
// guest's car here by its plate; when the plate is not here it asks the gate, and the gate's answer comes back to the
// booking. The gate never sees a guest's name, room or bill (viewForGate).
// shortcut: kept in this browser; the hotel server stores it and carries the desk's questions to the gate tablet.
import { keep } from "../saved";
import { canChangeSetup, logSettings, SETUP_REFUSED, type By as SetBy } from "./settingsLog";
import { BUSINESS_DATE, sample } from "../constants";
import { ARRIVALS, STAYS, endedStays, postCharge, postLateCharge, setBookingDetails } from "./frontOffice";
import { now } from "./maintenance";
import { forgetNotices, notify } from "./notify";
import { postAllows } from "./posts";

export const CAR_KINDS = ["Guest", "Visitor", "Staff", "Delivery", "Taxi"] as const;
export type CarKind = (typeof CAR_KINDS)[number];
export const CAR_MAKES = ["Toyota", "Honda", "Lexus", "Mercedes", "Suzuki", "Kia", "Other"] as const;
export const CAR_COLOURS = ["Black", "White", "Silver", "Blue", "Red", "Other"] as const;
export type HoldWhy = "Plate and card differ" | "Card lost";
export type Visit = {
  id: number; /** Empty once it is older than the hotel keeps plates. */ plate: string; make: string; colour: string; kind: CarKind; card: number; inAt: Date; inBy: string;
  /** Added after the car was already inside, when the desk asked. */ late?: boolean;
  /** The booking this car belongs to, once the desk has given it to a guest. */ bookingId?: string;
  held?: { why: HoldWhy; at: Date; by: string };
  outAt?: Date; outBy?: string; /** Why a supervisor let a held car go. */ outReason?: string; cardLost?: boolean;
  toldLate?: boolean;
};
export type Answer = "found" | "late" | "none";
export type Question = { id: number; plate: string; make: string; colour: string; at: Date; by: string; bookingId?: string; answer?: Answer; answeredAt?: Date; answeredBy?: string; visitId?: number; toldLate?: boolean };
type By = { name: string; role: string };

const RULES = { firstCard: 1, lastCard: 60, lostCardFee: 5000, answerMinutes: 10, visitorsLeaveBy: "22:00" };
export type GateRules = typeof RULES;
export const gateRules = (): Readonly<GateRules> => RULES;
export const setGateRules = (by: { name?: string; role: string }, next: GateRules): string | null => {
  if (by.role !== "MGT" && by.role !== "IT") return "Only IT and hotel managers change this.";
  if (!(next.firstCard >= 1 && next.lastCard > next.firstCard && next.lastCard <= 999)) return "Cards run from a lower number to a higher one, up to 999.";
  if (!(next.lostCardFee >= 0)) return "The lost card fee can't be below ₦0.";
  if (!(next.answerMinutes >= 1 && next.answerMinutes <= 120)) return "Choose between 1 and 120 minutes.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(next.visitorsLeaveBy)) return "Write the time as 22:00.";
  logSettings(by.name ?? "IT", "Gate", [["Gate cards", `${RULES.firstCard} to ${RULES.lastCard}`, `${next.firstCard} to ${next.lastCard}`], ["Lost card fee", `₦${RULES.lostCardFee.toLocaleString("en-NG")}`, `₦${next.lostCardFee.toLocaleString("en-NG")}`],
    ["Time to answer the front desk", `${RULES.answerMinutes} minutes`, `${next.answerMinutes} minutes`], ["Visitors leave by", RULES.visitorsLeaveBy, next.visitorsLeaveBy]]);
  Object.assign(RULES, next); return null;
};

// ── How long plates are kept. A plate can lead to a person, so the hotel chooses. Kept apart from RULES, so a hotel
// that saved its rules before this setting existed still starts at 90 days.
export const PLATE_KEEPING = [{ days: 30, name: "30 days" }, { days: 90, name: "90 days" }, { days: 0, name: "Forever" }] as const;
export type PlateDays = (typeof PLATE_KEEPING)[number]["days"];
const RECORDS: { plateDays: PlateDays } = { plateDays: 90 };
export const plateDays = () => RECORDS.plateDays;
const olderThan = (days: PlateDays, t: Date) => (d?: Date) => !!days && !!d && t.getTime() - d.getTime() >= days * 86400000;
/** Cars that left longer ago than this and still show their plate. A car inside always keeps its plate. */
export const platesPast = (days: PlateDays, t = now()) => { const old = olderThan(days, t); return VISITS.filter(v => v.plate && old(v.outAt)); };
/** Takes old plates off the log, and drops the old questions and alerts that name one. The visit itself stays. */
const clearOldPlates = (t = now()) => {
  if (!RECORDS.plateDays) return;
  for (const v of platesPast(RECORDS.plateDays, t)) v.plate = "";
  const old = olderThan(RECORDS.plateDays, t);
  for (let i = QUESTIONS.length - 1; i >= 0; i--) if (old(QUESTIONS[i].at)) QUESTIONS.splice(i, 1);
  // Alerts carry the computer's own time, not the hotel day's.
  const alertOld = olderThan(RECORDS.plateDays, new Date()); forgetNotices(n => n.event.startsWith("gate.") && alertOld(new Date(n.at)));
};
export const setPlateDays = (by: SetBy, days: PlateDays): string | null => {
  if (!canChangeSetup(by.role)) return SETUP_REFUSED;
  const name = (d: PlateDays) => PLATE_KEEPING.find(o => o.days === d)?.name;
  if (!name(days)) return "Choose how long to keep plate numbers.";
  logSettings(by.name, "Gate", [["Keep plate numbers for", name(RECORDS.plateDays)!, name(days)!]]);
  RECORDS.plateDays = days; clearOldPlates(); return null;
};

// ── Plates. "kja-482fg" and "KJA 482 FG" are the same car.
export const plateKey = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const plateShown = (s: string) => { const k = plateKey(s); return /^[A-Z]{3}\d{3}[A-Z]{2}$/.test(k) ? `${k.slice(0, 3)} ${k.slice(3, 6)} ${k.slice(6)}` : s.trim().toUpperCase().replace(/\s+/g, " "); };
const MIN_PLATE = 4;
/** "Black Toyota"; a car whose make or colour is not on the buttons leaves that word out. */
export const carWord = (c: { make: string; colour: string }) => { const known = (x: string) => !!x && x !== "Other"; return known(c.make) ? (known(c.colour) ? `${c.colour} ${c.make}` : c.make) : known(c.colour) ? `${c.colour} car` : "Car"; };
/** One character wrong, missing, extra or swapped with its neighbour: what a tired hand types. */
export const nearlySame = (a: string, b: string) => {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
};

// ── The log
const at = (h: number, m: number) => { const d = new Date(BUSINESS_DATE); d.setHours(h, m, 0, 0); return d; };
const car = (id: number, card: number, plate: string, colour: string, make: string, kind: CarKind, h: number, m: number, more: Partial<Visit> = {}): Visit =>
  ({ id, card, plate, colour, make, kind, inAt: at(h, m), inBy: "Kemi Adebayo", ...more });
const VISITS: Visit[] = sample([
  car(9, 31, "LND 204 KL", "Black", "Suzuki", "Guest", 9, 5), car(8, 16, "KJA 107 LS", "Silver", "Honda", "Guest", 8, 48), car(7, 9, "GWA 118 AA", "Blue", "Other", "Delivery", 8, 41),
  car(6, 22, "RBC 733 TN", "Silver", "Honda", "Visitor", 8, 30), car(5, 27, "KJA 482 FG", "Black", "Toyota", "Guest", 8, 22), car(4, 11, "YLA 260 MB", "White", "Toyota", "Staff", 7, 30),
  car(3, 14, "ABJ 621 XV", "White", "Toyota", "Staff", 7, 12), car(2, 5, "ABC 415 KW", "Other", "Lexus", "Guest", 7, 4),
  car(1, 18, "KUJ 090 BD", "Red", "Kia", "Delivery", 7, 2, { outAt: at(7, 40), outBy: "Kemi Adebayo" }),
]);
const QUESTIONS: Question[] = [];
const STOPPED: number[] = []; // cards that were lost: never given out again
let nextId = 100;

export const visits = () => VISITS;
export const visit = (id?: number) => VISITS.find(v => v.id === id);
export const carsInside = () => VISITS.filter(v => !v.outAt);
export const stoppedCards = (): readonly number[] => STOPPED;
export const insideWith = (plate: string) => carsInside().find(v => plateKey(v.plate) === plateKey(plate));

/** The guest a car belongs to: the one the desk gave it to, or the guest in house who gave this plate. */
export const bookingOf = (v: Visit) => v.bookingId ?? (!v.plate || v.kind === "Staff" || v.kind === "Delivery" ? undefined : STAYS.find(s => s.details?.vehicle && plateKey(s.details.vehicle) === plateKey(v.plate))?.id);
const LEFT = (id?: string) => !!id && endedStays().some(s => s.id === id);
/** All the gate may know about the guest: nothing but whether they have checked out. */
export const viewForGate = (v: Visit) => ({ checkedOut: LEFT(bookingOf(v)) });
/** For the vehicle log only, which needs the full log right. */
export const guestOfCar = (v: Visit) => { const id = bookingOf(v), s = STAYS.find(x => x.id === id) ?? endedStays().find(x => x.id === id); return s ? { id: s.id, guest: s.guest, room: s.room, left: LEFT(id) } : undefined; };
/** The guest's car that is still inside, for the desk. */
export const carOfBooking = (id: string) => carsInside().find(v => bookingOf(v) === id);
/** A guest arriving today gave this plate when booking. */
export const expectedToday = (plate: string) => plateKey(plate).length >= MIN_PLATE && ARRIVALS.some(a => a.details?.vehicle && plateKey(a.details.vehicle) === plateKey(plate));

const timeNow = (d: Date) => d.toTimeString().slice(0, 5);
/** A visitor still inside after visitors should have left. */
export const pastVisiting = (v: Visit, t = now()) => {
  if (v.kind !== "Visitor" || v.outAt) return false;
  const [h, m] = RULES.visitorsLeaveBy.split(":").map(Number), end = new Date(v.inAt); end.setHours(h, m, 0, 0);
  return v.inAt < end && t >= end;
};
/** Cars inside: held ones and late visitors first, then the newest. */
export const insideList = () => { const top = (v: Visit) => v.held ? 2 : pastVisiting(v) ? 1 : 0; return [...carsInside()].sort((a, b) => top(b) - top(a) || b.inAt.getTime() - a.inAt.getTime()); };

/** Cards nobody holds, lowest first. */
export const freeCards = () => {
  const used = new Set([...STOPPED, ...carsInside().map(v => v.card)]);
  return Array.from({ length: RULES.lastCard - RULES.firstCard + 1 }, (_, i) => RULES.firstCard + i).filter(n => !used.has(n));
};

const toGate = { screen: "gate", label: "Gate" }, toLog = { screen: "vehicle-log", label: "Vehicle Log" };
const NOT_GATE = "Only the gate writes cars in and out.";
export type NewCar = { plate: string; make: string; colour: string; kind: CarKind; card: number };
const whyNotIn = (c: NewCar): string | null => {
  if (plateKey(c.plate).length < MIN_PLATE) return "Type the whole plate number.";
  if (!c.make || !c.colour) return "Choose the make and the colour.";
  if (!freeCards().length) return "Every gate card is given out. Ask the supervisor for more cards.";
  return freeCards().includes(c.card) ? null : `Card ${c.card} is not free. Use another card.`;
};
const enter = (c: NewCar, by: string, more: Partial<Visit> = {}) => {
  const v: Visit = { id: ++nextId, ...c, plate: plateShown(c.plate), inAt: now(), inBy: by, ...more };
  // A guest who went out and came back in the same stay keeps the car on the booking.
  const before = VISITS.find(x => x.bookingId && plateKey(x.plate) === plateKey(v.plate) && STAYS.some(s => s.id === x.bookingId));
  if (!v.bookingId && before && v.kind === "Guest") v.bookingId = before.bookingId;
  VISITS.unshift(v); return v;
};
/** Writes a car in. Returns the visit, or why the gate should not open. */
export const carIn = (c: NewCar, by: By): Visit | string => {
  if (!postAllows(by.name, by.role, "gate")) return NOT_GATE;
  const why = whyNotIn(c); if (why) return why;
  const same = insideWith(c.plate);
  if (same) {
    notify("gate.held", { title: `${same.plate} is already inside`, body: `It came in at ${timeNow(same.inAt)} with card ${same.card}, and a car with the same plate is at the gate.`, link: toLog, by: by.name });
    return `${same.plate} is already inside, since ${timeNow(same.inAt)}, with card ${same.card}. The supervisor has been told. Keep this car outside until they answer.`;
  }
  return enter(c, by.name);
};

/** The plate was checked and the card is back: the car goes out. */
export const carOut = (id: number, by: By): string | null => {
  const v = visit(id); if (!v || v.outAt) return "That car is not inside.";
  if (!postAllows(by.name, by.role, "gate")) return NOT_GATE;
  if (v.held) return "This car is held. Only a security supervisor lets it out.";
  Object.assign(v, { outAt: now(), outBy: by.name }); return null;
};
/** Something is wrong on the way out: the car stays, and the supervisor is told. */
export const holdCar = (id: number, why: HoldWhy, by: By): string | null => {
  const v = visit(id); if (!v || v.outAt) return "That car is not inside.";
  if (!postAllows(by.name, by.role, "gate")) return NOT_GATE;
  if (v.held) return null;
  v.held = { why, at: now(), by: by.name };
  notify("gate.held", { title: why === "Card lost" ? `Gate card ${v.card} is lost` : `Card ${v.card} came back with another car`, link: toLog, by: by.name,
    body: why === "Card lost" ? `${v.plate} is waiting at the gate. Check the driver's ID.` : `The card was given to ${v.plate}, ${carWord(v)}. The car at the gate has another plate.` });
  return null;
};
/** The officer picked the wrong card or plate, so nothing was wrong. Only for a mismatch: a lost card stays with the supervisor. */
export const wrongCardTyped = (id: number, by: By): string | null => {
  const v = visit(id); if (!v?.held) return "That car is not held.";
  if (!postAllows(by.name, by.role, "gate") || v.held.why !== "Plate and card differ") return "Only a security supervisor clears this.";
  delete v.held; return null;
};
/** A supervisor lets a held car out. A lost card stops working, and its fee can go on the guest's bill. */
export const releaseCar = (id: number, reason: string, by: By, chargeFee = false): string | null => {
  const v = visit(id); if (!v || v.outAt) return "That car is not inside.";
  if (!postAllows(by.name, by.role, "release")) return "Only a security supervisor lets a held car out.";
  if (!v.held) return "That car is not held.";
  if (reason.trim().length < 3) return "Say why the car may leave.";
  const lost = v.held.why === "Card lost", bill = bookingOf(v);
  if (lost && chargeFee && RULES.lostCardFee > 0) {
    const what = `Lost gate card ${v.card}`;
    if (!bill || (!postCharge(bill, "Extras", what, RULES.lostCardFee, 1, by.name) && !postLateCharge(bill, "Extras", what, RULES.lostCardFee, by.name))) return "This car has no guest bill. Take the fee in cash, and let the car out without charging the bill.";
  }
  if (lost) { STOPPED.push(v.card); v.cardLost = true; }
  Object.assign(v, { outAt: now(), outBy: by.name, outReason: reason.trim() }); return null;
};
/** The supervisor looked and the car stays inside, for example because the driver found the card. */
export const keepInside = (id: number, by: By): string | null => {
  const v = visit(id); if (!v?.held) return "That car is not held.";
  if (!postAllows(by.name, by.role, "release")) return "Only a security supervisor clears this.";
  delete v.held; return null;
};
/** A lost card was found again. */
export const cardFound = (card: number, by: By): string | null => {
  if (!postAllows(by.name, by.role, "release")) return "Only a security supervisor brings a card back.";
  const i = STOPPED.indexOf(card); if (i < 0) return "That card is not stopped."; STOPPED.splice(i, 1); return null;
};

// ── The desk
// Staff and delivery cars are never a guest's, so the desk is not shown them.
const deskCars = () => carsInside().filter(v => !v.bookingId && !["Staff", "Delivery"].includes(v.kind));
/** Cars inside, not yet given to a guest, whose plate has these characters. Two are enough to start. */
export const findCars = (typed: string) => {
  const k = plateKey(typed); if (k.length < 2) return [];
  return deskCars().filter(v => plateKey(v.plate).includes(k)).sort((a, b) => Number(plateKey(b.plate).startsWith(k)) - Number(plateKey(a.plate).startsWith(k)) || b.inAt.getTime() - a.inAt.getTime()).slice(0, 5);
};
export const closeCars = (typed: string) => { const k = plateKey(typed); return k.length < MIN_PLATE + 1 ? [] : deskCars().filter(v => nearlySame(k, plateKey(v.plate))); };
export const longEnough = (typed: string) => plateKey(typed).length > MIN_PLATE;
/** Which character differs, in words, for "Is it this one?". */
export const differs = (typed: string, plate: string) => {
  const a = plateKey(typed), b = plateKey(plate); if (a.length !== b.length) return "One character is missing or extra.";
  const bad = [...a].map((c, i) => c === b[i] ? -1 : i).filter(i => i >= 0);
  if (bad.length > 1) return "Two characters are the other way round.";
  return `Only the ${bad[0] === a.length - 1 ? "last" : bad[0] === 0 ? "first" : `${bad[0] + 1}${["", "st", "nd", "rd"][bad[0] + 1] ?? "th"}`} ${/\d/.test(b[bad[0]]) ? "number" : "letter"} is different.`;
};

/** The desk asks the gate about a car it cannot find. The gate is told the car, never the guest. */
export const askGate = (c: { plate: string; make: string; colour: string }, by: string, bookingId?: string): Question | string => {
  if (plateKey(c.plate).length < MIN_PLATE) return "Type the whole plate number.";
  if (!c.make || !c.colour) return "Say the make and the colour, so the gate can find the car.";
  const q: Question = { id: ++nextId, plate: plateShown(c.plate), make: c.make, colour: c.colour, at: now(), by, bookingId };
  QUESTIONS.unshift(q);
  notify("gate.asked", { title: "The front desk is asking about a car", body: `${q.plate}, ${carWord(q)}. It is not in the gate's list.`, link: toGate, by });
  return q;
};
export const question = (id?: number) => QUESTIONS.find(q => q.id === id);
export const openQuestions = () => QUESTIONS.filter(q => !q.answer);
/** The desk no longer needs an answer. */
export const dropQuestion = (id: number) => { const i = QUESTIONS.findIndex(q => q.id === id && !q.answer); if (i >= 0) QUESTIONS.splice(i, 1); };

/** Puts a car on a booking. Refused when another desk gave it to someone else first. */
const giveCar = (v: Visit, bookingId: string): string | null => {
  if (v.bookingId && v.bookingId !== bookingId) return `${v.plate} was just given to another guest.`;
  for (const x of carsInside()) if (x.bookingId === bookingId && x !== v) delete x.bookingId;
  v.bookingId = bookingId; setBookingDetails(bookingId, { vehicle: v.plate }); return null;
};
/** Called when check-in finishes: the chosen car, or the question still waiting, joins the booking. */
export const settleCar = (bookingId: string, car: { visitId?: number; questionId?: number }): string | null => {
  const q = question(car.questionId); if (q) q.bookingId = bookingId;
  const v = visit(car.visitId ?? q?.visitId); return v ? giveCar(v, bookingId) : null;
};

/** The gate answers. "found" is a car already in the list with its plate typed wrong; "late" is a car nobody wrote down. */
export const answerDesk = (id: number, a: { answer: "found"; visitId: number } | { answer: "late"; card: number } | { answer: "none" }, by: By): string | null => {
  const q = question(id); if (!q || q.answer) return "That question is already answered.";
  if (!postAllows(by.name, by.role, "questions")) return "Only the gate answers this.";
  let v: Visit | undefined;
  if (a.answer === "found") {
    v = visit(a.visitId); if (!v || v.outAt) return "That car is not inside.";
    if (v.bookingId && v.bookingId !== q.bookingId) return "That car already belongs to another guest.";
    v.plate = q.plate; if (v.kind !== "Guest") v.kind = "Guest";
  }
  if (a.answer === "late") {
    const c: NewCar = { plate: q.plate, make: q.make, colour: q.colour, kind: "Guest", card: a.card };
    const why = whyNotIn(c) ?? (insideWith(q.plate) ? `${q.plate} is already in the list. Choose it there.` : null); if (why) return why;
    v = enter(c, by.name, { late: true });
  }
  Object.assign(q, { answer: a.answer, answeredAt: now(), answeredBy: by.name, visitId: v?.id });
  if (v && q.bookingId) giveCar(v, q.bookingId);
  const words = a.answer === "none" ? "The gate says no such car came in" : a.answer === "late" ? "The gate has logged the car now" : "The gate found the car";
  notify("gate.answered", { title: `${words}: ${q.plate}`, body: v ? `Gate card ${v.card}.` : "Ask the guest where the car is.", people: [q.by], by: by.name });
  if (a.answer === "none") notify("gate.noCar", { title: `A guest's car is not on the gate's list: ${q.plate}`, body: `${carWord(q)}. The gate says it never came in.`, link: toLog, by: by.name });
  return null;
};

/** Runs every minute: a question nobody answered, and visitors who stayed too long, go to the supervisor once. Old plates go. */
export const checkGate = (t = now()) => {
  clearOldPlates(t);
  for (const q of openQuestions()) if (!q.toldLate && t.getTime() - q.at.getTime() >= RULES.answerMinutes * 60000) {
    q.toldLate = true; notify("gate.unanswered", { title: "The gate has not answered the front desk", body: `${q.plate}, ${carWord(q)}. Asked at ${timeNow(q.at)}.`, link: toGate, by: "System" });
  }
  for (const v of carsInside()) if (!v.toldLate && pastVisiting(v, t)) {
    v.toldLate = true; notify("gate.stillInside", { title: `A visitor's car is still inside: ${v.plate}`, body: `${carWord(v)}, card ${v.card}. Visitors leave by ${RULES.visitorsLeaveBy}.`, link: toLog, by: "System" });
  }
};

keep("gate", { RULES, RECORDS, VISITS, QUESTIONS, STOPPED, get nextId() { return nextId; }, set nextId(v) { nextId = v; } });

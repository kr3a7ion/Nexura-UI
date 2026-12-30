import { keep } from "../saved";
import { setBookingPolicy } from "./bookingPolicy";
import { accountExists, newAccounts, addOwnerAccount, clearAccounts, releaseUsername, reserveUsername } from "./accounts";
import { departmentOfRole, setDepartmentsOn } from "../suite/departments";
import { RATE_PLANS, ROOMS, ROOM_TYPES, floorOf, replaceRoomTypes } from "./property";
import { setHotelShifts } from "./teams";
import { replacePatterns } from "./roster";
import { BUSINESS_DATE, PROPERTY_PROFILE } from "../constants";

// First-run setup of a new hotel server (PRD C3). The demo hotel counts as set up.
// shortcut: held in browser memory; the hotel server stores it once backend work starts.
type Owner = { name: string; username: string; password: string };
type Property = { name: string; address: string; currency: "NGN"; businessDate: string }
  & { checkIn?: string; checkOut?: string; depositNights?: number }
  & Partial<Pick<typeof PROPERTY_PROFILE, "legalName" | "tin" | "phone" | "email" | "bankName" | "bankAccountName" | "bankAccountNo">>;
/** Details printed on bills. Not needed to open the hotel; whatever is left empty is left off the paper. */
const BILL_DETAILS = ["legalName", "tin", "phone", "email", "bankName", "bankAccountName", "bankAccountNo"] as const;
type TypeInput = { name: string; base: number; rooms: string[]; beds?: string; maxOcc?: number };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Reads room numbers as people write them: "101, 102 103" and runs such as "101-106". */
export const roomNumbers = (text: string) => text.split(/[,\s]+/).filter(Boolean).flatMap(part => {
  const run = /^(\d+)[-–](\d+)$/.exec(part), from = Number(run?.[1]), to = Number(run?.[2]);
  return run && to >= from && to - from < 500 ? Array.from({ length: to - from + 1 }, (_, i) => String(from + i).padStart(run[1].length, "0")) : [part];
});
type Shift = { name: string; start: string; end: string };
type Draft = { owner?: Owner; property?: Property; types?: TypeInput[]; departments?: string[]; shifts?: Shift[] };

let setUp = true;
let draft: Draft = {};
let recoveryCode = "";

export type SetupStep = 1 | 2 | 3 | 4 | 5;
export const isSetUp = () => setUp;
/** Shown once, at the end of setup: how the owner gets back in if they forget their password. */
export const ownerRecoveryCode = () => recoveryCode;
export const setupDraft = (): Readonly<Draft> => draft;

/** Clears the demo hotel so setup shows, as on a new server. Only reachable through #fresh. */
export function startFresh() {
  setUp = false;
  draft = {};
  clearAccounts();
  ROOMS.length = 0;
  ROOM_TYPES.length = 0;
  RATE_PLANS.length = 0;
}

export function saveOwner(input: Owner): string | null {
  if (!input.name.trim() || !input.username.trim()) return "Enter the owner's name and a username";
  if (input.password.length < 8) return "Use at least 8 characters";
  if (draft.owner) releaseUsername(draft.owner.username);
  if (!/^[a-z0-9]+([._-][a-z0-9]+)*$/i.test(input.username.trim())) return "Use only letters, numbers and dots in a username, for example tola.bello";
  if (accountExists(input.username)) return "That username is taken";
  reserveUsername(input.username);
  draft.owner = { ...input, name: input.name.trim() };
  return null;
}

export function saveProperty(input: Property, today = new Date()): string | null {
  if (!input.name.trim() || !input.address.trim()) return "Enter the property name and address";
  const [y, m, d] = input.businessDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.businessDate) || date.getMonth() !== m - 1 || date.getDate() !== d) return "Enter the business date as YYYY-MM-DD";
  const ahead = Math.round((date.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86_400_000);
  if (ahead > 1 || ahead < -31) return "The business date is the day the hotel is on now. Choose a day in the last month, or tomorrow at the latest";
  if ([input.checkIn, input.checkOut].some(t => t !== undefined && !TIME.test(t))) return "Enter the check-in and check-out times as HH:MM";
  if (input.depositNights !== undefined && !(Number.isInteger(input.depositNights) && input.depositNights >= 0 && input.depositNights <= 7)) return "Enter a deposit of 0 to 7 nights";
  const accountNo = input.bankAccountNo?.trim();
  if (accountNo && !/^\d{10}$/.test(accountNo)) return "Enter the 10-digit bank account number, or leave it empty";
  if (input.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return "Enter an email like info@hotel.com, or leave it empty";
  if (input.phone?.trim() && !(/^[+\d][\d\s()-]*$/.test(input.phone.trim()) && input.phone.replace(/\D/g, "").length >= 7)) return "Enter a phone number like 0803 123 4567, or leave it empty";
  if (input.tin?.trim() && !/^\d[\d\s-]{7,16}$/.test(input.tin.trim())) return "Enter the tax number as digits, like 12345678-0001, or leave it empty";
  draft.property = { ...input, name: input.name.trim(), address: input.address.trim() };
  return null;
}

export function saveRooms(types: TypeInput[]): string | null {
  if (types.length === 0) return "Add at least one room type";
  const seen = new Set<string>(), names = new Set<string>();
  for (const t of types) {
    if (!t.name.trim()) return "Name every room type";
    if (names.has(t.name.trim().toLowerCase())) return `Two room types are called ${t.name.trim()}`;
    names.add(t.name.trim().toLowerCase());
    if (!(t.base > 0)) return `Set a price for ${t.name.trim()}`;
    const rooms = t.rooms.map(r => r.trim()).filter(Boolean);
    if (rooms.length === 0) return `Add at least one room to ${t.name.trim()}`;
    const odd = rooms.find(r => !/^[a-z0-9]{1,6}$/i.test(r));
    if (odd) return `${odd} is not a room number. Write a run of rooms as 101-106`;
    if (t.maxOcc !== undefined && !(Number.isInteger(t.maxOcc) && t.maxOcc >= 1 && t.maxOcc <= 12)) return `Say how many guests a ${t.name.trim()} room sleeps, from 1 to 12`;
    for (const r of rooms) { if (seen.has(r)) return `Room ${r} is listed twice`; seen.add(r); }
  }
  draft.types = types.map(t => ({ ...t, name: t.name.trim(), beds: t.beds?.trim(), rooms: t.rooms.map(r => r.trim()).filter(Boolean) }));
  return null;
}

export function saveDepartments(ids: string[], shifts: Shift[]): string | null {
  if (ids.length === 0) return "Choose at least one department";
  // Someone given an account already must still have a department to open.
  for (const a of newAccounts()) { const d = departmentOfRole(a.role); if (d && !ids.includes(d.id)) return `${a.name} works in ${d.name}. Turn it on, or remove their account in the staff step`; }
  if (shifts.some(s => !s.name.trim() || !TIME.test(s.start) || !TIME.test(s.end))) return "Enter shift times as HH:MM";
  const still = shifts.find(s => s.start === s.end); if (still) return `The ${still.name.trim()} shift starts and ends at the same time`;
  draft.departments = [...ids];
  draft.shifts = shifts;
  return null;
}

const codeFor = (name: string, taken: Set<string>) => {
  const base = name.replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase() || "RT";
  let code = base, n = 2;
  while (taken.has(code)) code = `${base}${n++}`;
  taken.add(code);
  return code;
};

/** Applies every step at once. The owner signs in as a hotel manager with the password they chose. */
export function finishSetup(): string | null {
  const { owner, property, types, departments } = draft;
  if (!owner) return "Finish the owner step first";
  if (!property) return "Finish the property step first";
  if (!types) return "Finish the rooms step first";
  if (!departments) return "Finish the departments step first";
  if (accountExists(owner.username)) return "The owner's username is taken; choose another on the owner step";
  PROPERTY_PROFILE.name = property.name;
  PROPERTY_PROFILE.address = property.address;
  PROPERTY_PROFILE.city = property.address.split(",").pop()!.trim();
  for (const k of BILL_DETAILS) PROPERTY_PROFILE[k] = property[k]?.trim() ?? ""; // never the demo hotel's
  BUSINESS_DATE.setTime(new Date(`${property.businessDate}T00:00:00`).getTime());
  if (property.checkIn) PROPERTY_PROFILE.checkInTime = property.checkIn;
  if (property.checkOut) PROPERTY_PROFILE.checkOutTime = property.checkOut;
  if (property.depositNights !== undefined) setBookingPolicy({ depositNights: property.depositNights });
  const codes = new Set<string>();
  replaceRoomTypes(types.map((t, i) => ({ code: codeFor(t.name, codes), name: t.name, base: t.base, maxOcc: t.maxOcc ?? 2, beds: t.beds ?? "", size: "", amenities: [], description: "", order: i + 1 })));
  ROOMS.splice(0, ROOMS.length, ...types.flatMap(t => t.rooms.map(id => ({ id, type: t.name, floor: floorOf(id) }))));
  // One plan to sell on from the first day: every type at its own price. Rate Management adds the others.
  RATE_PLANS.splice(0, RATE_PLANS.length, { id: "RP-001", name: "Standard Rate", rooms: types.map(t => t.name), base: types[0].base, active: true, dates: "Year-round" });
  if (draft.shifts?.length) { setHotelShifts(draft.shifts); replacePatterns(draft.shifts); }
  setDepartmentsOn(departments);
  const made = addOwnerAccount(owner);
  if ("reason" in made) return made.reason;
  recoveryCode = made.recoveryCode;
  setUp = true;
  return null;
}

keep("hotelSetup", { get setUp() { return setUp; }, set setUp(v) { setUp = v; }, get draft() { return draft; }, set draft(v) { draft = v; }, get recoveryCode() { return recoveryCode; }, set recoveryCode(v) { recoveryCode = v; } });

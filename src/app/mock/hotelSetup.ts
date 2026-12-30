import { keep } from "../saved";
import { accountExists, addOwnerAccount, clearAccounts, releaseUsername, reserveUsername } from "./accounts";
import { setDepartmentsOn } from "../suite/departments";
import { RATE_PLANS, ROOMS, ROOM_TYPES, floorOf, replaceRoomTypes } from "./property";
import { setHotelShifts } from "./teams";
import { replacePatterns } from "./roster";
import { BUSINESS_DATE, PROPERTY_PROFILE } from "../constants";

// First-run setup of a new hotel server (PRD C3). The demo hotel counts as set up.
// shortcut: held in browser memory; the hotel server stores it once backend work starts.
type Owner = { name: string; username: string; password: string };
type Property = { name: string; address: string; currency: "NGN"; businessDate: string }
  & Partial<Pick<typeof PROPERTY_PROFILE, "legalName" | "tin" | "phone" | "email" | "bankName" | "bankAccountName" | "bankAccountNo">>;
/** Details printed on bills. Not needed to open the hotel; whatever is left empty is left off the paper. */
const BILL_DETAILS = ["legalName", "tin", "phone", "email", "bankName", "bankAccountName", "bankAccountNo"] as const;
type TypeInput = { name: string; base: number; rooms: string[] };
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
  if (accountExists(input.username)) return "That username is taken";
  reserveUsername(input.username);
  draft.owner = { ...input, name: input.name.trim() };
  return null;
}

export function saveProperty(input: Property): string | null {
  if (!input.name.trim() || !input.address.trim()) return "Enter the property name and address";
  const [y, m, d] = input.businessDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.businessDate) || date.getMonth() !== m - 1 || date.getDate() !== d) return "Enter the business date as YYYY-MM-DD";
  const accountNo = input.bankAccountNo?.trim();
  if (accountNo && !/^\d{10}$/.test(accountNo)) return "Enter the 10-digit bank account number, or leave it empty";
  draft.property = { ...input, name: input.name.trim(), address: input.address.trim() };
  return null;
}

export function saveRooms(types: TypeInput[]): string | null {
  if (types.length === 0) return "Add at least one room type";
  const seen = new Set<string>();
  for (const t of types) {
    if (!t.name.trim()) return "Name every room type";
    if (!(t.base > 0)) return `Set a price for ${t.name.trim()}`;
    const rooms = t.rooms.map(r => r.trim()).filter(Boolean);
    if (rooms.length === 0) return `Add at least one room to ${t.name.trim()}`;
    for (const r of rooms) { if (seen.has(r)) return `Room ${r} is listed twice`; seen.add(r); }
  }
  draft.types = types.map(t => ({ name: t.name.trim(), base: t.base, rooms: t.rooms.map(r => r.trim()).filter(Boolean) }));
  return null;
}

export function saveDepartments(ids: string[], shifts: Shift[]): string | null {
  if (ids.length === 0) return "Choose at least one department";
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (shifts.some(s => !s.name.trim() || !time.test(s.start) || !time.test(s.end))) return "Enter shift times as HH:MM";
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
  const codes = new Set<string>();
  replaceRoomTypes(types.map((t, i) => ({ code: codeFor(t.name, codes), name: t.name, base: t.base, maxOcc: 2, beds: "", size: "", amenities: [], description: "", order: i + 1 })));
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

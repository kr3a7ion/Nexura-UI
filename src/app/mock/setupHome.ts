// The Setup page under IT & System: every part of the hotel that is set up, in one place, with what each is set to now.
// IT and hotel managers open all of it. A department's manager opens only their own department's page, to read it.
import type { Screen } from "../constants";
import { PROPERTY_PROFILE } from "../constants";
import { departmentsOn, type DepartmentId } from "../suite/departments";
import { lockSystem, LOCK_PROVIDERS } from "./access";
import { readsTeamSetup, sectionsFor } from "./deptSetup";
import { locks } from "./doors";
import { gateRules } from "./gate";
import { guardCompany, provider, shortCompany } from "./guardCompany";
import { printers, syncSetup } from "./hotelPrefs";
import { ALL_ROLES } from "./roleAccess";
import { canSetAuthority } from "./roster";
import { RECEIPT_STYLES, receiptLook } from "./receiptLook";
import { canChangeSetup } from "./settingsLog";
import { gensets, tanks } from "./setup";
import { DEVICE_WORD, signsOn, thisDesk } from "./signing";
import { taxSettings } from "./tax";
import { TEAMS, teamScreen, type TeamDept } from "./teams";

export type SetupCard = {
  id: string;
  name: string;
  /** What it is set to now, or what is inside. */
  note: string;
  /** What to open on that page. */
  param?: string;
  screen: Screen;
  /** The settings inside, for the search box. */
  finds: { label: string; param?: string }[];
};
export type SetupGroup = { name: string; sub: string; cards: SetupCard[] };

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const words = (...labels: string[]) => labels.map(label => ({ label }));
const fields = (dept: TeamDept) => sectionsFor(dept).flatMap(s => s.settings).map(s => ({ label: s.label, param: s.key }));

const NOTES: Record<TeamDept, () => string> = {
  "front-office": () => `Check-in ${PROPERTY_PROFILE.checkInTime}, check-out ${PROPERTY_PROFILE.checkOutTime}`,
  housekeeping: () => "Room checklist, laundry prices",
  "restaurant-pos": () => "Kitchen times, service",
  finance: () => "Cash limits, night audit",
  inventory: () => "Reorder levels, orders",
  fleet: () => "Fuel use, service",
  "access-security": () => `Gate cards ${gateRules().firstCard} to ${gateRules().lastCard}, posts, alarms`,
};

export const setupGroups = (): SetupGroup[] => {
  const on = new Set<DepartmentId>(departmentsOn().map(d => d.id));
  const teams: SetupCard[] = TEAMS.filter(t => on.has(t.id)).map(t => ({ id: t.id, name: t.name, note: NOTES[t.id](), screen: t.setup, finds: fields(t.id) }));
  if (on.has("maintenance")) teams.splice(2, 0, { id: "maintenance", name: "Maintenance", note: `${many(gensets().length, "generator")}, ${many(tanks().length, "diesel tank")}`, screen: "mx-setup",
    finds: words("Trades, teams and roles", "Shift patterns", "Deadline rules", "Generators", "Diesel tanks", "Supplies you clamp", "Store items", "Approval limits and labour rate") });
  // Security last, beside its posts.
  teams.sort((a, b) => Number(a.id === "access-security") - Number(b.id === "access-security"));
  if (on.has("access-security")) teams.push({ id: "posts", name: "Security posts", note: "What each guard can open", screen: "security-posts",
    finds: words("Security posts", "People each post needs", "Gate card numbers", "Lost card fee", "Minutes the gate has to answer", "When visitors' cars leave", "Keep plate numbers for") });
  if (on.has("access-security")) teams.push({ id: "guards", name: "Who provides security", note: provider() === "own" ? "The hotel's own staff" : provider() === "both" ? `Hotel staff and ${shortCompany()}` : guardCompany().name, screen: "security-company",
    finds: words("Outside security company", "NSCDC licence", "Security contract", "What outside guards may do", "Company supervisor plans the roster") });
  return [
    { name: "The hotel", sub: "How the whole hotel runs", cards: [
      { id: "hotel", name: "Hotel details", note: `${PROPERTY_PROFILE.name}, ${PROPERTY_PROFILE.city}`, screen: "hotel-config", finds: words("Hotel name", "Legal name", "Address and city", "Phone and email", "Bank account", "Check-in and check-out times", "Quiet hours", "Rooms and floors") },
      { id: "papers", name: "Receipts and papers", note: `${RECEIPT_STYLES.find(s => s.id === receiptLook().style)!.name} receipts`, screen: "print-templates", finds: words("Receipt style", "Receipt header", "Hotel logo", "Header colour", "Message to the guest", "Invoice", "Registration card", "Kitchen ticket") },
      { id: "printers", name: "Printers", note: many(printers().length, "printer"), screen: "print-settings", finds: words("Printer address", "Paper size", "Copies", "What prints by itself") },
      { id: "tax", name: "Tax", note: `VAT ${taxSettings().vatPct}%`, screen: "tax-config", finds: words("VAT", "Tax number (TIN)", "Withholding tax", "Consumption tax", "Tourism levy") },
      { id: "signing", name: "Guest signing", note: DEVICE_WORD[signsOn(thisDesk()?.id)] === DEVICE_WORD.screen ? "On the desk's screen" : `${DEVICE_WORD[signsOn(thisDesk()?.id)]} at ${thisDesk()!.name}`, screen: "device-management", param: thisDesk()?.id, finds: words("Guests sign on", "Pair a tablet", "Signature pad").map(f => ({ ...f, param: thisDesk()?.id })) },
      { id: "sync", name: "Head office sync", note: syncSetup().interval, screen: "settings-sync", finds: words("How often to sync", "When a sync fails", "Head office address", "What is sent") },
      { id: "locks", name: "Locks and doors", note: `${LOCK_PROVIDERS.find(p => p.id === lockSystem().provider)?.name ?? "No lock system"}, ${many(locks().length, "lock")}`, screen: "door-lock-settings", finds: words("Lock system", "Cards per stay", "Passcode length", "Held-open limit", "Low battery level") },
    ] },
    { name: "Rules", sub: "Who does what", cards: [
      { id: "roles", name: "Who opens what", note: many(ALL_ROLES.length, "role"), screen: "settings-roles", finds: words("Role access", "Which departments a role opens") },
      { id: "told", name: "Who is told", note: "Alerts for each event", screen: "settings-told", finds: words("Alerts and who hears them") },
      { id: "approvers", name: "Approvers", note: "Who signs off requests", screen: "settings-approvers", finds: words("Who approves refunds and requests") },
      { id: "deadlines", name: "Deadlines", note: "How long each job may take", screen: "settings-deadlines", finds: words("Time to respond", "Time to fix") },
    ] },
    { name: "Departments", sub: "Each one's own rules, moved here from its menu", cards: teams },
  ];
};

/** Cards and settings that match, best first: a name that starts with the words, then any that hold them. */
export const findSettings = (text: string) => {
  const q = text.trim().toLowerCase(); if (q.length < 2) return [];
  const all = setupGroups().flatMap(g => g.cards.flatMap(c => [{ label: c.name, where: g.name, screen: c.screen, page: c.name, param: undefined as string | undefined }, ...c.finds.map(f => ({ label: f.label, where: c.name, screen: c.screen, page: c.name, param: f.param }))]));
  return all.filter(x => x.label.toLowerCase().includes(q)).sort((a, b) => Number(b.label.toLowerCase().startsWith(q)) - Number(a.label.toLowerCase().startsWith(q))).slice(0, 8);
};

const READ_BY: Partial<Record<Screen, TeamDept>> = { "tax-config": "finance", "door-lock-settings": "access-security", "security-posts": "access-security", "security-company": "access-security" };
const HOTEL_ONLY = new Set<string>(["setup", "hotel-config", "print-templates", "print-settings", "settings-sync", "settings-roles", "settings-told", "settings-approvers", "settings-deadlines"]);
/** May this person open a setup page at all? Any other screen: yes, this rule has nothing to say about it. */
export const setupOpens = (name: string, role: string, screen: string): boolean => {
  if (canChangeSetup(role)) return true;
  if (HOTEL_ONLY.has(screen)) return false;
  if (screen === "mx-setup") return canSetAuthority(name, role);
  const team = teamScreen(screen), dept = team?.kind === "setup" ? team.team.id : READ_BY[screen as Screen];
  return !dept || readsTeamSetup({ name, role }, dept);
};

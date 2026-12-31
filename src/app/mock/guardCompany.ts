// Who provides security: the hotel's own staff, an outside guard company, or both. This file holds what IT sets up: the
// company, its licence and contract, and what its guards may do. What happens to the guards themselves is in guards.ts.
import { keep } from "../saved";
import { EMPTY_HOTEL } from "../constants";
import { staffAll, staffRecord } from "./staff";

export type Provider = "own" | "company" | "both";
export type GuardCompany = { name: string; contact: string; phone: string; licence: string; licenceEnds: string; contractEnds: string };
/** control: may work in the control room. plans: the company's supervisor may move the company's own guards on the roster. */
export type GuardRules = { control: boolean; plans: boolean };

export const PROVIDERS: { id: Provider; name: string; what: string }[] = [
  { id: "own", name: "The hotel's own staff", what: "HR hires them, plans leave and pays them." },
  { id: "company", name: "An outside company", what: "The company employs and pays them. The hotel pays the company." },
  { id: "both", name: "Both", what: "Some guards are ours and some come from a company." },
];
const NONE: GuardCompany = { name: "", contact: "", phone: "", licence: "", licenceEnds: "", contractEnds: "" };
const SET: { provider: Provider; company: GuardCompany; rules: GuardRules } = {
  provider: EMPTY_HOTEL ? "own" : "both",
  company: EMPTY_HOTEL ? { ...NONE } : { name: "Palm Shield Guards Ltd", contact: "Ruth Danjuma", phone: "0803 555 0142", licence: "PGC/ABJ/0000 (sample)", licenceEnds: "2026-07-18", contractEnds: "2026-12-31" },
  rules: { control: false, plans: true },
};

export const provider = () => SET.provider;
export const usesCompany = () => SET.provider !== "own";
// mock/guards.ts keeps the shifts and says here whether any month still has to go to Finance.
let monthsOpen = () => false;
export const setMonthsOpen = (f: () => boolean) => { monthsOpen = f; };
/** The Guards page is needed while a company works here, and after it has gone until its last month is with Finance. */
export const needsGuardsPage = () => usesCompany() || monthsOpen();
export const guardCompany = (): Readonly<GuardCompany> => SET.company;
export const guardRules = (): Readonly<GuardRules> => SET.rules;
/** Low level: guards.ts checks and logs the change first. */
export const recordCompany = (p: Provider, company: GuardCompany, rules: GuardRules) => { SET.provider = p; Object.assign(SET.company, company); Object.assign(SET.rules, rules); };

/** A company's name without "Ltd", for tags and buttons. */
export const shortCompany = (name = SET.company.name) => name.replace(/\s+(guards?\s+)?(ltd|limited|plc)\.?$/i, "").trim() || "The company";
/** The company a person comes from, or undefined for the hotel's own staff. */
export const agencyOf = (name: string) => staffRecord(name)?.agency;
/** The company's guards working here now. */
export const guards = () => staffAll().filter(s => s.agency && s.status !== "Left");

/** Is this the company's supervisor, and may they plan? They move only their own company's guards. */
export const plansGuards = (name: string) => { const s = staffRecord(name); return !!s?.agency && !!s.agencyLead && s.status === "Active" && usesCompany() && SET.rules.plans; };
export const plansGuard = (planner: string, person: string) => plansGuards(planner) && agencyOf(person) === agencyOf(planner);

keep("guardCompany", { SET });

// Tax settings (PRD E2): the one place the VAT rate lives. Every bill line (rooms, extras, the restaurant, quick
// check-in) takes its VAT from `vatOf`, so changing the rate here changes every new line at once. Lines already on a
// bill keep the VAT they were charged with: a rate change is never applied backwards.
import { keep } from "../saved";
import { PROPERTY_PROFILE } from "../constants";
import { canChangeSetup, logSettings, SETUP_REFUSED, type By } from "./settingsLog";

export type TaxSettings = {
  /** Nigeria's VAT, 7.5% since February 2020. */ vatPct: number;
  /** The hotel's tax ID, printed on invoices. */ tin: string;
  /** Withholding tax a company deducts when it pays its account, so Finance expects less than the invoice. */ whtPct: number;
  /** State consumption tax on food and drink, where the state charges it. Stored; not yet added to bills. */ consumptionPct: number;
  /** Local tourism levy on rooms. Stored; not yet added to bills. */ tourismLevyPct: number;
};
// The TIN is one of the hotel's details, so Tax configuration, Hotel details and every printed bill show the same one.
const TAX: TaxSettings = { vatPct: 7.5, get tin() { return PROPERTY_PROFILE.tin; }, set tin(v) { PROPERTY_PROFILE.tin = v; }, whtPct: 5, consumptionPct: 0, tourismLevyPct: 0 };

export const taxSettings = (): TaxSettings => ({ ...TAX });
export const vatRate = () => TAX.vatPct / 100;
/** The VAT on an amount, rounded to the naira. */
export const vatOf = (amount: number) => Math.round(amount * vatRate());

const pct = (v: number, max: number) => Number.isFinite(v) && v >= 0 && v <= max && Math.round(v * 100) === v * 100;

/** IT and hotel managers change tax, like the rest of the setup. Finance's manager reads it and asks. */
export function setTaxSettings(by: By, patch: Partial<TaxSettings>): string | null {
  if (!canChangeSetup(by.role)) return SETUP_REFUSED;
  if (patch.vatPct !== undefined && !pct(patch.vatPct, 25)) return "Set VAT between 0% and 25%, to at most two decimals";
  if (patch.whtPct !== undefined && !pct(patch.whtPct, 20)) return "Set withholding tax between 0% and 20%";
  if (patch.consumptionPct !== undefined && !pct(patch.consumptionPct, 20)) return "Set consumption tax between 0% and 20%";
  if (patch.tourismLevyPct !== undefined && !pct(patch.tourismLevyPct, 20)) return "Set the tourism levy between 0% and 20%";
  if (patch.tin !== undefined && patch.tin.trim() && !/^\d{8}-\d{4}$/.test(patch.tin.trim())) return "Enter the TIN as 8 digits, a dash and 4 digits, for example 12345678-0001";
  const was = taxSettings();
  Object.assign(TAX, patch, patch.tin !== undefined ? { tin: patch.tin.trim() } : {});
  logSettings(by.name, "Tax", [["VAT", `${was.vatPct}%`, `${TAX.vatPct}%`], ["Withholding tax", `${was.whtPct}%`, `${TAX.whtPct}%`],
    ["Consumption tax", `${was.consumptionPct}%`, `${TAX.consumptionPct}%`], ["Tourism levy", `${was.tourismLevyPct}%`, `${TAX.tourismLevyPct}%`], ["Tax number (TIN)", was.tin || "empty", TAX.tin || "empty"]]);
  return null;
}

/** "VAT 7.5%", for bill lines and totals. */
export const vatLabel = () => `VAT ${TAX.vatPct}%`;
/** An amount with its VAT added. */
export const withVat = (amount: number) => amount + vatOf(amount);

keep("tax", { TAX });

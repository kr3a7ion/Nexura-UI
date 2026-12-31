// How the hotel's payment receipts look (Setup, Receipts and papers): one of four styles, and the hotel's own header.
// The tax number, the receipt number and the amounts always print, so there is no setting for them.
// shortcut: the logo is kept as a small picture in this record; the hotel server will store it as a file.
import { PROPERTY_PROFILE } from "../constants";
import { keep } from "../saved";
import type { ReceiptColor } from "../tokens";
import type { Paper } from "./papers";
import { canChangeSetup, logSettings, SETUP_REFUSED, type By } from "./settingsLog";

export const RECEIPT_STYLES = [
  { id: "pass", name: "Boarding pass", note: "Solid black header." },
  { id: "outline", name: "Outline", note: "Same pass, very little black." },
  { id: "classic", name: "Classic", note: "Centred, one line for each detail." },
  { id: "short", name: "Short", note: "The least paper." },
] as const;
export type ReceiptStyle = (typeof RECEIPT_STYLES)[number]["id"];
export const RECEIPT_COLORS: { id: ReceiptColor; name: string }[] = [
  { id: "night", name: "Dark blue" }, { id: "blue", name: "Blue" }, { id: "green", name: "Green" }, { id: "wine", name: "Wine" }, { id: "brown", name: "Brown" },
];

export type ReceiptLook = {
  style: ReceiptStyle;
  /** Empty: the name in Hotel details, so a hotel that changes its name changes its receipts too. */ name: string;
  /** Empty: none. */ under: string;
  showLogo: boolean;
  /** A PNG data address. Empty: the hotel's initials. */ logo: string;
  /** A4 and email only. A till prints in black. */ color: ReceiptColor;
  address: boolean; phone: boolean; email: boolean; words: boolean;
  /** Empty: thanks that fit the stay ("Enjoy your stay", or "Thank you for staying with us" after check-out). */ message: string;
};
const LOOK: ReceiptLook = { style: "pass", name: "", under: "", showLogo: false, logo: "", color: "night", address: true, phone: true, email: true, words: true, message: "" };
export const receiptLook = (): ReceiptLook => ({ ...LOOK });

export const LOOK_LIMITS = { name: 40, under: 40, message: 80, /** Characters of the picture's data address, about 150 KB. */ logo: 200_000 } as const;
const styleName = (id: ReceiptStyle) => RECEIPT_STYLES.find(s => s.id === id)!.name;
const onOff = (v: boolean) => (v ? "On" : "Off");

export const saveReceiptLook = (by: By, next: ReceiptLook): string | null => {
  if (!canChangeSetup(by.role)) return SETUP_REFUSED;
  const v = { ...next, name: next.name.trim(), under: next.under.trim(), message: next.message.trim() };
  if (!RECEIPT_STYLES.some(s => s.id === v.style)) return "Choose a receipt style.";
  if (!RECEIPT_COLORS.some(c => c.id === v.color)) return "Choose a header colour.";
  if (v.name.length > LOOK_LIMITS.name) return `The name can have up to ${LOOK_LIMITS.name} characters.`;
  if (v.under.length > LOOK_LIMITS.under) return `The line under the name can have up to ${LOOK_LIMITS.under} characters.`;
  if (v.message.length > LOOK_LIMITS.message) return `The message can have up to ${LOOK_LIMITS.message} characters.`;
  if (v.logo && !v.logo.startsWith("data:image/png;base64,")) return "The logo must be a picture.";
  if (v.logo.length > LOOK_LIMITS.logo) return "That picture is too large. Choose a simpler one.";
  const color = (id: ReceiptColor) => RECEIPT_COLORS.find(c => c.id === id)!.name, picture = (l: string) => (l ? "Own picture" : "Initials");
  logSettings(by.name, "Receipts", [
    ["Style", styleName(LOOK.style), styleName(v.style)], ["Name on the receipt", LOOK.name || "Hotel's name", v.name || "Hotel's name"], ["Line under the name", LOOK.under || "None", v.under || "None"],
    ["Hotel logo", onOff(LOOK.showLogo), onOff(v.showLogo)], ["Logo picture", picture(LOOK.logo), v.logo && LOOK.logo && v.logo !== LOOK.logo ? "New picture" : picture(v.logo)], ["Header colour", color(LOOK.color), color(v.color)],
    ["Show address", onOff(LOOK.address), onOff(v.address)], ["Show phone", onOff(LOOK.phone), onOff(v.phone)], ["Show email", onOff(LOOK.email), onOff(v.email)], ["Show the amount in words", onOff(LOOK.words), onOff(v.words)],
    ["Message to the guest", LOOK.message || "Automatic", v.message || "Automatic"],
  ]);
  Object.assign(LOOK, v);
  return null;
};

export type ReceiptHead = { style: ReceiptStyle; color: ReceiptColor; name: string; under: string; /** Undefined: no logo. */ logo?: { picture: string; initials: string }; lines: string[]; words: boolean; message: string };
/** The header and last lines a receipt prints, with Hotel details filled in. */
export const receiptHead = (look: ReceiptLook = LOOK): ReceiptHead => {
  const p = PROPERTY_PROFILE, short = look.style === "short", name = look.name.trim() || p.name;
  return {
    style: look.style, color: look.color, name, under: look.under.trim(), words: look.words, message: look.message.trim(),
    logo: look.showLogo ? { picture: look.logo, initials: name.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase() } : undefined,
    lines: [!short && p.legalName !== name ? p.legalName : "", !short && look.address ? p.address : "",
      [look.phone && p.phone, !short && look.email && p.email].filter(Boolean).join(" · "), p.tin ? `TIN ${p.tin}` : ""].filter(Boolean),
  };
};

/** What the setup page draws and test-prints. Its numbers say it is a sample, so a test print is never taken for a payment. */
export const SAMPLE_RECEIPT: Paper = {
  kind: "receipt", title: "Receipt", number: "SAMPLE", date: "24 Jun 2026, 14:22", to: [], amount: 59125, code: "SAMPLE",
  stay: { room: "101", type: "Deluxe", floor: 1, nights: 3, from: { word: "Arrives", day: new Date(2026, 5, 25), note: "From 14:00" }, to: { word: "Leaves", day: new Date(2026, 5, 28), note: "By 11:00" } },
  facts: [["From", "Sample Guest"], ["For", "Deposit, 3 nights"], ["Room", "101, Deluxe"], ["Stay", "25 Jun 2026 to 28 Jun 2026"], ["Booking", "SAMPLE"], ["Paid by", "Card"], ["Taken by", "Front desk"]],
  totals: [{ label: "Amount received", amount: 59125, strong: true }, { label: "Stay with VAT", amount: 177375 }, { label: "Paid so far", amount: 59125 }, { label: "Left to pay", amount: 118250, strong: true }],
  notes: ["Thank you. Enjoy your stay."],
};

keep("receiptLook", { LOOK });

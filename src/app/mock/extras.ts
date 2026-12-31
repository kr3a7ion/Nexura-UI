// What the desk sells with a booking, and the airports it fetches guests from. A manager writes both lists in Front
// Office Setup, before VAT; a new hotel starts with none, so no guest is offered a price nobody set.
import { keep } from "../saved";
import { sample } from "../constants";
import { parsePriceLine, priceFields, type PriceLine } from "./priceLines";

/** An extra sold with a booking. `nightly` ones are charged for every night. */
export type Extra = { name: string; price: number; nightly: boolean };
let EXTRAS: Extra[] = sample([
  { name: "Champagne on arrival", price: 8500, nightly: false }, { name: "Fruit basket", price: 3500, nightly: false },
  { name: "Extra pillows", price: 0, nightly: false }, { name: "Breakfast", price: 4500, nightly: true },
  { name: "Late check-out (2 pm)", price: 15000, nightly: false }, { name: "Welcome flowers", price: 4000, nightly: false },
  { name: "Laundry package", price: 6000, nightly: false },
]);
const A_NIGHT = /\s+a night$/i;
const parse = (line: string): Extra | null => {
  const p = parsePriceLine(line.trim().replace(A_NIGHT, ""), true);
  return p && { name: p.item, price: p.price, nightly: A_NIGHT.test(line.trim()) };
};
export const extras = () => EXTRAS;
/** The price for the whole stay, before VAT. */
export const extraPrice = (name: string, nights: number) => { const e = EXTRAS.find(x => x.name === name); return e ? e.price * (e.nightly ? nights : 1) : 0; };
export const extraLines = () => EXTRAS.map(e => `${e.name} ${e.price}${e.nightly ? " a night" : ""}`);
export const extraLineProblem = (line: string) => parse(line) ? null : `Extras: ${priceFields(line).name.trim() ? `give "${priceFields(line).name.trim()}" a price` : "name the extra"}. 0 means free.`;
export const setExtraLines = (lines: string[]) => { EXTRAS = lines.flatMap(l => parse(l) ?? []); };
/** An extra that also moves the check-out time to 14:00. */
export const isLateCheckout = (name: string) => /^late check-?out/i.test(name);

let AIRPORTS: PriceLine[] = sample([{ item: "Nnamdi Azikiwe Int'l Airport", price: 18000 }]);
export const airports = () => AIRPORTS;
export const airportLines = () => AIRPORTS.map(a => `${a.item} ${a.price}`);
export const airportLineProblem = (line: string) => parsePriceLine(line) ? null : `Airports: ${priceFields(line).name.trim() ? `give "${priceFields(line).name.trim()}" a fare` : "name the airport"}.`;
export const setAirportLines = (lines: string[]) => { AIRPORTS = lines.flatMap(l => parsePriceLine(l) ?? []); };

keep("extras", { get EXTRAS() { return EXTRAS; }, set EXTRAS(v) { EXTRAS = v; }, get AIRPORTS() { return AIRPORTS; }, set AIRPORTS(v) { AIRPORTS = v; } });

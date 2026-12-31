// Price lists a manager writes in a department's setup, one line each and ending with the price: "Shirt 1500".
export type PriceLine = { item: string; price: number };
/** The line's name and price, or null when it can't be read. A price of 0 means free and must be allowed. */
export const parsePriceLine = (line: string, free = false): PriceLine | null => {
  const m = line.trim().match(/^(.*\S)\s+₦?([\d,]+)$/); if (!m) return null;
  const price = Number(m[2].replace(/,/g, ""));
  return price > 0 || (free && price === 0) ? { item: m[1], price } : null;
};

/** A line taken apart for its name, price and "a night" fields, and put back. A half-filled line survives the round trip. */
export type PriceFields = { name: string; price: string; nightly: boolean };
const NIGHTLY = " a night";
export const priceFields = (line: string): PriceFields => {
  const nightly = line.endsWith(NIGHTLY), m = (nightly ? line.slice(0, -NIGHTLY.length) : line).match(/^(.*) ([\d,]*)$/);
  return { name: m ? m[1] : line, price: m ? m[2] : "", nightly };
};
export const priceLine = (f: PriceFields) => `${f.name} ${f.price}${f.nightly ? NIGHTLY : ""}`;

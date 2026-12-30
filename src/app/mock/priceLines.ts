// Price lists a manager writes in a department's setup, one line each and ending with the price: "Shirt 1500".
export type PriceLine = { item: string; price: number };
/** The line's name and price, or null when it can't be read. A price of 0 means free and must be allowed. */
export const parsePriceLine = (line: string, free = false): PriceLine | null => {
  const m = line.trim().match(/^(.*\S)\s+₦?([\d,]+)$/); if (!m) return null;
  const price = Number(m[2].replace(/,/g, ""));
  return price > 0 || (free && price === 0) ? { item: m[1], price } : null;
};

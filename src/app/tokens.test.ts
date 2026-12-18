import { describe, expect, test } from "vitest";
import { BOARD, INK, STATUS } from "./tokens";

// PRD B5: every word on a status colour reads at 4.5:1 or better.
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe("status colours are readable", () => {
  for (const [key, s] of Object.entries(STATUS)) {
    test(key, () => {
      const stops = s.bar.match(/#[0-9A-F]{6}/gi)!;
      expect(stops).toHaveLength(2);
      for (const stop of stops) expect(ratio(s.label, stop)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(s.ink, s.pill)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(s.ink, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    });
  }
  test("caption text on white", () => expect(ratio(INK.caption, "#FFFFFF")).toBeGreaterThanOrEqual(4.5));
});

describe("board columns are readable", () => {
  for (const [key, t] of Object.entries(BOARD)) test(key, () => expect(ratio(t.ink, t.tint)).toBeGreaterThanOrEqual(4.5));
});

import { describe, expect, test } from "vitest";
import { freeTone, isoDay } from "./layouts";

describe("calendar helpers", () => {
  test("isoDay keeps the hotel's own date, not the UTC one", () => {
    // Local midnight in Lagos is 23:00 the day before in UTC; toISOString() would say 23 Jun.
    expect(isoDay(new Date(2026, 5, 24))).toBe("2026-06-24");
    expect(isoDay(new Date(2026, 0, 1))).toBe("2026-01-01");
  });
  test("freeTone steps from free to sold out", () => {
    expect(freeTone(9, 19).label).toBe("Free");
    expect(freeTone(4, 19).label).toBe("Few left");
    expect(freeTone(2, 19).label).toBe("Nearly full");
    expect(freeTone(0, 19).label).toBe("Sold out");
  });
});

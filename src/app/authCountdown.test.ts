import { describe, expect, it } from "vitest";
import { countdown } from "./AuthScreens";

describe("sign-in lock countdown", () => {
  it("shows minutes and seconds left, rounding a part second up", () => {
    expect(countdown(15 * 60 * 1000)).toBe("15:00");
    expect(countdown(14 * 60 * 1000 + 31_200)).toBe("14:32");
    expect(countdown(900)).toBe("00:01");
  });
  it("never goes below zero", () => {
    expect(countdown(-5000)).toBe("00:00");
  });
});

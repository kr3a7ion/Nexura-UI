import { describe, expect, test } from "vitest";
import { toCsv } from "./csv";

describe("CSV exports", () => {
  test("text that a spreadsheet would run as a formula opens as plain text", () => {
    expect(toCsv([["=HYPERLINK(\"x\")", "+1", "@SUM(A1)", "-2", "Ada"]])).toBe(`"'=HYPERLINK(""x"")",'+1,'@SUM(A1),'-2,Ada`);
  });
  test("numbers, including negative ones, stay numbers", () => {
    expect(toCsv([[-5000, 120, undefined]])).toBe("-5000,120,");
  });
});

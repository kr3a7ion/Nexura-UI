import { expect, test } from "vitest";
import { securityNeeds } from "./access-securityHome";
import { guardCompany, guardRules, recordCompany } from "./guardCompany";
import { postOpens } from "./posts";
import { homeToday } from "./suiteHome";

test("a gate officer's home shows no alert for a page their post cannot open", () => {
  recordCompany("both", { ...guardCompany(), licenceEnds: "2020-01-31" }, guardRules());
  const urgent = securityNeeds("").filter((n) => n.urgent), hidden = urgent.filter((n) => !postOpens("Kemi Adebayo", "SEC", n.screen));
  expect(hidden.length).toBeGreaterThan(0);
  const seen = homeToday("SEC", "Kemi Adebayo").alerts.map((a) => a.text);
  for (const n of hidden) expect(seen).not.toContain(n.title);
  expect(homeToday("SEC", "Ibrahim Danladi").alerts).toHaveLength(urgent.length);
});

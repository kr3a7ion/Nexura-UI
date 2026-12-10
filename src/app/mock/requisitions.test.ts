import { describe, expect, it } from "vitest";
import { askForStock, issueRequisition, requisitions, storesICanAskFor, turnDownRequisition } from "./requisitions";
import { available, onHand } from "./stores";
import { noticesFor } from "./notify";

const FATIMA = ["Fatima Musa", "HK"] as const;
const HALIMA = ["Halima Bako", "STH"] as const;

describe("requisitions", () => {
  it("housekeeping can ask only for its own stores", () => {
    expect(storesICanAskFor(...FATIMA)).toEqual(["Minibar", "Housekeeping supplies", "Linen"]);
    expect(askForStock(...FATIMA, "Store house", [{ sku: "AMN-001", qty: 1 }])).toBe("You can ask only for your department's stores");
    expect(askForStock(...FATIMA, "Bar", [{ sku: "BAR-001", qty: 1 }])).toBe("You can ask only for your department's stores");
    expect(askForStock(...FATIMA, "Housekeeping supplies", [])).toBe("Add at least one item");
    expect(askForStock(...FATIMA, "Housekeeping supplies", [{ sku: "AMN-001", qty: 0 }])).toBe("Enter how many of each item");
  });

  it("housekeeping asks and the store house issues", () => {
    const house = onHand("Store house", "AMN-001"), hk = onHand("Housekeeping supplies", "AMN-001");
    const r = askForStock(...FATIMA, "Housekeeping supplies", [{ sku: "AMN-001", qty: 20 }], "Floor 2 restock");
    if (typeof r === "string") throw new Error(r);
    expect(r.status).toBe("Waiting");
    expect(noticesFor(...HALIMA).some(n => n.event === "store.requested")).toBe(true);
    expect(issueRequisition(r.id, ...HALIMA)).toBeNull();
    expect(onHand("Store house", "AMN-001")).toBe(house - 20);
    expect(onHand("Housekeeping supplies", "AMN-001")).toBe(hk + 20);
    expect(requisitions().find(x => x.id === r.id)?.status).toBe("Issued");
    expect(noticesFor(...FATIMA).some(n => n.event === "store.issued")).toBe(true);
    expect(issueRequisition(r.id, ...HALIMA)).toBe("This request is already issued");
    expect(onHand("Store house", "AMN-001")).toBe(house - 20);
  });

  it("nothing issues when one line is short", () => {
    const water = available("Store house", "MNB-001"), soap = onHand("Store house", "AMN-002");
    const r = askForStock(...FATIMA, "Minibar", [{ sku: "AMN-002", qty: 10 }, { sku: "MNB-001", qty: water + 5 }]);
    if (typeof r === "string") throw new Error(r);
    expect(issueRequisition(r.id, ...HALIMA)).toBe(`Only ${water} Bottled water 75 cl in the store house`);
    expect(onHand("Store house", "AMN-002")).toBe(soap);
    expect(requisitions().find(x => x.id === r.id)?.status).toBe("Waiting");
  });

  it("only the store house issues, and nobody issues their own request", () => {
    const r = askForStock(...FATIMA, "Linen", [{ sku: "AMN-001", qty: 1 }]);
    if (typeof r === "string") throw new Error(r);
    expect(issueRequisition(r.id, ...FATIMA)).toBe("Only the store house issues stock");
    const mine = askForStock(...HALIMA, "Housekeeping supplies", [{ sku: "AMN-001", qty: 1 }]);
    if (typeof mine === "string") throw new Error(mine);
    expect(issueRequisition(mine.id, ...HALIMA)).toBe("Someone else must issue your own request");
  });

  it("turn down needs a reason and tells the asker", () => {
    const r = askForStock(...FATIMA, "Linen", [{ sku: "AMN-001", qty: 2 }]);
    if (typeof r === "string") throw new Error(r);
    expect(turnDownRequisition(r.id, ...HALIMA, "no")).toBe("Say why it is turned down");
    expect(turnDownRequisition(r.id, ...HALIMA, "Linen does not stock soap")).toBeNull();
    const x = requisitions().find(q => q.id === r.id)!;
    expect(x.status).toBe("Turned down");
    expect(x.reason).toBe("Linen does not stock soap");
    expect(noticesFor(...FATIMA).some(n => n.event === "store.declined" && n.body.includes("Linen does not stock soap"))).toBe(true);
    expect(issueRequisition(r.id, ...HALIMA)).toBe("This request is already turned down");
  });
});

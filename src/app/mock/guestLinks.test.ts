import { describe, expect, it } from "vitest";
import { STAYS } from "./frontOffice";
import { checkOut } from "./hotel";
import { issueGuestLink, linkOf, stayForLink, linkStillOpen, tokenFromHash } from "./guestLinks";

const desk = { name: "Ngozi Eze", role: "FD" };

describe("guest portal links", () => {
  it("opens only the stay it was made for", () => {
    const [a, b] = STAYS;
    const la = issueGuestLink(desk, a.id), lb = issueGuestLink(desk, b.id);
    if (typeof la === "string" || typeof lb === "string") throw new Error("no link");
    expect(la.token).toMatch(/^[a-z0-9]{12}$/);
    expect(stayForLink(la.token)?.id).toBe(a.id);
    expect(stayForLink(lb.token)?.id).toBe(b.id);
    expect(stayForLink("madeupmadeup")).toBeNull();
    expect(stayForLink("")).toBeNull();
  });

  it("only the desk or a manager hands them out, and only to guests in the hotel", () => {
    expect(issueGuestLink({ name: "Bola", role: "HK" }, STAYS[0].id)).toMatch(/front desk or a manager/);
    expect(issueGuestLink(desk, "nobody")).toMatch(/in the hotel/);
  });

  it("a new link ends the old one", () => {
    const first = issueGuestLink(desk, STAYS[0].id), second = issueGuestLink(desk, STAYS[0].id);
    if (typeof first === "string" || typeof second === "string") throw new Error("no link");
    expect(stayForLink(first.token)).toBeNull();
    expect(stayForLink(second.token)?.id).toBe(STAYS[0].id);
    expect(linkOf(STAYS[0].id)?.token).toBe(second.token);
  });

  it("stops working at check-out", () => {
    const s = STAYS.find(x => x.id !== STAYS[0].id) ?? STAYS[0];
    const link = issueGuestLink(desk, s.id);
    if (typeof link === "string") throw new Error("no link");
    expect(stayForLink(link.token)?.id).toBe(s.id);
    // Settle the bill so check-out is allowed, then check out.
    s.paid += 10_000_000;
    checkOut(s.id);
    expect(STAYS.some(x => x.id === s.id)).toBe(false);
    expect(stayForLink(link.token)).toBeNull();
  });

  it("an open page on the old link ends when the desk makes a new one", () => {
    const first = issueGuestLink(desk, STAYS[0].id);
    if (typeof first === "string") throw new Error("no link");
    expect(linkStillOpen(first.token, STAYS[0].id)).toBe(true);
    issueGuestLink(desk, STAYS[0].id);
    expect(linkStillOpen(first.token, STAYS[0].id)).toBe(false);
  });

  it("reads the token from the address", () => {
    expect(tokenFromHash("#guest/abc234defg56")).toBe("abc234defg56");
    expect(tokenFromHash("#guest")).toBe("");
    expect(tokenFromHash("#guest/../admin")).toBe("");
  });
});

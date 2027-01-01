import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUSINESS_DATE } from "../constants";
import { devices, markLost } from "./devices";
import type { BookingDetails } from "./frontOffice";
import { DEVICE_WORD, PAIR_MINUTES, SILENT_SECONDS, askAgain, cancelSigning, clearPad, acceptPadDrawing, hearDevice, isSilent, newPairCode, openPad, padTested, sameCard, saveSignsOn, sendSigningTo, sendToTablet, signRequest, signsOn, tabletOf, takeSigned, thisDesk, tickSigning } from "./signing";
import { walkIn } from "./hotel";
import { PAD_TOKEN, REQUEST_MINUTES, type SignCard, type ToDevice } from "./signLink";

const IT = { name: "Tunde Afolabi", role: "IT" } as const, DESK = thisDesk()!.id;
const INK = "M1 1L2 2L3 3L4 4", said: ToDevice[] = [];
const last = <K extends ToDevice["kind"]>(kind: K) => said.filter((m): m is Extract<ToDevice, { kind: K }> => m.kind === kind).at(-1);
const card = (room = "204"): SignCard => ({ guest: "Aisha Mohammed", idType: "Passport", idNumber: "A1", phone: "0803", adults: 2, children: 0, room, type: "Deluxe", floor: 2, from: BUSINESS_DATE, to: new Date(BUSINESS_DATE.getTime() + 2 * 86_400_000), nights: 2, nightly: 50000, total: 107500, terms: ["Pay for damage"] });
const pairOne = () => { const c = newPairCode(IT, DESK); if (typeof c === "string") throw new Error(c); hearDevice({ kind: "pair", code: c.code }); return last("paired")!.token; };

beforeEach(() => { vi.useFakeTimers(); said.length = 0; sendSigningTo(m => said.push(m)); });
afterEach(() => { cancelSigning(); vi.useRealTimers(); });

describe("pairing a tablet", () => {
  it("only IT and managers can pair or change the setting, and a tablet comes first", () => {
    const desk = { name: "Chioma", role: "FD" as const };
    expect(typeof newPairCode(desk, DESK)).toBe("string");
    expect(saveSignsOn(desk, DESK, "screen")).toBeTruthy();
    expect(saveSignsOn(IT, DESK, "tablet")).toMatch(/Pair a tablet/);
    expect(signsOn(DESK)).toBe("screen");
  });
  it("a code works once and runs out", () => {
    const c = newPairCode(IT, DESK) as { code: string };
    hearDevice({ kind: "pair", code: "WRONG123" }); expect(last("refused")!.why).toMatch(/not right/);
    vi.advanceTimersByTime(PAIR_MINUTES * 60_000 + 1);
    hearDevice({ kind: "pair", code: c.code }); expect(last("refused")!.why).toMatch(/run out/);
    const d = newPairCode(IT, DESK) as { code: string };
    hearDevice({ kind: "pair", code: d.code }); expect(last("paired")).toBeTruthy();
    said.length = 0; hearDevice({ kind: "pair", code: d.code }); expect(last("refused")).toBeTruthy();
  });
  it("pairing another ends the last one and adds no second line to Devices", () => {
    const first = pairOne(), n = devices().length, second = pairOne();
    expect(second).not.toBe(first); expect(devices().length).toBe(n);
    said.length = 0; hearDevice({ kind: "here", token: first }); expect(last("unpaired")!.token).toBe(first);
    expect(saveSignsOn(IT, DESK, "tablet")).toBeNull(); expect(signsOn(DESK)).toBe("tablet");
  });
});

describe("a card on the tablet", () => {
  it("goes out, is read, comes back signed once, and leaves the tablet", () => {
    const token = pairOne(), c = card(); expect(sendToTablet(DESK, c)).toBeNull();
    const ask = last("ask")!; expect(ask.request.card).toEqual(c); expect(signRequest()!.state).toBe("sent");
    hearDevice({ kind: "shown", token, id: ask.request.id }); expect(signRequest()!.state).toBe("reading");
    hearDevice({ kind: "signed", token, id: ask.request.id, drawing: "M1 1L2 2" }); expect(signRequest()!.state).toBe("reading");
    hearDevice({ kind: "signed", token, id: ask.request.id, drawing: INK });
    expect(last("saved")!.id).toBe(ask.request.id);
    expect(takeSigned()).toMatchObject({ request: ask.request.id, method: "tablet", drawing: INK, card: c }); expect(takeSigned()).toBeNull();
    // The tablet missed the answer and sends again: it is told again, and nothing is signed twice.
    said.length = 0; hearDevice({ kind: "signed", token, id: ask.request.id, drawing: INK }); expect(last("saved")).toBeTruthy(); expect(signRequest()).toBeNull();
  });
  it("comes off when the desk cancels, when its time is up, and when an old card is still showing", () => {
    const token = pairOne(); sendToTablet(DESK, card()); const id = last("ask")!.request.id;
    cancelSigning(); expect(last("clear")!.token).toBe(token);
    said.length = 0; hearDevice({ kind: "here", token, showing: id }); expect(last("clear")).toBeTruthy();
    said.length = 0; hearDevice({ kind: "signed", token, id, drawing: INK }); expect(last("saved")).toBeUndefined();
    sendToTablet(DESK, card()); vi.advanceTimersByTime(REQUEST_MINUTES * 60_000 + 1); tickSigning(); expect(signRequest()).toBeNull();
  });
  it("a silent tablet is noticed, and gets the card when it answers", () => {
    const token = pairOne(); sendToTablet(DESK, card()); expect(isSilent(token)).toBe(false);
    vi.advanceTimersByTime(SILENT_SECONDS * 1000 + 1); expect(isSilent(token)).toBe(true);
    askAgain(); expect(isSilent(token)).toBe(false);
    said.length = 0; hearDevice({ kind: "here", token }); expect(last("ask")).toBeTruthy();
  });
  it("a tablet marked lost is cut off, and the desk goes back to its screen", () => {
    const token = pairOne(); saveSignsOn(IT, DESK, "tablet");
    markLost(tabletOf(DESK)!.id, IT, "Left in a taxi");
    expect(signsOn(DESK)).toBe("screen"); expect(sendToTablet(DESK, card())).toBeTruthy();
    said.length = 0; hearDevice({ kind: "here", token }); expect(last("unpaired")).toBeTruthy();
    said.length = 0; const next = pairOne();
    expect(next).not.toBe(token); expect(tabletOf(DESK)!.name).toBe("Front desk 1 tablet 2"); expect(sendToTablet(DESK, card())).toBeNull();
  });
  it("two cards match only when the guest would read the same", () => { expect(sameCard(card(), card())).toBe(true); expect(sameCard(card(), card("205"))).toBe(false); });
});

describe("a signature pad", () => {
  it("is tested before a desk uses it, and the desk accepts the signature", () => {
    expect(saveSignsOn(IT, DESK, "pad")).toMatch(/test/);
    openPad(); hearDevice({ kind: "drawing", token: PAD_TOKEN, id: signRequest()!.id, drawing: INK }); expect(padTested()).toBe(true);
    cancelSigning(); expect(saveSignsOn(IT, DESK, "pad")).toBeNull(); expect(DEVICE_WORD[signsOn(DESK)]).toBe("Signature pad");
    openPad(card()); expect(last("ask")!.request.card).toBeUndefined();
    hearDevice({ kind: "drawing", token: PAD_TOKEN, id: signRequest()!.id, drawing: INK }); expect(takeSigned()).toBeNull();
    clearPad(); acceptPadDrawing(); expect(takeSigned()).toBeNull();
    hearDevice({ kind: "drawing", token: PAD_TOKEN, id: signRequest()!.id, drawing: INK }); acceptPadDrawing();
    expect(takeSigned()).toMatchObject({ method: "pad", drawing: INK });
  });
});

it("the tablet's page opens without the app: it leans on no booking, guest or desk rule", () => {
  const seen = new Set<string>(), walk = (file: string) => {
    if (seen.has(file)) return; seen.add(file);
    for (const [, from] of readFileSync(file, "utf8").matchAll(/(?:import|export)\s+(?!type\b)[^;]*?from\s+"(\.[^"]+)"/g)) { const at = join(dirname(file), from), hit = [`${at}.ts`, `${at}.tsx`].find(existsSync); if (hit) walk(hit); }
  };
  walk("src/app/suite/signing/TabletPage.tsx");
  expect([...seen].filter(f => f.includes("/mock/")).map(f => f.split("/").pop()).sort()).toEqual(["csv.ts", "property.ts", "signLink.ts"]);
  expect([...seen].some(f => f.endsWith("App.tsx"))).toBe(false);
});

describe("a walk-in's card", () => {
  it("keeps the signature taken before the booking existed, exactly as it was read", () => {
    const token = pairOne(), c = { ...card("105"), type: "Standard", nights: 1 };
    expect(sendToTablet(DESK, c)).toBeNull();
    hearDevice({ kind: "signed", token, id: signRequest()!.id, drawing: INK });
    const signed = takeSigned()!;
    const stay = walkIn({ guest: c.guest, room: "105", type: c.type, nights: 1, rate: c.nightly, source: "Walk-in",
      details: { signature: signed } as BookingDetails }, null, "Chioma Nwosu")!;
    expect(stay.details?.signature).toMatchObject({ method: "tablet", drawing: INK, request: signed.request, card: { room: "105", guest: c.guest } });
    expect(signRequest()).toBeNull();
  });
});

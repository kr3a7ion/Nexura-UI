// Signing the registration card (Figma page 3, "Guest signs"; server blueprint 10.4 to 10.6). Each front desk has one
// setting, "Guests sign on": a paired tablet, a signature pad or its own screen. Paper is always offered, so a device can
// never stop a check-in. The desk side is here; the tablet's page is suite/signing/TabletPage.tsx.
// shortcut: one card is out at a time, from this browser. The hotel server keeps one for each desk.
import { PROPERTY_PROFILE } from "../constants";
import { keep } from "../saved";
import { addDevice, device, devices, heartbeat, type Device } from "./devices";
import { randomCode } from "./guestLinks";
import { now } from "./maintenance";
import { canChangeSetup, logSettings, SETUP_REFUSED, type By } from "./settingsLog";
import { isSignature, openLink, PAD_TOKEN, REQUEST_MINUTES, type FromDevice, type SignCard, type SignDevice, type ToDevice } from "./signLink";

export const DEVICE_WORD: Record<SignDevice, string> = { tablet: "Tablet", pad: "Signature pad", screen: "This screen" };
export const PAIR_MINUTES = 5;
/** A device that leaves a question unanswered this long is treated as switched off. */
export const SILENT_SECONDS = 35;

type Desk = { desk: string; on: SignDevice; /** The paired tablet, on the Devices list. */ tablet?: string; token?: string };
const DESKS: Desk[] = [];

export type SignRequest = { id: string; device: "tablet" | "pad"; token: string; card?: SignCard; state: "sent" | "reading" | "signed"; askedAt: Date; until: number; drawing: string; signedAt?: Date };
type PairCode = { code: string; desk: string; by: By; until: number };
/** Lives only while the page is open: the server will hold these. */
const live = {
  open: null as SignRequest | null, code: null as PairCode | null, battery: new Map<string, number>(),
  /** When a question went out that has no answer yet. */ waiting: new Map<string, number>(), padSeen: 0, padTested: false,
  version: 0, send: (_: ToDevice) => {}, listeners: new Set<() => void>(),
};
const tell = () => { live.version++; live.listeners.forEach(fn => fn()); };
export const onSigning = (fn: () => void) => { live.listeners.add(fn); return () => { live.listeners.delete(fn); }; };
export const signingVersion = () => live.version;

// ── Desks and their setting
export const signingDesks = () => devices().filter(d => d.kind === "Terminal" && d.place === "Front Office" && d.status === "In use");
/** The desk this computer is. shortcut: the first one, until sign-in on the hotel server says which computer it is. */
export const thisDesk = (): Device | undefined => signingDesks()[0];
const saved = (desk: string) => DESKS.find(d => d.desk === desk);
const deskOf = (desk: string) => saved(desk) ?? DESKS[DESKS.push({ desk, on: "screen" }) - 1];
/** The tablet paired with a desk, while it is in use. A lost or retired one is no longer paired. */
export const tabletOf = (desk: string) => { const t = saved(desk)?.tablet, d = t ? device(t) : undefined; return d?.status === "In use" ? d : undefined; };
export const signsOn = (desk?: string): SignDevice => { const s = desk ? saved(desk) : undefined; return !s || (s.on === "tablet" && !tabletOf(desk!)) ? "screen" : s.on; };
export const batteryOf = (tablet: string) => live.battery.get(tablet);

export function saveSignsOn(by: By, desk: string, on: SignDevice): string | null {
  if (!canChangeSetup(by.role)) return SETUP_REFUSED;
  const d = signingDesks().find(x => x.id === desk); if (!d) return "Guests sign at a front desk.";
  if (on === "tablet" && !tabletOf(desk)) return "Pair a tablet with this desk first.";
  if (on === "pad" && signsOn(desk) !== "pad" && !live.padTested) return "Connect a pad and sign on it once to test it first.";
  logSettings(by.name, "Devices", [[`Guests sign on, ${d.name}`, DEVICE_WORD[signsOn(desk)], DEVICE_WORD[on]]]);
  deskOf(desk).on = on; tell();
  return null;
}

/** A code to type on the tablet. It works once, for five minutes, and a new one ends the last. */
export function newPairCode(by: By, desk: string): string | { code: string; until: number } {
  if (!canChangeSetup(by.role)) return SETUP_REFUSED;
  if (!signingDesks().some(d => d.id === desk)) return "Guests sign at a front desk.";
  live.code = { code: randomCode(8).toUpperCase(), desk, by, until: Date.now() + PAIR_MINUTES * 60_000 };
  return { code: live.code.code, until: live.code.until };
}

function pair(typed: string) {
  const c = live.code, code = typed.trim().toUpperCase(), no = (why: string) => live.send({ kind: "refused", code: typed, why });
  if (!c || c.code !== code) return no("That code is not right. Check it on the desk's screen.");
  if (Date.now() > c.until) return no("That code has run out. Ask for a new one.");
  const d = signingDesks().find(x => x.id === c.desk); if (!d) return no("That desk is no longer in use.");
  // Pairing again keeps the tablet's line on the Devices list and changes its token, so the last tablet stops at once.
  // A lost tablet keeps its name on that list, so its replacement is numbered: "Front desk 1 tablet 2".
  const called = (name: string) => devices().find(x => x.name === name && x.status !== "Retired");
  let name = `${d.name} tablet`;
  for (let n = 2; called(name) && called(name)!.status !== "In use"; n++) name = `${d.name} tablet ${n}`;
  const t = tabletOf(c.desk) ?? devices().find(x => x.name === name && x.kind === "Tablet" && x.status === "In use") ?? addDevice(c.by, { name, kind: "Tablet", place: d.place });
  if (typeof t === "string") return no(t);
  const s = deskOf(c.desk), old = s.token; live.code = null;
  if (old) { if (live.open?.token === old) live.open = null; live.send({ kind: "unpaired", token: old }); }
  Object.assign(s, { tablet: t.id, token: randomCode(24) }); live.battery.delete(t.id); heartbeat(t.id);
  logSettings(c.by.name, "Devices", [[`Tablet for ${d.name}`, old ? "Paired" : "None", old ? "Paired again" : "Paired"]]);
  live.send({ kind: "paired", code: typed, token: s.token!, desk: d.name, hotel: PROPERTY_PROFILE.name }); tell();
}

// ── A card out for signature
export const signRequest = () => live.open;
/** Has the device left a question unanswered for too long? */
export const isSilent = (token: string) => { const w = live.waiting.get(token); return !!w && Date.now() - w > SILENT_SECONDS * 1000; };
export const padAnswers = () => live.padSeen > 0 && !isSilent(PAD_TOKEN);
export const padTested = () => live.padTested;
/** Two cards say the same thing to the guest. */
export const sameCard = (a?: SignCard, b?: SignCard) => JSON.stringify(a) === JSON.stringify(b);

const ping = (token: string) => { if (!live.waiting.has(token)) live.waiting.set(token, Date.now()); live.send({ kind: "ping", token }); };
const show = (r: SignRequest) => { live.send({ kind: "ask", token: r.token, request: { id: r.id, guest: r.card?.guest ?? "Test signature", card: r.device === "tablet" ? r.card : undefined } }); ping(r.token); };
const open = (device: "tablet" | "pad", token: string, card?: SignCard) => {
  cancelSigning();
  live.waiting.delete(token);
  live.open = { id: randomCode(12), device, token, card, state: device === "pad" ? "reading" : "sent", askedAt: now(), until: Date.now() + REQUEST_MINUTES * 60_000, drawing: "" };
  show(live.open); tell();
};
export function sendToTablet(desk: string, card: SignCard): string | null {
  const token = saved(desk)?.token; if (!tabletOf(desk) || !token) return "No tablet is paired with this desk.";
  open("tablet", token, structuredClone(card)); return null;
}
/** Called once the guest has read the card on the desk's screen. No card: a test from Setup. */
export const openPad = (card?: SignCard) => open("pad", PAD_TOKEN, card && structuredClone(card));
export const askAgain = () => { const r = live.open; if (r && r.state !== "signed") { live.waiting.delete(r.token); show(r); tell(); } };
export const clearPad = () => { const r = live.open; if (r?.device === "pad") { r.drawing = ""; show(r); tell(); } };
/** Takes the card off the device: nothing of this guest stays there. */
export function cancelSigning() { const r = live.open; if (!r) return; live.open = null; live.send({ kind: "clear", token: r.token }); tell(); }
/** The desk takes a finished signature, and the request ends. */
export function takeSigned() {
  const r = live.open; if (!r?.card || r.state !== "signed") return null;
  live.open = null; if (r.device === "pad") live.send({ kind: "clear", token: r.token }); tell();
  return { request: r.id, method: r.device, drawing: r.drawing, at: r.signedAt!, card: r.card };
}
export const acceptPadDrawing = () => { const r = live.open; if (r?.device === "pad" && r.card && isSignature(r.drawing)) { Object.assign(r, { state: "signed", signedAt: now() }); tell(); } };
/** Last signatures saved, so a tablet that did not hear the answer can be told again. */
const done: string[] = [];

/** One message from a device. */
export function hearDevice(m: FromDevice) {
  if (m.kind === "pair") return pair(m.code);
  const desk = m.token === PAD_TOKEN ? undefined : DESKS.find(d => d.token === m.token && tabletOf(d.desk));
  if (m.token !== PAD_TOKEN && !desk) return live.send({ kind: "unpaired", token: m.token });
  live.waiting.delete(m.token);
  if (desk) heartbeat(desk.tablet!); else live.padSeen = Date.now();
  const r = live.open?.token === m.token ? live.open : null;
  if (m.kind === "here") {
    if (desk && m.battery !== undefined) live.battery.set(desk.tablet!, m.battery);
    // A device that was switched off, or missed a message, is put right here.
    if (r && r.state !== "signed" && m.showing !== r.id) show(r); else if (!r && m.showing) live.send({ kind: done.includes(m.showing) ? "saved" : "clear", token: m.token, id: m.showing });
  } else if (m.kind === "signed" && done.includes(m.id)) live.send({ kind: "saved", token: m.token, id: m.id });
  else if (!r || r.id !== m.id) live.send({ kind: "clear", token: m.token });
  else if (m.kind === "shown") { if (r.state === "sent") r.state = "reading"; }
  else if (r.state !== "signed" && isSignature(m.drawing)) {
    r.drawing = m.drawing;
    if (r.device === "pad") { if (!r.card) live.padTested = true; }
    else { Object.assign(r, { state: "signed", signedAt: now() }); done.push(r.id); done.splice(0, done.length - 20); live.send({ kind: "saved", token: m.token, id: r.id }); }
  }
  tell();
}

/** Every few seconds: is each device there, and has a card been out too long? */
export function tickSigning() {
  if (live.open && live.open.state !== "signed" && Date.now() > live.open.until) cancelSigning();
  for (const d of DESKS) if (d.token && tabletOf(d.desk)) ping(d.token);
  if (live.padSeen || live.open?.device === "pad") ping(PAD_TOKEN);
  tell();
}
export const findPad = () => { ping(PAD_TOKEN); };

/** The desk starts listening when someone signs in. Returns how to stop. With the app open in two windows, only the newest one
 *  talks to the devices, so the other can't take a card off the tablet. */
export function startSigning() {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const link = openLink<ToDevice, FromDevice>("desk", hearDevice), t = setInterval(tickSigning, 5000);
  live.send = link.send; tickSigning();
  let stopped = false, release = () => {};
  const stop = () => { if (stopped) return; stopped = true; clearInterval(t); live.send = () => {}; link.close(); };
  void navigator.locks?.request("guest-signing", { steal: true }, () => new Promise<void>(end => { if (stopped) end(); else release = end; })).catch(stop);
  return () => { cancelSigning(); stop(); release(); };
}
/** For tests: what the desk sends goes here instead. */
export const sendSigningTo = (send: (m: ToDevice) => void) => { live.send = send; };

keep("signing", { DESKS });

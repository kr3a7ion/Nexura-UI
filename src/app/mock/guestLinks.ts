// Each stay's own private Guest Portal link (gaps 10, 26 and 28). The desk makes it at check-in or later and gives it to
// the guest. It opens only that guest's stay, and it stops working at check-out, because the stay leaves the in-house list.
// Making a new link for a stay ends the old one, so a link that went to the wrong person can be cut off.
// shortcut: the token lives in this browser with the other records; the hotel server issues and checks it once it exists.
import { keep } from "../saved";
import { STAYS, type Stay } from "./frontOffice";
import { now } from "./maintenance";

type Link = { token: string; stayId: string; made: Date; by: string };
const LINKS: Link[] = [];

/** The desk and managers hand out links: they are the ones the guest meets at check-in. */
const mayIssue = (role: string) => role === "FD" || role === "MGT";

/** Letters and numbers, without the ones people misread (0/O, 1/l/I). */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const randomCode = (length: number) => {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map(b => ALPHABET[b % ALPHABET.length]).join("");
};

export const guestLinkPath = (token: string) => `#guest/${token}`;
/** The whole address, for a QR code, an email or to copy. */
export const guestLinkUrl = (token: string) => `${globalThis.location?.origin ?? ""}${globalThis.location?.pathname ?? ""}${guestLinkPath(token)}`;
export const linkOf = (stayId: string) => LINKS.find(l => l.stayId === stayId && STAYS.some(s => s.id === stayId));

export function issueGuestLink(by: { name: string; role: string }, stayId: string): Link | string {
  if (!mayIssue(by.role)) return "Only the front desk or a manager gives out guest links";
  if (!STAYS.some(s => s.id === stayId)) return "Choose a guest who is in the hotel";
  for (let i = LINKS.length - 1; i >= 0; i--) if (LINKS[i].stayId === stayId) LINKS.splice(i, 1);
  const link = { token: randomCode(12), stayId, made: now(), by: by.name };
  LINKS.push(link);
  return link;
}

/** The stay a link opens, or null once the guest has checked out, the link was replaced, or it never existed. */
export function stayForLink(token: string): Stay | null {
  const link = token ? LINKS.find(l => l.token === token) : undefined;
  return (link && STAYS.find(s => s.id === link.stayId)) ?? null;
}

/** The token at the end of the address, if this is a guest link. */
export const tokenFromHash = (hash: string) => /^#guest\/([a-z0-9]{6,40})$/i.exec(hash)?.[1] ?? "";

/** True while this link is still the stay's current one and the guest is still in the hotel. */
export const linkStillOpen = (token: string, stayId: string) => stayForLink(token)?.id === stayId;

keep("guestLinks", { LINKS });

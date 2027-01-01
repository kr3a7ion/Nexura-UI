// What a desk and its signing device say to each other. The tablet's page uses only this file of the records, never a booking or a guest.
// shortcut: they talk between two windows of one browser. The hotel server's live events replace `openLink` and nothing else.
export type SignDevice = "tablet" | "pad" | "screen";
/** Everything the guest reads and agrees to. It is kept with the signature exactly as it was shown, and never edited. */
export type SignCard = {
  guest: string; idType: string; idNumber: string; phone: string; adults: number; children: number;
  room: string; type: string; floor?: number; from: Date; to: Date; nights: number; /** Before VAT. */ nightly: number; /** With VAT. */ total: number;
  terms: string[];
};

/** `card` is left out for a signature pad: its guest reads on the desk's screen. */
export type CardToSign = { id: string; guest: string; card?: SignCard };
export type ToDevice =
  | { kind: "paired"; code: string; token: string; desk: string; hotel: string }
  | { kind: "refused"; code: string; why: string }
  | { kind: "ask"; token: string; request: CardToSign }
  /** Nothing to sign: the page goes back to its welcome. */ | { kind: "clear"; token: string }
  | { kind: "saved"; token: string; id: string }
  | { kind: "ping"; token: string }
  | { kind: "unpaired"; token: string };
export type FromDevice =
  | { kind: "pair"; code: string }
  /** The answer to a ping, and the first thing a device says. `showing` is the card on it now. */ | { kind: "here"; token: string; showing?: string; battery?: number }
  | { kind: "shown"; token: string; id: string }
  /** A pad sends each stroke as it is made. A tablet sends once, after "I agree and sign", again and again until it hears "saved". */
  | { kind: "drawing" | "signed"; token: string; id: string; drawing: string };

/** The pad belongs to the computer it is plugged into, so it is not paired. */
export const PAD_TOKEN = "pad";
export const REQUEST_MINUTES = 10;
/** A stray touch is not a signature: it needs a few joined points. */
export const isSignature = (drawing: string) => (drawing.match(/L/g)?.length ?? 0) >= 3;

/** Opens the line. A device hears what desks send, and a desk what devices send. */
export function openLink<Out, In>(side: "desk" | "device", hear: (m: In) => void) {
  const line = new BroadcastChannel("guest-signing");
  line.onmessage = (e: MessageEvent<{ from: string; m: In }>) => { if (e.data.from !== side) hear(e.data.m); };
  return { send: (m: Out) => line.postMessage({ from: side, m }), close: () => line.close() };
}

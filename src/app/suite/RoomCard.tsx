// The top of every card that stands for a room: the stay pass's blue band with the number in bold and what the room is.
// Built from spans, so it also fits inside a card that is itself a button.
import type { ReactNode } from "react";
import { display } from "../constants";
import { GRADIENT, INK } from "../tokens";
import { ROOM_TYPES } from "../mock/property";
import { NUM } from "./glass";

/** "1 King + sofa bed · 38 m² · sleeps 3", from Room Types. Leaves out what the hotel has not filled in. */
export const roomDetails = (type: string) => { const t = ROOM_TYPES.find(x => x.name === type); return t ? [t.beds, t.size, `sleeps ${t.maxOcc}`].filter(Boolean).join(" · ") : ""; };

/** `title` is the room number, or the name of a room type. `pick` goes before it (a checkbox), `mark` in the corner (a tick). */
export function RoomTop({ title, type, floor, pick, mark, large = false, className = "" }: { title: string; type: string; floor?: number; pick?: ReactNode; mark?: ReactNode; large?: boolean; className?: string }) {
  const details = roomDetails(type), where = [title !== type && type, floor !== undefined && `Floor ${floor}`].filter(Boolean);
  return <span className={`block px-4 pb-3 pt-2.5 text-left ${className}`} style={{ backgroundImage: GRADIENT.guestCard, color: INK.onDark }}>
    <span className="flex items-center gap-2.5">{pick}
      <span className={`min-w-0 flex-1 break-words font-extrabold ${large ? "text-[36px] leading-10" : "text-[26px] leading-8"}`} style={{ fontFamily: display, letterSpacing: "-0.02em", ...NUM }}>{title}</span>
      {where.length > 0 && <span className="text-right text-[12px] font-semibold leading-4">{where[0]}{where[1] && <span className="block font-normal" style={{ color: INK.onDarkSoft }}>{where[1]}</span>}</span>}{mark}</span>
    {details && <span className="mt-1 block text-[12px] leading-4" style={{ color: INK.onDarkSoft, ...NUM }}>{details}</span>}
  </span>;
}

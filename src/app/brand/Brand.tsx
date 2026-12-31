import { useId } from "react";
import { INK, LOGO_STOPS } from "../tokens";
import { display } from "../constants";

/** The software's name. Each hotel keeps its own name on its screens and papers (PROPERTY_PROFILE). */
export const BRAND = {
  name: "HadaDesk",
  product: "Hotel Suite",
} as const;

/** The mark: an H cut from one block, with a hotel doorway in it (Figma page "7 Logo", G Doorway H).
 *  `color` draws it in that one colour, for printed papers. */
export function Mark({ size = 28, color }: { size?: number; color?: string }) {
  const id = useId();
  return <svg role="img" aria-label={BRAND.name} viewBox="0 0 64 64" width={size} height={size} className="flex-none">
    {!color && <defs><linearGradient id={id} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
      <stop offset="0" stopColor={LOGO_STOPS.from} /><stop offset=".5" stopColor={LOGO_STOPS.mid} /><stop offset="1" stopColor={LOGO_STOPS.to} />
    </linearGradient></defs>}
    <path fill={color ?? `url(#${id})`} d="M14 8H18A6 6 0 0 1 24 14V22H40V14A6 6 0 0 1 46 8H50A6 6 0 0 1 56 14V56H42V46A10 10 0 0 0 22 46V56H8V14A6 6 0 0 1 14 8Z" />
  </svg>;
}

/** The mark with the name beside it. The name's size and gap follow the mark's, as drawn. `color` prints both in one colour. */
export function Logo({ size = 28, onDark, color }: { size?: number; onDark?: boolean; color?: string }) {
  return <span className="flex items-center font-extrabold leading-none" style={{ gap: size * 0.17, fontFamily: display, fontSize: size * 0.84, letterSpacing: "-0.04em", color: color ?? (onDark ? INK.onDark : INK.primary) }}>
    <Mark size={size} color={color} /><span aria-hidden="true">{BRAND.name}</span>
  </span>;
}

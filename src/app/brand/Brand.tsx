import { useId } from "react";
import { INK, LOGO_STOPS } from "../tokens";
import { BRAND } from "./name";

// Drawn shapes of the logo "O. The name" (Figma page "7 Logo"), so no font is needed. The name itself is the logo.
const Q_ALONE = "M31.74 55.85H31.74C36.71 55.85 41.35 54.46 45.29 52.03L49.76 58.1C51.29 60.18 54.21 60.62 56.29 59.09L56.29 59.09C58.36 57.56 58.8 54.64 57.28 52.56L52.27 45.77C55.65 41.39 57.67 35.89 57.67 29.93V29.93C57.67 15.61 46.06 4 31.74 4H31.74C17.42 4 5.81 15.61 5.81 29.93V29.93C5.81 44.24 17.42 55.85 31.74 55.85ZM43.42 25.78V34.07Q43.42 36.67 41.17 37.96L33.99 42.11Q31.74 43.41 29.5 42.11L22.31 37.96Q20.07 36.67 20.07 34.07V25.78Q20.07 23.19 22.31 21.89L29.5 17.74Q31.74 16.44 33.99 17.74L41.17 21.89Q43.42 23.19 43.42 25.78Z";
const Q = "M51.61 103.56H51.61C61.5 103.56 70.74 100.78 78.58 95.96L87.48 108.04C90.53 112.17 96.34 113.05 100.47 110L100.47 110C104.61 106.96 105.49 101.14 102.44 97.01L92.47 83.48C99.21 74.76 103.22 63.82 103.22 51.95V51.94C103.22 23.44 80.12 0.34 51.61 0.34H51.61C23.11 0.34 0 23.44 0 51.94V51.95C0 80.45 23.11 103.56 51.61 103.56ZM74.85 43.69V60.2Q74.85 65.37 70.38 67.95L56.08 76.2Q51.61 78.78 47.14 76.2L32.84 67.95Q28.37 65.37 28.37 60.2V43.69Q28.37 38.53 32.84 35.95L47.14 27.69Q51.61 25.11 56.08 27.69L70.38 35.95Q74.85 38.53 74.85 43.69Z";
const HIVE = "M175.37 101.95H196.17V63.29H235.1V101.95H255.9V1.95H235.1V45.17H196.17V1.95H175.37ZM408.39 103.56Q415.9 103.56 422.21 101.34Q428.52 99.13 433.15 95.1Q437.78 91.07 439.93 85.7L423.82 78.05Q421.68 81.81 417.85 83.96Q414.02 86.11 408.66 86.11Q402.75 86.11 398.59 83.49Q394.43 80.87 392.41 76.17Q391.38 73.75 391.02 70.94H442.35Q442.88 69.46 443.08 67.38Q443.29 65.3 443.29 63.15Q443.29 55.5 440.87 48.99Q438.45 42.48 433.82 37.52Q429.19 32.55 422.48 29.8Q415.77 27.05 407.04 27.05Q396.57 27.05 388.25 32.01Q379.93 36.98 375.03 45.57Q370.13 54.16 370.13 65.17Q370.13 75.77 374.83 84.5Q379.53 93.22 388.12 98.39Q396.71 103.56 408.39 103.56ZM321.94 101.95H339.39L368.25 28.66H346.51L330.67 72.56L314.83 28.66H293.08ZM266.64 101.95H286.78V28.66H266.64ZM118.15 74.03H161.64V56.58H118.15ZM288.82 6.95Q288.82 5.87 287.89 5.34L279.12 0.27Q278.19 -0.27 277.26 0.27L268.48 5.34Q267.55 5.87 267.55 6.95V17.08Q267.55 18.15 268.48 18.69L277.26 23.76Q278.19 24.3 279.12 23.76L287.89 18.69Q288.82 18.15 288.82 17.08ZM391.54 56.17Q391.89 54.61 392.41 53.22Q394.29 48.26 398.05 45.7Q401.81 43.15 407.04 43.15Q412.41 43.15 416.1 45.77Q419.8 48.39 421.27 52.89Q421.79 54.45 421.96 56.17H391.54Z";

const Gradient = ({ id, from, to, level }: { id: string; from: number; to: number; level?: boolean }) => <defs>
  <linearGradient id={id} x1={from} y1={level ? 0 : from} x2={to} y2={level ? 0 : to} gradientUnits="userSpaceOnUse">
    <stop offset="0" stopColor={LOGO_STOPS.from} /><stop offset=".5" stopColor={LOGO_STOPS.mid} /><stop offset="1" stopColor={LOGO_STOPS.to} />
  </linearGradient>
</defs>;

/** The Q alone, only for places with no room for the name. */
export function Mark({ size = 28 }: { size?: number }) {
  const id = useId();
  return <svg role="img" aria-label={BRAND.name} viewBox="0 0 64 64" width={size} height={size} className="flex-none">
    <Gradient id={id} from={8} to={56} /><path fill={`url(#${id})`} fillRule="evenodd" d={Q_ALONE} />
  </svg>;
}

/** The logo. `size` is its height. `color` draws it all in one colour, for printed papers. */
export function Logo({ size = 26, onDark, color }: { size?: number; onDark?: boolean; color?: string }) {
  const id = useId();
  return <svg role="img" aria-label={BRAND.name} viewBox="0 0 444 112" height={size} width={size * 444 / 112} className="flex-none">
    {!color && <Gradient id={id} from={10} to={100} />}
    <path fill={color ?? `url(#${id})`} fillRule="evenodd" d={Q} /><path fill={color ?? (onDark ? INK.onDark : INK.primary)} fillRule="evenodd" d={HIVE} />
  </svg>;
}

/** The name as large decoration, sized by its class and style. Without `color` the gradient runs across the whole name. */
export function Wordmark({ color, className, style }: { color?: string; className?: string; style?: React.CSSProperties }) {
  const id = useId();
  return <svg aria-hidden="true" viewBox="0 0 444 112" className={className} style={style}>
    {!color && <Gradient id={id} from={0} to={444} level />}
    <path fill={color ?? `url(#${id})`} fillRule="evenodd" d={Q + HIVE} />
  </svg>;
}

// Nexura's colours, from the Electric Acid-Glass design guide (docs/design/electric-acid-glass-guide.md, PRD B1).
// Screens use these names, never a raw colour code. The same values are CSS variables in src/styles/theme.css.

/** Surfaces: the dark sidebar anchors a light canvas of white cards. */
export const SURFACE = {
  sidebar: "#111328",
  sidebarHover: "#1E2142",
  canvas: "#F4F6FC",
  card: "#FFFFFF",
  subtle: "#F8FAFC",
  line: "#E6EAF5",
} as const;

/** Text. `muted` is for placeholders and chart hour labels only; anything a person must read uses `caption` (4.5:1 on white). */
export const INK = {
  primary: "#0F172A",
  secondary: "#475569",
  caption: "#64748B",
  muted: "#94A3B8",
  onDark: "#F8FAFC",
  onDarkSoft: "#A9AECB",
} as const;

/** The brand. `brand` is the main action's gradient; `brandSolid` is its start, for text, rings and focus. */
export const BRAND_COLOR = {
  gradient: "linear-gradient(135deg, #2D5BFF 0%, #7C3AED 100%)",
  logo: "linear-gradient(135deg, #00D2FF 0%, #7C3AED 100%)",
  solid: "#2D5BFF",
  violet: "#7C3AED",
  shadow: "0 6px 16px -4px rgba(45, 91, 255, 0.45)",
} as const;

export const CARD_SHADOW = "0 4px 20px -2px rgba(17, 19, 40, 0.05)";

/** The statuses a room or booking can show. Each has a soft pill, a text colour that reads on that pill, and a bar gradient.
 *  `label` is the text colour to put ON the bar: white only where the bar is dark enough (PRD B5).
 *  The guide's bars are kept in hue; where its stops were too light for their label, the stop is darkened so every
 *  label reads at 4.5:1 or better from end to end (checked in, VIP, group, out of order, ready). */
export type Status = "ready" | "checkedIn" | "dirty" | "vip" | "group" | "inspected" | "outOfOrder";
export const STATUS: Record<Status, { name: string; pill: string; ink: string; bar: string; label: string }> = {
  ready:      { name: "Ready",        pill: "#E6FBF6", ink: "#00745C", bar: "linear-gradient(90deg, #00C9A7 0%, #38BDF8 100%)", label: "#042F2A" },
  checkedIn:  { name: "Checked in",   pill: "#EFF4FF", ink: "#1D4ED8", bar: "linear-gradient(90deg, #2563EB 0%, #0E7490 100%)", label: "#FFFFFF" },
  dirty:      { name: "Dirty",        pill: "#FFF1EB", ink: "#B93A0A", bar: "linear-gradient(90deg, #FF6B35 0%, #FF9F43 100%)", label: "#3D1403" },
  vip:        { name: "VIP",          pill: "#FFF0F6", ink: "#BE123C", bar: "linear-gradient(90deg, #C2185B 0%, #E11D48 100%)", label: "#FFFFFF" },
  group:      { name: "Group",        pill: "#F3EFFE", ink: "#6D28D9", bar: "linear-gradient(90deg, #7C3AED 0%, #9333EA 100%)", label: "#FFFFFF" },
  inspected:  { name: "Inspected",    pill: "#ECFDF5", ink: "#047857", bar: "linear-gradient(90deg, #10B981 0%, #34D399 100%)", label: "#053D2B" },
  outOfOrder: { name: "Out of order", pill: "#F1F5F9", ink: "#475569", bar: "linear-gradient(90deg, #475569 0%, #64748B 100%)", label: "#FFFFFF" },
};

export const RADIUS = { card: 16, control: 10, pill: 9999 } as const;

/** The four columns of a work board (design guide Screen 3): to do, under way, being checked, done.
 *  `tint` is the column's 6–8% background, `ink` its heading and count, `bar` the cards' progress bar. */
export type BoardTone = "todo" | "doing" | "check" | "done";
export const BOARD: Record<BoardTone, { tint: string; ink: string; bar: string }> = {
  todo:  { tint: "#FFF4EF", ink: STATUS.dirty.ink, bar: STATUS.dirty.bar },
  doing: { tint: "#F0F4FF", ink: STATUS.checkedIn.ink, bar: "linear-gradient(90deg, #2D5BFF 0%, #38BDF8 100%)" },
  check: { tint: "#FFF8EB", ink: "#92400E", bar: "linear-gradient(90deg, #F59E0B 0%, #FBBF24 100%)" },
  done:  { tint: "#EEFBF6", ink: STATUS.ready.ink, bar: STATUS.ready.bar },
};

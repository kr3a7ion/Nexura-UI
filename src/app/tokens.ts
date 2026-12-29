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
  /** Dashed drop zones and empty slots: one step darker than `line`. */
  lineStrong: "#D5DBEC",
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
 *  label reads at 4.5:1 or better from end to end (checked in, VIP, group, out of order, ready).
 *  Guide v2.1: "Ready" also means paid or completed; "Awaiting inspection" (violet) is a clean room nobody has checked yet,
 *  so it never looks like Ready. There is no separate "Inspected" status: an inspected room is Ready. */
export type Status = "ready" | "checkedIn" | "dirty" | "inspect" | "vip" | "group" | "outOfOrder";
export const STATUS: Record<Status, { name: string; pill: string; ink: string; bar: string; label: string }> = {
  ready:      { name: "Ready",        pill: "#E6FBF6", ink: "#00745C", bar: "linear-gradient(90deg, #00C9A7 0%, #38BDF8 100%)", label: "#042F2A" },
  checkedIn:  { name: "Checked in",   pill: "#EFF4FF", ink: "#1D4ED8", bar: "linear-gradient(90deg, #2563EB 0%, #0E7490 100%)", label: "#FFFFFF" },
  dirty:      { name: "Dirty",        pill: "#FFF1EB", ink: "#B93A0A", bar: "linear-gradient(90deg, #FF6B35 0%, #FF9F43 100%)", label: "#3D1403" },
  vip:        { name: "VIP",          pill: "#FFF0F6", ink: "#BE123C", bar: "linear-gradient(90deg, #C2185B 0%, #E11D48 100%)", label: "#FFFFFF" },
  inspect:    { name: "Awaiting inspection", pill: "#F3EFFE", ink: "#6D28D9", bar: "linear-gradient(90deg, #7C3AED 0%, #9333EA 100%)", label: "#FFFFFF" },
  group:      { name: "Group",        pill: "#EEF2FF", ink: "#4338CA", bar: "linear-gradient(90deg, #4F46E5 0%, #3730A3 100%)", label: "#FFFFFF" },
  outOfOrder: { name: "Out of order", pill: "#F1F5F9", ink: "#475569", bar: "linear-gradient(90deg, #475569 0%, #64748B 100%)", label: "#FFFFFF" },
};

export const RADIUS = { card: 16, control: 10, pill: 9999 } as const;

/** The four columns of a work board (design guide Screen 3): to do, under way, being checked, done.
 *  `tint` is the column's 6–8% background, `ink` its heading and count, `bar` the cards' progress bar. */
export type BoardTone = "todo" | "doing" | "check" | "done";
export const BOARD: Record<BoardTone, { tint: string; ink: string; bar: string }> = {
  todo:  { tint: "#FFF4EF", ink: STATUS.dirty.ink, bar: STATUS.dirty.bar },
  doing: { tint: "#F0F4FF", ink: STATUS.checkedIn.ink, bar: "linear-gradient(90deg, #2D5BFF 0%, #38BDF8 100%)" },
  check: { tint: "#F6F2FF", ink: "#6D28D9", bar: "linear-gradient(90deg, #7C3AED 0%, #9333EA 100%)" },
  done:  { tint: "#EEFBF6", ink: STATUS.ready.ink, bar: STATUS.ready.bar },
};

/** The fill of a screen's one main action (PRD F2): the brand gradient with its soft shadow. Spread it into `style`. */
export const MAIN_FILL = { backgroundImage: BRAND_COLOR.gradient, boxShadow: BRAND_COLOR.shadow, color: "#FFFFFF" } as const;

/** Filter chips: the chosen one is a soft brand pill, the rest are white with a hairline. */
export const CHIP = {
  on: { backgroundColor: STATUS.checkedIn.pill, color: STATUS.checkedIn.ink, borderColor: "#C7D6FF" },
  off: { backgroundColor: SURFACE.card, color: INK.secondary, borderColor: SURFACE.line },
} as const;

/** The focus ring on inputs and selects, in the brand blue. */
export const FOCUS_RING = "0 0 0 3px rgba(45, 91, 255, 0.18)";

/** Plain tones for notes, pills and banners that are not a room status: a soft background, a border and a text colour
 *  that reads on that background at 4.5:1 or better. Screens use these names, never a raw colour code (PRD F2). */
export const TONE = {
  info:    { bg: "#EFF4FF", line: "#C7D6FF", ink: "#1D4ED8" },
  success: { bg: "#ECFDF5", line: "#BBF7D0", ink: "#047857" },
  warning: { bg: "#FFFBEB", line: "#FDE68A", ink: "#92400E" },
  danger:  { bg: "#FEF2F2", line: "#FECACA", ink: "#991B1B" },
  violet:  { bg: "#F3EFFE", line: "#DDD0FB", ink: "#6D28D9" },
  neutral: { bg: "#F1F5F9", line: "#CBD5E1", ink: "#475569" },
} as const;

/** Destructive actions (void, delete, refund) and Urgent alarms (guide v2.1, 1.2). */
export const DANGER = { solid: "#DC2626", hover: "#B91C1C" } as const;

/** Where the hotel's data stands (guide v2.1, 1.4): the hotel server is always the source; the cloud keeps a copy. */
export type NetState = "online" | "syncing" | "offline" | "lanError";
export const NET: Record<NetState, { dot: string; bg: string; ink: string; label: string }> = {
  online:   { dot: "#10B981", bg: "#ECFDF5", ink: "#047857", label: "Local Server • Online" },
  syncing:  { dot: "#2D5BFF", bg: "#EFF4FF", ink: "#1D4ED8", label: "Cloud Syncing" },
  offline:  { dot: "#F59E0B", bg: "#FFFBEB", ink: "#92400E", label: "Offline — Working Locally" },
  lanError: { dot: "#DC2626", bg: "#FEF2F2", ink: "#991B1B", label: "Local Server Unreachable" },
};

/** Colours that tell categories apart in a chart or a list (folio lines, room types): not statuses, just distinct. */
export const CATEGORY = ["#2D5BFF", "#00A389", "#C2410C", "#7C3AED", "#0E7490", "#B45309"] as const;

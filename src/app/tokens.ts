// HadaDesk's colours, from the Electric Acid-Glass design guide (docs/design/electric-acid-glass-guide.md, PRD B1).
// Screens use these names, never a raw colour code. The same values are CSS variables in src/styles/theme.css.

/** Surfaces: the dark sidebar anchors a light canvas of white cards. */
export const SURFACE = {
  sidebar: "#111328",
  sidebarHover: "#1E2142",
  /** On the sidebar: the open department, and a section header that is closed. */
  sidebarOpen: "#2A2F5C",
  sidebarSection: "#181B38",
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
  caption: "#5B6B81",
  muted: "#94A3B8",
  onDark: "#F8FAFC",
  onDarkSoft: "#A9AECB",
} as const;

/** The brand. `brand` is the main action's gradient; `brandSolid` is its start, for text, rings and focus. */
export const BRAND_COLOR = {
  gradient: "linear-gradient(135deg, #2D5BFF 0%, #7C3AED 100%)",
  logo: "linear-gradient(135deg, #00D2FF 0%, #2D5BFF 50%, #7C3AED 100%)",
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


/** A warning's fill: dots, bars and flags. Never text; words use TONE.warning.ink. */
export const AMBER = "#F59E0B";

/** Soft brand washes behind something picked, hovered or due today, lightest first. */
export const WASH = { hover: "rgba(45, 91, 255, 0.05)", picked: "#F5F7FF", today: "#E8F0FF", todayColumn: "#F3F7FF" } as const;

/** The dashed line between arrival and departure on a stay pass. */
export const ACCENT_LINE = "#C7D6FF";

/** The dimmed page behind a drawer (light) or a dialog (darker). */
export const SCRIM = { drawer: "rgba(17, 19, 40, 0.3)", dialog: "rgba(17, 19, 40, 0.5)" } as const;

/** Shadows, tinted with the sidebar navy. Cards use CARD_SHADOW. */
export const SHADOW = {
  small: "0 1px 3px rgba(17, 19, 40, 0.12)",
  lifted: "0 12px 28px rgba(17, 19, 40, 0.18)",
  popover: "0 8px 24px rgba(17, 19, 40, 0.08)",
  /** A stay's bar on the tape chart. */ stay: "0 4px 12px -4px rgba(17, 19, 40, 0.25)",
  bar: "0 12px 32px -8px rgba(17, 19, 40, 0.28)",
  drawer: "-12px 0 40px -8px rgba(17, 19, 40, 0.25)",
  footer: "0 -8px 24px -12px rgba(17, 19, 40, 0.18)",
  edge: "inset 0 0 0 1px rgba(17, 19, 40, 0.05)",
} as const;

/** White at part strength, for lines, counts and small text that sit on the dark sidebar or on a gradient. */
export const ON_DARK = {
  line: "rgba(255, 255, 255, 0.08)", border: "rgba(255, 255, 255, 0.14)", badge: "rgba(255, 255, 255, 0.25)", ring: "rgba(255, 255, 255, 0.4)",
  glass: "rgba(255, 255, 255, 0.7)", soft: "rgba(255, 255, 255, 0.9)", heading: "#93C5FD", accent: "#7DD3FC", mark: "#7C9BFF",
} as const;

/** A free-rooms bar: sold out, nearly gone, filling up, plenty. */
export const FREE_FILL = { none: DANGER.solid, few: "#FF6B35", some: AMBER, many: "#00C9A7" } as const;

/** Where a room stands now, as the small dot beside its number. */
export const ROOM_DOT = { occupied: "#1D4ED8", arriving: "#0369A1", outOfOrder: DANGER.solid, cleaning: "#B45309", inspect: "#7C3AED", ready: "#15803D" } as const;

/** Each department's own colour, on its icon in the sidebar and search. */
export const DEPARTMENT_ACCENT = {
  "front-office": "#0369A1", "access-security": "#4F46E5", housekeeping: "#7C3AED", maintenance: "#EA580C", "restaurant-pos": "#C2410C",
  finance: "#047857", inventory: "#B45309", hr: "#BE185D", communications: "#2563EB", fleet: "#0E7490", reports: "#6D28D9",
  "it-system": "#334155",
} as const;

/** Printed paper is black on white. */
export const PAPER = { ink: "#000000", soft: "#475569", line: "#CCCCCC" } as const;

/** A receipt's header on A4 and email (Setup, Receipts and papers). White text reads on all of them. A till prints black. */
export const RECEIPT_COLOR = { night: "#1E2142", blue: "#2D5BFF", green: "#0F766E", wine: "#9F1239", brown: "#78350F" } as const;
export type ReceiptColor = keyof typeof RECEIPT_COLOR;

/** Special gradients: the guest's card in check-in, the stay progress line and the sign-in wordmark. */
export const GRADIENT = {
  guestCard: "linear-gradient(135deg, #111328 0%, #1E2142 60%, #2A2470 100%)",
  progress: "linear-gradient(90deg, #00C9A7 0%, #2D5BFF 55%, #7C3AED 100%)",
  wordmark: "linear-gradient(90deg, #00D2FF 0%, #2D5BFF 45%, #7C3AED 100%)",
  hatch: "rgba(100, 116, 139, 0.22)",
} as const;
/** The logo gradient's three colours, for the mark, and the "now" line on the tape chart. */
export const LOGO_STOPS = { from: "#00D2FF", mid: "#2D5BFF", to: "#7C3AED" } as const;
export const NOW_LINE = "#06B6D4";
/** The dots beside a car's colour at the gate: what the car looks like, not a meaning. */
export const CAR_DOT: Record<string, string> = { Black: "#111328", White: "#FFFFFF", Silver: "#CBD5E1", Blue: "#2563EB", Red: "#DC2626", Other: "#F1F5F9" };

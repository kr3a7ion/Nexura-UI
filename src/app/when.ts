// How the signed-in person reads dates and times, and how tightly rows sit (My preferences).
// Records and screens always write "24 Jun 2026" and "14:22". For someone who picked another format, this one place
// rewrites that text as it reaches the page, so no screen has to know about the choice and no record ever stores it.
// With the usual formats nothing runs at all. Papers for guests are marked data-as-written and stay in the hotel's format.
import { prefsOf, type Prefs } from "./mock/hotelPrefs";
import { setMyNotices } from "./mock/notify";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "24 Jun 2026", "24 Jun" and ranges that share a month, "24 to 27 Jun". */
const DAY = new RegExp(`\\b(?:(\\d{1,2})( to | – |–|-))?(\\d{1,2}) (${MONTHS.join("|")})(?: (\\d{4}))?\\b`, "g");
/** "14:22", but not part of a longer code such as a device address, and not one already ending in AM or PM. */
const CLOCK = /(?<![\d:.A-F])([01]?\d|2[0-3]):([0-5]\d)(?![\d:]|\s?[AP]M)/g;

type Formats = Pick<Prefs, "dateFormat" | "timeFormat">;
const dayAs = (format: string, d: string, month: string, y?: string) => {
  const dd = d.padStart(2, "0"), mm = String(MONTHS.indexOf(month) + 1).padStart(2, "0");
  if (format === "DD/MM/YYYY") return [dd, mm, y].filter(Boolean).join("/");
  if (format === "MM/DD/YYYY") return [mm, dd, y].filter(Boolean).join("/");
  return [y, mm, dd].filter(Boolean).join("-");
};
/** The same text with its dates and times in these formats. */
export const written = (text: string, f: Formats) => {
  let out = text;
  if (f.dateFormat !== "24 Jun 2026") out = out.replace(DAY, (_, from, to, d, m, y) => `${from ? `${dayAs(f.dateFormat, from, m, y)}${to}` : ""}${dayAs(f.dateFormat, d, m, y)}`);
  if (f.timeFormat !== "24-hour") out = out.replace(CLOCK, (_, h, m) => `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? "AM" : "PM"}`);
  return out;
};

let formats: Formats = prefsOf("");
/** For text the page watcher can't reach, such as the value inside a date field. */
export const asRead = (text: string) => written(text, formats);

// ─── The page ──────────────────────────────────────────────────────────────────────────────────────────────
/** What a text node said before it was rewritten, and what it says now. */
const changed = new WeakMap<Text, { was: string; now: string }>();
/** An <option> without a value sends its text to the form, so lists keep the usual format. */
const SKIP = "[data-as-written], option, textarea, script, style";
const rewrite = (node: Node) => {
  if (node.nodeType === Node.TEXT_NODE) {
    const t = node as Text;
    if (changed.get(t)?.now === t.data || t.parentElement?.closest(SKIP)) return;
    const was = t.data, now = asRead(was);
    if (now !== was) { changed.set(t, { was, now }); t.data = now; }
  } else node.childNodes.forEach(rewrite);
};
const putBack = (node: Node) => {
  const c = node.nodeType === Node.TEXT_NODE ? changed.get(node as Text) : undefined;
  if (c) { if ((node as Text).data === c.now) (node as Text).data = c.was; changed.delete(node as Text); }
  else node.childNodes.forEach(putBack);
};
let watcher: MutationObserver | undefined;

/** Follow this person's preferences from now on: at sign-in, when they save them, and with "" at sign-out. */
export const applyPrefs = (username: string) => {
  const p = prefsOf(username);
  setMyNotices(p);
  document.body.dataset.density = p.density;
  watcher?.disconnect(); watcher = undefined;
  putBack(document.body);
  formats = p;
  if (p.dateFormat === "24 Jun 2026" && p.timeFormat === "24-hour") return;
  rewrite(document.body);
  watcher = new MutationObserver(list => list.forEach(m => m.type === "characterData" ? rewrite(m.target) : m.addedNodes.forEach(rewrite)));
  watcher.observe(document.body, { subtree: true, childList: true, characterData: true });
};

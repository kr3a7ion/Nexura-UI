// Keeps the hotel's records in this browser, so a refresh or a closed tab loses nothing (gap 1).
// Each record file names what it holds with keep(); the whole hotel is then written as one picture, a moment after every
// click or key press, and read back before the first screen shows. Records that point at each other still do afterwards.
// shortcut: one browser on one computer, and passwords are kept as plainly as everything else. The hotel server replaces
// this file: it is for trying the system out, not for running a hotel.
// The key keeps the software's old name on purpose: a new key would lose what people have saved.
const KEY = "nexura.hotel";
/** Raise this when a record changes shape, so an older picture is not read into newer screens. */
const SHAPE = 1;

type Holder = Record<string, unknown>;
const HOLDERS = new Map<string, Holder>();
/** Names what a record file holds. A list, map or object is refilled in place; anything reassigned is passed as a get/set pair. */
export const keep = (name: string, holder: Holder) => { HOLDERS.set(name, holder); };

// ── The picture: every object once, by number, so shared records stay shared.
type Value = string | number | boolean | null | { r: number } | { u: 1 } | { n: string };
type Node = ["a", Value[]] | ["o", [string, Value][]] | ["d", number] | ["m", [Value, Value][]] | ["s", Value[]];
type Picture = { shape: number; at: number; isNew: boolean; roots: Record<string, Record<string, Value>>; nodes: Node[] };
const isObject = (v: unknown): v is object => typeof v === "object" && v !== null;

export function takePicture(isNew: boolean, at = Date.now()): { picture: Picture; lost: string[] } {
  const ids = new Map<object, number>(), nodes: Node[] = [], lost: string[] = [];
  const write = (v: unknown, path: string): Value => {
    if (v === undefined) return { u: 1 };
    if (typeof v === "number" && !Number.isFinite(v)) return { n: String(v) };
    if (typeof v === "function" || typeof v === "symbol") { lost.push(path); return { u: 1 }; }
    if (!isObject(v)) return v as Value;
    const seen = ids.get(v); if (seen !== undefined) return { r: seen };
    const id = nodes.length; ids.set(v, id); nodes.push(["a", []]);
    nodes[id] = Array.isArray(v) ? ["a", v.map((x, i) => write(x, `${path}[${i}]`))]
      : v instanceof Date ? ["d", v.getTime()]
      : v instanceof Map ? ["m", [...v].map(([k, x]): [Value, Value] => [write(k, path), write(x, `${path}.${String(k)}`)])]
      : v instanceof Set ? ["s", [...v].map(x => write(x, path))]
      : ["o", Object.entries(v).map(([k, x]): [string, Value] => [k, write(x, `${path}.${k}`)])];
    return { r: id };
  };
  const roots: Picture["roots"] = {};
  for (const [name, holder] of HOLDERS) roots[name] = Object.fromEntries(Object.keys(holder).map(k => [k, write(holder[k], `${name}.${k}`)]));
  return { picture: { shape: SHAPE, at, isNew, roots, nodes }, lost };
}

const reassigned = (h: Holder, k: string) => !!Object.getOwnPropertyDescriptor(h, k)?.set;
export function hangPicture({ roots, nodes }: Picture) {
  const made = new Map<number, unknown>();
  // The lists the record files already hold are refilled, never replaced: other files point at them.
  for (const [name, holder] of HOLDERS) for (const [k, v] of Object.entries(roots[name] ?? {}))
    if (k in holder && !reassigned(holder, k) && isObject(v) && "r" in v && isObject(holder[k])) made.set(v.r, holder[k]);
  const read = (v: Value): unknown => !isObject(v) ? v : "u" in v ? undefined : "n" in v ? Number(v.n) : object(v.r);
  const filled = new Set<number>();
  const object = (id: number): unknown => {
    const [kind, body] = nodes[id];
    if (!made.has(id)) made.set(id, kind === "a" ? [] : kind === "d" ? new Date(0) : kind === "m" ? new Map() : kind === "s" ? new Set() : {});
    const target = made.get(id)!;
    if (filled.has(id)) return target;
    filled.add(id);
    if (kind === "a") { const t = target as unknown[]; t.length = 0; body.forEach(x => t.push(read(x))); }
    else if (kind === "d") (target as Date).setTime(body);
    else if (kind === "m") { const t = target as Map<unknown, unknown>; t.clear(); body.forEach(([k, x]) => t.set(read(k), read(x))); }
    else if (kind === "s") { const t = target as Set<unknown>; t.clear(); body.forEach(x => t.add(read(x))); }
    else { const t = target as Holder, keys = new Set(body.map(([k]) => k)); Object.keys(t).forEach(k => { if (!keys.has(k)) delete t[k]; }); body.forEach(([k, x]) => { t[k] = read(x); }); }
    return target;
  };
  for (const [name, holder] of HOLDERS) for (const [k, v] of Object.entries(roots[name] ?? {})) {
    if (!(k in holder)) continue;
    const value = read(v); if (reassigned(holder, k)) holder[k] = value;
  }
}

// ── This browser
export type SaveProblem = "other-tab" | "full" | null;
let problem: SaveProblem = null, isNew = false, last = "";
const store = () => { try { return typeof window === "undefined" ? undefined : window.localStorage; } catch { return undefined; } };
const load = (): Picture | null => {
  try {
    const p = JSON.parse(store()?.getItem(KEY) ?? "null") as Picture | null;
    return p?.shape === SHAPE ? p : null;
  } catch { return null; }
};
// #fresh starts a new hotel and #sample puts the sample hotel back: either way the saved one is let go.
const asked = typeof window === "undefined" ? "" : window.location?.hash ?? "";
if (asked === "#fresh" || asked === "#sample") { try { store()?.removeItem(KEY); } catch { /* nothing was saved */ } }
let found = load();
/** Is the hotel saved in this browser a new one, set up by its owner? The sample records must then stay out. */
export const savedNewHotel = () => !!found?.isNew;
/** Puts the saved hotel back and says when it was saved, or null when there is none. Called once, after every record
 *  file has loaded and before the first screen. */
export const openSaved = (): number | null => { if (!found) return null; const p = found; found = null; hangPicture(p); return p.at; };
/** Lets the saved hotel go and opens the sample one. */
export const backToSample = () => { problem = "other-tab"; try { store()?.removeItem(KEY); } catch { /* nothing was saved */ } window.location.assign(window.location.pathname); };


const listeners = new Set<() => void>();
export const saveProblem = () => problem;
export const onSaveProblem = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const report = (p: SaveProblem) => { if (p !== problem) { problem = p; listeners.forEach(fn => fn()); } };


export function saveNow(leaving = false) {
  if (problem === "other-tab") return;
  const { picture } = takePicture(isNew), body = JSON.stringify([picture.roots, picture.nodes]);
  if (body === last && !leaving) return;
  try { store()?.setItem(KEY, JSON.stringify(picture)); last = body; report(null); } catch { report("full"); }
}
/** Starts saving: a moment after the last click or key press, and when the page is left. */
export function startSaving(newHotel: boolean) {
  isNew = newHotel;
  saveNow();
  let timer = 0;
  const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(() => saveNow(), 400); };
  for (const e of ["click", "keyup", "change", "pointerup"]) window.addEventListener(e, soon, true);
  window.addEventListener("pagehide", () => saveNow(true));
  // Two tabs would overwrite each other, so the one left behind stops and says so.
  window.addEventListener("storage", e => { if (e.key === KEY && e.newValue) report("other-tab"); });
}

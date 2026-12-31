// Code 39: every character is nine bars and gaps, three of them wide. Any desk scanner reads it without set-up.
const WIDE: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn", "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw", "8": "wnnwnnwnn", "9": "nnwwnnwnn",
  A: "wnnnnwnnw", B: "nnwnnwnnw", C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn", G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn",
  K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww", O: "wnnnwnnwn", P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn", S: "nnwnnnwwn", T: "nnnnwnwwn",
  U: "wwnnnnnnw", V: "nwwnnnnnw", W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn", Z: "nwwnwnnnn", "-": "nwnnnnwnw", "*": "nwnnwnwnn",
};
const BROAD = 2.5;

/** The dark bars as [start, width], in units of the thinnest bar. Characters Code 39 has no pattern for are left out. */
export const barsOf = (text: string) => {
  const bars: [number, number][] = [];
  let x = 0;
  for (const ch of `*${text.toUpperCase()}*`) {
    if (!WIDE[ch]) continue;
    [...WIDE[ch]].forEach((k, i) => { const w = k === "w" ? BROAD : 1; if (i % 2 === 0) bars.push([x, w]); x += w; });
    x += 1;
  }
  return { bars, width: x - 1 };
};

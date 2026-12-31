import { expect, test } from "vitest";

// A component made inside another one is a new component on every render, so React rebuilds it: a field loses its place
// after one character, and a switch loses the keyboard. Make it at the top of the file, or call it as a function.
const files = import.meta.glob("./**/*.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const MADE_INSIDE = /\n[ \t]+(?:const|let|function) ([A-Z]\w*)\s*(?::[^=\n]+)?(?:=\s*(?:useMemo|useCallback|React\.\w+|memo|forwardRef|\()|\()/g;

test("no component is made inside another component", () => {
  expect(Object.keys(files).length).toBeGreaterThan(50);
  const found = Object.entries(files).flatMap(([file, code]) =>
    [...code.matchAll(MADE_INSIDE)].map((m) => m[1]).filter((name) => new RegExp(`<${name}[\\s/>]`).test(code)).map((name) => `${file}: ${name}`));
  expect(found).toEqual([]);
});

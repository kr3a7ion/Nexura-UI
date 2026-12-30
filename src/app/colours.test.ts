import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

// PRD B1 and F4: colours are typed in tokens.ts only; screens use the names. The Figma Make kit (components/ui) is not ours.
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? (f.name === "ui" ? [] : files(join(dir, f.name))) : /\.tsx?$/.test(f.name) && !/\.test\./.test(f.name) ? [join(dir, f.name)] : [],
  );

test("no raw colour codes outside tokens.ts", () => {
  const found = files(__dirname)
    .filter((f) => !f.endsWith("tokens.ts"))
    .flatMap((f) => readFileSync(f, "utf8").split("\n").flatMap((line, i) => (/#[0-9a-f]{6}\b|#(?:[0-9a-f]{3})(?=["'`;\s])|rgba?\(/i.test(line) ? [`${f}:${i + 1}`] : [])));
  expect(found).toEqual([]);
});

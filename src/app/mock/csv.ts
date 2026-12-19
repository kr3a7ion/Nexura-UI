// CSV text from rows: a cell with a comma, quote or new line is quoted, and quotes inside it are doubled.
// Text a spreadsheet would run as a formula (a guest named "=HYPERLINK(...)") gets a leading ' so it opens as plain text.
// Numbers are left alone, so a refund of -5000 stays a number.
const FORMULA_START = /^[=+\-@\t\r]/;
export const toCsv = (rows: (string | number | undefined)[][]) =>
  rows.map(r => r.map(v => {
    const raw = v === undefined ? "" : String(v);
    const s = typeof v === "string" && FORMULA_START.test(raw) ? `'${raw}` : raw;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\n");

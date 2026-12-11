// CSV text from rows: a cell with a comma, quote or new line is quoted, and quotes inside it are doubled.
export const toCsv = (rows: (string | number | undefined)[][]) =>
  rows.map(r => r.map(v => { const s = v === undefined ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\n");

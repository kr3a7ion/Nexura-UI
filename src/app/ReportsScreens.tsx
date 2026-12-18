// Reports on the data (PRD E6, plan 2026-12-11-reports). Decision 1: concept A (nights) is the home and Occupancy,
// B is the Daily report, C is Departments. Every figure comes from mock/reports.ts; nothing here is a fixed number.
import { Fragment, useState } from "react";
import type { Role, Screen, Toast } from "./constants";
import { TEXT, display } from "./constants";
import { NEXURA_DEEP, NEXURA_INK } from "./AuthFrame";
import { Segmented, downloadText } from "./ui";
import { LINE, MainButton, PageHead, Panel, PlainButton } from "./suite/kit";
import { departmentsOn, roleReaches } from "./suite/departments";
import {
  REPORT_COLUMNS, dailyReport, dailyReportCsv, departmentCards, departmentsCsv, guestReport, inventoryReport, nights, nightsCsv, pct,
  reportDays, revenueByDay, revenueCsv, staffReport, today, tonight, type ReportRow,
} from "./mock/reports";
import { toCsv } from "./mock/csv";
import { dayKey } from "./mock/roster";

type Props = { add: (t: Omit<Toast, "id">) => void; nav?: (screen: Screen, label: string, param?: string) => void; role?: Role };
const naira = (n: number | null) => (n === null ? "—" : `₦${n.toLocaleString()}`);
const percent = (n: number | null) => (n === null ? "—" : `${n}%`);
const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const long = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const th = "px-3 py-2 text-left text-xs font-semibold", td = "px-3 py-2 text-[13px]";
const MUTED_INK = "#64748B";
// Prints only the report: the frame is hidden while the page prints (see the printing-area rule in styles/index.css).
const printReport = () => { document.body.classList.add("printing-area"); window.print(); document.body.classList.remove("printing-area"); };
const exported = (add: Props["add"], name: string, text: string, what: string, day = today().date) => { downloadText(`${name}-${dayKey(day)}.csv`, text); add({ type: "success", title: `${what} exported` }); };

/** Concept A: rooms sold night by night, closed by the audit, tonight, and on the books. */
function NightsChart({ back, ahead }: { back: number; ahead: number }) {
  const rows = nights(back, ahead), top = Math.max(1, ...rows.map(r => r.toSell));
  const style = (k: string): React.CSSProperties => k === "closed" ? { backgroundColor: NEXURA_DEEP } : k === "tonight" ? { backgroundColor: "#2D5BFF" } : { backgroundColor: "white", boxShadow: "inset 0 0 0 2px #2D5BFF" };
  return (
    <Panel label="Rooms sold by night">
      <div className="flex h-[230px] items-end gap-[3px] border-b" style={{ borderColor: "#E6EAF5" }} role="img" aria-label={`Rooms sold for ${rows.length} nights; tonight ${rows.find(r => r.kind === "tonight")?.sold ?? 0}`}>
        {rows.map(r => (
          <div key={r.date.toISOString()} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${short(r.date)}: ${r.sold} of ${r.toSell} rooms, ${percent(pct(r.sold, r.toSell))}`}>
            {rows.length <= 31 && <span className="text-[10px]" style={{ color: MUTED_INK }}>{percent(pct(r.sold, r.toSell))}</span>}
            <div className="w-full rounded-t-[5px] rounded-b-[2px]" style={{ height: `${Math.round((r.sold / top) * 190)}px`, ...style(r.kind) }} />
          </div>))}
      </div>
      <div className="mt-1.5 flex gap-[3px]">{rows.map((r, i) => (
        <span key={i} className="min-w-0 flex-1 text-center text-[10px]" style={{ color: r.kind === "tonight" ? NEXURA_DEEP : MUTED_INK, fontWeight: r.kind === "tonight" ? 700 : 400 }}>
          {r.kind === "tonight" ? "Tonight" : rows.length <= 31 || r.date.getDate() % 5 === 0 ? r.date.getDate() : ""}</span>))}</div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs" style={{ color: NEXURA_INK }}>
        {[["closed", "Closed by the night audit"], ["tonight", "Tonight, in house now"], ["booked", "On the books"]].map(([k, l]) =>
          <span key={k} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px]" style={style(k)} />{l}</span>)}
      </div>
    </Panel>
  );
}

function TypeTable() {
  const t = tonight();
  return (
    <Panel title="Tonight by room type">
      <table className="w-full border-collapse">
        <thead><tr style={{ color: MUTED_INK }}><th className={th}>Type</th><th className={`${th} text-right`}>Sold</th><th className={`${th} text-right`}>Occupancy</th><th className={`${th} text-right`}>Average rate</th><th className={`${th} text-right`}>Room revenue</th></tr></thead>
        <tbody>{t.byType.map(x => (
          <tr key={x.type} style={{ borderTop: "1px solid #E6EEEC", color: TEXT }}><td className={td}>{x.type}</td><td className={`${td} text-right`}>{x.sold} of {x.rooms}</td>
            <td className={`${td} text-right`}>{percent(x.occupancy)}</td><td className={`${td} text-right`}>{naira(x.rate)}</td><td className={`${td} text-right font-semibold`}>{naira(x.revenue)}</td></tr>))}</tbody>
      </table>
      {!t.byType.length && <p className="text-[13px]" style={{ color: NEXURA_INK }}>No rooms set up yet.</p>}
    </Panel>
  );
}

const Figures = ({ items, cols = 3 }: { items: [string, string][]; cols?: number }) => (
  <dl className="m-0 grid gap-x-5 gap-y-3.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
    {items.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs" style={{ color: MUTED_INK }}>{k}</dt>
      <dd className="m-0 mt-0.5 truncate text-xl font-bold" style={{ fontFamily: display, color: NEXURA_DEEP }}>{v}</dd></div>)}
  </dl>
);

// ─── Home (concept A) ────────────────────────────────────────────────────────────────────────────────────────
export function ReportsHome({ add, nav }: Props) {
  const t = tonight(), d = today(), other = Object.values(d.other).reduce((a, b) => a + b, 0);
  return (
    <div>
      <PageHead title={`Tonight ${t.sold} of ${t.toSell} rooms sold, ${percent(t.occupancy)}`}
        sub={`${t.rooms} rooms, ${t.outOfOrder} out of order. Past nights come from the night audit; coming nights are what is booked now.`}
        actions={<>{nav && <PlainButton className="h-10" onClick={() => nav("rp-daily" as Screen, "Daily report")}>Open the daily report</PlainButton>}
          <MainButton onClick={() => exported(add, "nights", nightsCsv(), "Nights")}>Export to CSV</MainButton></>} />
      <div className="space-y-4">
        <NightsChart back={14} ahead={14} />
        <div className="grid gap-4 lg:grid-cols-2">
          <TypeTable />
          <Panel title="Today so far">
            <Figures items={[["Room revenue tonight", naira(d.roomRevenue)], ["Other revenue", naira(other)], ["Payments taken", naira(d.payments)],
              ["Average rate", naira(t.rate)], ["Revenue per room", naira(t.revPerRoom)], ["Rooms out of order", String(t.outOfOrder)]]} />
          </Panel>
        </div>
      </div>
    </div>
  );
}

// ─── Occupancy (concept A, longer) ───────────────────────────────────────────────────────────────────────────
const RANGES = ["Last 14 nights", "Last 30 nights", "Last 60 nights"] as const;
export function OccupancyReports({ add }: Props) {
  const [range, setRange] = useState<(typeof RANGES)[number]>("Last 14 nights");
  const back = Number(range.split(" ")[1]), rows = nights(back, 14);
  return (
    <div>
      <PageHead title="Occupancy" sub="Rooms sold against rooms that can be sold. Out-of-order rooms are left out."
        actions={<><Segmented label="How far back" options={RANGES} value={range} onChange={setRange} />
          <MainButton onClick={() => exported(add, "occupancy", toCsv([["Night", "Kind", "Rooms sold", "Rooms that can be sold", "Occupancy %"], ...rows.map(r => [dayKey(r.date), r.kind, r.sold, r.toSell, pct(r.sold, r.toSell) ?? ""])]), "Occupancy")}>Export to CSV</MainButton></>} />
      <div className="space-y-4">
        <NightsChart back={back} ahead={14} />
        <TypeTable />
        <div>
          <Panel title="Night by night">
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 bg-white"><tr style={{ color: MUTED_INK }}><th className={th}>Night</th><th className={th}>From</th><th className={`${th} text-right`}>Sold</th><th className={`${th} text-right`}>Can be sold</th><th className={`${th} text-right`}>Occupancy</th></tr></thead>
                <tbody>{rows.map(r => (
                  <tr key={r.date.toISOString()} style={{ borderTop: "1px solid #E6EEEC", color: TEXT, fontWeight: r.kind === "tonight" ? 700 : 400 }}>
                    <td className={td}>{r.kind === "tonight" ? `Tonight, ${short(r.date)}` : short(r.date)}</td><td className={td} style={{ color: NEXURA_INK }}>{r.kind === "closed" ? "Night audit" : r.kind === "tonight" ? "In house now" : "Bookings"}</td>
                    <td className={`${td} text-right`}>{r.sold}</td><td className={`${td} text-right`}>{r.toSell}</td><td className={`${td} text-right`}>{percent(pct(r.sold, r.toSell))}</td></tr>))}</tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}

// ─── Daily report (concept B) ────────────────────────────────────────────────────────────────────────────────
const cell = (r: ReportRow, v: number | null) => (v === null ? "—" : r.percent ? `${v}%` : r.money ? naira(v) : v.toLocaleString());
export function DailyReport({ add }: Props) {
  const days = reportDays(), [pick, setPick] = useState(dayKey(days[0]));
  const day = days.find(d => dayKey(d) === pick) ?? days[0], r = dailyReport(day);
  return (
    <div>
      <PageHead title={`${long(day)}, ${r.live ? "open" : "closed"}`} sub={r.live ? "Today runs live until the night audit closes it, and month to date includes it. The other columns are closed days." : "A closed day, as the night audit saved it."}
        actions={<>
          <label htmlFor="rp-day" className="text-[13px]" style={{ color: NEXURA_INK }}>Day</label>
          <select id="rp-day" value={pick} onChange={e => setPick(e.target.value)} className="h-10 rounded-[10px] border bg-white px-3 text-sm" style={{ borderColor: "#D5DBEC", color: TEXT }}>
            {days.slice(0, 62).map((d, i) => <option key={dayKey(d)} value={dayKey(d)}>{i === 0 ? `Today, ${short(d)}` : short(d)}</option>)}</select>
          <PlainButton className="h-10" onClick={printReport}>Print</PlainButton>
          <MainButton onClick={() => exported(add, "daily-report", dailyReportCsv(day), "Daily report", day)}>Export to CSV</MainButton></>} />
      <section aria-label="The daily report" data-print-area className="overflow-x-auto rounded-2xl border bg-white" style={{ borderColor: LINE }}>
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead><tr className="text-xs" style={{ backgroundColor: "#EEF4F3", color: "#334155" }}>
            <th className="px-5 py-3 text-left font-semibold">Figure</th>
            {REPORT_COLUMNS.map((c, i) => <th key={c} className="px-4 py-3 text-right font-semibold" style={i === 0 ? { color: NEXURA_DEEP } : undefined}>{i === 0 ? (r.live ? "Today" : short(day)) : c}</th>)}</tr></thead>
          <tbody>{r.rows.map((row, i) => <Fragment key={row.figure}>
            {(i === 0 || r.rows[i - 1].group !== row.group) && <tr style={{ borderTop: `1px solid ${LINE}`, backgroundColor: "#FBFCFC" }}><td colSpan={6} className="px-5 pb-1.5 pt-3 text-[13px] font-bold" style={{ fontFamily: display, color: NEXURA_DEEP }}>{row.group}</td></tr>}
            <tr style={{ borderTop: "1px solid #F1F4FA", fontWeight: ["Occupancy", "Total revenue"].includes(row.figure) ? 600 : 400 }}>
              <td className="px-5 py-2" style={{ color: "#334155" }}>{row.figure}</td>
              {row.cells.map((v, j) => <td key={j} className="px-4 py-2 text-right" style={j === 0 ? { color: NEXURA_DEEP, fontWeight: 600, backgroundColor: "#F7FBFA" } : j === 4 ? { color: NEXURA_INK } : undefined}>{cell(row, v)}</td>)}
            </tr></Fragment>)}</tbody>
        </table>
      </section>
      <p className="mt-3 text-xs" style={{ color: MUTED_INK }}>Occupancy counts rooms sold against rooms that can be sold (out-of-order rooms left out). Revenue is before VAT. Room revenue is each stay's nightly rate. Average rate is room revenue over rooms sold; revenue per room is room revenue over rooms that can be sold.</p>
    </div>
  );
}

// ─── Revenue ─────────────────────────────────────────────────────────────────────────────────────────────────
const SPANS = ["7 days", "14 days", "30 days"] as const;
export function RevenueReports({ add }: Props) {
  const [span, setSpan] = useState<(typeof SPANS)[number]>("14 days");
  const n = Number(span.split(" ")[0]), r = revenueByDay(n), rows = r.rows.slice().reverse(), top = Math.max(1, ...r.rows.map(x => x.total));
  const sumOf = (f: (x: (typeof r.rows)[number]) => number) => r.rows.reduce((a, x) => a + f(x), 0);
  return (
    <div>
      <PageHead title={`${naira(sumOf(x => x.total))} in the last ${r.rows.length} ${r.rows.length === 1 ? "day" : "days"}`} sub="Room revenue at each stay's nightly rate, plus what each outlet took. Before VAT. Today is live."
        actions={<><Segmented label="How many days" options={SPANS} value={span} onChange={setSpan} />
          <MainButton onClick={() => exported(add, "revenue", revenueCsv(n), "Revenue")}>Export to CSV</MainButton></>} />
      <Panel label="Revenue by day">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead><tr style={{ color: MUTED_INK }}><th className={th}>Day</th><th className={`${th} text-right`}>Rooms</th>{r.cats.map(c => <th key={c} className={`${th} text-right`}>{c}</th>)}<th className={`${th} text-right`}>Total</th><th className={th}><span className="sr-only">Share of the best day</span></th></tr></thead>
            <tbody>{rows.map((x, i) => (
              <tr key={x.date.toISOString()} style={{ borderTop: "1px solid #E6EEEC", color: TEXT }}>
                <td className={td} style={{ fontWeight: i === 0 ? 700 : 400 }}>{i === 0 ? `Today, ${short(x.date)}` : short(x.date)}</td><td className={`${td} text-right`}>{naira(x.room)}</td>
                {x.other.map((v, j) => <td key={j} className={`${td} text-right`}>{naira(v)}</td>)}<td className={`${td} text-right font-semibold`}>{naira(x.total)}</td>
                <td className={`${td} w-[140px]`}><div className="h-2 rounded-full" style={{ width: `${Math.round((x.total / top) * 100)}%`, backgroundColor: i === 0 ? "#2D5BFF" : NEXURA_DEEP }} /></td></tr>))}
              <tr style={{ borderTop: `2px solid ${LINE}`, color: TEXT, fontWeight: 700 }}><td className={td}>Total</td><td className={`${td} text-right`}>{naira(sumOf(x => x.room))}</td>
                {r.cats.map((c, j) => <td key={c} className={`${td} text-right`}>{naira(sumOf(x => x.other[j]))}</td>)}<td className={`${td} text-right`}>{naira(sumOf(x => x.total))}</td><td /></tr>
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

// ─── Departments (concept C) ─────────────────────────────────────────────────────────────────────────────────
export function DepartmentReports({ add, nav, role = "MGT" }: Props) {
  const on = departmentsOn().map(d => d.id), cards = departmentCards(on);
  return (
    <div>
      <PageHead title="How each department is doing today" sub="Each card reads that department's own records. Red is something to look at now."
        actions={<MainButton onClick={() => exported(add, "departments", departmentsCsv(on), "Departments")}>Export to CSV</MainButton>} />
      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">{cards.map(c => (
        <article key={c.id} className="flex flex-col gap-2.5 rounded-2xl border bg-white px-[18px] py-4" style={{ borderColor: LINE }}>
          <div className="flex items-baseline justify-between gap-3"><h2 className="m-0 text-[17px] font-bold" style={{ fontFamily: display, color: TEXT }}>{c.name}</h2>
            {nav && roleReaches(role, c.screen) && <button className="text-[13px] font-semibold" style={{ color: NEXURA_DEEP }} onClick={() => nav(c.screen as Screen, c.name)}>Open {c.name}</button>}</div>
          <dl className="m-0 grid grid-cols-3 gap-2">{c.figures.map(f => <div key={f.label} className="min-w-0">
            <dd className="m-0 truncate text-[22px] font-bold" style={{ fontFamily: display, color: NEXURA_DEEP }}>{f.value}</dd><dt className="text-xs" style={{ color: NEXURA_INK }}>{f.label}</dt></div>)}</dl>
          <p className="m-0 border-t pt-2.5 text-[13px]" style={{ borderColor: "#E6EEEC", color: c.warn ? "#9B1C1C" : NEXURA_INK }}>{c.note}</p>
        </article>))}</div>
    </div>
  );
}

// ─── Guests, stock, staff (decision 3: built from the records there are) ─────────────────────────────────────
export function GuestAnalytics({ add }: Props) {
  const g = guestReport();
  return (
    <div>
      <PageHead title={`${g.inHouse} guests in house, ${g.returning} of them returning`} sub="From stays and bookings. Nationality is not recorded, so it isn't reported."
        actions={<MainButton onClick={() => exported(add, "guests", toCsv([["Source", "Bookings ahead"], ...g.sources.map(s => [s.source, s.bookings])]), "Guests")}>Export to CSV</MainButton>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="In house"><Figures items={[["Returning guests", String(g.returning)], ["VIP", String(g.vip)], ["Average stay", g.averageNights === null ? "—" : `${g.averageNights} nights`],
          ["Arrivals still to come", String(g.arrivals)], ["Due out today", String(g.leaving)], ["Open complaints", String(g.complaints)]]} /></Panel>
        <Panel title={`${g.bookingsAhead} bookings ahead, by where they came from`}>
          <table className="w-full border-collapse"><tbody>{g.sources.map(s => (
            <tr key={s.source} style={{ borderTop: "1px solid #E6EEEC", color: TEXT }}><td className={td}>{s.source}</td><td className={`${td} text-right font-semibold`}>{s.bookings}</td>
              <td className={`${td} w-1/2`}><div className="h-2 rounded-full" style={{ width: `${pct(s.bookings, g.bookingsAhead) ?? 0}%`, backgroundColor: NEXURA_DEEP }} /></td></tr>))}</tbody></table>
          {!g.sources.length && <p className="text-[13px]" style={{ color: NEXURA_INK }}>No bookings ahead.</p>}
        </Panel>
        <Panel title="Guests who come back most" className="lg:col-span-2">
          <table className="w-full border-collapse"><thead><tr style={{ color: MUTED_INK }}><th className={th}>Guest</th><th className={th}>Room</th><th className={`${th} text-right`}>Stays with us</th></tr></thead>
            <tbody>{g.mostVisits.map(x => <tr key={x.guest} style={{ borderTop: "1px solid #E6EEEC", color: TEXT }}><td className={td}>{x.guest}{x.vip ? ", VIP" : ""}</td><td className={td}>{x.room}</td><td className={`${td} text-right`}>{x.visits}</td></tr>)}</tbody></table>
        </Panel>
      </div>
    </div>
  );
}

export function InventoryReports({ add }: Props) {
  const r = inventoryReport(), value = r.stores.reduce((n, s) => n + s.value, 0);
  return (
    <div>
      <PageHead title={`${naira(Math.round(value))} of stock across ${r.stores.length} stores`} sub="From the store ledger: what each store holds at average cost, what is low, and what is used most."
        actions={<MainButton onClick={() => exported(add, "stock", toCsv([["Store", "Department", "Items", "Below reorder", "Value"], ...r.stores.map(s => [s.store, s.dept, s.items, s.low, Math.round(s.value)])]), "Stock")}>Export to CSV</MainButton>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="By store" className="lg:col-span-2">
          <table className="w-full border-collapse"><thead><tr style={{ color: MUTED_INK }}><th className={th}>Store</th><th className={th}>Department</th><th className={`${th} text-right`}>Items</th><th className={`${th} text-right`}>Below reorder</th><th className={`${th} text-right`}>Value</th></tr></thead>
            <tbody>{r.stores.map(s => <tr key={s.store} style={{ borderTop: "1px solid #E6EEEC", color: TEXT }}><td className={td}>{s.store}</td><td className={td}>{s.dept}</td><td className={`${td} text-right`}>{s.items}</td>
              <td className={`${td} text-right`} style={{ color: s.low ? "#9B1C1C" : undefined }}>{s.low}</td><td className={`${td} text-right font-semibold`}>{naira(Math.round(s.value))}</td></tr>)}</tbody></table>
        </Panel>
        <Panel title="At or below reorder">
          {r.low.length ? <table className="w-full border-collapse"><tbody>{r.low.map(l => <tr key={l.store + l.item} style={{ borderTop: "1px solid #E6EEEC", color: TEXT }}><td className={td}>{l.item}<div className="text-xs" style={{ color: NEXURA_INK }}>{l.store}</div></td><td className={`${td} text-right`}>{l.left} left, reorder at {l.min} {l.unit}</td></tr>)}</tbody></table>
            : <p className="text-[13px]" style={{ color: NEXURA_INK }}>Nothing is low.</p>}
        </Panel>
        <Panel title="Used most">
          {r.mostIssued.length ? <table className="w-full border-collapse"><tbody>{r.mostIssued.map(m => <tr key={m.item} style={{ borderTop: "1px solid #E6EEEC", color: TEXT }}><td className={td}>{m.item}</td><td className={`${td} text-right`}>{m.qty} {m.unit} issued</td></tr>)}</tbody></table>
            : <p className="text-[13px]" style={{ color: NEXURA_INK }}>Nothing issued yet.</p>}
        </Panel>
      </div>
    </div>
  );
}

export function StaffReports({ add, role = "MGT" }: Props) {
  // Names and clock-in times are HR's: only someone who can open HR sees them; others get the counts.
  const people = roleReaches(role, "dept-hr");
  const r = staffReport(), all = r.depts.reduce((a, d) => ({ expected: a.expected + d.expected, in: a.in + d.in }), { expected: 0, in: 0 });
  const time = (d?: Date) => (d ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "—");
  return (
    <div>
      <PageHead title={`${all.in} of ${all.expected} staff in today`} sub="From HR's attendance for the business day. People off today aren't counted."
        actions={<MainButton onClick={() => exported(add, "attendance", people
          ? toCsv([["Name", "Department", "State", "In at"], ...r.people.map(p => [p.name, p.dept, p.state, time(p.inAt)])])
          : toCsv([["Department", "Expected", "In", "Late", "Absent", "On leave", "Not in yet"], ...r.depts.map(d => [d.dept, d.expected, d.in, d.late, d.absent, d.onLeave, d.notInYet])]), "Attendance")}>Export to CSV</MainButton>} />
      <div className={`grid gap-4 ${people ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}>
        <Panel title="By department">
          <table className="w-full border-collapse"><thead><tr style={{ color: MUTED_INK }}><th className={th}>Department</th><th className={`${th} text-right`}>In</th><th className={`${th} text-right`}>Late</th><th className={`${th} text-right`}>Absent</th><th className={`${th} text-right`}>On leave</th><th className={`${th} text-right`}>Not in yet</th></tr></thead>
            <tbody>{r.depts.map(d => <tr key={d.dept} style={{ borderTop: "1px solid #E6EEEC", color: TEXT }}><td className={td}>{d.dept}</td><td className={`${td} text-right font-semibold`}>{d.in} of {d.expected}</td>
              <td className={`${td} text-right`}>{d.late}</td><td className={`${td} text-right`} style={{ color: d.absent ? "#9B1C1C" : undefined }}>{d.absent}</td><td className={`${td} text-right`}>{d.onLeave}</td><td className={`${td} text-right`}>{d.notInYet}</td></tr>)}</tbody></table>
        </Panel>
        {people && <Panel title="Everyone due today">
          <div className="max-h-[460px] overflow-auto"><table className="w-full border-collapse"><tbody>{r.people.map(p => (
            <tr key={p.name} style={{ borderTop: "1px solid #E6EEEC", color: TEXT }}><td className={td}>{p.name}<div className="text-xs" style={{ color: NEXURA_INK }}>{p.dept}</div></td>
              <td className={`${td} text-right`} style={{ color: p.state === "Absent" ? "#9B1C1C" : undefined }}>{p.state}{p.inAt ? `, ${time(p.inAt)}` : ""}</td></tr>))}</tbody></table></div>
        </Panel>}
      </div>
    </div>
  );
}

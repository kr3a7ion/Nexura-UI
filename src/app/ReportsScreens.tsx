// Reports on the data (PRD E6, plan 2026-12-11-reports). Decision 1: concept A (nights) is the home and Occupancy,
// B is the Daily report, C is Departments. Every figure comes from mock/reports.ts; nothing here is a fixed number.
import { Fragment, useState } from "react";
import type { Role, Screen, Toast } from "./constants";
import { display } from "./constants";
import { BRAND_COLOR, INK, STATUS, SURFACE, type Status } from "./tokens";
import { DataTable } from "./suite/layouts";
import { NUM, StatusPill } from "./suite/glass";
import { Segmented, downloadText } from "./ui";
import { Figure, LINE, MainButton, PageHead, Panel, PlainButton } from "./suite/kit";
import { departmentsOn, roleReaches } from "./suite/departments";
import {
  REPORT_COLUMNS, dailyReport, dailyReportCsv, departmentCards, departmentsCsv, guestReport, inventoryReport, nights, nightsCsv, pct,
  reportDays, revenueByDay, revenueCsv, staffReport, today, tonight, type ReportRow,
} from "./mock/reports";
import { toCsv } from "./mock/csv";
import { dayKey } from "./mock/roster";

type Props = { add: (t: Omit<Toast, "id">) => void; nav?: (screen: Screen, label: string, param?: string) => void; role?: Role };
// "Not yet" in place of a dash: a figure with nothing to count yet (no rooms sold, no closed day) says so in words.
const NONE = "Not yet";
const naira = (n: number | null) => (n === null ? NONE : `₦${n.toLocaleString()}`);
const percent = (n: number | null) => (n === null ? NONE : `${n}%`);
const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const long = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const th = "px-3 py-2 text-left text-xs font-semibold", td = "px-3 py-2 text-[13px]";
// Prints only the report: the frame is hidden while the page prints (see the printing-area rule in styles/index.css).
const printReport = () => { document.body.classList.add("printing-area"); window.print(); document.body.classList.remove("printing-area"); };
const exported = (add: Props["add"], name: string, text: string, what: string, day = today().date) => { downloadText(`${name}-${dayKey(day)}.csv`, text); add({ type: "success", title: `${what} exported` }); };

/** Concept A: rooms sold night by night, closed by the audit, tonight, and on the books. */
function NightsChart({ back, ahead }: { back: number; ahead: number }) {
  const rows = nights(back, ahead), top = Math.max(1, ...rows.map(r => r.toSell));
  const style = (k: string): React.CSSProperties => k === "closed" ? { backgroundColor: INK.primary } : k === "tonight" ? { backgroundColor: BRAND_COLOR.solid } : { backgroundColor: "white", boxShadow: `inset 0 0 0 2px ${BRAND_COLOR.solid}` };
  return (
    <Panel label="Rooms sold by night">
      <div className="flex h-[230px] items-end gap-[3px] border-b" style={{ borderColor: SURFACE.line }} role="img" aria-label={`Rooms sold for ${rows.length} nights; tonight ${rows.find(r => r.kind === "tonight")?.sold ?? 0}`}>
        {rows.map(r => (
          <div key={r.date.toISOString()} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${short(r.date)}: ${r.sold} of ${r.toSell} rooms, ${percent(pct(r.sold, r.toSell))}`}>
            {rows.length <= 31 && <span className="text-[10px]" style={{ color: INK.caption }}>{percent(pct(r.sold, r.toSell))}</span>}
            <div className="w-full rounded-t-[5px] rounded-b-[2px]" style={{ height: `${Math.round((r.sold / top) * 190)}px`, ...style(r.kind) }} />
          </div>))}
      </div>
      <div className="mt-1.5 flex gap-[3px]">{rows.map((r, i) => (
        <span key={i} className="min-w-0 flex-1 text-center text-[10px]" style={{ color: r.kind === "tonight" ? INK.primary : INK.caption, fontWeight: r.kind === "tonight" ? 700 : 400 }}>
          {r.kind === "tonight" ? "Tonight" : rows.length <= 31 || r.date.getDate() % 5 === 0 ? r.date.getDate() : ""}</span>))}</div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs" style={{ color: INK.secondary }}>
        {[["closed", "Closed by the night audit"], ["tonight", "Tonight, in house now"], ["booked", "On the books"]].map(([k, l]) =>
          <span key={k} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px]" style={style(k)} />{l}</span>)}
      </div>
    </Panel>
  );
}

function TypeTable() {
  const t = tonight();
  return (
    <section aria-label="Tonight by room type">
      <h2 className="mb-2 mt-0 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>Tonight by room type</h2>
      <DataTable rows={t.byType} rowKey={x => x.type} rowLabel={x => `${x.type}, ${x.sold} of ${x.rooms} sold`}
        empty={{ title: "No rooms set up yet", body: "Room types are added in Properties & Settings." }}
        columns={[
          { label: "Type", cell: x => <b style={{ color: INK.primary }}>{x.type}</b> },
          { label: "Sold", cell: x => <span style={NUM}>{x.sold} of {x.rooms}</span>, align: "right" },
          { label: "Occupancy", cell: x => <span style={NUM}>{percent(x.occupancy)}</span>, align: "right", phoneHide: true },
          { label: "Average rate", cell: x => <span style={NUM}>{naira(x.rate)}</span>, align: "right", phoneHide: true },
          { label: "Room revenue", cell: x => <b style={NUM}>{naira(x.revenue)}</b>, align: "right" },
        ]} />
    </section>
  );
}

/** A row of the shared figure cards. Each item: label, value, a short note and its tone. */
type Fig = [label: string, value: string, note?: string, tone?: Status];
const Figures = ({ items }: { items: Fig[] }) => (
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
    {items.map(([k, v, note, tone]) => <Figure key={k} label={k} value={v} note={note ?? ""} tone={tone ?? "group"} />)}
  </div>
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
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <TypeTable />
          <section aria-label="Today so far">
            <h2 className="mb-2 mt-0 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>Today so far</h2>
            <Figures items={[["Room revenue tonight", naira(d.roomRevenue), "At nightly rates", "ready"], ["Other revenue", naira(other), "Outlets", "ready"],
              ["Payments taken", naira(d.payments), "Money in today", "checkedIn"], ["Average rate", naira(t.rate), "Per room sold"],
              ["Revenue per room", naira(t.revPerRoom), "Per room to sell"], ["Rooms out of order", String(t.outOfOrder), "Not counted", t.outOfOrder ? "dirty" : "ready"]]} />
          </section>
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
        <section aria-label="Night by night">
          <h2 className="mb-2 mt-0 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>Night by night</h2>
          <DataTable rows={rows.slice().reverse()} rowKey={r => r.date.toISOString()} rowLabel={r => `${short(r.date)}, ${r.sold} of ${r.toSell} sold`}
            empty={{ title: "No nights yet", body: "Nights appear once rooms are set up." }}
            columns={[
              { label: "Night", cell: r => <b style={{ color: INK.primary, fontWeight: r.kind === "tonight" ? 700 : 500 }}>{r.kind === "tonight" ? `Tonight, ${short(r.date)}` : short(r.date)}</b> },
              { label: "From", cell: r => <StatusPill status={r.kind === "closed" ? "group" : r.kind === "tonight" ? "checkedIn" : "inspect"} label={r.kind === "closed" ? "Night audit" : r.kind === "tonight" ? "In house now" : "Bookings"} />, phoneHide: true },
              { label: "Sold", cell: r => <span style={NUM}>{r.sold} of {r.toSell}</span>, align: "right" },
              { label: "Occupancy", cell: r => <b style={NUM}>{percent(pct(r.sold, r.toSell))}</b>, align: "right" },
            ]} />
        </section>
      </div>
    </div>
  );
}

// ─── Daily report (concept B) ────────────────────────────────────────────────────────────────────────────────
const cell = (r: ReportRow, v: number | null) => (v === null ? NONE : r.percent ? `${v}%` : r.money ? naira(v) : v.toLocaleString());
export function DailyReport({ add }: Props) {
  const days = reportDays(), [pick, setPick] = useState(dayKey(days[0]));
  const day = days.find(d => dayKey(d) === pick) ?? days[0], r = dailyReport(day);
  return (
    <div>
      <PageHead title={`${long(day)}, ${r.live ? "open" : "closed"}`} sub={r.live ? "Today runs live until the night audit closes it, and month to date includes it. The other columns are closed days." : "A closed day, as the night audit saved it."}
        actions={<>
          <label htmlFor="rp-day" className="text-[13px]" style={{ color: INK.secondary }}>Day</label>
          <select id="rp-day" value={pick} onChange={e => setPick(e.target.value)} className="h-10 rounded-[10px] border bg-white px-3 text-sm" style={{ borderColor: SURFACE.lineStrong, color: INK.primary }}>
            {days.slice(0, 62).map((d, i) => <option key={dayKey(d)} value={dayKey(d)}>{i === 0 ? `Today, ${short(d)}` : short(d)}</option>)}</select>
          <PlainButton className="h-10" onClick={printReport}>Print</PlainButton>
          <MainButton onClick={() => exported(add, "daily-report", dailyReportCsv(day), "Daily report", day)}>Export to CSV</MainButton></>} />
      <section aria-label="The daily report" data-print-area className="overflow-x-auto rounded-2xl border bg-white" style={{ borderColor: LINE }}>
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead><tr className="text-xs" style={{ backgroundColor: SURFACE.subtle, color: INK.secondary }}>
            <th className="px-5 py-3 text-left font-semibold">Figure</th>
            {REPORT_COLUMNS.map((c, i) => <th key={c} className="px-4 py-3 text-right font-semibold" style={i === 0 ? { color: INK.primary } : undefined}>{i === 0 ? (r.live ? "Today" : short(day)) : c}</th>)}</tr></thead>
          <tbody>{r.rows.map((row, i) => <Fragment key={row.figure}>
            {(i === 0 || r.rows[i - 1].group !== row.group) && <tr style={{ borderTop: `1px solid ${LINE}`, backgroundColor: SURFACE.subtle }}><td colSpan={6} className="px-5 pb-1.5 pt-3 text-[13px] font-bold" style={{ fontFamily: display, color: INK.primary }}>{row.group}</td></tr>}
            <tr style={{ borderTop: `1px solid ${SURFACE.line}`, fontWeight: ["Occupancy", "Total revenue"].includes(row.figure) ? 600 : 400 }}>
              <td className="px-5 py-2" style={{ color: INK.secondary }}>{row.figure}</td>
              {row.cells.map((v, j) => <td key={j} className="px-4 py-2 text-right" style={j === 0 ? { color: INK.primary, fontWeight: 600, backgroundColor: STATUS.checkedIn.pill } : j === 4 ? { color: INK.secondary } : undefined}>{cell(row, v)}</td>)}
            </tr></Fragment>)}</tbody>
        </table>
      </section>
      <p className="mt-3 text-xs" style={{ color: INK.caption }}>Occupancy counts rooms sold against rooms that can be sold (out-of-order rooms left out). Revenue is before VAT. Room revenue is each stay's nightly rate. Average rate is room revenue over rooms sold; revenue per room is room revenue over rooms that can be sold.</p>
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
            <thead><tr style={{ color: INK.caption }}><th className={th}>Day</th><th className={`${th} text-right`}>Rooms</th>{r.cats.map(c => <th key={c} className={`${th} text-right`}>{c}</th>)}<th className={`${th} text-right`}>Total</th><th className={th}><span className="sr-only">Share of the best day</span></th></tr></thead>
            <tbody>{rows.map((x, i) => (
              <tr key={x.date.toISOString()} style={{ borderTop: `1px solid ${SURFACE.line}`, color: INK.primary }}>
                <td className={td} style={{ fontWeight: i === 0 ? 700 : 400 }}>{i === 0 ? `Today, ${short(x.date)}` : short(x.date)}</td><td className={`${td} text-right`}>{naira(x.room)}</td>
                {x.other.map((v, j) => <td key={j} className={`${td} text-right`}>{naira(v)}</td>)}<td className={`${td} text-right font-semibold`}>{naira(x.total)}</td>
                <td className={`${td} w-[140px]`}><div className="h-2 rounded-full" style={{ width: `${Math.round((x.total / top) * 100)}%`, backgroundColor: i === 0 ? BRAND_COLOR.solid : INK.primary }} /></td></tr>))}
              <tr style={{ borderTop: `2px solid ${LINE}`, color: INK.primary, fontWeight: 700 }}><td className={td}>Total</td><td className={`${td} text-right`}>{naira(sumOf(x => x.room))}</td>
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
          <div className="flex items-baseline justify-between gap-3"><h2 className="m-0 text-[17px] font-bold" style={{ fontFamily: display, color: INK.primary }}>{c.name}</h2>
            {nav && roleReaches(role, c.screen) && <button className="text-[13px] font-semibold" style={{ color: INK.primary }} onClick={() => nav(c.screen as Screen, c.name)}>Open {c.name}</button>}</div>
          <dl className="m-0 grid grid-cols-3 gap-2">{c.figures.map(f => <div key={f.label} className="min-w-0">
            <dd className="m-0 truncate text-[22px] font-bold" style={{ fontFamily: display, color: INK.primary }}>{f.value}</dd><dt className="text-xs" style={{ color: INK.secondary }}>{f.label}</dt></div>)}</dl>
          <p className="m-0 border-t pt-2.5 text-[13px]" style={{ borderColor: SURFACE.line, color: c.warn ? STATUS.vip.ink : INK.secondary }}>{c.note}</p>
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
      <div className="space-y-4">
        <Figures items={[["Returning guests", String(g.returning), "Stayed with us before", "ready"], ["VIP", String(g.vip), "In house now", "vip"],
          ["Average stay", g.averageNights === null ? NONE : `${g.averageNights} nights`, "Of stays in house"], ["Arrivals still to come", String(g.arrivals), "Today", "checkedIn"],
          ["Due out today", String(g.leaving), "Check-outs", "inspect"], ["Open complaints", String(g.complaints), "Not yet resolved", g.complaints ? "dirty" : "ready"]]} />
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <section aria-label="Bookings ahead by source">
            <h2 className="mb-2 mt-0 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>{g.bookingsAhead} bookings ahead, by where they came from</h2>
            <DataTable rows={g.sources} rowKey={x => x.source} rowLabel={x => `${x.source}, ${x.bookings} bookings`}
              empty={{ title: "No bookings ahead", body: "Future bookings show here by source." }}
              columns={[
                { label: "Source", cell: x => <b style={{ color: INK.primary }}>{x.source}</b> },
                { label: "Bookings", cell: x => <span style={NUM}>{x.bookings}</span>, align: "right" },
                { label: "Share", cell: x => <span className="block h-2 w-full min-w-[80px] rounded-full" style={{ backgroundColor: SURFACE.subtle }}><span className="block h-2 rounded-full" style={{ width: `${pct(x.bookings, g.bookingsAhead) ?? 0}%`, background: BRAND_COLOR.gradient }} /></span>, phoneHide: true },
              ]} />
          </section>
          <section aria-label="Guests who come back most">
            <h2 className="mb-2 mt-0 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>Guests who come back most</h2>
            <DataTable rows={g.mostVisits} rowKey={x => x.guest} rowLabel={x => `${x.guest}, ${x.visits} stays`}
              empty={{ title: "No returning guests yet", body: "Guests who stay more than once show here." }}
              columns={[
                { label: "Guest", cell: x => <span className="flex flex-wrap items-center gap-1.5"><b style={{ color: INK.primary }}>{x.guest}</b>{x.vip && <StatusPill status="vip" label="VIP" />}</span> },
                { label: "Room", cell: x => x.room, phoneHide: true },
                { label: "Stays with us", cell: x => <b style={NUM}>{x.visits}</b>, align: "right" },
              ]} />
          </section>
        </div>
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
      <div className="space-y-4">
        <section aria-label="By store">
          <h2 className="mb-2 mt-0 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>By store</h2>
          <DataTable rows={r.stores} rowKey={x => x.store} rowLabel={x => `${x.store}, ${naira(Math.round(x.value))}`}
            empty={{ title: "No stores yet", body: "Stores are set up in Store House." }}
            columns={[
              { label: "Store", cell: x => <span className="min-w-0"><b style={{ color: INK.primary }}>{x.store}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{x.dept}</span></span> },
              { label: "Items", cell: x => <span style={NUM}>{x.items}</span>, align: "right", phoneHide: true },
              { label: "Below reorder", cell: x => x.low ? <StatusPill status="dirty" label={`${x.low} low`} /> : <StatusPill status="ready" label="None low" /> },
              { label: "Value", cell: x => <b style={NUM}>{naira(Math.round(x.value))}</b>, align: "right" },
            ]} />
        </section>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <section aria-label="At or below reorder">
            <h2 className="mb-2 mt-0 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>At or below reorder</h2>
            <DataTable rows={r.low} rowKey={l => l.store + l.item} rowLabel={l => `${l.item}, ${l.left} left`}
              empty={{ title: "Nothing is low", body: "Items at or below their reorder level show here." }}
              columns={[
                { label: "Item", cell: l => <span className="min-w-0"><b style={{ color: INK.primary }}>{l.item}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{l.store}</span></span> },
                { label: "Left", cell: l => <span style={{ ...NUM, color: STATUS.dirty.ink }}>{l.left} left, reorder at {l.min} {l.unit}</span>, align: "right" },
              ]} />
          </section>
          <section aria-label="Used most">
            <h2 className="mb-2 mt-0 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>Used most</h2>
            <DataTable rows={r.mostIssued} rowKey={m => m.item} rowLabel={m => `${m.item}, ${m.qty} ${m.unit} issued`}
              empty={{ title: "Nothing issued yet", body: "Items handed out from the stores show here." }}
              columns={[
                { label: "Item", cell: m => <b style={{ color: INK.primary }}>{m.item}</b> },
                { label: "Issued", cell: m => <span style={NUM}>{m.qty} {m.unit}</span>, align: "right" },
              ]} />
          </section>
        </div>
      </div>
    </div>
  );
}

export function StaffReports({ add, role = "MGT" }: Props) {
  // Names and clock-in times are HR's: only someone who can open HR sees them; others get the counts.
  const people = roleReaches(role, "dept-hr");
  const r = staffReport(), all = r.depts.reduce((a, d) => ({ expected: a.expected + d.expected, in: a.in + d.in }), { expected: 0, in: 0 });
  const time = (d?: Date) => (d ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "");
  return (
    <div>
      <PageHead title={`${all.in} of ${all.expected} staff in today`} sub="From HR's attendance for the business day. People off today aren't counted."
        actions={<MainButton onClick={() => exported(add, "attendance", people
          ? toCsv([["Name", "Department", "State", "In at"], ...r.people.map(p => [p.name, p.dept, p.state, time(p.inAt)])])
          : toCsv([["Department", "Expected", "In", "Late", "Absent", "On leave", "Not in yet"], ...r.depts.map(d => [d.dept, d.expected, d.in, d.late, d.absent, d.onLeave, d.notInYet])]), "Attendance")}>Export to CSV</MainButton>} />
      <div className={`grid items-start gap-4 ${people ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}>
        <section aria-label="By department">
          <h2 className="mb-2 mt-0 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>By department</h2>
          <DataTable rows={r.depts} rowKey={d => d.dept} rowLabel={d => `${d.dept}, ${d.in} of ${d.expected} in`}
            empty={{ title: "Nobody is due today", body: "HR's roster sets who is due each day." }}
            columns={[
              { label: "Department", cell: d => <b style={{ color: INK.primary }}>{d.dept}</b> },
              { label: "In", cell: d => <b style={NUM}>{d.in} of {d.expected}</b>, align: "right" },
              { label: "Late", cell: d => <span style={NUM}>{d.late}</span>, align: "right", phoneHide: true },
              { label: "Absent", cell: d => <span style={{ ...NUM, color: d.absent ? STATUS.vip.ink : undefined }}>{d.absent}</span>, align: "right" },
              { label: "On leave", cell: d => <span style={NUM}>{d.onLeave}</span>, align: "right", phoneHide: true },
              { label: "Not in yet", cell: d => <span style={NUM}>{d.notInYet}</span>, align: "right", phoneHide: true },
            ]} />
        </section>
        {people && <section aria-label="Everyone due today">
          <h2 className="mb-2 mt-0 text-[15px] font-bold" style={{ fontFamily: display, color: INK.primary }}>Everyone due today</h2>
          <DataTable rows={r.people} rowKey={p => p.name} rowLabel={p => `${p.name}, ${p.state}`}
            empty={{ title: "Nobody is due today", body: "HR's roster sets who is due each day." }}
            columns={[
              { label: "Name", cell: p => <span className="min-w-0"><b style={{ color: INK.primary }}>{p.name}</b><span className="block text-[12px]" style={{ color: INK.caption }}>{p.dept}</span></span> },
              { label: "Today", cell: p => <StatusPill status={p.state === "Absent" ? "vip" : p.state === "Late" ? "dirty" : p.inAt ? "ready" : "group"} label={`${p.state}${p.inAt ? `, ${time(p.inAt)}` : ""}`} />, align: "right" },
            ]} />
        </section>}
      </div>
    </div>
  );
}

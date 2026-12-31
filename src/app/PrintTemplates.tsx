import { useEffect, useState } from "react";
import { Bus, CookingPot, FileText, IdCard, MoonStar, Printer, Receipt } from "lucide-react";
import { mono, sans } from "./constants";
import { EmptyState } from "./UIKit";
import { MainButton, PageHead } from "./suite/kit";
import { BRAND_COLOR, INK, STATUS, SURFACE } from "./tokens";
import {
  HOTEL_PRINT_DETAILS, KITCHEN_TICKET, NIGHT_AUDIT_REPORT, PRINT_TEMPLATE_OPTIONS, TRIP_SHEET, type PrintTemplateId,
} from "./mock/printTemplates";
import { reservations } from "./mock/frontOffice";
import { lastReceipt, paper } from "./mock/papers";
import { PaperSheet } from "./suite/Paper";

const TEMPLATE_ICONS = {
  folio: FileText,
  receipt: Receipt,
  registration: IdCard,
  kitchen: CookingPot,
  trip: Bus,
  audit: MoonStar,
} satisfies Record<PrintTemplateId, React.ElementType>;

const money = (amount: number) => `₦${amount.toLocaleString("en-NG")}`;

function DocumentHeader({ title, reference }: { title: string; reference?: string }) {
  return (
    <header className="border-b border-black pb-4 mb-5">
      <div className="flex items-start justify-between gap-6">
        <div><div className="text-2xl font-black tracking-tight">{HOTEL_PRINT_DETAILS.hotel}</div><div className="text-xs mt-1">{HOTEL_PRINT_DETAILS.legalEntity}</div><div className="text-xs">{HOTEL_PRINT_DETAILS.address}</div><div className="text-xs">TIN: <span style={{ fontFamily: mono }}>{HOTEL_PRINT_DETAILS.tin}</span></div></div>
        <div className="text-right"><div className="text-xl font-bold uppercase">{title}</div>{reference && <div className="text-xs mt-1" style={{ fontFamily: mono }}>{reference}</div>}</div>
      </div>
    </header>
  );
}

function KitchenTicket() {
  return <article className="text-black"><div className="text-center border-b-2 border-black pb-3"><div className="text-2xl font-black">{KITCHEN_TICKET.priority}</div><div className="text-xl font-bold mt-1">{KITCHEN_TICKET.orderNo}</div><div className="text-lg">{KITCHEN_TICKET.location} · {KITCHEN_TICKET.time}</div></div><div className="py-3">{KITCHEN_TICKET.items.length ? KITCHEN_TICKET.items.map(item => <div key={item.name} className="border-b border-black py-4"><div className="text-xl font-black">{item.quantity} × {item.name}</div><div className="text-base mt-1">{item.modifier}</div></div>) : <div className="py-8 text-center">No ticket items.</div>}</div><div className="border-2 border-black p-3 text-base font-bold">{KITCHEN_TICKET.note}</div><div className="mt-4 text-sm">Server: {KITCHEN_TICKET.server}</div></article>;
}

function TripSheet() {
  const fields = [["Trip no.", TRIP_SHEET.tripNo], ["Date", TRIP_SHEET.date], ["Vehicle", TRIP_SHEET.vehicle], ["Driver", TRIP_SHEET.driver], ["Passengers", TRIP_SHEET.passengers], ["Pickup", TRIP_SHEET.pickup], ["Drop-off", TRIP_SHEET.dropoff], ["Odometer start", TRIP_SHEET.odometerStart], ["Odometer end", TRIP_SHEET.odometerEnd], ["Distance", TRIP_SHEET.distance], ["Fuel", TRIP_SHEET.fuel], ["Charge", money(TRIP_SHEET.charge)]];
  return <article><DocumentHeader title="Trip Sheet / Waybill" reference={TRIP_SHEET.tripNo} /><div className="grid grid-cols-2 gap-x-8">{fields.map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-black py-3 text-xs"><span>{label}</span><strong className="text-right" style={{ fontFamily: /no.|Odometer|Distance|Fuel|Charge/.test(label) ? mono : undefined }}>{value}</strong></div>)}</div><div className="grid grid-cols-2 gap-12 mt-20 text-xs"><div className="border-t border-black pt-2">Driver signature / date</div><div className="border-t border-black pt-2">Passenger signature / date</div></div></article>;
}

function NightAuditReport() {
  const revenueTotal = NIGHT_AUDIT_REPORT.revenue.reduce((sum, row) => sum + row.amount, 0);
  return <article><DocumentHeader title="Night Audit Report" reference={NIGHT_AUDIT_REPORT.businessDate} /><div className="grid grid-cols-3 gap-5 text-xs mb-6">{[["Occupancy", NIGHT_AUDIT_REPORT.occupancy], ["ADR", money(NIGHT_AUDIT_REPORT.adr)], ["RevPAR", money(NIGHT_AUDIT_REPORT.revpar)]].map(([label, value]) => <div key={label} className="border border-black p-3"><div className="uppercase">{label}</div><strong className="text-base mt-1 block" style={{ fontFamily: mono }}>{value}</strong></div>)}</div><div className="grid grid-cols-2 gap-8"><section><h2 className="font-bold text-sm border-b border-black pb-2">Revenue by category</h2>{NIGHT_AUDIT_REPORT.revenue.map(row => <div key={row.category} className="flex justify-between border-b border-black py-2 text-xs"><span>{row.category}</span><strong style={{ fontFamily: mono }}>{money(row.amount)}</strong></div>)}<div className="flex justify-between border-b-2 border-black py-2 text-xs font-black"><span>Total revenue</span><span style={{ fontFamily: mono }}>{money(revenueTotal)}</span></div></section><section><h2 className="font-bold text-sm border-b border-black pb-2">Taxes collected</h2>{NIGHT_AUDIT_REPORT.taxes.map(row => <div key={row.name} className="flex justify-between border-b border-black py-2 text-xs"><span>{row.name}</span><strong style={{ fontFamily: mono }}>{money(row.amount)}</strong></div>)}<h2 className="font-bold text-sm border-b border-black pb-2 mt-6">Guest movements</h2>{Object.entries(NIGHT_AUDIT_REPORT.movements).map(([label, value]) => <div key={label} className="flex justify-between border-b border-black py-2 text-xs capitalize"><span>{label}</span><strong style={{ fontFamily: mono }}>{value}</strong></div>)}</section></div><section className="mt-7"><h2 className="font-bold text-sm border-b border-black pb-2">Exceptions</h2>{NIGHT_AUDIT_REPORT.exceptions.length ? <ol className="list-decimal pl-5 mt-3 text-xs space-y-2">{NIGHT_AUDIT_REPORT.exceptions.map(item => <li key={item}>{item}</li>)}</ol> : <p className="text-xs py-4">No audit exceptions.</p>}</section><div className="grid grid-cols-2 gap-12 mt-16 text-xs"><div className="border-t border-black pt-2">Auditor: {NIGHT_AUDIT_REPORT.auditor}</div><div className="border-t border-black pt-2">Manager sign-off / date</div></div></article>;
}

export function PrintTemplates() {
  const [selected, setSelected] = useState<PrintTemplateId>("folio");
  const [receiptSize, setReceiptSize] = useState<"80mm" | "58mm" | "A4">("80mm");
  // The guest papers show a real booking, newest first; the other three are still sample layouts.
  const bookings = reservations().filter(r => r.status === "Checked In" || r.status === "Checked Out").sort((a, b) => b.id.localeCompare(a.id));
  const [booking, setBooking] = useState(bookings[0]?.id ?? "");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => { const timer = window.setTimeout(() => setStatus("ready"), 350); return () => window.clearTimeout(timer); }, []);
  const option = PRINT_TEMPLATE_OPTIONS.find(item => item.id === selected)!;
  const thermal = selected === "kitchen" || (selected === "receipt" && receiptSize !== "A4");
  const guestPaper = selected === "folio" || selected === "receipt" || selected === "registration";
  const doc = selected === "folio" ? paper("bill", booking) : selected === "receipt" ? paper("receipt", lastReceipt(booking) ?? "") : selected === "registration" ? paper("registration", booking) : undefined;
  const preview = selected === "kitchen" ? <KitchenTicket /> : selected === "trip" ? <TripSheet /> : selected === "audit" ? <NightAuditReport />
    : doc ? <PaperSheet doc={{ ...doc, narrow: thermal }} /> : <p className="m-0 text-sm">{booking ? "Nothing has been paid on this booking, so there is no receipt." : "Papers show here once a guest has checked in."}</p>;
  return (
    <div style={{ fontFamily: sans }}>
      <style>{`@media print { body * { visibility: hidden !important; } .print-preview-paper, .print-preview-paper * { visibility: visible !important; } .print-preview-paper { position: absolute !important; inset: 0 !important; margin: 0 !important; width: 100% !important; max-width: none !important; border: 0 !important; } .no-print { display: none !important; } @page { margin: 12mm; } }`}</style>
      <div className="no-print"><PageHead title="Print templates" sub="See each paper the hotel prints, with a real booking where there is one." actions={<MainButton onClick={() => window.print()}><Printer size={15} aria-hidden="true" />Print</MainButton>} /></div>
      <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-5">
        <aside className="no-print bg-white rounded-xl border overflow-hidden h-fit" style={{ borderColor: SURFACE.line }}>
          <div className="px-4 py-3 border-b" style={{ borderColor: SURFACE.line }}><div className="text-xs font-semibold uppercase tracking-wider" style={{ color: INK.secondary }}>Templates</div></div>
          {status === "loading" && <div className="p-3 space-y-2">{[1, 2, 3, 4, 5, 6].map(item => <div key={item} className="h-16 rounded-xl animate-pulse" style={{ backgroundColor: SURFACE.canvas }} />)}</div>}
          {status === "error" && <EmptyState icon={FileText} message="Print templates could not be loaded." cta="Try again" onCta={() => setStatus("ready")} />}
          {status === "ready" && PRINT_TEMPLATE_OPTIONS.length === 0 && <EmptyState icon={FileText} message="No print templates are configured." />}
          {status === "ready" && PRINT_TEMPLATE_OPTIONS.length > 0 && <div className="p-2 space-y-1">{PRINT_TEMPLATE_OPTIONS.map(item => {
            const Icon = TEMPLATE_ICONS[item.id];
            const active = selected === item.id;
            return <button key={item.id} onClick={() => setSelected(item.id)} className="w-full flex items-start gap-3 p-3 rounded-xl border text-left" style={{ borderColor: active ? BRAND_COLOR.solid : "transparent", backgroundColor: active ? STATUS.checkedIn.pill : "white" }}><Icon size={18} style={{ color: active ? INK.primary : INK.secondary }} /><div className="min-w-0 flex-1"><div className="text-sm font-semibold" style={{ color: INK.primary }}>{item.name}</div><div className="text-xs mt-0.5" style={{ color: INK.secondary }}>{item.description}</div><div className="mt-1"><span className="inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold" style={{ borderColor: SURFACE.line, color: INK.secondary }}>{item.paper}</span></div></div></button>;
          })}</div>}
        </aside>
        <section className="min-w-0">
          <div className="no-print flex items-center justify-between gap-3 mb-3"><div><div className="text-sm font-semibold" style={{ color: INK.primary }}>{option.name}</div><div className="text-xs" style={{ color: INK.secondary }}>Paper size: {selected === "receipt" ? receiptSize : option.paper}{guestPaper ? "" : ". A sample layout, not a real record."}</div></div>{guestPaper && bookings.length > 0 && <select aria-label="Booking to show" value={booking} onChange={e => setBooking(e.target.value)} className="h-9 rounded-xl border bg-white px-3 text-xs" style={{ borderColor: SURFACE.line, color: INK.primary }}>{bookings.map(r => <option key={r.id} value={r.id}>{r.guest}, {r.id}</option>)}</select>}{selected === "receipt" && <div className="flex border rounded-xl overflow-hidden" style={{ borderColor: SURFACE.line }}>{(["80mm", "58mm", "A4"] as const).map(size => <button key={size} onClick={() => setReceiptSize(size)} className="px-3 py-2 text-xs font-semibold" style={{ backgroundColor: "white", color: receiptSize === size ? INK.primary : INK.secondary, borderBottom: receiptSize === size ? `2px solid ${INK.primary}` : "2px solid transparent" }}>{size}</button>)}</div>}</div>
          <div className="overflow-auto rounded-xl border p-4 sm:p-8" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.canvas }}>
            <div className={`print-preview-paper mx-auto bg-white text-black border border-black ${thermal ? "p-4" : "p-6 sm:p-10"}`} style={{ width: selected === "receipt" && receiptSize === "58mm" ? "58mm" : thermal ? "80mm" : "210mm", minHeight: thermal ? "120mm" : "297mm", maxWidth: "100%", fontFamily: sans, boxShadow: "none" }}>{preview}</div>
          </div>
        </section>
      </div>
    </div>
  );
}

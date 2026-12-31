// The two codes printed on guest papers and the stay pass: a QR code that opens the guest's own page on their phone, and
// a Code 39 barcode a desk scanner types into the search box as a booking or invoice number.
import qrcode from "qrcode-generator";
import { INK, SURFACE } from "../tokens";
import { barsOf } from "../mock/code39";

export function QrCode({ text, size, label }: { text: string; size: number; label: string }) {
  const qr = qrcode(0, "M"); // 0: the smallest size that fits
  qr.addData(text); qr.make();
  const n = qr.getModuleCount(), quiet = 2;
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return <svg role="img" aria-label={label} width={size} height={size} viewBox={`${-quiet} ${-quiet} ${n + quiet * 2} ${n + quiet * 2}`} shapeRendering="crispEdges" className="block flex-none" style={{ backgroundColor: SURFACE.card }}><path d={d} fill={INK.primary} /></svg>;
}

/** Stretches to its box, so the bars stay whole on an A4 stub and on an 80 mm roll. */
export function Barcode({ text, height = 34, color = INK.primary }: { text: string; height?: number; color?: string }) {
  const { bars, width } = barsOf(text);
  return <svg role="img" aria-label={`Barcode ${text}`} width="100%" height={height} viewBox={`0 0 ${width} 10`} preserveAspectRatio="none" className="block">
    {bars.map(([x, w]) => <rect key={x} x={x} y={0} width={w} height={10} fill={color} />)}</svg>;
}

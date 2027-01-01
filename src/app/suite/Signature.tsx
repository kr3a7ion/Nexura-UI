// The guest's signature, drawn with a finger, a stylus or the mouse. It is kept as one SVG path, so it prints sharp on
// the registration card at any size.
import { useRef, useState, type PointerEvent } from "react";
import { Eraser } from "lucide-react";
import { isSignature } from "../mock/signLink";
import { INK, SURFACE, TONE } from "../tokens";
import { PlainButton } from "./kit";

const W = 600, H = 190;

export const SignatureMark = ({ drawing, color = INK.primary }: { drawing: string; color?: string }) =>
  <svg role="img" aria-label="The guest's signature" viewBox={`0 0 ${W} ${H}`} className="h-full max-w-full" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round"><path d={drawing} /></svg>;

export function SignaturePad({ value, onChange, caption }: { value: string; onChange: (drawing: string) => void; caption: string }) {
  const box = useRef<SVGSVGElement>(null), line = useRef(""), [live, setLive] = useState("");
  const at = (e: PointerEvent) => { const b = box.current!.getBoundingClientRect(); return `${Math.round((e.clientX - b.left) / b.width * W)} ${Math.round((e.clientY - b.top) / b.height * H)}`; };
  const draw = (d: string) => { line.current = d; setLive(d); };
  // A dot or a stray touch is not a signature: a stroke counts once it has a few points.
  const end = () => { const d = line.current; draw(""); if (isSignature(d)) onChange(value + d); };
  return <div className="relative overflow-hidden rounded-[14px] border" style={{ borderColor: SURFACE.lineStrong, backgroundColor: SURFACE.subtle }}>
    <svg ref={box} role="img" aria-label="Sign here with a finger, a stylus or the mouse" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[190px] w-full cursor-crosshair touch-none"
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); draw(`M${at(e)}`); }} onPointerMove={e => { if (line.current) draw(`${line.current}L${at(e)}`); }} onPointerUp={end} onPointerCancel={end}>
      <line x1={30} x2={W - 30} y1={H - 42} y2={H - 42} stroke={TONE.neutral.line} strokeWidth={1.5} />
      <path d={value + live} fill="none" stroke={INK.primary} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
    <p className="pointer-events-none absolute bottom-3 left-6 m-0 text-[12px]" style={{ color: INK.caption }}>{value ? caption : "Sign above the line"}</p>
    {value && <PlainButton className="absolute right-3 top-3" onClick={() => onChange("")}><Eraser size={15} />Clear</PlainButton>}
  </div>;
}

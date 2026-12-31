// The actions a row or a page needs less often, behind one button, so the page keeps one main action and a list of
// charges does not carry a red button on every line.
import type React from "react";
import { ChevronDown, EllipsisVertical } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";
import { INK, SURFACE, TONE } from "../tokens";

export type MenuItem = { label: string; onSelect: () => void; danger?: boolean; disabled?: boolean; /** Why it is off, shown under it. */ note?: string };

/** With `text` it is a labelled button; without, a three-dot button for a table row, named by `label`. */
export function MoreMenu({ label, text, items }: { label: string; text?: React.ReactNode; items: MenuItem[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={text ? undefined : label} className={`inline-flex h-10 flex-none items-center justify-center gap-1.5 text-[13px] font-semibold hover:bg-[var(--wash-hover)] focus-visible:shadow-[var(--focus-ring)] ${text ? "rounded-[10px] border bg-white px-3.5" : "w-10 rounded-full"}`}
          style={{ borderColor: SURFACE.line, color: text ? INK.primary : INK.secondary }}>
          {text ? <>{text}<ChevronDown size={15} aria-hidden="true" /></> : <EllipsisVertical size={18} aria-hidden="true" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={label} className="min-w-[200px] rounded-xl bg-white p-1.5" style={{ borderColor: SURFACE.line }}>
        {items.map(i => (
          <DropdownMenuItem key={i.label} disabled={i.disabled} onSelect={i.onSelect} className="min-h-10 cursor-pointer rounded-lg px-3 text-[13px] font-medium" style={{ color: i.danger ? TONE.danger.ink : INK.primary }}>
            <span>{i.label}{i.note && <span className="block text-[12px] font-normal" style={{ color: INK.caption }}>{i.note}</span>}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

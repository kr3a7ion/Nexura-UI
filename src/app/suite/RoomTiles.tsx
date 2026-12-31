// Rooms to choose from, as Check-In and Walk-In both show them: the number, where it is, and whether it is ready.
import { CircleCheck } from "lucide-react";
import { display } from "../constants";
import { BRAND_COLOR, INK, SURFACE, WASH } from "../tokens";
import type { HKStatus } from "../mock/housekeeping";
import { NUM, StatusPill } from "./glass";

export type RoomTile = { id: string; type: string; floor: number; hkSt: HKStatus; note?: string };
/** Clean is not ready yet: somebody still has to check it (guide v2.1). */
export const ReadyPill = ({ hkSt }: { hkSt: HKStatus }) => hkSt === "Inspected" ? <StatusPill status="ready" label="Ready" /> : hkSt === "Clean" ? <StatusPill status="inspect" label="Awaiting inspection" /> : <StatusPill status="dirty" label="Being cleaned" />;

export const RoomTiles = ({ rooms, chosen, onChoose, label }: { rooms: RoomTile[]; chosen: string; onChoose: (id: string) => void; label: string }) =>
  <div role="radiogroup" aria-label={label} className="mt-2.5 grid gap-2.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(148px, 1fr))" }}>{rooms.map(r => { const on = r.id === chosen; return (
    <button key={r.id} type="button" role="radio" aria-checked={on} onClick={() => onChoose(r.id)} className="rounded-xl border px-3.5 py-3 text-left transition-shadow duration-150 hover:shadow-md motion-reduce:transition-none"
      style={{ borderColor: on ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: on ? WASH.picked : SURFACE.card, boxShadow: on ? `0 0 0 1px ${BRAND_COLOR.solid}` : undefined }}>
      <span className="flex items-center justify-between gap-2"><span className="text-[20px] font-bold leading-[26px]" style={{ color: INK.primary, fontFamily: display, ...NUM }}>{r.id}</span>{on ? <CircleCheck size={18} style={{ color: BRAND_COLOR.solid }} /> : <ReadyPill hkSt={r.hkSt} />}</span>
      <span className="mt-1 block text-[12px]" style={{ color: INK.caption }}>{r.note ? `${r.type}, floor ${r.floor}` : `Floor ${r.floor}`}{on && r.hkSt === "Clean" ? ", awaiting inspection" : ""}</span>
      {r.note && <span className="block text-[12px] font-semibold" style={{ color: INK.secondary, ...NUM }}>{r.note}</span>}
    </button>); })}</div>;

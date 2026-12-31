// Rooms to choose from, as Check-In and Walk-In both show them: the number and what the room is on the blue top, then whether it is ready.
import { CircleCheck } from "lucide-react";
import { BRAND_COLOR, INK, STATUS, SURFACE, WASH } from "../tokens";
import type { HKStatus } from "../mock/housekeeping";
import { NUM, StatusPill } from "./glass";
import { RoomTop } from "./RoomCard";

export type RoomTile = { id: string; type: string; floor: number; hkSt: HKStatus; note?: string };
/** Clean is not ready yet: somebody still has to check it (guide v2.1). */
export const ReadyPill = ({ hkSt }: { hkSt: HKStatus }) => hkSt === "Inspected" ? <StatusPill status="ready" label="Ready" /> : hkSt === "Clean" ? <StatusPill status="inspect" label="Awaiting inspection" /> : <StatusPill status="dirty" label="Being cleaned" />;

export const RoomTiles = ({ rooms, chosen, onChoose, label }: { rooms: RoomTile[]; chosen: string; onChoose: (id: string) => void; label: string }) =>
  <div role="radiogroup" aria-label={label} className="mt-2.5 grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))" }}>{rooms.map(r => { const on = r.id === chosen; return (
    <button key={r.id} type="button" role="radio" aria-checked={on} onClick={() => onChoose(r.id)} className="flex flex-col overflow-hidden rounded-2xl border text-left transition-shadow duration-150 hover:shadow-md motion-reduce:transition-none"
      style={{ borderColor: on ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: on ? WASH.picked : SURFACE.card, boxShadow: on ? `0 0 0 2px ${BRAND_COLOR.solid}` : undefined }}>
      <RoomTop title={r.id} type={r.type} floor={r.floor} className="w-full flex-1" />
      <span className="flex min-h-[46px] w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 px-4 py-2.5"><ReadyPill hkSt={r.hkSt} />
        {r.note && <span className="text-[12px] font-semibold" style={{ color: INK.primary, ...NUM }}>{r.note}</span>}
        {on && <span className="inline-flex items-center gap-1 text-[12px] font-semibold" style={{ color: STATUS.checkedIn.ink }}><CircleCheck size={15} />Chosen</span>}</span>
    </button>); })}</div>;

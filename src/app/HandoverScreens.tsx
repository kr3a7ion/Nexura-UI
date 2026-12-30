// MX Shift Handover (Detail cards, PRD F2). The system fills the facts; people write the judgement and the next shift signs for it.
import { useState } from "react";
import { BookOpen, Cog, Lock, NotebookPen, Printer, Wrench } from "lucide-react";
import type { Toast } from "./constants";
import { INK, STATUS, SURFACE } from "./tokens";
import { PageHeader } from "./UIKit";
import { Field, controlClass, controlStyle } from "./ui";
import { DetailCard, MainButton, PlainButton } from "./suite/layouts";
import { StatusPill } from "./suite/glass";
import { WO_PRI_TONE, Select } from "./WorkOrderScreens";
import { staffList } from "./mock/roster";
import { fmtWhen } from "./mock/maintenance";
import { draft, handovers, submitHandover, acknowledgeHandover } from "./mock/handover";

type Add = (t: Omit<Toast, "id">) => void;
type Nav = (s: string, label: string, param?: string) => void;
const Note = ({ children }: { children: React.ReactNode }) => <p className="-mt-1 mb-2 text-[12px]" style={{ color: INK.caption }}>{children}</p>;
const Empty = ({ children }: { children: React.ReactNode }) => <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>{children}</p>;

export function MaintenanceHandover({ add, nav, staffName }: { add: Add; nav?: Nav; staffName: string }) {
  const [notes, setNotes] = useState("");
  const [keys, setKeys] = useState("");
  const [to, setTo] = useState("");
  const [tried, setTried] = useState(false);
  const [, redraw] = useState(0);
  const d = draft();
  const submit = () => {
    setTried(true);
    const r = submitHandover(staffName, to, notes, keys);
    if (typeof r === "string") { add({ type: "error", title: r }); return; }
    add({ type: "success", title: "Handover submitted", body: `${to} has been told. They cannot be given work until they acknowledge it.` });
    setNotes(""); setKeys(""); setTo(""); setTried(false); redraw(n => n + 1);
  };
  const acknowledge = (id: string) => {
    const refused = acknowledgeHandover(id, staffName);
    if (refused) add({ type: "error", title: refused }); else { add({ type: "success", title: "Handover acknowledged" }); redraw(n => n + 1); }
  };

  return (
    <div>
      <PageHeader title="Shift Handover" sub="The system fills in the facts it already holds, so you only write what it cannot know."
        actions={<><PlainButton onClick={() => window.print()}><Printer size={15} />Print the book</PlainButton><MainButton onClick={submit}>Submit handover</MainButton></>} />
      <div className="grid items-start gap-5 xl:grid-cols-3">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          <DetailCard title="Plant state at handover" icon={<Cog size={16} />}>
            <Note>Filled by the system.</Note>
            {d.plant.length ? d.plant.map(p => (
              <div key={p.id} className="flex justify-between gap-3 border-t py-2 text-[13px]" style={{ borderColor: SURFACE.line, color: INK.primary }}>
                <span className="font-semibold">{p.name}</span><span className="text-right" style={{ color: INK.secondary }}>{p.status}{p.meter ? `, ${p.meter}` : ""}</span>
              </div>)) : <Empty>No plant on the register.</Empty>}
          </DetailCard>
          <DetailCard title="Live permits" icon={<Lock size={16} />}>
            <Note>Issued permits are locks on plant. They carry over until closed.</Note>
            {d.permits.length ? d.permits.map(p => <div key={p} className="border-t py-2 text-[13px]" style={{ borderColor: SURFACE.line, color: INK.primary }}>{p}</div>)
              : <Empty>No permits open.</Empty>}
          </DetailCard>
          <DetailCard title="Jobs carried into the next shift" icon={<Wrench size={16} />}>
            <Note>{d.carried.length} open, most urgent first.</Note>
            {d.carried.length ? d.carried.map(j => (
              <button key={j.id} type="button" onClick={() => nav?.("work-order-detail", j.id, j.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 border-t py-2.5 text-left" style={{ borderColor: SURFACE.line }}>
                <StatusPill status={WO_PRI_TONE[j.priority]} label={j.priority} />
                <span className="min-w-0 flex-1 text-[13px]" style={{ color: INK.primary }}><b>{j.id}</b> {j.title}</span>
                <span className="text-[12px]" style={{ color: INK.secondary }}>{j.status}{j.holdReason ? ` (${j.holdReason.toLowerCase()})` : ""}{j.with ? `, ${j.with}` : ", nobody yet"}</span>
              </button>)) : <Empty>Nothing carried over.</Empty>}
          </DetailCard>
          <DetailCard title="What the next shift must know" icon={<NotebookPen size={16} />}>
            <div className="space-y-4">
            <Select id="ho-to" label="Handing over to" value={to} onChange={setTo} options={[["", "Choose who is taking over"], ...staffList().filter(s => s.name !== staffName).map(s => [s.name, `${s.name}, ${s.role.toLowerCase()}`] as [string, string])]} />
            <Field label="Notes" htmlFor="ho-notes" required error={tried && notes.trim().length < 5 ? "Write what the next shift must know." : undefined}
              hint="Access restrictions, what you tried, what to watch overnight, anything the system cannot see.">
              <textarea id="ho-notes" rows={5} value={notes} onChange={e => setNotes(e.target.value)} className={`${controlClass} h-auto resize-none py-2.5`} style={controlStyle(tried && notes.trim().length < 5)} />
            </Field>
            <Field label="Keys and permits held" htmlFor="ho-keys">
              <input id="ho-keys" value={keys} onChange={e => setKeys(e.target.value)} className={controlClass} style={controlStyle()} />
            </Field>
            <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>A handover book fails in two ways: the outgoing shift writes too little, and the incoming shift never signs. The person taking over cannot be given work until they acknowledge it here.</p>
            <div className="mt-10 hidden grid-cols-2 gap-8 text-[13px] print:grid" style={{ color: INK.primary }}>
              <div style={{ borderTop: `1px solid ${INK.primary}` }} className="pt-2">Handed over by: signature, name and time</div>
              <div style={{ borderTop: `1px solid ${INK.primary}` }} className="pt-2">Taken over by: signature, name and time</div>
            </div>
            </div>
          </DetailCard>
        </div>
        <DetailCard title="Recent handovers" icon={<BookOpen size={16} />}>
          {handovers().map(h => (
            <div key={h.id} className="border-t py-3 first:border-t-0" style={{ borderColor: SURFACE.line }}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold" style={{ color: INK.primary }}>{fmtWhen(h.at)}, {h.shift} shift</div>
                  <div className="text-[12px]" style={{ color: INK.secondary }}>{h.from} to {h.to}. {h.carried.length} job{h.carried.length === 1 ? "" : "s"} carried.</div>
                </div>
                {h.status === "Acknowledged" ? <StatusPill status="ready" label="Acknowledged" />
                  : h.to !== staffName ? <StatusPill status="dirty" label={`Waiting for ${h.to.split(" ")[0]}`} />
                  : <MainButton onClick={() => acknowledge(h.id)}>Acknowledge {h.id}</MainButton>}
              </div>
              <p className="m-0 mt-1.5 text-[13px]" style={{ color: INK.primary }}>{h.notes}</p>
              {h.keys && <p className="m-0 mt-1 text-[12px]" style={{ color: INK.secondary }}>Keys and permits: {h.keys}</p>}
              {h.acknowledgedAt && <p className="m-0 mt-1 text-[12px]" style={{ color: STATUS.ready.ink }}>Acknowledged by {h.acknowledgedBy}, {fmtWhen(h.acknowledgedAt)}</p>}
            </div>
          ))}
        </DetailCard>
      </div>
    </div>
  );
}

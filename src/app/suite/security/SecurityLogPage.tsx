// The security log: what every post wrote, newest first, a day at a time or all of it.
import { APP_NAME } from "../../brand/name";
import { useState } from "react";
import { Pencil, Printer } from "lucide-react";
import type { AddToast } from "../../constants";
import { fmtWhen } from "../../mock/maintenance";
import { PLACES, type Place } from "../../mock/posts";
import { logDay, securityLog } from "../../mock/securityLog";
import { today } from "../../mock/teamRoster";
import { INK } from "../../tokens";
import { MainButton, PageHead, PlainButton } from "../kit";
import { DataTable, FilterBar } from "../layouts";
import { WriteInLog, type By } from "./parts";

export function SecurityLogPage({ add, staffName, role }: { add: AddToast; staffName: string; role: string }) {
  const by: By = { name: staffName, role }, [q, setQ] = useState(""), [chip, setChip] = useState<Place | "All">("All"), [allDays, setAllDays] = useState(false), [writing, setWriting] = useState(false);
  const T = today(), inTime = securityLog(by).filter(l => allDays || logDay(l) === T), words = q.trim().toLowerCase();
  const rows = inTime.filter(l => (chip === "All" || l.place === chip) && (!words || `${l.text} ${l.by}`.toLowerCase().includes(words)));
  return <div>
    <PageHead title="Security log" sub="One daily book for every post. The gate's handovers are added for you." actions={<><PlainButton onClick={() => window.print()}><Printer size={15} />Print</PlainButton><MainButton onClick={() => setWriting(true)}><Pencil size={15} />Write in the log</MainButton></>} />
    <FilterBar query={q} onQuery={setQ} placeholder="Search the log" chip={chip} onChip={setChip} chips={(["All", ...PLACES] as const).map(p => ({ id: p, label: p, count: p === "All" ? inTime.length : inTime.filter(l => l.place === p).length }))} />
    <label className="mb-3 flex w-fit cursor-pointer items-center gap-2.5 text-[13px]" style={{ color: INK.primary }}><input type="checkbox" checked={allDays} onChange={e => setAllDays(e.target.checked)} className="h-4 w-4" />Show earlier days too</label>
    <DataTable rows={rows} rowKey={l => l.id} rowLabel={l => `${fmtWhen(l.at)}, ${l.place}: ${l.text}`} empty={{ title: words || chip !== "All" ? "Nothing matches" : "Nothing written today", body: words || chip !== "All" ? "Try another word or place." : "Write down anything the next shift should be able to look up." }}
      columns={[{ label: "When", cell: l => <span className="whitespace-nowrap">{fmtWhen(l.at)}</span> }, { label: "Where", cell: l => <span className="whitespace-nowrap font-semibold">{l.place}</span> }, { label: "What happened", cell: l => l.text }, { label: "Written by", cell: l => <span className="whitespace-nowrap">{l.system ? APP_NAME : l.by}</span> }]} />
    {writing && <WriteInLog by={by} add={add} onClose={() => setWriting(false)} />}
  </div>;
}

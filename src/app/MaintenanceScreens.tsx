// MX-07 Vendor Contacts: the outside contractors Maintenance calls on (List layout, PRD F1).
// The rules live in mock/vendors.ts: contract end dates, calls logged, and jobs handed to a vendor as work orders.
import { useState } from "react";
import { Download, Phone, Plus, Star, Wrench } from "lucide-react";
import type { Toast } from "./constants";
import { INK, STATUS, SURFACE, type Status } from "./tokens";
import { PageHeader } from "./UIKit";
import { Field, controlClass, controlStyle, downloadCsv } from "./ui";
import {
  DataTable,
  Drawer,
  Facts,
  FilterBar,
  MainButton,
  PlainButton,
} from "./suite/layouts";
import { NUM, StatusPill } from "./suite/glass";
import {
  PRIORITIES,
  fmtWhen,
  priorityLabel,
  type WOPriority,
} from "./mock/maintenance";
import {
  CALL_OUTCOMES,
  addVendor,
  RENEW_WITHIN,
  callsWith,
  contractEndLabel,
  contractState,
  daysLeft,
  handToVendor,
  jobsWith,
  logCall,
  pastJobs,
  vendor,
  vendors,
  type CallOutcome,
  type Vendor,
} from "./mock/vendors";

type Add = (t: Omit<Toast, "id">) => void;
type Nav = (s: string, label: string, param?: string) => void;
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const CONTRACT_TONE: Record<ReturnType<typeof contractState>, Status> = {
  Ended: "vip",
  "Renew soon": "dirty",
  "In force": "ready",
};
const CHIPS = ["All", "Renew soon", "Ended"] as const;
type Chip = (typeof CHIPS)[number];

function Contract({ v }: { v: Vendor }) {
  const st = contractState(v),
    d = daysLeft(v);
  return (
    <span className="block">
      <StatusPill status={CONTRACT_TONE[st]} label={st} />
      <span
        className="mt-0.5 block text-[12px]"
        style={{ color: INK.caption, ...NUM }}
      >
        {st === "Ended"
          ? `Ended ${contractEndLabel(v)}`
          : `To ${contractEndLabel(v)}${st === "Renew soon" ? `, ${d} days` : ""}`}
      </span>
    </span>
  );
}

export function VendorContacts({
  add,
  nav,
  staffName = "Maintenance",
}: {
  add: Add;
  nav?: Nav;
  staffName?: string;
}) {
  const [, refresh] = useState(0);
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState<Chip>("All");
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "call" | "job">("view");
  const [call, setCall] = useState<{ outcome: CallOutcome; note: string }>({
    outcome: "Visit booked",
    note: "",
  });
  const [job, setJob] = useState<{
    title: string;
    location: string;
    priority: WOPriority;
  }>({ title: "", location: "", priority: "P3" });
  const [err, setErr] = useState("");
  const [adding, setAdding] = useState<Parameters<typeof addVendor>[0] | null>(null);
  const all = vendors();
  const q = query.trim().toLowerCase();
  const rows = all.filter(
    (v) =>
      (chip === "All" || contractState(v) === chip) &&
      (!q ||
        [v.company, v.cat, v.contact, v.services, v.id].some((s) =>
          s.toLowerCase().includes(q),
        )),
  );
  const open = openId ? vendor(openId) : undefined;
  const close = () => {
    setOpenId(null);
    setMode("view");
    setErr("");
    refresh((n) => n + 1);
  };
  const start = (v: Vendor, m: "call" | "job") => {
    setOpenId(v.id);
    setMode(m);
    setErr("");
    setCall({ outcome: "Visit booked", note: "" });
    setJob({ title: "", location: "", priority: "P3" });
  };
  const exportCsv = () =>
    downloadCsv("vendors.csv", [
      [
        "ID",
        "Company",
        "Category",
        "Contact",
        "Phone",
        "Email",
        "Contract ends",
        "Contract",
      ],
      ...all.map((v) => [
        v.id,
        v.company,
        v.cat,
        v.contact,
        v.phone,
        v.email,
        v.contractEnds,
        contractState(v),
      ]),
    ]);

  return (
    <div>
      <PageHeader
        title="Vendor Contacts"
        sub={`Outside contractors Maintenance calls on. Contracts ending within ${RENEW_WITHIN} days are marked to renew.`}
        actions={
          <>
            <PlainButton onClick={exportCsv}>
              <Download size={15} />
              Export
            </PlainButton>
            <MainButton onClick={() => { setErr(""); setAdding({ company: "", cat: "", contact: "", phone: "", email: "", services: "", contractEnds: "" }); }}>
              <Plus size={15} />
              Add a vendor
            </MainButton>
          </>
        }
      />
      <FilterBar
        query={query}
        onQuery={setQuery}
        placeholder="Search company, trade or contact"
        chips={CHIPS.map((c) => ({
          id: c,
          label: c,
          count:
            c === "All"
              ? all.length
              : all.filter((v) => contractState(v) === c).length,
        }))}
        chip={chip}
        onChip={setChip}
      />
      <DataTable
        rows={rows}
        rowKey={(v) => v.id}
        rowLabel={(v) => `${v.company}, ${v.cat}, contract ${contractState(v)}`}
        onRow={(v) => {
          setOpenId(v.id);
          setMode("view");
        }}
        empty={{
          title: all.length ? "Nothing matches" : "No vendors yet",
          body: all.length
            ? "Clear the search or choose All."
            : "Vendors you work with appear here with their contracts and contacts.",
        }}
        columns={[
          {
            label: "Vendor",
            cell: (v) => (
              <span className="block min-w-0">
                <b className="font-semibold">{v.company}</b>
                <span
                  className="block text-[12px]"
                  style={{ color: INK.caption }}
                >
                  {v.cat}
                </span>
              </span>
            ),
          },
          {
            label: "Contact",
            cell: (v) => (
              <span>
                {v.contact}
                <span
                  className="block text-[12px]"
                  style={{ color: INK.caption, ...NUM }}
                >
                  {v.phone}
                </span>
              </span>
            ),
          },
          {
            label: "Response",
            phoneHide: true,
            cell: (v) => <span className="text-[13px]">{v.sla}</span>,
          },
          { label: "Contract", cell: (v) => <Contract v={v} /> },
          {
            label: "Rating",
            align: "right",
            phoneHide: true,
            cell: (v) => (
              <span className="inline-flex items-center gap-1" style={NUM}>
                <Star
                  size={13}
                  aria-hidden="true"
                  style={{ color: INK.caption }}
                />
                {v.rating.toFixed(1)}
              </span>
            ),
          },
          {
            label: "",
            width: "130px",
            cell: (v) => (
              <span
                className="flex justify-end"
                onClick={(e) => e.stopPropagation()}
              >
                <PlainButton
                  className="whitespace-nowrap"
                  onClick={() => start(v, "call")}
                >
                  <Phone size={14} />
                  Log call
                </PlainButton>
              </span>
            ),
          },
        ]}
      />

      {open &&
        mode === "view" &&
        (() => {
          const calls = callsWith(open.id),
            jobs = jobsWith(open.id),
            past = pastJobs(open.id);
          return (
            <Drawer
              eyebrow={`${open.id} · ${open.cat}`}
              title={open.company}
              onClose={close}
              footer={
                <>
                  <MainButton
                    full
                    disabled={contractState(open) === "Ended"}
                    onClick={() => start(open, "job")}
                  >
                    <Wrench size={15} />
                    Give them a job
                  </MainButton>
                  <PlainButton onClick={() => start(open, "call")}>
                    <Phone size={14} />
                    Log call
                  </PlainButton>
                </>
              }
            >
              <div className="mb-3">
                <Contract v={open} />
              </div>
              <Facts
                rows={[
                  ["Contact", open.contact],
                  ["Phone", <span style={NUM}>{open.phone}</span>],
                  ["Email", open.email],
                  ["Address", open.address],
                  ["Rates", open.rateCard],
                  ["Response promised", open.sla],
                  ["Usual response", open.avgResponse],
                  [
                    "Jobs this year",
                    <span style={NUM}>{open.jobsThisYear}</span>,
                  ],
                  ["Rating", `${open.rating.toFixed(1)} of 5`],
                ]}
              />
              <p
                className="m-0 mt-4 rounded-xl px-4 py-3 text-[13px]"
                style={{ backgroundColor: SURFACE.subtle, color: INK.primary }}
              >
                {open.services}
              </p>
              {contractState(open) === "Ended" && (
                <p
                  className="m-0 mt-3 text-[13px]"
                  style={{ color: INK.secondary }}
                >
                  Their contract has ended, so they can't be given work until it
                  is renewed.
                </p>
              )}
              {(jobs.length > 0 || past.length > 0) && (
                <h3
                  className="mb-2 mt-5 text-[13px] font-semibold"
                  style={{ color: INK.primary }}
                >
                  Jobs
                </h3>
              )}
              <ul className="m-0 list-none space-y-2 p-0">
                {jobs.map(
                  (w) =>
                    w && (
                      <li key={w.id}>
                        <button
                          type="button"
                          onClick={() =>
                            nav?.("work-order-detail", "Work Order", w.id)
                          }
                          className="w-full rounded-xl border px-3 py-2.5 text-left text-[13px]"
                          style={{
                            borderColor: SURFACE.line,
                            color: INK.primary,
                          }}
                        >
                          <b className="font-semibold">{w.id}</b> · {w.title}
                          <span
                            className="block text-[12px]"
                            style={{ color: INK.caption }}
                          >
                            {w.location} · {w.status}
                          </span>
                        </button>
                      </li>
                    ),
                )}
                {past.map((j, i) => (
                  <li
                    key={i}
                    className="flex justify-between gap-3 rounded-xl border px-3 py-2.5 text-[13px]"
                    style={{ borderColor: SURFACE.line, color: INK.primary }}
                  >
                    <span className="min-w-0">
                      {j.desc}
                      <span
                        className="block text-[12px]"
                        style={{ color: INK.caption }}
                      >
                        {j.date} · rated {j.rating} of 5
                      </span>
                    </span>
                    <span className="flex-none font-semibold" style={NUM}>
                      {naira(j.amount)}
                    </span>
                  </li>
                ))}
              </ul>
              {calls.length > 0 && (
                <>
                  <h3
                    className="mb-2 mt-5 text-[13px] font-semibold"
                    style={{ color: INK.primary }}
                  >
                    Calls
                  </h3>
                  <ul className="m-0 list-none space-y-2 p-0">
                    {calls.map((c) => (
                      <li
                        key={c.id}
                        className="rounded-xl px-3 py-2.5 text-[13px]"
                        style={{
                          backgroundColor: SURFACE.subtle,
                          color: INK.primary,
                        }}
                      >
                        <b className="font-semibold">{c.outcome}</b>
                        {c.note ? `. ${c.note}` : ""}
                        <span
                          className="block text-[12px]"
                          style={{ color: INK.caption }}
                        >
                          {c.by}, {fmtWhen(c.at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Drawer>
          );
        })()}

      {adding && (
        <Drawer eyebrow="Vendor Contacts" title="Add a vendor" onClose={() => setAdding(null)}
          footer={<>
            <MainButton full onClick={() => {
              const why = addVendor(adding);
              if (why) { setErr(why); return; }
              add({ type: "success", title: `${adding.company.trim()} added` });
              setAdding(null); setErr("");
            }}>Add the vendor</MainButton>
            <PlainButton onClick={() => setAdding(null)}>Cancel</PlainButton>
          </>}>
          <div className="space-y-4">
            {([["company", "Company", true], ["cat", "What they do", true], ["contact", "Contact person", false], ["phone", "Phone", true], ["email", "Email", false], ["services", "Services covered", false], ["contractEnds", "Contract ends", true]] as const).map(([k, label, required]) => (
              <Field key={k} label={label} htmlFor={`vn-${k}`} required={required}>
                <input id={`vn-${k}`} type={k === "contractEnds" ? "date" : k === "email" ? "email" : k === "phone" ? "tel" : "text"} value={adding[k]}
                  onChange={(e) => setAdding({ ...adding, [k]: e.target.value })} className={controlClass} style={controlStyle()} />
              </Field>
            ))}
            {err && <p role="alert" className="m-0 text-[13px] font-semibold" style={{ color: STATUS.vip.ink }}>{err}</p>}
          </div>
        </Drawer>
      )}
      {open && mode === "call" && (
        <Drawer
          eyebrow={`${open.contact} · ${open.phone}`}
          title={`Log a call with ${open.company}`}
          onClose={close}
          footer={
            <>
              <MainButton
                full
                onClick={() => {
                  const r = logCall(
                    open.id,
                    call.outcome,
                    call.note,
                    staffName,
                  );
                  if (typeof r === "string") {
                    setErr(r);
                    return;
                  }
                  add({
                    type: "success",
                    title: `Call with ${open.company} logged`,
                    body: r.outcome,
                  });
                  setMode("view");
                  setErr("");
                  refresh((n) => n + 1);
                }}
              >
                Save the call
              </MainButton>
              <PlainButton onClick={() => setMode("view")}>Back</PlainButton>
            </>
          }
        >
          <div className="space-y-4">
            <Field label="What came of it" htmlFor="vc-out">
              <select
                id="vc-out"
                value={call.outcome}
                onChange={(e) =>
                  setCall((c) => ({
                    ...c,
                    outcome: e.target.value as CallOutcome,
                  }))
                }
                className={controlClass}
                style={controlStyle()}
              >
                {CALL_OUTCOMES.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </Field>
            <Field
              label="What was agreed"
              htmlFor="vc-note"
              required={call.outcome !== "No answer"}
              error={err || undefined}
            >
              <textarea
                id="vc-note"
                rows={3}
                value={call.note}
                onChange={(e) =>
                  setCall((c) => ({ ...c, note: e.target.value }))
                }
                placeholder="Visit on Thursday at 10:00, quote to follow"
                className={`${controlClass} resize-none py-2.5`}
                style={{ ...controlStyle(!!err), height: "auto" }}
              />
            </Field>
          </div>
        </Drawer>
      )}

      {open && mode === "job" && (
        <Drawer
          eyebrow={`${open.company} · ${open.sla}`}
          title="Give them a job"
          onClose={close}
          footer={
            <>
              <MainButton
                full
                onClick={() => {
                  const r = handToVendor(open.id, job, staffName);
                  if (typeof r === "string") {
                    setErr(r);
                    return;
                  }
                  add({
                    type: "success",
                    title: `${r.id} given to ${open.company}`,
                    body: "It runs on the usual deadlines; verify it when they finish.",
                  });
                  close();
                }}
              >
                Raise the job
              </MainButton>
              <PlainButton onClick={() => setMode("view")}>Back</PlainButton>
            </>
          }
        >
          <div className="space-y-4">
            <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>
              This raises a work order in your name with {open.company} as the
              technician.
            </p>
            <Field
              label="What is the job"
              htmlFor="vj-title"
              required
              error={err && /job/.test(err) ? err : undefined}
            >
              <input
                id="vj-title"
                value={job.title}
                onChange={(e) =>
                  setJob((j) => ({ ...j, title: e.target.value }))
                }
                className={controlClass}
                style={controlStyle()}
              />
            </Field>
            <Field
              label="Where"
              htmlFor="vj-where"
              required
              error={err && /where/i.test(err) ? err : undefined}
            >
              <input
                id="vj-where"
                value={job.location}
                onChange={(e) =>
                  setJob((j) => ({ ...j, location: e.target.value }))
                }
                placeholder="Plant room, Room 207"
                className={controlClass}
                style={controlStyle()}
              />
            </Field>
            <Field label="Priority" htmlFor="vj-pri">
              <select
                id="vj-pri"
                value={job.priority}
                onChange={(e) =>
                  setJob((j) => ({
                    ...j,
                    priority: e.target.value as WOPriority,
                  }))
                }
                className={controlClass}
                style={controlStyle()}
              >
                {(Object.keys(PRIORITIES) as WOPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {priorityLabel(p)}
                  </option>
                ))}
              </select>
            </Field>
            {err && !/job|where/i.test(err) && (
              <p
                className="m-0 text-[13px]"
                role="alert"
                style={{ color: INK.primary }}
              >
                {err}
              </p>
            )}
          </div>
        </Drawer>
      )}
    </div>
  );
}

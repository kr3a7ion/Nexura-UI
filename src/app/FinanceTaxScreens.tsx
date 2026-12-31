// Tax configuration and the accounting export (PRD E2, F). Tax is the Settings layout: sections down the left, a card per
// section, one save for everything. The export is the List layout: pick a day, check the journal balances, download it.
import { canChangeSetup } from "./mock/settingsLog";
import { useState } from "react";
import { Download, Lock } from "lucide-react";
import type { Toast } from "./constants";
import { display } from "./constants";
import { INK, STATUS, SURFACE } from "./tokens";
import { Dialog, Field, controlClass, controlStyle } from "./ui";
import { NUM, StatusPill } from "./suite/glass";
import { Figure, MainButton, PageHead, PlainButton } from "./suite/kit";
import { DataTable, DetailCard, FormFooter } from "./suite/layouts";
import {
  setTaxSettings,
  taxSettings,
  withVat,
  type TaxSettings,
} from "./mock/tax";
import {
  exportHistory,
  exportJournal,
  glAccounts,
  journal,
  periods,
  setGlCode,
  totalsOf,
  type GlAccount,
} from "./mock/ledgerExport";

type Add = (t: Omit<Toast, "id">) => void;
const naira = (n: number) => `₦${n.toLocaleString()}`;
/** Finance's own work on this file's other screens. Tax is part of the hotel's setup. */
const canEdit = (role: string) => role === "MGT" || role === "FIN";

/** One labelled row of a settings card: the words on the left, the control on the right. */
function SettingRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex flex-col gap-2 border-t py-3.5 first:border-t-0 sm:flex-row sm:items-center sm:justify-between"
      style={{ borderColor: SURFACE.line }}
    >
      <div className="min-w-0">
        <p
          className="m-0 text-[13px] font-semibold"
          style={{ color: INK.primary }}
        >
          {label}
        </p>
        <p className="m-0 mt-0.5 text-[12px]" style={{ color: INK.caption }}>
          {hint}
        </p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function PctInput({
  id,
  value,
  locked,
  onChange,
}: {
  id: string;
  value: string;
  locked: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <span className="flex items-center gap-2">
      <input
        id={id}
        aria-label={id}
        inputMode="decimal"
        disabled={locked}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ""))}
        className={`${controlClass} w-24 text-right`}
        style={{ ...controlStyle(), ...NUM }}
      />
      <span className="text-[13px]" style={{ color: INK.secondary }}>
        %
      </span>
    </span>
  );
}

const SECTIONS = [
  { id: "tax-vat", title: "VAT" },
  { id: "tax-company", title: "Company invoices" },
  { id: "tax-other", title: "Other taxes" },
] as const;

export function TaxConfiguration({ add, role, staffName }: { add: Add; role: string; staffName: string }) {
  const locked = !canChangeSetup(role);
  const saved = taxSettings();
  const asText = (t: TaxSettings) => ({
    vatPct: String(t.vatPct),
    whtPct: String(t.whtPct),
    consumptionPct: String(t.consumptionPct),
    tourismLevyPct: String(t.tourismLevyPct),
    tin: t.tin,
  });
  const [form, setForm] = useState(asText(saved));
  const set = (k: keyof typeof form) => (v: string) =>
    setForm((f) => ({ ...f, [k]: v }));
  const dirty = JSON.stringify(form) !== JSON.stringify(asText(saved));
  const sample = 50000,
    vatNow = Number(form.vatPct) || 0;
  const save = () => {
    const r = setTaxSettings({ name: staffName, role }, {
      vatPct: Number(form.vatPct),
      whtPct: Number(form.whtPct),
      consumptionPct: Number(form.consumptionPct),
      tourismLevyPct: Number(form.tourismLevyPct),
      tin: form.tin,
    });
    if (r) {
      add({ type: "error", title: r });
      return;
    }
    add({
      type: "success",
      title: "Tax settings saved",
      body:
        saved.vatPct !== Number(form.vatPct)
          ? `New charges now carry VAT at ${form.vatPct}%. Lines already billed keep theirs.`
          : undefined,
    });
    setForm(asText(taxSettings()));
  };
  return (
    <div>
      <PageHead
        title="Tax configuration"
        sub={
          locked
            ? "The taxes the hotel charges. Only Finance and managers change them."
            : "The taxes the hotel charges. A new VAT rate applies to new charges only; lines already on a bill keep the VAT they were charged."
        }
        actions={
          locked ? (
            <StatusPill status="outOfOrder" label="View only" />
          ) : undefined
        }
      />
      <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="Sections" className="hidden lg:block">
          <ul className="sticky top-4 m-0 list-none space-y-1 p-0">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="block rounded-lg px-3 py-2 text-[13px] font-semibold hover:bg-white"
                  style={{ color: INK.secondary }}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-4 pb-20">
          <div id="tax-vat">
            <DetailCard
              title="VAT"
              actions={
                locked ? (
                  <Lock
                    size={14}
                    aria-label="Locked"
                    style={{ color: INK.caption }}
                  />
                ) : undefined
              }
            >
              <SettingRow
                label="VAT rate"
                hint="Nigeria's standard rate is 7.5%. Added to every room night, extra, restaurant bill and quick check-in."
              >
                <PctInput
                  id="VAT rate"
                  value={form.vatPct}
                  locked={locked}
                  onChange={set("vatPct")}
                />
              </SettingRow>
              <div
                className="mt-2 rounded-xl px-3.5 py-3 text-[13px]"
                style={{
                  backgroundColor: SURFACE.subtle,
                  color: INK.secondary,
                }}
              >
                A {naira(sample)} room night becomes{" "}
                <b style={{ ...NUM, color: INK.primary }}>
                  {naira(Math.round(sample * (1 + vatNow / 100)))}
                </b>{" "}
                with VAT at {vatNow}%.
                {Number(form.vatPct) !== saved.vatPct && (
                  <> Today it is {naira(withVat(sample))}.</>
                )}
              </div>
            </DetailCard>
          </div>
          <div id="tax-company">
            <DetailCard title="Company invoices">
              <SettingRow
                label="Hotel's tax ID (TIN)"
                hint="Kept for the printed invoice, which comes with the print work. 8 digits, a dash and 4 digits."
              >
                <input
                  aria-label="Hotel's tax ID (TIN)"
                  disabled={locked}
                  value={form.tin}
                  placeholder="12345678-0001"
                  onChange={(e) => set("tin")(e.target.value)}
                  className={`${controlClass} w-44`}
                  style={{ ...controlStyle(), ...NUM }}
                />
              </SettingRow>
              <SettingRow
                label="Withholding tax"
                hint="What a company keeps back when it pays its account. Finance expects the invoice less this."
              >
                <PctInput
                  id="Withholding tax"
                  value={form.whtPct}
                  locked={locked}
                  onChange={set("whtPct")}
                />
              </SettingRow>
            </DetailCard>
          </div>
          <div id="tax-other">
            <DetailCard title="Other taxes">
              <SettingRow
                label="State consumption tax"
                hint="On food and drink, where the state charges it. Saved for now; not yet added to bills."
              >
                <PctInput
                  id="State consumption tax"
                  value={form.consumptionPct}
                  locked={locked}
                  onChange={set("consumptionPct")}
                />
              </SettingRow>
              <SettingRow
                label="Tourism levy"
                hint="On rooms, where the local council charges it. Saved for now; not yet added to bills."
              >
                <PctInput
                  id="Tourism levy"
                  value={form.tourismLevyPct}
                  locked={locked}
                  onChange={set("tourismLevyPct")}
                />
              </SettingRow>
              <SettingRow
                label="Service charge"
                hint="Set by the restaurant in Restaurant Setup, under Tax and service charge."
              >
                <span className="text-[13px]" style={{ color: INK.secondary }}>
                  In Restaurant Setup
                </span>
              </SettingRow>
            </DetailCard>
          </div>
        </div>
      </div>
      {dirty && !locked && (
        <FormFooter summary="You have unsaved changes.">
          <PlainButton onClick={() => setForm(asText(saved))}>
            Discard
          </PlainButton>
          <MainButton onClick={save}>Save tax settings</MainButton>
        </FormFooter>
      )}
    </div>
  );
}

/** Download a text file in the browser. */
const download = (name: string, text: string) => {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

export function AccountingExport({
  add,
  staffName,
  role,
}: {
  add: Add;
  staffName: string;
  role: string;
}) {
  const [, redraw] = useState(0);
  const all = periods();
  const [key, setKey] = useState(all[0]?.key ?? "");
  const [editing, setEditing] = useState<GlAccount>();
  const p = all.find((x) => x.key === key) ?? all[0];
  const lines = p ? journal(p) : [],
    t = totalsOf(lines),
    balanced = t.debit === t.credit;
  const history = exportHistory();
  const run = () => {
    const r = exportJournal(staffName, role, p.key);
    if (typeof r === "string") {
      add({ type: "error", title: r });
      return;
    }
    download(r.filename, r.csv);
    add({
      type: "success",
      title: `${r.filename} downloaded`,
      body: p.closed
        ? undefined
        : "This day is not closed yet. Export it again after the night audit.",
    });
    redraw((n) => n + 1);
  };
  return (
    <div>
      <PageHead
        title="Accounting export"
        sub="Each business day as journal lines for the accounting package, from the same totals the night audit keeps. Sales debit the guest ledger; payments credit it."
        actions={
          canEdit(role) ? (
            <MainButton disabled={!lines.length || !balanced} onClick={run}>
              <Download size={16} />
              Export CSV
            </MainButton>
          ) : (
            <StatusPill status="outOfOrder" label="Finance only" />
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs">
          <Field label="Day" htmlFor="ex-day">
            <select
              id="ex-day"
              value={p?.key}
              onChange={(e) => setKey(e.target.value)}
              className={controlClass}
              style={controlStyle()}
            >
              {all.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {p && !p.closed && (
          <p
            className="m-0 pb-2 text-[13px]"
            style={{ color: STATUS.dirty.ink }}
          >
            Not closed yet. The figures can still change until the night audit.
          </p>
        )}
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure
          label="Debits"
          value={naira(t.debit)}
          note={`${lines.filter((l) => l.debit).length} lines`}
          tone="checkedIn"
        />
        <Figure
          label="Credits"
          value={naira(t.credit)}
          note={`${lines.filter((l) => l.credit).length} lines`}
          tone="group"
        />
        <Figure
          label="Balance"
          value={balanced ? "Balanced" : naira(t.debit - t.credit)}
          note={balanced ? "Debits equal credits" : "Will not export"}
          tone={balanced ? "ready" : "vip"}
        />
      </div>
      <DataTable
        rows={lines}
        rowKey={(l) => `${l.ref}-${l.code}-${l.debit}-${l.credit}`}
        rowLabel={(l) =>
          `${l.account}, ${l.debit ? `debit ${naira(l.debit)}` : `credit ${naira(l.credit)}`}`
        }
        empty={{
          title: "Nothing to export",
          body: "Nothing was charged or paid on this day.",
        }}
        columns={[
          {
            label: "Account",
            cell: (l) => (
              <span className="min-w-0">
                <b style={{ color: INK.primary }}>{l.account}</b>
                <span
                  className="block text-[12px]"
                  style={{ color: INK.caption, ...NUM }}
                >
                  {l.code}
                </span>
              </span>
            ),
          },
          { label: "Description", cell: (l) => l.desc, phoneHide: true },
          {
            label: "Reference",
            cell: (l) => <span style={NUM}>{l.ref}</span>,
            phoneHide: true,
          },
          {
            label: "Debit",
            cell: (l) =>
              l.debit ? <span style={NUM}>{naira(l.debit)}</span> : "",
            align: "right",
          },
          {
            label: "Credit",
            cell: (l) =>
              l.credit ? <span style={NUM}>{naira(l.credit)}</span> : "",
            align: "right",
          },
        ]}
      />
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <DetailCard title="Account codes">
          <p className="m-0 mb-2 text-[12px]" style={{ color: INK.caption }}>
            Match each account to the code in the hotel's own chart of accounts.
          </p>
          <ul className="m-0 list-none p-0">
            {glAccounts().map((a) => (
              <li
                key={a.key}
                className="flex items-center justify-between gap-3 border-t py-2.5 first:border-t-0"
                style={{ borderColor: SURFACE.line }}
              >
                <span
                  className="min-w-0 text-[13px]"
                  style={{ color: INK.primary }}
                >
                  {a.name}
                  <span
                    className="ml-2 text-[12px]"
                    style={{ color: INK.caption }}
                  >
                    {a.kind}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <b
                    className="text-[13px]"
                    style={{ ...NUM, color: INK.primary, fontFamily: display }}
                  >
                    {a.code}
                  </b>
                  {canEdit(role) && (
                    <PlainButton className="!h-8" onClick={() => setEditing(a)}>
                      Change
                    </PlainButton>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </DetailCard>
        <DetailCard title="Exported">
          {history.length ? (
            <ul className="m-0 list-none p-0">
              {history.map((h) => (
                <li
                  key={h.id}
                  className="flex items-center justify-between gap-3 border-t py-2.5 text-[13px] first:border-t-0"
                  style={{ borderColor: SURFACE.line }}
                >
                  <span className="min-w-0" style={{ color: INK.primary }}>
                    {h.period}
                    <span
                      className="block text-[12px]"
                      style={{ color: INK.caption }}
                    >
                      {h.id}, {h.lines} lines, by {h.by} at{" "}
                      {h.at.toLocaleTimeString("en-GB", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </span>
                  <StatusPill
                    status={h.closed ? "ready" : "dirty"}
                    label={h.closed ? "Closed day" : "Not closed"}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 py-2 text-[13px]" style={{ color: INK.caption }}>
              Nothing exported yet.
            </p>
          )}
        </DetailCard>
      </div>
      {editing && (
        <CodeDialog
          account={editing}
          onClose={() => setEditing(undefined)}
          onSave={(code) => {
            const r = setGlCode(role, editing.key, code);
            add(
              r
                ? { type: "error", title: r }
                : {
                    type: "success",
                    title: `${editing.name} is now ${code.trim()}`,
                  },
            );
            if (!r) {
              setEditing(undefined);
              redraw((n) => n + 1);
            }
          }}
        />
      )}
    </div>
  );
}

function CodeDialog({
  account,
  onClose,
  onSave,
}: {
  account: GlAccount;
  onClose: () => void;
  onSave: (code: string) => void;
}) {
  const [code, setCode] = useState(account.code);
  return (
    <Dialog
      title={`Code for ${account.name}`}
      sub="The code this account has in the accounting package."
      onClose={onClose}
      footer={
        <>
          <PlainButton onClick={onClose}>Cancel</PlainButton>
          <MainButton onClick={() => onSave(code)}>Save code</MainButton>
        </>
      }
    >
      <Field label="Account code" htmlFor="gl-code">
        <input
          id="gl-code"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className={controlClass}
          style={{ ...controlStyle(), ...NUM }}
        />
      </Field>
    </Dialog>
  );
}

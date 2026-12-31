// Who provides security (IT & System, Setup): the hotel's own staff, an outside guard company, or both; the company's
// licence and contract; and what its guards may do here. IT and hotel managers change it, Security's manager reads it.
import { useState } from "react";
import type { AddToast } from "../../constants";
import { PROVIDERS, guardCompany, guardRules, guards, provider, shortCompany, type GuardCompany } from "../../mock/guardCompany";
import { REMIND_DAYS, daysTo, endWords, saveGuardSetup } from "../../mock/guards";
import { canChangeSetup } from "../../mock/settingsLog";
import { INK, SURFACE, TONE } from "../../tokens";
import { Field, controlClass, controlStyle } from "../../ui";
import { BigChoice } from "../gate/parts";
import { SettingRow, SettingsShell, Switch } from "../settingsPage";

const read = () => ({ provider: provider(), company: { ...guardCompany() }, rules: { ...guardRules() } });
const FIELDS: { k: keyof GuardCompany; label: string; type?: string; hint?: string }[] = [
  { k: "name", label: "Company name" }, { k: "contact", label: "Contact person" }, { k: "phone", label: "Phone, day and night", type: "tel" },
  { k: "licence", label: "NSCDC licence number" }, { k: "licenceEnds", label: "Licence ends", type: "date" }, { k: "contractEnds", label: "Contract ends", type: "date" },
];

export function GuardCompanyPage({ add, role, staffName }: { add: AddToast; role: string; staffName: string }) {
  const may = canChangeSetup(role), [saved, setSaved] = useState(read), [d, setD] = useState(read), [another, setAnother] = useState<boolean>(), [err, setErr] = useState<string | null>(null);
  const uses = d.provider !== "own", here = guards().length, renamed = uses && saved.provider !== "own" && !!saved.company.name && d.company.name.trim() !== saved.company.name;
  const changed = Number(d.provider !== saved.provider) + FIELDS.filter(f => d.company[f.k] !== saved.company[f.k]).length + (["control", "plans"] as const).filter(k => d.rules[k] !== saved.rules[k]).length;
  const leaving = here > 0 && (d.provider === "own" || (renamed && another));
  const save = () => {
    if (renamed && another === undefined) { setErr("Say whether this is a new company or the same one with its name put right."); return; }
    const no = saveGuardSetup({ name: staffName, role }, { ...d, newCompany: renamed && another });
    setErr(no); if (no) return;
    setSaved(read()); setD(read()); setAnother(undefined);
    add({ type: "success", title: "Who provides security is saved", body: leaving ? `${here} ${here === 1 ? "guard" : "guards"} stopped. Their sign-ins are closed.` : undefined });
  };
  const ends = (k: keyof GuardCompany) => { const day = k === "licenceEnds" || k === "contractEnds" ? d.company[k] : ""; if (!day) return; const n = daysTo(day); return n <= REMIND_DAYS ? <span style={{ color: TONE.warning.ink }}>{`${endWords(n)[0].toUpperCase()}${endWords(n).slice(1)}. HR and hotel managers are told.`}</span> : `HR and hotel managers are told ${REMIND_DAYS} days before.`; };
  return <SettingsShell title="Who provides security" sub="The hotel's own staff, an outside company, or both. All of them work under Security." lockedNote={may ? undefined : "IT makes the changes on this page. You can read it."} changed={changed} err={err}
    onDiscard={() => { setD(read()); setAnother(undefined); setErr(null); }} onSave={save} sections={[
      { title: "Who provides it", body: <><div role="radiogroup" aria-label="Who provides security" className="grid gap-3 md:grid-cols-3">{PROVIDERS.map(p => <fieldset key={p.id} disabled={!may} className="m-0 min-w-0 border-0 p-0"><BigChoice on={d.provider === p.id} title={p.name} sub={p.what} onClick={() => setD(x => ({ ...x, provider: p.id }))} /></fieldset>)}</div>
        {leaving && <Warn>Saving stops {here === 1 ? "the guard" : `all ${here} guards`} from {shortCompany(saved.company.name)} at once. Their sign-ins close and any key they hold is asked for. Shifts already worked stay on record, so the company can still be paid.</Warn>}</> },
      ...(uses ? [
        { title: "The company", sub: "Check the licence with NSCDC before the contract starts. The app does not check it.", body: <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{FIELDS.map(f => <div key={f.k}><Field label={f.label} htmlFor={`co-${f.k}`}><input id={`co-${f.k}`} type={f.type ?? "text"} disabled={!may} value={d.company[f.k]} onChange={e => { setD(x => ({ ...x, company: { ...x.company, [f.k]: e.target.value } })); setErr(null); }} className={controlClass} style={controlStyle()} /></Field>
          {ends(f.k) && <p className="m-0 mt-1 text-[12px]" style={{ color: INK.caption }}>{ends(f.k)}</p>}</div>)}</div>
          {renamed && <fieldset className="mt-4 rounded-xl border px-4 py-3" style={{ borderColor: SURFACE.lineStrong }}><legend className="px-1 text-[13px] font-semibold" style={{ color: INK.primary }}>Is this a new company?</legend>
            {([[false, "The same company, with its name put right"], [true, "A new company has taken over"]] as const).map(([v, t]) => <label key={t} className="flex min-h-9 items-center gap-2.5 text-[14px]" style={{ color: INK.primary }}><input type="radio" name="another" checked={another === v} onChange={() => { setAnother(v); setErr(null); }} />{t}</label>)}</fieldset>}</> },
        { title: "What outside guards may do", body: <div>
          <SettingRow small label="Work at the gate and on patrol" hint="Always on."><Switch label="Work at the gate and on patrol" on disabled onChange={() => {}} /></SettingRow>
          <SettingRow small label="Work in the control room, with keys and doors" hint="A master key never goes to an outside guard." dirty={d.rules.control !== saved.rules.control}><Switch label="Work in the control room" on={d.rules.control} disabled={!may} onChange={v => setD(x => ({ ...x, rules: { ...x.rules, control: v } }))} /></SettingRow>
          <SettingRow small label="Let the company's supervisor plan the roster" hint="They move the company's own guards only. The hotel's supervisor is told of each change." dirty={d.rules.plans !== saved.rules.plans}><Switch label="Let the company's supervisor plan the roster" on={d.rules.plans} disabled={!may} onChange={v => setD(x => ({ ...x, rules: { ...x.rules, plans: v } }))} /></SettingRow></div> },
      ] : []),
    ]} />;
}
const Warn = ({ children }: { children: React.ReactNode }) => <p role="status" className="m-0 mt-4 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>{children}</p>;

import { BRAND_COLOR } from "./tokens";
import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { AuthChrome, NEXURA_DEEP, NEXURA_INK } from "./AuthFrame";
import { Field, controlClass, controlStyle } from "./ui";
import { BORDER, ERROR, MUTED, PRIMARY, TEAL, TEAL_INK, TEXT, display } from "./constants";
import { CORE_DEPARTMENTS, DEPARTMENTS } from "./suite/departments";
import { finishSetup, ownerRecoveryCode, saveDepartments, saveOwner, saveProperty, saveRooms } from "./mock/hotelSetup";
import { createAccount } from "./mock/accounts";
import { RecoveryCode } from "./AuthScreens";

const STEPS = ["Owner", "Property", "Rooms", "Departments", "Staff"] as const;
const ROLES = [["MGT", "Hotel manager"], ["FD", "Front desk"], ["RSV", "Reservations"], ["HK", "Housekeeping"], ["MX", "Maintenance"], ["RT", "Restaurant"], ["FIN", "Finance"], ["STH", "Store house"], ["SEC", "Security"], ["IT", "IT"]] as const;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

function Input({ id, label, value, onChange, type = "text", hint }: { id: string; label: string; value: string; onChange: (v: string) => void; type?: string; hint?: string }) {
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <input id={id} aria-label={label} type={type} value={value} onChange={e => onChange(e.target.value)} className={`${controlClass} h-11`} style={controlStyle()} />
    </Field>
  );
}

type TypeRow = { name: string; base: string; rooms: string };
type StaffRow = { name: string; username: string; role: string };

export function SetupWizard({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [code, setCode] = useState(""); // the owner's recovery code, once setup has finished
  const [owner, setOwner] = useState({ name: "", username: "", password: "" });
  const [property, setProperty] = useState({ name: "", address: "", businessDate: today(), legalName: "", tin: "", phone: "", email: "", bankName: "", bankAccountName: "", bankAccountNo: "" });
  const [types, setTypes] = useState<TypeRow[]>([{ name: "Standard", base: "", rooms: "" }]);
  const [depts, setDepts] = useState<string[]>(DEPARTMENTS.filter(d => d.id === "front-office" || d.id === "housekeeping").map(d => d.id));
  const [shifts, setShifts] = useState([{ name: "Morning", start: "07:00", end: "15:00" }, { name: "Afternoon", start: "15:00", end: "23:00" }, { name: "Night", start: "23:00", end: "07:00" }]);
  const [staff, setStaff] = useState<StaffRow>({ name: "", username: "", role: "FD" });
  const [made, setMade] = useState<{ name: string; username: string; temporaryPassword: string }[]>([]);

  const save = (): string | null => {
    if (step === 1) return saveOwner(owner);
    if (step === 2) return saveProperty({ ...property, currency: "NGN" });
    if (step === 3) return saveRooms(types.map(t => ({ name: t.name, base: Math.round(Number(t.base.replace(/[,\s₦]/g, ""))), rooms: t.rooms.split(/[,\s]+/) })));
    if (step === 4) return saveDepartments(depts, shifts);
    return finishSetup();
  };
  const next = () => {
    const reason = save();
    if (reason) { setError(`${reason}.`); return; }
    setError("");
    if (step === 5) setCode(ownerRecoveryCode()); else setStep(step + 1);
  };
  const addStaff = () => {
    const result = createAccount({ name: owner.name, role: "MGT" }, staff);
    if ("reason" in result) { setError(`${result.reason}.`); return; }
    setError("");
    setMade([...made, { name: staff.name.trim(), ...result }]);
    setStaff({ name: "", username: "", role: staff.role });
  };

  if (code) return (
    <AuthChrome kind="staff" label="New hotel setup">
      <section aria-label="Recovery code" className="mx-auto max-w-[560px] px-6 pb-16 pt-10">
        <h1 className="m-0 text-[30px] font-bold leading-tight" style={{ color: TEXT, fontFamily: display, letterSpacing: "-0.02em" }}>{property.name.trim()} is ready</h1>
        <p className="mb-5 mt-2 text-sm" style={{ color: NEXURA_INK }}>Write down your recovery code and keep it somewhere safe. If you forget your password, it is how you, the owner, get back in. It is shown only now.</p>
        <RecoveryCode code={code} />
        <button type="button" onClick={onDone} className="mt-6 h-11 rounded-[10px] px-6 text-sm font-semibold text-white" style={{ backgroundImage: BRAND_COLOR.gradient }}>I have saved it, go to sign in</button>
      </section>
    </AuthChrome>
  );
  return (
    <AuthChrome kind="staff" label="New hotel setup">
      <div className="flex flex-wrap items-start gap-x-14 gap-y-8 px-6 pb-16 pt-6 sm:px-14 sm:pt-9">
      <nav aria-label="Setup steps" className="w-60 shrink-0">
        <h1 className="m-0 text-[30px] font-bold leading-tight" style={{ color: TEXT, fontFamily: display, letterSpacing: "-0.02em" }}>Set up your hotel</h1>
        <p className="mt-2 text-sm" style={{ color: NEXURA_INK }}>Five steps, all on this hotel's own server.</p>
        <ol className="mt-6 space-y-1">
          {STEPS.map((name, i) => {
            const n = i + 1, done = n < step, current = n === step;
            return (
              <li key={name} aria-current={current ? "step" : undefined} className="flex h-10 items-center gap-3 text-sm" style={{ color: current ? NEXURA_DEEP : done ? TEXT : NEXURA_INK, fontWeight: current ? 700 : 500 }}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold" style={done ? { backgroundColor: TEAL, borderColor: TEAL, color: "white" } : current ? { backgroundColor: NEXURA_DEEP, borderColor: NEXURA_DEEP, color: "white" } : { borderColor: "#D5DBEC", backgroundColor: "white" }}>
                  {done ? <Check size={13} /> : n}
                </span>
                {name}
              </li>
            );
          })}
        </ol>
      </nav>

      <section aria-label={`Step ${step} of 5`} className="min-w-0 max-w-[680px] flex-1 basis-[420px] rounded-2xl border bg-white p-6 sm:p-8" style={{ borderColor: "#E6EAF5" }}>
            <p className="text-[13px] font-semibold" style={{ color: TEAL_INK }}>Step {step} of 5</p>
            <h2 className="mt-1 text-[22px] font-bold" style={{ color: TEXT, fontFamily: display, letterSpacing: "-0.01em" }}>{["Who owns this hotel", "About the property", "Room types and rooms", "Departments and shifts", "First staff accounts"][step - 1]}</h2>
            <p className="mt-1 text-sm" style={{ color: NEXURA_INK }}>{[
              "The owner signs in as the hotel manager and can add everyone else.",
              "Shown on bills and reports. You can change these later in Properties & Settings.",
              "One row per room type. List its room numbers separated by commas.",
              "Choose the departments this hotel runs. Shifts are used by rosters and staff keys.",
              "Each person gets a temporary password and chooses their own at first sign-in. You can also do this later from Staff accounts.",
            ][step - 1]}</p>

            <div className="mt-7 space-y-4">
              {step === 1 && <>
                <Input id="owner-name" label="Full name" value={owner.name} onChange={v => setOwner({ ...owner, name: v })} />
                <Input id="owner-username" label="Username" value={owner.username} onChange={v => setOwner({ ...owner, username: v })} hint="Letters and dots, for example kemi.adebayo" />
                <Input id="owner-password" label="Password" type="password" value={owner.password} onChange={v => setOwner({ ...owner, password: v })} hint="At least 8 characters" />
              </>}

              {step === 2 && <>
                <Input id="property-name" label="Property name" value={property.name} onChange={v => setProperty({ ...property, name: v })} />
                <Input id="property-address" label="Address" value={property.address} onChange={v => setProperty({ ...property, address: v })} />
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Currency" htmlFor="property-currency"><input id="property-currency" aria-label="Currency" value="Naira (₦)" readOnly className={`${controlClass} h-11`} style={controlStyle()} /></Field>
                  <Input id="property-date" label="Business date" type="date" value={property.businessDate} onChange={v => setProperty({ ...property, businessDate: v })} />
                </div>
                <fieldset className="m-0 space-y-4 border-0 p-0">
                  <legend className="mb-1 p-0 text-[14px] font-semibold" style={{ color: TEXT }}>For bills and receipts</legend>
                  <p className="m-0 text-[13px]" style={{ color: MUTED }}>Printed on every bill. Leave out what you don't have yet; you can add it later in Hotel details.</p>
                  <div className="grid grid-cols-2 gap-4">
                    {([["legalName", "Registered company name"], ["tin", "Tax number (TIN)"], ["phone", "Phone"], ["email", "Email"], ["bankName", "Bank"], ["bankAccountNo", "Account number"], ["bankAccountName", "Account name"]] as const).map(([k, label]) =>
                      <Input key={k} id={`property-${k}`} label={label} value={property[k]} onChange={v => setProperty({ ...property, [k]: v })} />)}
                  </div>
                </fieldset>
              </>}

              {step === 3 && <>
                <div className="overflow-hidden rounded-[10px] border" style={{ borderColor: BORDER }}>
                  <table className="w-full text-[13px]">
                    <thead><tr className="text-left" style={{ color: MUTED, backgroundColor: "#F8FAFC" }}><th className="px-3 py-2 font-medium">Room type</th><th className="px-3 py-2 font-medium">Price per night (₦)</th><th className="px-3 py-2 font-medium">Room numbers</th><th className="w-10" /></tr></thead>
                    <tbody>
                      {types.map((t, i) => {
                        const set = (patch: Partial<TypeRow>) => setTypes(types.map((r, j) => j === i ? { ...r, ...patch } : r));
                        return (
                          <tr key={i} className="border-t" style={{ borderColor: BORDER }}>
                            <td className="p-2"><input aria-label={`Room type ${i + 1} name`} value={t.name} onChange={e => set({ name: e.target.value })} className={`${controlClass} h-10`} style={controlStyle()} /></td>
                            <td className="p-2"><input aria-label={`Room type ${i + 1} price`} inputMode="numeric" value={t.base} onChange={e => set({ base: e.target.value })} className={`${controlClass} h-10`} style={controlStyle()} /></td>
                            <td className="p-2"><input aria-label={`Room type ${i + 1} rooms`} placeholder="101, 102, 103" value={t.rooms} onChange={e => set({ rooms: e.target.value })} className={`${controlClass} h-10`} style={controlStyle()} /></td>
                            <td className="p-2"><button type="button" aria-label={`Remove room type ${i + 1}`} disabled={types.length === 1} onClick={() => setTypes(types.filter((_, j) => j !== i))} className="flex h-8 w-8 items-center justify-center rounded-lg disabled:opacity-30" style={{ color: MUTED }}><Trash2 size={16} /></button></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <button type="button" onClick={() => setTypes([...types, { name: "", base: "", rooms: "" }])} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-sm font-medium" style={{ borderColor: BORDER, color: TEXT }}><Plus size={14} /> Add room type</button>
              </>}

              {step === 4 && <>
                <fieldset>
                  <legend className="mb-2 text-sm font-medium" style={{ color: TEXT }}>Departments</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {DEPARTMENTS.filter(d => !CORE_DEPARTMENTS.includes(d.id)).map(d => (
                      <label key={d.id} className="flex h-10 cursor-pointer items-center gap-2.5 rounded-[10px] border bg-white px-3 text-sm" style={{ borderColor: depts.includes(d.id) ? TEAL : BORDER, color: TEXT }}>
                        <input type="checkbox" checked={depts.includes(d.id)} onChange={e => setDepts(e.target.checked ? [...depts, d.id] : depts.filter(x => x !== d.id))} />
                        {d.name}
                      </label>
                    ))}
                  </div>
                  <p className="mt-2 text-[13px]" style={{ color: MUTED }}>Communications, HR & Staff, Reports & Insights, IT & System and Properties & Settings are always on.</p>
                </fieldset>
                <fieldset>
                  <legend className="mb-2 text-sm font-medium" style={{ color: TEXT }}>Shifts</legend>
                  <div className="space-y-2">
                    {shifts.map((s, i) => {
                      const set = (patch: Partial<typeof s>) => setShifts(shifts.map((r, j) => j === i ? { ...r, ...patch } : r));
                      return (
                        <div key={i} className="grid grid-cols-[1fr_120px_120px] gap-2">
                          <span className="self-center text-sm" style={{ color: TEXT }}>{s.name}</span>
                          <input aria-label={`${s.name} shift starts`} type="time" value={s.start} onChange={e => set({ start: e.target.value })} className={`${controlClass} h-10`} style={controlStyle()} />
                          <input aria-label={`${s.name} shift ends`} type="time" value={s.end} onChange={e => set({ end: e.target.value })} className={`${controlClass} h-10`} style={controlStyle()} />
                        </div>
                      );
                    })}
                  </div>
                </fieldset>
              </>}

              {step === 5 && <>
                <div className="grid grid-cols-[1fr_1fr_160px_auto] items-end gap-2">
                  <Input id="staff-name" label="Full name" value={staff.name} onChange={v => setStaff({ ...staff, name: v })} />
                  <Input id="staff-username" label="Username" value={staff.username} onChange={v => setStaff({ ...staff, username: v })} />
                  <Field label="Role" htmlFor="staff-role">
                    <select id="staff-role" aria-label="Role" value={staff.role} onChange={e => setStaff({ ...staff, role: e.target.value })} className={`${controlClass} h-11`} style={controlStyle()}>
                      {ROLES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                    </select>
                  </Field>
                  <button type="button" onClick={addStaff} className="h-11 rounded-[10px] border px-4 text-sm font-semibold" style={{ borderColor: BORDER, color: TEXT }}>Add account</button>
                </div>
                {made.length > 0 && (
                  <table className="w-full overflow-hidden rounded-[10px] border text-[13px]" style={{ borderColor: BORDER }}>
                    <thead><tr className="text-left" style={{ color: MUTED, backgroundColor: "#F8FAFC" }}><th className="px-3 py-2 font-medium">Name</th><th className="px-3 py-2 font-medium">Username</th><th className="px-3 py-2 font-medium">Temporary password</th></tr></thead>
                    <tbody>{made.map(m => <tr key={m.username} className="border-t" style={{ borderColor: BORDER, color: TEXT }}><td className="px-3 py-2">{m.name}</td><td className="px-3 py-2">{m.username}</td><td className="px-3 py-2 font-semibold">{m.temporaryPassword}</td></tr>)}</tbody>
                  </table>
                )}
                {made.length > 0 && <p className="text-[13px]" style={{ color: MUTED }}>Write these down now. Temporary passwords are not shown again.</p>}
              </>}

              {error && <p role="alert" className="text-sm font-medium" style={{ color: ERROR }}>{error}</p>}
            </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5" style={{ borderColor: "#E6EAF5" }}>
          <button type="button" onClick={() => { setError(""); setStep(step - 1); }} disabled={step === 1} className="h-11 rounded-[10px] border px-5 text-sm font-medium disabled:opacity-40" style={{ borderColor: "#D5DBEC", color: TEXT }}>Back</button>
          <div className="flex items-center gap-3">
            {step === 5 && made.length === 0 && <span className="text-[13px]" style={{ color: NEXURA_INK }}>You can add staff later</span>}
            <button type="button" onClick={next} className="h-11 rounded-[10px] px-6 text-sm font-semibold text-white" style={{ backgroundImage: BRAND_COLOR.gradient }}>
              {step === 5 ? (made.length ? "Finish setup" : "Skip for now and finish setup") : `Continue to ${STEPS[step].toLowerCase()}`}
            </button>
          </div>
        </div>
      </section>
      </div>
    </AuthChrome>
  );
}

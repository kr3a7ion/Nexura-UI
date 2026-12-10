import { useState } from "react";
import { Check, Plus, Trash } from "@phosphor-icons/react";
import { AuthChrome } from "./AuthFrame";
import { Field, controlClass, controlStyle } from "./ui";
import { BORDER, ERROR, MUTED, PRIMARY, TEAL, TEAL_INK, TEXT, display } from "./constants";
import { CORE_DEPARTMENTS, DEPARTMENTS } from "./suite/departments";
import { finishSetup, saveDepartments, saveOwner, saveProperty, saveRooms } from "./mock/hotelSetup";
import { createAccount } from "./mock/accounts";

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
  const [owner, setOwner] = useState({ name: "", username: "", password: "" });
  const [property, setProperty] = useState({ name: "", address: "", businessDate: today() });
  const [types, setTypes] = useState<TypeRow[]>([{ name: "Standard", base: "", rooms: "" }]);
  const [depts, setDepts] = useState<string[]>(DEPARTMENTS.filter(d => d.id === "front-office" || d.id === "housekeeping").map(d => d.id));
  const [shifts, setShifts] = useState([{ name: "Morning", start: "07:00", end: "15:00" }, { name: "Evening", start: "15:00", end: "23:00" }, { name: "Night", start: "23:00", end: "07:00" }]);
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
    if (step === 5) onDone(); else setStep(step + 1);
  };
  const addStaff = () => {
    const result = createAccount({ name: owner.name, role: "MGT" }, staff);
    if ("reason" in result) { setError(`${result.reason}.`); return; }
    setError("");
    setMade([...made, { name: staff.name.trim(), ...result }]);
    setStaff({ name: "", username: "", role: staff.role });
  };

  return (
    <AuthChrome kind="staff" label="New hotel setup">
      <nav aria-label="Setup steps" className="w-60 shrink-0 border-r bg-white px-4 py-6" style={{ borderColor: BORDER }}>
        <h2 className="mb-4 px-3 text-[15px] font-semibold" style={{ color: TEXT, fontFamily: display }}>Set up your hotel</h2>
        <ol className="space-y-1">
          {STEPS.map((name, i) => {
            const n = i + 1, done = n < step, current = n === step;
            return (
              <li key={name} aria-current={current ? "step" : undefined} className="flex h-10 items-center gap-3 rounded-[10px] px-3 text-sm" style={{ backgroundColor: current ? "#F0FDFA" : undefined, color: current ? TEAL_INK : done ? TEXT : MUTED, fontWeight: current ? 600 : 500 }}>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12px]" style={done ? { backgroundColor: TEAL, borderColor: TEAL, color: "white" } : { borderColor: current ? TEAL : BORDER }}>
                  {done ? <Check size={13} weight="bold" /> : n}
                </span>
                {name}
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex-1 overflow-auto px-10 py-8">
          <div className="max-w-[640px]">
            <p className="text-[13px] font-medium" style={{ color: MUTED }}>Step {step} of 5</p>
            <h1 className="mt-1 text-2xl font-semibold" style={{ color: TEXT, fontFamily: display }}>{["Who owns this hotel", "About the property", "Room types and rooms", "Departments and shifts", "First staff accounts"][step - 1]}</h1>
            <p className="mt-1 text-sm" style={{ color: MUTED }}>{[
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
                            <td className="p-2"><button type="button" aria-label={`Remove room type ${i + 1}`} disabled={types.length === 1} onClick={() => setTypes(types.filter((_, j) => j !== i))} className="flex h-8 w-8 items-center justify-center rounded-lg disabled:opacity-30" style={{ color: MUTED }}><Trash size={16} /></button></td>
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
                  <p className="mt-2 text-[13px]" style={{ color: MUTED }}>HR & Staff, Reports & Insights, IT & System and Properties & Settings are always on.</p>
                </fieldset>
                <fieldset>
                  <legend className="mb-2 text-sm font-medium" style={{ color: TEXT }}>Shifts</legend>
                  <div className="space-y-2">
                    {shifts.map((s, i) => {
                      const set = (patch: Partial<typeof s>) => setShifts(shifts.map((r, j) => j === i ? { ...r, ...patch } : r));
                      return (
                        <div key={i} className="grid grid-cols-[1fr_120px_120px] gap-2">
                          <input aria-label={`Shift ${i + 1} name`} value={s.name} onChange={e => set({ name: e.target.value })} className={`${controlClass} h-10`} style={controlStyle()} />
                          <input aria-label={`Shift ${i + 1} starts`} type="time" value={s.start} onChange={e => set({ start: e.target.value })} className={`${controlClass} h-10`} style={controlStyle()} />
                          <input aria-label={`Shift ${i + 1} ends`} type="time" value={s.end} onChange={e => set({ end: e.target.value })} className={`${controlClass} h-10`} style={controlStyle()} />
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
          </div>
        </div>

        <div className="flex h-16 shrink-0 items-center justify-between border-t bg-white px-10" style={{ borderColor: BORDER }}>
          <button type="button" onClick={() => { setError(""); setStep(step - 1); }} disabled={step === 1} className="h-10 rounded-[10px] border px-4 text-sm font-medium disabled:opacity-40" style={{ borderColor: BORDER, color: TEXT }}>Back</button>
          <div className="flex items-center gap-3">
            {step === 5 && made.length === 0 && <span className="text-[13px]" style={{ color: MUTED }}>You can add staff later</span>}
            <button type="button" onClick={next} className="h-10 rounded-[10px] px-5 text-sm font-semibold text-white" style={{ backgroundColor: PRIMARY }}>
              {step === 5 ? (made.length ? "Finish setup" : "Skip for now and finish setup") : `Continue to ${STEPS[step].toLowerCase()}`}
            </button>
          </div>
        </div>
      </div>
    </AuthChrome>
  );
}

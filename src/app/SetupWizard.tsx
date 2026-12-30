import { BRAND_COLOR, CARD_SHADOW, INK, SURFACE, TONE } from "./tokens";
import { useState } from "react";
import { Check, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { AuthChrome, NEXURA_INK } from "./AuthFrame";
import { Field, controlClass, controlStyle } from "./ui";
import { BORDER, ERROR, MUTED, BLUE, BLUE_INK, TEXT, display } from "./constants";
import { CORE_DEPARTMENTS, DEPARTMENTS } from "./suite/departments";
import { finishSetup, ownerRecoveryCode, roomNumbers, setupDraft, saveDepartments, saveOwner, saveProperty, saveRooms } from "./mock/hotelSetup";
import { createAccount, newAccounts, removeNewAccount, roleOptions } from "./mock/accounts";
import { RecoveryCode } from "./AuthScreens";

const STEPS = ["Owner", "Property", "Rooms", "Departments", "Staff"] as const;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

function Input({ id, label, value, onChange, type = "text", hint }: { id: string; label: string; value: string; onChange: (v: string) => void; type?: string; hint?: string }) {
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <input id={id} aria-label={label} type={type} value={value} onChange={e => onChange(e.target.value)} className={`${controlClass} h-11`} style={controlStyle()} />
    </Field>
  );
}

type TypeRow = { name: string; base: string; rooms: string; beds: string; maxOcc: string };
const NEW_TYPE: TypeRow = { name: "", base: "", rooms: "", beds: "", maxOcc: "2" };
const whole = (v: string) => v.trim() ? Math.round(Number(v.replace(/[,\s₦]/g, ""))) : NaN;
type StaffRow = { name: string; username: string; role: string };

export function SetupWizard({ onDone }: { onDone: () => void }) {
  // A refresh half-way through carries on with what was entered so far.
  const [d] = useState(setupDraft);
  const [step, setStep] = useState(d.departments ? 5 : d.types ? 4 : d.property ? 3 : d.owner ? 2 : 1);
  const [error, setError] = useState("");
  const [code, setCode] = useState(""); // the owner's recovery code, once setup has finished
  const [owner, setOwner] = useState(d.owner ?? { name: "", username: "", password: "" });
  const [property, setProperty] = useState({ name: "", address: "", businessDate: today(), legalName: "", tin: "", phone: "", email: "", bankName: "", bankAccountName: "", bankAccountNo: "", checkIn: "14:00", checkOut: "11:00", ...d.property, depositNights: String(d.property?.depositNights ?? 1) });
  const [types, setTypes] = useState<TypeRow[]>(d.types?.map(t => ({ name: t.name, base: String(t.base), rooms: t.rooms.join(", "), beds: t.beds ?? "", maxOcc: String(t.maxOcc ?? 2) })) ?? [{ ...NEW_TYPE, name: "Standard" }]);
  const [depts, setDepts] = useState<string[]>(d.departments ?? DEPARTMENTS.filter(d => d.id === "front-office" || d.id === "housekeeping").map(d => d.id));
  const [shifts, setShifts] = useState(d.shifts ?? [{ name: "Morning", start: "07:00", end: "15:00" }, { name: "Afternoon", start: "15:00", end: "23:00" }, { name: "Night", start: "23:00", end: "07:00" }]);
  const [staff, setStaff] = useState<StaffRow>({ name: "", username: "", role: "FD" });
  const [copied, setCopied] = useState("");
  const made = newAccounts(), roles = roleOptions(depts);
  // The default role may belong to a department this hotel does not use.
  const staffRole = roles.some(r => r.code === staff.role) ? staff.role : roles[0].code;
  const by = { name: owner.name, role: "MGT" };

  const save = (): string | null => {
    if (step === 1) return saveOwner(owner);
    if (step === 2) return saveProperty({ ...property, currency: "NGN", depositNights: whole(property.depositNights) });
    if (step === 3) return saveRooms(types.map(t => ({ name: t.name, base: whole(t.base), rooms: roomNumbers(t.rooms), beds: t.beds, maxOcc: whole(t.maxOcc) })));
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
    const result = createAccount(by, { ...staff, role: staffRole });
    if ("reason" in result) { setError(`${result.reason}.`); return; }
    setError("");
    setStaff({ name: "", username: "", role: staffRole });
  };
  /** Takes a new account back; to correct one, its details go into the form again. */
  const takeBack = (a: StaffRow, edit: boolean) => {
    const reason = removeNewAccount(by, a.username);
    setError(reason ? `${reason}.` : "");
    setStaff(!reason && edit ? { name: a.name, username: a.username, role: a.role } : { ...staff });
  };
  const copy = (what: string, text: string) => navigator.clipboard.writeText(text).then(() => setCopied(what), () => setError("This browser did not allow copying. Write the passwords down."));
  const signInText = (a: { name: string; username: string; password: string }) => `${a.name}\nUsername: ${a.username}\nTemporary password: ${a.password}`;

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
      <div className="mx-auto flex max-w-[760px] flex-col gap-6 px-4 pb-16 pt-6 sm:px-6 sm:pt-9">
      <nav aria-label="Setup steps">
        <h1 className="m-0 text-[28px] font-bold leading-tight" style={{ color: TEXT, fontFamily: display, letterSpacing: "-0.02em" }}>Set up your hotel</h1>
        <p className="mt-2 text-sm" style={{ color: NEXURA_INK }}>Five steps, all on this hotel's own server.</p>
        {/* The guide's horizontal stepper: done steps fill in, the line between them fills as you go. */}
        <ol className="mt-5 flex items-start">
          {STEPS.map((name, i) => {
            const n = i + 1, done = n < step, current = n === step;
            return (
              <li key={name} aria-current={current ? "step" : undefined} className="flex flex-1 flex-col items-center gap-1.5 text-center">
                <div className="flex w-full items-center">
                  <span className={`h-0.5 flex-1 ${i === 0 ? "invisible" : ""}`} style={{ backgroundColor: n <= step ? BRAND_COLOR.solid : SURFACE.lineStrong }} />
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold transition-colors duration-200 motion-reduce:transition-none"
                    style={done ? { background: BRAND_COLOR.gradient, borderColor: "transparent", color: "white" } : current ? { backgroundColor: "white", borderColor: BRAND_COLOR.solid, color: BRAND_COLOR.solid, boxShadow: `0 0 0 4px ${TONE.info.bg}` } : { backgroundColor: "white", borderColor: SURFACE.lineStrong, color: INK.caption }}>
                    {done ? <Check size={14} aria-label="Done" /> : n}
                  </span>
                  <span className={`h-0.5 flex-1 ${i === STEPS.length - 1 ? "invisible" : ""}`} style={{ backgroundColor: n < step ? BRAND_COLOR.solid : SURFACE.lineStrong }} />
                </div>
                <span className={`text-[12px] sm:text-[13px] ${current ? "" : "sr-only sm:not-sr-only sm:block"}`} style={{ color: current ? INK.primary : done ? INK.secondary : INK.caption, fontWeight: current ? 700 : 500 }}>{name}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      <section aria-label={`Step ${step} of 5`} className="min-w-0 rounded-2xl border bg-white p-5 sm:p-8" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
            <p className="text-[13px] font-semibold" style={{ color: BLUE_INK }}>Step {step} of 5</p>
            <h2 className="mt-1 text-[22px] font-bold" style={{ color: TEXT, fontFamily: display, letterSpacing: "-0.01em" }}>{["Who owns this hotel", "About the property", "Room types and rooms", "Departments and shifts", "First staff accounts"][step - 1]}</h2>
            <p className="mt-1 text-sm" style={{ color: NEXURA_INK }}>{[
              "The owner signs in as the hotel manager and can add everyone else.",
              "Shown on bills and reports. You can change these later in Properties & Settings.",
              "One card for each type of room. Write its room numbers with commas, or a run of rooms as 101-106.",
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
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Currency" htmlFor="property-currency"><input id="property-currency" aria-label="Currency" value="Naira (₦)" readOnly className={`${controlClass} h-11`} style={controlStyle()} /></Field>
                  <Input id="property-date" label="Business date" type="date" value={property.businessDate} onChange={v => setProperty({ ...property, businessDate: v })} />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Input id="property-in" label="Check-in from" type="time" value={property.checkIn} onChange={v => setProperty({ ...property, checkIn: v })} />
                  <Input id="property-out" label="Check-out by" type="time" value={property.checkOut} onChange={v => setProperty({ ...property, checkOut: v })} />
                  <Input id="property-deposit" label="Deposit, in nights" value={property.depositNights} onChange={v => setProperty({ ...property, depositNights: v })} hint="Paid at check-in" />
                </div>
                <fieldset className="m-0 space-y-4 border-0 p-0">
                  <legend className="mb-1 p-0 text-[14px] font-semibold" style={{ color: TEXT }}>For bills and receipts</legend>
                  <p className="m-0 text-[13px]" style={{ color: MUTED }}>Printed on every bill. Leave out what you don't have yet; you can add it later in Hotel details.</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {([["legalName", "Registered company name"], ["tin", "Tax number (TIN)"], ["phone", "Phone"], ["email", "Email"], ["bankName", "Bank"], ["bankAccountNo", "Account number"], ["bankAccountName", "Account name"]] as const).map(([k, label]) =>
                      <Input key={k} id={`property-${k}`} label={label} value={property[k]} onChange={v => setProperty({ ...property, [k]: v })} />)}
                  </div>
                </fieldset>
              </>}

              {step === 3 && <>
                {types.map((t, i) => {
                  const cell = (k: keyof TypeRow, label: string, aria: string, placeholder = "") =>
                    <Field label={label} htmlFor={`type-${i}-${k}`}><input id={`type-${i}-${k}`} aria-label={`Room type ${i + 1} ${aria}`} placeholder={placeholder} value={t[k]} onChange={e => setTypes(types.map((r, j) => j === i ? { ...r, [k]: e.target.value } : r))} className={`${controlClass} h-10`} style={controlStyle()} /></Field>;
                  const n = roomNumbers(t.rooms).length;
                  return (
                    <div key={i} className="space-y-3 rounded-[10px] border p-4" style={{ borderColor: BORDER }}>
                      <div className="flex items-end gap-2">
                        <div className="min-w-0 flex-1">{cell("name", "Room type", "name", "Deluxe")}</div>
                        <button type="button" aria-label={`Remove room type ${i + 1}`} disabled={types.length === 1} onClick={() => setTypes(types.filter((_, j) => j !== i))} className="flex h-10 w-10 items-center justify-center rounded-lg disabled:opacity-30" style={{ color: MUTED }}><Trash2 size={16} /></button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {cell("base", "Price a night (₦)", "price", "25,000")}
                        {cell("beds", "Beds", "beds", "1 double")}
                        {cell("maxOcc", "Guests in a room", "guests")}
                      </div>
                      {cell("rooms", n > 1 ? `Room numbers (${n} rooms)` : "Room numbers", "rooms", "101-106, 108")}
                    </div>
                  );
                })}
                <button type="button" onClick={() => setTypes([...types, { ...NEW_TYPE }])} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-sm font-medium" style={{ borderColor: BORDER, color: TEXT }}><Plus size={14} /> Add room type</button>
              </>}

              {step === 4 && <>
                <fieldset>
                  <legend className="mb-2 text-sm font-medium" style={{ color: TEXT }}>Departments</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {DEPARTMENTS.filter(d => !CORE_DEPARTMENTS.includes(d.id)).map(d => (
                      <label key={d.id} className="flex h-10 cursor-pointer items-center gap-2.5 rounded-[10px] border bg-white px-3 text-sm" style={{ borderColor: depts.includes(d.id) ? BLUE : BORDER, color: TEXT }}>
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
                <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_160px_auto] sm:gap-2">
                  <Input id="staff-name" label="Full name" value={staff.name} onChange={v => setStaff({ ...staff, name: v })} />
                  <Input id="staff-username" label="Username" value={staff.username} onChange={v => setStaff({ ...staff, username: v })} />
                  <Field label="Role" htmlFor="staff-role">
                    <select id="staff-role" aria-label="Role" value={staffRole} onChange={e => setStaff({ ...staff, role: e.target.value })} className={`${controlClass} h-11`} style={controlStyle()}>
                      {roles.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
                    </select>
                  </Field>
                  <button type="button" onClick={addStaff} className="h-11 rounded-[10px] border px-4 text-sm font-semibold" style={{ borderColor: BORDER, color: TEXT }}>Add account</button>
                </div>
                {made.length > 0 && (
                  <div className="overflow-x-auto rounded-[10px] border" style={{ borderColor: BORDER }}><table className="w-full text-[13px]">
                    <thead><tr className="text-left" style={{ color: MUTED, backgroundColor: SURFACE.subtle }}><th className="px-3 py-2 font-medium">Name</th><th className="hidden px-3 py-2 font-medium sm:table-cell">Username</th><th className="px-3 py-2 font-medium"><span className="hidden sm:inline">Temporary password</span><span className="sm:hidden">Password</span></th><th className="px-3 py-2"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>{made.map(m => <tr key={m.username} className="border-t" style={{ borderColor: BORDER, color: TEXT }}><td className="px-3 py-2">{m.name}<span className="block sm:hidden" style={{ color: MUTED }}>{m.username}</span></td><td className="hidden px-3 py-2 sm:table-cell">{m.username}</td><td className="px-3 py-2 font-semibold">{m.password}</td>
                      <td className="px-1 py-1"><span className="flex justify-end">
                        {([["Copy", Copy, () => copy(m.username, signInText(m))], ["Edit", Pencil, () => takeBack(m, true)], ["Remove", Trash2, () => takeBack(m, false)]] as const).map(([label, Icon, act]) =>
                          <button key={label} type="button" aria-label={`${label} ${m.name}`} title={label} onClick={act} className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ color: MUTED }}>{label === "Copy" && copied === m.username ? <Check size={16} /> : <Icon size={16} />}</button>)}
                      </span></td></tr>)}</tbody>
                  </table></div>
                )}
                {made.length > 0 && <div className="flex flex-wrap items-center gap-3">
                  <p className="m-0 text-[13px]" style={{ color: MUTED }}>Copy these or write them down now. Temporary passwords are not shown again.</p>
                  <button type="button" onClick={() => copy("all", made.map(signInText).join("\n\n"))} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-sm font-medium" style={{ borderColor: BORDER, color: TEXT }}>{copied === "all" ? <Check size={14} /> : <Copy size={14} />}{copied === "all" ? "Copied" : "Copy all"}</button>
                </div>}
              </>}

              {error && <p role="alert" className="text-sm font-medium" style={{ color: ERROR }}>{error}</p>}
            </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5" style={{ borderColor: SURFACE.line }}>
          <button type="button" onClick={() => { setError(""); setStep(step - 1); }} disabled={step === 1} className="h-11 rounded-[10px] border px-5 text-sm font-medium disabled:opacity-40" style={{ borderColor: SURFACE.lineStrong, color: TEXT }}>Back</button>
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

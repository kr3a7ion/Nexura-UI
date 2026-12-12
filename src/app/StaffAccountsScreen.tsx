import { useState } from "react";
import { Plus } from "@phosphor-icons/react";
import type { Toast } from "./constants";
import { BORDER, TEXT, MUTED, TEAL_INK, WARNING_INK } from "./constants";
import { PageHeader, BtnP, BtnO } from "./UIKit";
import { Card, Field, Dialog, Segmented, controlClass, controlStyle } from "./ui";
import { accountsAll, accountStatus, createAccount, lockedUsernames, unlockUsername } from "./mock/accounts";

const ROLES = [["MGT", "Hotel manager"], ["FD", "Front desk"], ["RSV", "Reservations"], ["HK", "Housekeeping"], ["MX", "Maintenance"], ["RT", "Restaurant"], ["FIN", "Finance"], ["STH", "Store house"], ["SEC", "Security"], ["IT", "IT"], ["FLT", "Fleet"], ["DRV", "Driver"]] as const;
const FILTERS = ["All", "Waiting for first sign-in", "Active", "Closed"] as const;
const td = "px-3 py-2.5 text-sm";

/** HR, IT and managers register staff: each account starts with a temporary password the person replaces at first sign-in. */
export function StaffAccounts({ add, staffName, role }: { add: (t: Omit<Toast, "id">) => void; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", username: "", role: "FD" });
  const [error, setError] = useState("");
  const [made, setMade] = useState<{ name: string; username: string; temporaryPassword: string } | null>(null);

  const rows = accountsAll().filter(a => a.kind === "staff")
    .filter(a => filter === "All" || accountStatus(a.username) === filter)
    .filter(a => !q || `${a.name} ${a.username}`.toLowerCase().includes(q.trim().toLowerCase()));

  // A username locked after wrong passwords (PRD E7): IT or a manager can open it before its 15 minutes are up.
  const locked = lockedUsernames(), canUnlock = role === "IT" || role === "MGT";
  const unlock = (username: string) => { const why = unlockUsername({ name: staffName, role }, username); add(why ? { type: "error", title: why } : { type: "success", title: `${username} can sign in again` }); redraw(n => n + 1); };
  const save = () => {
    const result = createAccount({ name: staffName, role }, form);
    if ("reason" in result) { setError(`${result.reason}.`); return; }
    setMade({ name: form.name.trim(), ...result });
    add({ type: "success", title: `Account made for ${form.name.trim()}` });
    redraw(n => n + 1);
  };
  const close = () => { setAdding(false); setMade(null); setError(""); setForm({ name: "", username: "", role: form.role }); };

  return <div>
    <PageHeader title="Staff accounts" sub="Who can sign in to this hotel. New accounts get a temporary password; the person chooses their own at first sign-in." actions={<BtnP label="Add account" icon={Plus} onClick={() => setAdding(true)} />} />
    {locked.length > 0 && <div className="mb-4"><Card title={`${locked.length} ${locked.length === 1 ? "username" : "usernames"} locked`} sub="Too many wrong passwords. Each opens again by itself after 15 minutes." flush>
      <table className="w-full"><tbody>{locked.map(u => <tr key={u.username} style={{ borderTop: `1px solid ${BORDER}` }}>
        <td className={td} style={{ color: TEXT, fontWeight: 600 }}>{u.username}</td>
        <td className={td} style={{ color: MUTED }}>Opens again at {new Date(u.until).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</td>
        <td className={`${td} text-right`}>{canUnlock && <BtnO label={`Unlock ${u.username}`} onClick={() => unlock(u.username)} />}</td>
      </tr>)}</tbody></table>
    </Card></div>}
    <Card flush>
      <div className="flex flex-wrap items-center gap-3 px-4 py-3" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <input aria-label="Search accounts" placeholder="Search by name or username" value={q} onChange={e => setQ(e.target.value)} className={`${controlClass} h-10 max-w-[280px]`} style={controlStyle()} />
        <Segmented label="Show" options={FILTERS} value={filter} onChange={setFilter} />
        <span className="ml-auto text-[13px]" style={{ color: MUTED }}>{rows.length} {rows.length === 1 ? "account" : "accounts"}</span>
      </div>
      {rows.length === 0 ? <p className="px-6 py-6 text-sm" style={{ color: MUTED }}>No accounts match. Clear the search or choose All.</p> :
      <table className="w-full">
        <thead><tr className="text-left text-[13px]" style={{ color: MUTED }}>{["Name", "Username", "Role", "Status"].map(h => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr></thead>
        <tbody>{rows.map(a => {
          const status = accountStatus(a.username);
          return <tr key={a.username} style={{ borderTop: `1px solid ${BORDER}` }}>
            <td className={td} style={{ color: TEXT, fontWeight: 600 }}>{a.name}</td>
            <td className={td} style={{ color: TEXT }}>{a.username}</td>
            <td className={td} style={{ color: TEXT }}>{a.roleName}</td>
            <td className={td} style={{ color: status === "Active" ? TEAL_INK : WARNING_INK, fontWeight: 500 }}>{status}</td>
          </tr>;
        })}</tbody>
      </table>}
    </Card>

    {adding && <Dialog title={made ? "Account made" : "Add account"} sub={made ? undefined : "The person signs in with this username and a temporary password."} onClose={close}
      footer={made ? <BtnP label="Done" onClick={close} /> : <><BtnO label="Cancel" onClick={close} /><BtnP label="Make account" onClick={save} /></>}>
      {made ? <div className="space-y-3">
        <p className="text-sm" style={{ color: TEXT }}>Give {made.name} these details. The temporary password is shown only now.</p>
        <div className="rounded-[10px] border px-4 py-3 text-sm" style={{ borderColor: BORDER }}>
          <div className="flex justify-between py-1"><span style={{ color: MUTED }}>Username</span><span style={{ color: TEXT, fontWeight: 600 }}>{made.username}</span></div>
          <div className="flex justify-between py-1"><span style={{ color: MUTED }}>Temporary password</span><span data-testid="temporary-password" style={{ color: TEXT, fontWeight: 600 }}>{made.temporaryPassword}</span></div>
        </div>
        <BtnO label="Copy details" onClick={() => { navigator.clipboard?.writeText(`${made.username} ${made.temporaryPassword}`).catch(() => {}); add({ type: "info", title: "Copied" }); }} />
      </div> : <div className="space-y-4">
        <Field label="Full name" htmlFor="acct-name"><input id="acct-name" aria-label="Full name" value={form.name} onChange={e => { setForm({ ...form, name: e.target.value }); setError(""); }} className={`${controlClass} h-11`} style={controlStyle()} /></Field>
        <Field label="Username" htmlFor="acct-username" hint="Letters and dots, for example tola.bello"><input id="acct-username" aria-label="Username" value={form.username} onChange={e => { setForm({ ...form, username: e.target.value }); setError(""); }} className={`${controlClass} h-11`} style={controlStyle()} /></Field>
        <Field label="Role" htmlFor="acct-role" error={error || undefined}>
          <select id="acct-role" aria-label="Role" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} className={`${controlClass} h-11`} style={controlStyle()}>
            {ROLES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </Field>
      </div>}
    </Dialog>}
  </div>;
}

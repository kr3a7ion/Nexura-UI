import { useState } from "react";
import { Plus } from "lucide-react";
import type { Toast } from "./constants";
import { INK, SURFACE } from "./tokens";
import { Field, Dialog, controlClass, controlStyle, useShortcuts } from "./ui";
import { NUM, StatusPill } from "./suite/glass";
import { MainButton, PageHead, PlainButton } from "./suite/kit";
import { DataTable, DetailCard, FilterBar } from "./suite/layouts";
import { accountsAll, accountStatus, createAccount, lockedUsernames, resetPassword, unlockUsername } from "./mock/accounts";

const ROLES = [["MGT", "Hotel manager"], ["FD", "Front desk"], ["RSV", "Reservations"], ["HK", "Housekeeping"], ["MX", "Maintenance"], ["RT", "Restaurant"], ["FIN", "Finance"], ["STH", "Store house"], ["SEC", "Security"], ["IT", "IT"], ["FLT", "Fleet"], ["DRV", "Driver"]] as const;
const FILTERS = ["All", "Waiting for first sign-in", "Active", "Closed"] as const;

/** HR, IT and managers register staff: each account starts with a temporary password the person replaces at first sign-in. */
export function StaffAccounts({ add, staffName, role }: { add: (t: Omit<Toast, "id">) => void; staffName: string; role: string }) {
  const [, redraw] = useState(0);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", username: "", role: "FD" });
  const [error, setError] = useState("");
  const [made, setMade] = useState<{ name: string; username: string; temporaryPassword: string; reset?: boolean } | null>(null);
  const [resetting, setResetting] = useState<{ name: string; username: string } | null>(null);

  useShortcuts({ n: () => setAdding(true) });
  const staff = accountsAll().filter(a => a.kind === "staff");
  const rows = staff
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
  const reset = () => {
    const { name, username } = resetting!, result = resetPassword({ name: staffName, role }, username);
    setResetting(null);
    if ("reason" in result) { add({ type: "error", title: `${result.reason}.` }); return; }
    setMade({ name, ...result, reset: true });
    redraw(n => n + 1);
  };
  const close = () => { setAdding(false); setMade(null); setError(""); setForm({ name: "", username: "", role: form.role }); };

  return <div>
    <PageHead title="Staff accounts" sub="Who can sign in to this hotel. New accounts get a temporary password; the person chooses their own at first sign-in." actions={<MainButton onClick={() => setAdding(true)}><Plus size={16} />Add account</MainButton>} />
    {locked.length > 0 && <div className="mb-4"><DetailCard title={`${locked.length} ${locked.length === 1 ? "username" : "usernames"} locked`}>
      <p className="m-0 mb-2 text-[12px]" style={{ color: INK.caption }}>Too many wrong passwords. Each opens again by itself after 15 minutes.</p>
      {locked.map(u => <div key={u.username} className="flex flex-wrap items-center justify-between gap-2 border-t py-2.5 text-[13px] first:border-t-0" style={{ borderColor: SURFACE.line }}>
        <span><b style={{ color: INK.primary }}>{u.username}</b><span className="ml-2" style={{ color: INK.caption }}>Opens again at {new Date(u.until).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span></span>
        {canUnlock && <PlainButton onClick={() => unlock(u.username)}>Unlock {u.username}</PlainButton>}
      </div>)}
    </DetailCard></div>}
    <FilterBar query={q} onQuery={setQ} placeholder="Search by name or username"
      chips={FILTERS.map(f => ({ id: f, label: f, count: staff.filter(a => f === "All" || accountStatus(a.username) === f).length }))} chip={filter} onChip={setFilter} />
    <DataTable rows={rows} rowKey={a => a.username} rowLabel={a => `${a.name}, ${a.username}, ${accountStatus(a.username)}`}
      empty={{ title: "No accounts match", body: "Clear the search or choose All." }}
      columns={[
        { label: "Name", cell: a => <b style={{ color: INK.primary }}>{a.name}</b> },
        { label: "Username", cell: a => <span style={NUM}>{a.username}</span> },
        { label: "Role", cell: a => a.roleName, phoneHide: true },
        { label: "Status", cell: a => { const st = accountStatus(a.username); return <StatusPill status={st === "Active" ? "ready" : st === "Closed" ? "outOfOrder" : "inspect"} label={st} />; } },
        { label: "", align: "right", cell: a => a.closed || a.name === staffName ? null : <PlainButton aria-label={`Reset ${a.name}'s password`} onClick={() => setResetting({ name: a.name, username: a.username })}>Reset password</PlainButton> },
      ]} />

    {resetting && <Dialog title={`Reset ${resetting.name}'s password?`} sub="Their current password stops working at once. They get a new temporary one and choose their own when they sign in." onClose={() => setResetting(null)}
      footer={<><PlainButton onClick={() => setResetting(null)}>Cancel</PlainButton><MainButton onClick={reset}>Reset password</MainButton></>}>{null}</Dialog>}

    {(adding || made) && <Dialog title={made ? made.reset ? "Password reset" : "Account made" : "Add account"} sub={made ? undefined : "The person signs in with this username and a temporary password."} onClose={close}
      footer={made ? <MainButton onClick={close}>Done</MainButton> : <><PlainButton onClick={close}>Cancel</PlainButton><MainButton onClick={save}>Make account</MainButton></>}>
      {made ? <div className="space-y-3">
        <p className="text-sm" style={{ color: INK.primary }}>Give {made.name} these details. The temporary password is shown only now.</p>
        <div className="rounded-[10px] border px-4 py-3 text-sm" style={{ borderColor: SURFACE.line }}>
          <div className="flex justify-between py-1"><span style={{ color: INK.caption }}>Username</span><span style={{ color: INK.primary, fontWeight: 600 }}>{made.username}</span></div>
          <div className="flex justify-between py-1"><span style={{ color: INK.caption }}>Temporary password</span><span data-testid="temporary-password" style={{ color: INK.primary, fontWeight: 600 }}>{made.temporaryPassword}</span></div>
        </div>
        <PlainButton onClick={() => { navigator.clipboard?.writeText(`${made.username} ${made.temporaryPassword}`).catch(() => {}); add({ type: "info", title: "Copied" }); }}>Copy details</PlainButton>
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

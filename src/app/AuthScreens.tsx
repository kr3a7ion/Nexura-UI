import { APP_NAME } from "./brand/name";
import { BRAND_COLOR, TONE } from "./tokens";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { BLUE, ERROR, SUCCESS, BORDER, TEXT, MUTED, SUBTLE } from "./constants";
import { AuthFrame, greeting } from "./AuthFrame";
import { type LoginAccount, type LoginKind } from "./mock/staffLogin";
import { changePassword, hasRecoveryCode, lockedUntil, recoverAccount, signIn, triesLeft } from "./mock/accounts";

function AuthLayout({ kind, title, sub, children, extra, align }: { kind: LoginKind; title: string; sub: string; children: ReactNode; extra?: ReactNode; align?: "left" | "right" }) {
  return <AuthFrame kind={kind} title={title} sub={sub} status={extra} align={align}>{children}</AuthFrame>;
}

function PasswordField({ id, label, value, onChange, invalid, autoFocus, autoComplete = "current-password" }: { id: string; label: string; value: string; onChange: (value: string) => void; invalid?: boolean; autoFocus?: boolean; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[13px] font-medium" style={{ color: TEXT }}>{label}</label>
      <div className={`flex h-12 items-center gap-2 rounded-[10px] border bg-white px-3.5 focus-within:ring-1 ${invalid ? "border-[var(--danger-solid)] focus-within:ring-[var(--danger-solid)]" : "border-[var(--border-hairline)] focus-within:border-[var(--net-syncing)] focus-within:ring-[var(--net-syncing)]"}`}>
        <input aria-label={label} id={id} type={show ? "text" : "password"} value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} autoFocus={autoFocus} aria-invalid={invalid} className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none" style={{ color: TEXT }} />
        <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? "Hide password" : "Show password"} className="text-[13px] font-medium" style={{ color: TONE.info.ink }}>{show ? "Hide" : "Show"}</button>
      </div>
    </div>
  );
}

function SubmitButton({ children, disabled }: { children: ReactNode; disabled?: boolean }) {
  return <button type="submit" disabled={disabled} className="h-12 w-full rounded-[10px] px-8 text-[15px] font-semibold text-white sm:w-auto transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--net-syncing)] disabled:cursor-not-allowed disabled:bg-[var(--border-hairline)] disabled:text-[var(--text-muted)] disabled:hover:opacity-100" style={disabled ? undefined : { backgroundImage: BRAND_COLOR.gradient }}>{children}</button>;
}

const Note = ({ children }: { children: ReactNode }) => <p className="text-[13px]" style={{ color: MUTED }}>{children}</p>;
const ErrorText = ({ children }: { children: ReactNode }) => <p role="alert" className="text-sm font-medium leading-relaxed" style={{ color: ERROR }}>{children}</p>;
/** Time left on a lock as minutes and seconds, such as 14:32. */
export const countdown = (ms: number) => { const sec = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`; };
const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function LoginScreen({ kind, onLogin }: { kind: LoginKind; onLogin: (account: LoginAccount, mustChange: boolean) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [, redraw] = useState(0);
  const until = lockedUntil(username);
  const locked = until > 0;
  // While locked, redraw every second: the countdown runs live and the button comes back by itself when the lock ends.
  useEffect(() => { if (!until) return; const t = window.setInterval(() => redraw(n => n + 1), 1000); return () => window.clearInterval(t); }, [until]);
  const helper = kind === "staff" ? "ask your manager to reset your password" : `contact ${APP_NAME} support`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy || locked) return;
    if (!username.trim() || !password) { setError("Enter your username and password."); return; }
    const result = signIn(username, password, kind);
    if (!result.ok) {
      const left = triesLeft(username);
      setError(lockedUntil(username) ? "" : result.reason === "Wrong username or password" ? `Wrong username or password. ${left} ${left === 1 ? "try" : "tries"} left.` : `${result.reason}.`);
      setPassword("");
      return;
    }
    setBusy(true);
    // Brief pause so the "Signing in…" state is visible; the real server call replaces this.
    window.setTimeout(() => onLogin(result.account, result.mustChange), 500);
  };

  if (recovering) return <RecoverScreen onBack={() => setRecovering(false)} />;
  return (
    <AuthLayout kind={kind} align="right" title={kind === "staff" ? `${greeting()}. Sign in.` : "Owner sign-in"} sub={kind === "staff" ? "Use the username and password your manager gave you." : `For hotel owners and ${APP_NAME} platform admins.`}>
      <form onSubmit={submit} noValidate className="space-y-[18px]">
        <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="login-username" className="mb-2 block text-[13px] font-medium" style={{ color: TEXT }}>Username</label>
          <input aria-label="Username" id="login-username" value={username} onChange={e => { setUsername(e.target.value); setError(""); }} autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus className="h-12 w-full rounded-[10px] border border-[var(--border-hairline)] bg-white px-3.5 text-[15px] outline-none focus:border-[var(--net-syncing)] focus:ring-1 focus:ring-[var(--net-syncing)]" style={{ color: TEXT }} />
        </div>
        <PasswordField id="login-password" label="Password" value={password} onChange={v => { setPassword(v); setError(""); }} invalid={!!error && !!username.trim()} />
        </div>
        {locked
          ? <ErrorText>Too many wrong tries, so this username is locked. Try again in <b role="timer" aria-live="off" style={{ fontVariantNumeric: "tabular-nums" }}>{countdown(until - Date.now())}</b> (at {clock(until)}), or {helper}.</ErrorText>
          : error && <ErrorText>{error}</ErrorText>}
        <SubmitButton disabled={locked || busy}>{busy ? "Signing in…" : "Sign in"}</SubmitButton>
        <Note>Forgot your password? {kind === "staff" ? "Ask your manager, HR or IT to reset it." : `Contact ${APP_NAME} support.`}
          {kind === "staff" && hasRecoveryCode() && <> Own this hotel? <button type="button" onClick={() => setRecovering(true)} className="font-medium underline underline-offset-4" style={{ color: TONE.info.ink }}>Use your recovery code</button>.</>}</Note>
      </form>
    </AuthLayout>
  );
}

/** The owner's way back in when no other manager can reset their password: the code shown at the end of setup. */
function RecoverScreen({ onBack }: { onBack: () => void }) {
  const [f, setF] = useState({ username: "", code: "", password: "" });
  const [error, setError] = useState("");
  const [newCode, setNewCode] = useState("");
  const set = (k: keyof typeof f) => (v: string) => { setF(p => ({ ...p, [k]: v })); setError(""); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = recoverAccount(f.username, f.code, f.password);
    if ("reason" in result) setError(`${result.reason}.`); else setNewCode(result.newCode);
  };
  const text = (id: string, label: string, key: "username" | "code") => (
    <div>
      <label htmlFor={id} className="mb-2 block text-[13px] font-medium" style={{ color: TEXT }}>{label}</label>
      <input id={id} value={f[key]} onChange={e => set(key)(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} className="h-12 w-full rounded-[10px] border border-[var(--border-hairline)] bg-white px-3.5 text-[15px] outline-none focus:border-[var(--net-syncing)] focus:ring-1 focus:ring-[var(--net-syncing)]" style={{ color: TEXT }} />
    </div>
  );
  if (newCode) return (
    <AuthLayout kind="staff" align="right" title="Your password is changed" sub="The old recovery code no longer works. Keep this new one somewhere safe.">
      <div className="space-y-[18px]">
        <RecoveryCode code={newCode} />
        <button type="button" onClick={onBack} className="h-12 rounded-[10px] px-8 text-[15px] font-semibold text-white" style={{ backgroundImage: BRAND_COLOR.gradient }}>I have saved it, go to sign in</button>
      </div>
    </AuthLayout>
  );
  return (
    <AuthLayout kind="staff" align="right" title="Use your recovery code" sub="The code shown when this hotel was set up. Choose a new password with it.">
      <form onSubmit={submit} noValidate className="space-y-[18px]">
        {text("recover-username", "Username", "username")}
        {text("recover-code", "Recovery code", "code")}
        <PasswordField id="recover-password" label="New password" value={f.password} onChange={set("password")} autoComplete="new-password" />
        {error && <ErrorText>{error}</ErrorText>}
        <SubmitButton>Change password</SubmitButton>
        <Note><button type="button" onClick={onBack} className="font-medium underline underline-offset-4" style={{ color: TONE.info.ink }}>Back to sign in</button></Note>
      </form>
    </AuthLayout>
  );
}

export const RecoveryCode = ({ code }: { code: string }) => (
  <p data-testid="recovery-code" className="m-0 rounded-[10px] border bg-white px-4 py-4 text-center text-[20px] font-bold tracking-[0.08em]" style={{ borderColor: BORDER, color: TEXT }}>{code}</p>
);

export function ForceChangePasswordScreen({ kind = "staff", username, temporaryPassword, onComplete }: { kind?: LoginKind; username: string; temporaryPassword: string; onComplete: (password: string) => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState("");
  const requirements = [
    { label: "At least 8 characters", ok: password.length >= 8 },
    { label: "Has a number", ok: /\d/.test(password) },
    { label: "Different from the temporary password", ok: password.length > 0 && password !== temporaryPassword },
    { label: "Both passwords match", ok: password.length > 0 && password === confirm },
  ];
  const ready = requirements.every(item => item.ok);
  return (
    <AuthLayout kind={kind} title="Choose your own password" sub="Your manager gave you a temporary password. Replace it with one only you know.">
      <form onSubmit={e => { e.preventDefault(); if (!ready) return; const reason = changePassword(username, temporaryPassword, password); if (reason) setError(`${reason}.`); else onComplete(password); }} noValidate className="space-y-[18px]">
        <PasswordField id="new-password" label="New password" value={password} onChange={setPassword} autoFocus autoComplete="new-password" />
        <PasswordField id="confirm-password" label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        <ul className="space-y-2">
          {requirements.map(item => (
            <li key={item.label} className="flex items-center gap-2 text-[13px]" style={{ color: item.ok ? TEXT : MUTED }}>
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.ok ? SUCCESS : SUBTLE }} />
              {item.label}<span className="sr-only">{item.ok ? " (done)" : " (not yet)"}</span>
            </li>
          ))}
        </ul>
        {error && <ErrorText>{error}</ErrorText>}
        <SubmitButton disabled={!ready}>Save password and continue</SubmitButton>
        <Note>You will use this password from now on.</Note>
      </form>
    </AuthLayout>
  );
}

// Covers the app after 15 minutes without activity. The app stays mounted underneath, so work in progress is kept.
export function LockScreen({ account, onUnlock, onSignOut }: { account: LoginAccount; onUnlock: () => void; onSignOut: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = signIn(account.username, password, account.kind);
    if (result.ok) { onUnlock(); return; }
    if (lockedUntil(account.username)) { onSignOut(); return; }
    setError(`Wrong password. ${triesLeft(account.username)} tries left, or sign out.`); setPassword("");
  };
  return (
    <div className="fixed inset-0 z-[100] overflow-auto bg-white">
      <AuthLayout kind={account.kind} title="Screen locked" sub={`${account.name}, ${account.roleName}. Enter your password to carry on where you stopped.`}>
        <form onSubmit={submit} noValidate className="space-y-[18px]">
          <PasswordField id="unlock-password" label="Password" value={password} onChange={v => { setPassword(v); setError(""); }} invalid={!!error} autoFocus />
          {error && <ErrorText>{error}</ErrorText>}
          <SubmitButton>Unlock</SubmitButton>
          <Note>Not you? <button type="button" onClick={onSignOut} className="font-medium underline underline-offset-4" style={{ color: TONE.info.ink }}>Sign out</button> to let someone else in.</Note>
        </form>
      </AuthLayout>
    </div>
  );
}

const HOTELS = [["All hotels", "Portfolio overview"], ["Grand Palms Hotel", "Abuja"], ["Grand Palms Ikoyi", "Lagos"], ["Grand Palms GRA", "Port Harcourt"]];

export function ChooseHotelScreen({ account, onContinue, onSignOut }: { account: LoginAccount; onContinue: (hotel: string) => void; onSignOut: () => void }) {
  const [hotel, setHotel] = useState(HOTELS[0][0]);
  return (
    <AuthLayout kind="cloud" title="Choose a hotel" sub="You own more than one. Figures for other hotels are as of their last sync.">
      <form onSubmit={e => { e.preventDefault(); onContinue(hotel); }} className="space-y-[18px]">
        <fieldset className="space-y-2.5">
          <legend className="sr-only">Hotel</legend>
          {HOTELS.map(([name, place]) => (
            <label key={name} className="flex cursor-pointer flex-col rounded-[10px] border bg-white px-4 py-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--net-syncing)]" style={hotel === name ? { borderColor: BLUE, boxShadow: `0 0 0 1px ${BLUE}` } : { borderColor: BORDER }}>
              <input type="radio" name="hotel" value={name} checked={hotel === name} onChange={() => setHotel(name)} className="sr-only" />
              <span className="text-[15px] font-semibold" style={{ color: TEXT }}>{name}</span>
              <span className="text-[13px]" style={{ color: MUTED }}>{place}</span>
            </label>
          ))}
        </fieldset>
        <SubmitButton>Continue</SubmitButton>
        <Note>Signed in as {account.username}. Not you? <button type="button" onClick={onSignOut} className="font-medium underline underline-offset-4" style={{ color: TONE.info.ink }}>Sign out</button>.</Note>
      </form>
    </AuthLayout>
  );
}

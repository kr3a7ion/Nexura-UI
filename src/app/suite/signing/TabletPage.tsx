// The page a guest signs on (#sign), and the practice pad (#sign-pad). It opens without the rest of the app: a tablet at the
// desk holds one card at a time and can reach no booking, guest or bill. src/main.tsx chooses between this and the app.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, PenLine, Tablet, type LucideIcon } from "lucide-react";
import { isSignature, openLink, PAD_TOKEN, REQUEST_MINUTES, type CardToSign, type FromDevice, type ToDevice } from "../../mock/signLink";
import { INK, STATUS, SURFACE, TONE } from "../../tokens";
import { Field, controlClass, controlStyle } from "../../ui";
import { MainButton } from "../kit";
import { SignaturePad } from "../Signature";
import { Agree, CardFace, GuestBar, GuestHeading } from "./CardFace";

type Paired = { token: string; desk: string; hotel: string };
const KEY = "sign-tablet";
const readPaired = (): Paired | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null") as Paired | null; } catch { return null; } };
const keepPaired = (p: Paired | null) => { try { if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY); } catch { /* it asks for a code again next time */ } };
/** Not every browser tells its battery. */
const battery = async () => { try { return Math.round((await (navigator as { getBattery?: () => Promise<{ level: number }> }).getBattery!()).level * 100); } catch { return undefined; } };

const Page = ({ children }: { children: ReactNode }) => <main className="flex min-h-full flex-col" style={{ backgroundColor: SURFACE.canvas, color: INK.primary }}>{children}</main>;
const Calm = ({ icon: Icon, done = false, title, children }: { icon: LucideIcon; done?: boolean; title: string; children: ReactNode }) =>
  <Page><div role="status" className="flex flex-1 flex-col items-center justify-center gap-1.5 px-6 text-center">
    <span className="mb-3 flex h-16 w-16 items-center justify-center rounded-[20px]" style={done ? { backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink } : { backgroundColor: STATUS.checkedIn.pill, color: STATUS.checkedIn.ink }}><Icon size={30} aria-hidden="true" /></span>
    <GuestHeading large>{title}</GuestHeading><div className="text-[16px]" style={{ color: INK.secondary }}>{children}</div></div></Page>;

/** Keeps the line to the desk open for as long as the page is. */
function useLine(hear: (m: ToDevice) => void) {
  const latest = useRef(hear), line = useRef<ReturnType<typeof openLink<FromDevice, ToDevice>>>(undefined); latest.current = hear;
  useEffect(() => { const l = openLink<FromDevice, ToDevice>("device", m => latest.current(m)); line.current = l; return () => l.close(); }, []);
  return (m: FromDevice) => line.current?.send(m);
}

function PairPage({ typed, setTyped, problem, busy, onPair }: { typed: string; setTyped: (v: string) => void; problem: string; busy: boolean; onPair: () => void }) {
  return <Page><form className="m-auto w-full max-w-[420px] px-6 py-10" onSubmit={e => { e.preventDefault(); onPair(); }}>
    <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-[18px]" style={{ backgroundColor: STATUS.checkedIn.pill, color: STATUS.checkedIn.ink }}><Tablet size={26} aria-hidden="true" /></span>
    <GuestHeading large>Pair this tablet with a desk</GuestHeading>
    <p className="mb-5 mt-1.5 text-[15px]" style={{ color: INK.secondary }}>On the desk's computer, IT opens Devices, chooses the desk and presses Pair a tablet. Type the code it shows.</p>
    <Field label="Pairing code" htmlFor="sign-code" error={problem || undefined}><input id="sign-code" value={typed} onChange={e => setTyped(e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={8} className={controlClass} style={{ ...controlStyle(!!problem), fontSize: 24, letterSpacing: "0.18em", height: 56 }} /></Field>
    <MainButton type="submit" className="w-full mt-4 !h-[52px] !text-[16px]" disabled={typed.trim().length < 8 || busy}>{busy ? "Asking the desk" : "Pair this tablet"}</MainButton>
  </form></Page>;
}

export function TabletPage() {
  const [paired, setPaired] = useState(readPaired), [typed, setTyped] = useState(() => (/^#sign\/([a-z0-9]{8})$/i.exec(window.location.hash)?.[1] ?? "").toUpperCase());
  const [problem, setProblem] = useState(""), [busy, setBusy] = useState(false);
  const [request, setRequest] = useState<CardToSign | null>(null), [drawing, setDrawing] = useState(""), [sending, setSending] = useState(false), [thanks, setThanks] = useState("");
  const showing = useRef<string>(undefined); showing.current = request?.id;
  const clear = () => { setRequest(null); setDrawing(""); setSending(false); };
  const send = useLine(m => {
    if (m.kind === "paired" || m.kind === "refused") {
      if (!busy || m.code !== typed) return;
      setBusy(false);
      if (m.kind === "refused") return setProblem(m.why);
      const p = { token: m.token, desk: m.desk, hotel: m.hotel }; keepPaired(p); setPaired(p); setProblem(""); setTyped(""); window.history.replaceState(null, "", "#sign");
      return;
    }
    if (!paired || m.token !== paired.token) return;
    if (m.kind === "unpaired") { keepPaired(null); setPaired(null); setThanks(""); clear(); }
    else if (m.kind === "ping") void here();
    else if (m.kind === "clear") clear();
    else if (m.kind === "saved") { if (m.id === showing.current) { setThanks((request?.guest ?? "").split(" ")[0]); clear(); } }
    else if (m.request.id !== showing.current) { setThanks(""); setDrawing(""); setSending(false); setRequest(m.request); window.scrollTo(0, 0); }
  });
  const here = async () => { if (paired) send({ kind: "here", token: paired.token, showing: showing.current, battery: await battery() }); };
  useEffect(() => { void here(); }, [paired?.token]);
  // The desk hears that the guest has the card, and a card never stays on the page for longer than its time.
  useEffect(() => {
    if (!request || !paired) return;
    send({ kind: "shown", token: paired.token, id: request.id });
    const t = window.setTimeout(clear, REQUEST_MINUTES * 60_000); return () => window.clearTimeout(t);
  }, [request?.id]);
  useEffect(() => {
    if (!sending || !request || !paired) return;
    const go = () => send({ kind: "signed", token: paired.token, id: request.id, drawing });
    go(); const t = window.setInterval(go, 3000); return () => window.clearInterval(t);
  }, [sending]);
  useEffect(() => { if (!thanks) return; const t = window.setTimeout(() => setThanks(""), 8000); return () => window.clearTimeout(t); }, [thanks]);
  useEffect(() => { if (!busy) return; const t = window.setTimeout(() => { setBusy(false); setProblem("The desk did not answer. Keep the hotel's app open on the desk's computer, then try again."); }, 5000); return () => window.clearTimeout(t); }, [busy]);

  if (!paired) return <PairPage typed={typed} setTyped={v => { setTyped(v); setProblem(""); }} problem={problem} busy={busy} onPair={() => { setBusy(true); setProblem(""); send({ kind: "pair", code: typed }); }} />;
  if (thanks) return <Calm icon={Check} done title={`Thank you, ${thanks}`}>You can hand the tablet back to the desk.</Calm>;
  const card = request?.card; if (!card) return <Calm icon={PenLine} title={`Welcome to ${paired.hotel}`}>Your card shows here when it is ready to sign.</Calm>;
  return <Page>
    <GuestBar hotel={paired.hotel}><span className="text-[14px]" style={{ color: INK.secondary }}>{paired.desk}</span></GuestBar>
    <div className="grid flex-1 content-start gap-8 px-5 py-7 sm:px-9 lg:grid-cols-[610px_minmax(0,1fr)]">
      <div className="min-w-0"><GuestHeading large>Registration card</GuestHeading><div className="mt-3.5"><CardFace card={card} /></div></div>
      <div className="min-w-0"><GuestHeading>I agree to</GuestHeading><div className="mt-1"><Agree terms={card.terms} /></div>
        <div className="mb-2 mt-4"><GuestHeading>Sign here</GuestHeading></div>
        <div inert={sending}><SignaturePad value={drawing} onChange={setDrawing} caption={card.guest} /></div>
        <MainButton className="w-full mt-4 !h-[60px] !rounded-[14px] !text-[18px]" disabled={!isSignature(drawing) || sending} onClick={() => setSending(true)}><Check size={20} aria-hidden="true" />{sending ? "Sending to the desk" : "I agree and sign"}</MainButton>
        <p className="m-0 mt-2.5 text-center text-[14px]" style={{ color: INK.secondary }}>{sending ? "Please keep the tablet until it says thank you." : "Something wrong? Tell the front desk before you sign."}</p></div>
    </div>
    <p className="m-0 px-5 pb-5 text-[13px] sm:px-9" style={{ color: INK.secondary }}>Your signature is kept with this card, exactly as you see it.</p>
  </Page>;
}

/** Stands in for a signature pad, so a hotel can try the steps before it buys one. shortcut: the Wacom link (server part 10c)
 *  sends the same messages from a real pad. */
export function PracticePad() {
  const [request, setRequest] = useState<CardToSign | null>(null), [drawing, setDrawing] = useState("");
  const showing = useRef<string>(undefined); showing.current = request?.id;
  const send = useLine(m => {
    if (!("token" in m) || m.token !== PAD_TOKEN) return;
    if (m.kind === "ping") send({ kind: "here", token: PAD_TOKEN, showing: showing.current });
    else if (m.kind === "ask") { setRequest(m.request); setDrawing(""); }
    else if (m.kind === "clear") { setRequest(null); setDrawing(""); }
  });
  useEffect(() => { send({ kind: "here", token: PAD_TOKEN }); }, []);
  const draw = (d: string) => { setDrawing(d); if (request && isSignature(d)) send({ kind: "drawing", token: PAD_TOKEN, id: request.id, drawing: d }); };
  return <Page><div className="m-auto w-full max-w-[640px] px-5 py-8">
    <p className="m-0 mb-5 rounded-xl px-4 py-3 text-[14px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>This is a practice pad, to try the steps without buying one. Use a real pad for guests.</p>
    {request ? <><GuestHeading>{request.guest}</GuestHeading><div className="mt-3"><SignaturePad value={drawing} onChange={draw} caption="Shown on the desk's screen" /></div></>
      : <><GuestHeading>The pad is ready</GuestHeading><p className="m-0 mt-1.5 text-[15px]" style={{ color: INK.secondary }}>It opens when the desk asks for a signature.</p></>}
  </div></Page>;
}

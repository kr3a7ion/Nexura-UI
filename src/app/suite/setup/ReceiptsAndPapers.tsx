// Setup, Receipts and papers (Figma page "9 Gate, setup and receipt styles", Receipts). The hotel picks a receipt style and
// writes its own header, and the picture beside it changes as they go. The other papers are on the second tab.
import { useId, useRef, useState } from "react";
import { Printer, Upload } from "lucide-react";
import { PrintTemplates } from "../../PrintTemplates";
import { PROPERTY_PROFILE, display, type AddToast } from "../../constants";
import { LOOK_LIMITS, RECEIPT_COLORS, RECEIPT_STYLES, SAMPLE_RECEIPT, receiptHead, receiptLook, saveReceiptLook, type ReceiptLook } from "../../mock/receiptLook";
import { BRAND_COLOR, INK, RECEIPT_COLOR, SURFACE, TONE, WASH } from "../../tokens";
import { Field, Segmented, controlClass, controlStyle } from "../../ui";
import { MainButton, PageHead, Panel, PlainButton } from "../kit";
import { PrintSheets, ROLLS, printPaper } from "../Paper";
import { ReceiptSheet } from "../ReceiptPass";
import { SettingRow, Switch } from "../settingsPage";

const TABS = ["Receipts", "Other papers"] as const;
const SIZES = ["80 mm", "58 mm", "A4"] as const;
type Size = (typeof SIZES)[number];
const PAPER_NAME: Record<Size, string> = { "80 mm": "80mm roll", "58 mm": "58mm roll", A4: "A4" };
/** The width a receipt prints at on each paper, inside its margins. */
const PRINT_WIDTH: Record<Size, string> = { "80 mm": `${ROLLS["80mm roll"].width - ROLLS["80mm roll"].side * 2}mm`, "58 mm": `${ROLLS["58mm roll"].width - ROLLS["58mm roll"].side * 2}mm`, A4: "182mm" };

/** A picture made small enough to keep: its longest side becomes 240 dots, which is sharp on a till and on A4. */
const shrink = async (file: File): Promise<string> => {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 240 / Math.max(img.naturalWidth, img.naturalHeight)), canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k)); canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally { URL.revokeObjectURL(url); }
};

function StylePicker({ look, onPick }: { look: ReceiptLook; onPick: (s: ReceiptLook["style"]) => void }) {
  const group = useId();
  return <div role="radiogroup" aria-label="Receipt style" className="grid grid-cols-2 gap-3 xl:grid-cols-4">{RECEIPT_STYLES.map(s => {
    const on = look.style === s.id;
    return <label key={s.id} className="flex cursor-pointer flex-col rounded-2xl border p-2.5 has-[:focus-visible]:shadow-[var(--focus-ring)]" style={{ borderColor: on ? BRAND_COLOR.solid : SURFACE.line, backgroundColor: on ? WASH.picked : SURFACE.card, boxShadow: on ? `0 0 0 1px ${BRAND_COLOR.solid}` : undefined }}>
      <span aria-hidden="true" className="mb-2.5 block h-[120px] overflow-hidden rounded-[10px] px-2 pt-2" style={{ backgroundColor: SURFACE.canvas }}>
        <span className="mx-auto block bg-white p-3" style={{ width: "80mm", zoom: 0.4 }}><ReceiptSheet doc={SAMPLE_RECEIPT} head={receiptHead({ ...look, style: s.id })} narrow /></span></span>
      <span className="flex items-center gap-2 text-[14px] font-semibold" style={{ color: INK.primary }}><input type="radio" name={group} checked={on} onChange={() => onPick(s.id)} className="h-4 w-4 flex-none outline-none" style={{ accentColor: BRAND_COLOR.solid }} />{s.name}</span>
      <span className="mt-0.5 text-[12px]" style={{ color: INK.secondary }}>{s.note}</span>
    </label>;
  })}</div>;
}

function ReceiptEditor({ add, staffName, role }: { add: AddToast; staffName: string; role: string }) {
  const [saved, setSaved] = useState(receiptLook), [look, setLook] = useState(saved), [size, setSize] = useState<Size>("80 mm"), [err, setErr] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const set = (v: Partial<ReceiptLook>) => { setLook(l => ({ ...l, ...v })); setErr(null); };
  const changed = JSON.stringify(look) !== JSON.stringify(saved), short = look.style === "short", head = receiptHead(look), narrow = size !== "A4";
  const save = () => { const why = saveReceiptLook({ name: staffName, role }, look); if (why) return setErr(why); const now = receiptLook(); setSaved(now); setLook(now); add({ type: "success", title: "Receipts saved", body: "The next receipt prints this way." }); };
  const pick = async (f?: File) => {
    if (!f) return;
    try { set({ logo: await shrink(f), showLogo: true }); } catch { setErr("That file is not a picture this browser can open. Choose a PNG or a JPG."); }
  };
  const text = (key: "name" | "under" | "message", id: string, placeholder?: string) => <input id={id} value={look[key]} maxLength={LOOK_LIMITS[key]} placeholder={placeholder} onChange={e => set({ [key]: e.target.value })} className={controlClass} style={controlStyle()} />;
  const toggle = (key: "address" | "phone" | "email" | "words", label: string) => <SettingRow id={`rc-${key}`} label={label} small><Switch id={`rc-${key}`} label={label} on={look[key]} onChange={on => set({ [key]: on })} /></SettingRow>;
  const sheet = <ReceiptSheet doc={SAMPLE_RECEIPT} head={head} narrow={narrow} />;
  return <>
    <PageHead title="Receipts and papers" sub="Pick a style, then make the header your own. The picture changes as you go."
      actions={<><PlainButton onClick={printPaper}><Printer size={15} aria-hidden="true" />Print a test</PlainButton>{changed && <PlainButton onClick={() => { setLook(saved); setErr(null); }}>Discard</PlainButton>}<MainButton onClick={save} disabled={!changed}>Save changes</MainButton></>} />
    {err && <p role="alert" className="m-0 mb-4 rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.danger.bg, color: TONE.danger.ink }}>{err}</p>}
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex min-w-0 flex-col gap-4">
        <Panel title="Style"><StylePicker look={look} onPick={style => set({ style })} /></Panel>
        <Panel title="Header">
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <Field label="Name on the receipt" htmlFor="rc-name" hint="Leave empty to use the name in Hotel details.">{text("name", "rc-name", PROPERTY_PROFILE.name)}</Field>
            <Field label="Line under the name" htmlFor="rc-under" hint="Leave empty for none.">{text("under", "rc-under")}</Field>
          </div>
          <SettingRow id="rc-logo" label="Hotel logo" hint={look.logo ? "A one-colour picture prints best on a till." : "The hotel's initials, until you choose a picture. A one-colour picture prints best on a till."} small>
            <div className="flex flex-wrap items-center justify-end gap-3">
              <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={e => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
              {look.logo && <PlainButton onClick={() => set({ logo: "" })}>Remove</PlainButton>}
              <PlainButton onClick={() => file.current?.click()}><Upload size={15} aria-hidden="true" />{look.logo ? "Change picture" : "Choose picture"}</PlainButton>
              <Switch id="rc-logo" label="Hotel logo" on={look.showLogo} onChange={showLogo => set({ showLogo })} />
            </div>
          </SettingRow>
          <SettingRow label="Header colour on A4 and email" hint="Till receipts always print in black." small>
            <div role="group" aria-label="Header colour" className="flex gap-1.5">{RECEIPT_COLORS.map(c => <button key={c.id} type="button" aria-label={c.name} title={c.name} aria-pressed={look.color === c.id} onClick={() => { set({ color: c.id }); setSize("A4"); }}
              className="flex h-9 w-9 items-center justify-center rounded-full" style={{ boxShadow: look.color === c.id ? `inset 0 0 0 2px ${BRAND_COLOR.solid}` : undefined }}><span className="h-6 w-6 rounded-full" style={{ backgroundColor: RECEIPT_COLOR[c.id] }} /></button>)}</div>
          </SettingRow>
          {!short && toggle("address", "Show address")}
          {toggle("phone", "Show phone")}
          {!short && <>{toggle("email", "Show email")}{toggle("words", "Show the amount in words")}</>}
        </Panel>
        <Panel title="Last line">
          {short ? <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>The Short style leaves out the message, the address, the email and the amount in words, to save paper.</p>
            : <Field label="Message to the guest" htmlFor="rc-message" hint="Leave empty for thanks that fit the stay.">{text("message", "rc-message", "Thank you. Enjoy your stay.")}</Field>}
          <p className="m-0 mt-3 text-[12px]" style={{ color: INK.caption }}>The tax number, receipt number and amounts always print. They cannot be turned off.</p>
        </Panel>
      </div>
      <section aria-label="Preview" className="h-fit min-w-0 rounded-2xl p-4 lg:sticky lg:top-4" style={{ backgroundColor: SURFACE.line }}>
        <div className="mb-3 flex items-center justify-between gap-3"><h2 className="m-0 text-[15px] font-semibold" style={{ color: INK.primary, fontFamily: display }}>Preview</h2><Segmented label="Paper size" options={SIZES} value={size} onChange={setSize} /></div>
        <div className="overflow-x-auto"><div className="mx-auto w-fit bg-white p-4" style={{ zoom: narrow ? 1 : 0.49 }}><div style={{ width: PRINT_WIDTH[size] }}>{sheet}</div></div></div>
      </section>
    </div>
    <PrintSheets size={PAPER_NAME[size]}>{sheet}</PrintSheets>
  </>;
}

export function ReceiptsAndPapers(p: { add: AddToast; staffName: string; role: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Receipts");
  return <><div className="mb-4"><Segmented label="Papers" options={TABS} value={tab} onChange={setTab} /></div>{tab === "Receipts" ? <ReceiptEditor {...p} /> : <PrintTemplates />}</>;
}

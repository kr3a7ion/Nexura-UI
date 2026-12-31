// What a department's manager sees above their own setup page: they can read it, and ask IT for a change.
import { useState } from "react";
import { Lock } from "lucide-react";
import type { AddToast, Screen } from "../../constants";
import { INK, TONE } from "../../tokens";
import { controlClass, controlStyle, Dialog, Field } from "../../ui";
import { askForChange, asksOf } from "../../mock/setupAsks";
import { canChangeSetup } from "../../mock/settingsLog";
import { MainButton, PlainButton } from "../kit";

export function AskIT({ add, staffName, role, screen, page }: { add: AddToast; staffName: string; role: string; screen: Screen; page: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  if (canChangeSetup(role)) return null;
  const send = () => {
    const why = askForChange({ name: staffName, role }, screen, page, text);
    add(why ? { type: "error", title: why } : { type: "success", title: "Sent to IT", body: "You are told when it is done." });
    if (!why) { setOpen(false); setText(""); }
  };
  const last = asksOf(staffName, screen)[0];
  return (
    <section aria-label="Ask IT for a change" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3" style={{ backgroundColor: TONE.info.bg }}>
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <Lock size={16} aria-hidden="true" className="mt-0.5 flex-none" style={{ color: TONE.info.ink }} />
        <div className="min-w-0 text-[13px]" style={{ color: INK.primary }}>
          <p className="m-0">IT makes the changes on this page. You can read it, and ask for a change.</p>
          {last && <p className="m-0 mt-1 break-words" style={{ color: INK.secondary }}>You asked: {last.text}. <b style={{ color: INK.primary }}>{last.status}</b>{last.reason ? `, ${last.reason}` : ""}</p>}
        </div>
      </div>
      <PlainButton onClick={() => setOpen(true)}>Ask IT for a change</PlainButton>
      {open && (
        <Dialog title={`Ask IT to change ${page}`} onClose={() => setOpen(false)} footer={<><PlainButton onClick={() => setOpen(false)}>Cancel</PlainButton><MainButton onClick={send}>Send to IT</MainButton></>}>
          <Field label="What should change?" htmlFor="ask-it"><textarea id="ask-it" autoFocus rows={4} value={text} onChange={e => setText(e.target.value)} placeholder="Check-in at 13:00 from 1 July, because rooms are ready earlier" className={controlClass} style={{ ...controlStyle(), height: "auto", paddingBlock: 8 }} /></Field>
        </Dialog>
      )}
    </section>
  );
}

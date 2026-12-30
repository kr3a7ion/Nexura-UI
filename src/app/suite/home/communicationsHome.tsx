// Communications home, concept C ("department rooms"): alerts for me on top, then a card for each conversation,
// with its last message and a box to reply right on the card.
import { BRAND_COLOR, SURFACE, TONE, INK, AMBER } from "../../tokens";
import { useState, useSyncExternalStore } from "react";
import type { Role, Screen } from "../../constants";
import { TEXT, display } from "../../constants";
import { NEXURA_DEEP, NEXURA_INK } from "../../AuthFrame";
import { commsToday } from "../../mock/communicationsHome";
import { messagesVersion, reply, subscribeMessages } from "../../mock/messages";
import { getVersion, markRead, subscribe } from "../../mock/notify";
import { controlClass, controlStyle } from "../../ui";

type Nav = (screen: Screen, label: string, param?: string) => void;
const LINE = SURFACE.line;
const clock = (at: number) => new Date(at).toTimeString().slice(0, 5);

export default function CommunicationsHome({ nav, staffName, role }: { nav: Nav; staffName: string; role: Role }) {
  useSyncExternalStore(subscribe, getVersion); useSyncExternalStore(subscribeMessages, messagesVersion);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<Record<string, string>>({});
  const t = commsToday(staffName, role);
  const send = (id: string) => {
    const r = reply({ name: staffName, role }, id, drafts[id] ?? "");
    if (typeof r === "string") setError(e => ({ ...e, [id]: r })); else { setDrafts(d => ({ ...d, [id]: "" })); setError(e => ({ ...e, [id]: "" })); }
  };
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="m-0 text-[34px] font-extrabold" style={{ fontFamily: display, letterSpacing: "-0.035em", color: TEXT }}>Communications</h1>
          <p className="mt-1 text-sm" style={{ color: NEXURA_INK }}>Your team's conversations and the alerts waiting for you. Reply on a card, or open the inbox for the full thread.</p></div>
        <button onClick={() => nav("inbox", "Inbox")} className="h-11 rounded-[10px] px-5 text-sm font-semibold text-white" style={{ backgroundImage: BRAND_COLOR.gradient }}>Open inbox</button>
      </div>
      {t.alerts.length > 0 && <section aria-label="Alerts for you" className="mb-5 rounded-2xl border bg-white px-5 py-1.5" style={{ borderColor: LINE }}>
        {t.alerts.map(({ notice: n, unread }, i) => (
          <button key={n.id} onClick={() => { markRead(n.id, staffName); if (n.link) nav(n.link.screen as Screen, n.link.label, n.link.param); }} className="flex w-full items-center gap-3 py-2.5 text-left text-sm" style={{ borderTop: i ? `1px solid ${SURFACE.line}` : undefined }}>
            <span className="h-2 w-2 shrink-0 rounded-full" aria-label={unread ? "Unread" : undefined} style={{ backgroundColor: unread ? AMBER : SURFACE.line }} />
            <b className="shrink-0 font-semibold" style={{ color: TEXT }}>{n.title}</b>
            <span className="min-w-0 flex-1 truncate" style={{ color: NEXURA_INK }}>{n.body}</span>
            <span className="shrink-0 text-xs" style={{ color: INK.caption }}>{clock(n.at)}</span>
          </button>))}
      </section>}
      {!t.threads.length && <p className="text-sm" style={{ color: NEXURA_INK }}>No conversations yet. Open the inbox and write to a department or a person.</p>}
      <div className="grid gap-3.5 md:grid-cols-2 2xl:grid-cols-3">
        {t.threads.map(({ thread, title, last, unread }) => (
          <section key={thread.id} aria-label={title} className="flex flex-col rounded-2xl border bg-white px-[18px] py-4" style={{ borderColor: unread ? TONE.info.line : LINE }}>
            <div className="flex items-baseline justify-between gap-2">
              <button onClick={() => nav("inbox", "Inbox", thread.id)} className="truncate text-left text-base font-bold hover:underline" style={{ fontFamily: display, color: TEXT }}>{title}</button>
              {unread > 0 && <span className="grid h-[22px] min-w-[22px] place-items-center rounded-full px-1.5 text-xs font-bold text-white" style={{ backgroundColor: NEXURA_DEEP }} aria-label={`${unread} unread`}>{unread}</span>}
            </div>
            <p className="mt-2.5 text-xs" style={{ color: INK.caption }}>{last!.by === staffName ? "You" : last!.by}, {clock(last!.at)}</p>
            <p className="mt-0.5 line-clamp-2 flex-1 text-sm leading-relaxed" style={{ color: INK.secondary }}>{last!.text}</p>
            <form className="mt-3.5 flex gap-2" onSubmit={e => { e.preventDefault(); send(thread.id); }}>
              <input aria-label={`Write to ${title}`} value={drafts[thread.id] ?? ""} onChange={e => setDrafts(d => ({ ...d, [thread.id]: e.target.value }))} placeholder={`Write to ${title}`} maxLength={2000} className={`${controlClass} h-[38px] min-w-0 flex-1 text-[13px]`} style={controlStyle()} />
              <button type="submit" className="h-[38px] shrink-0 rounded-[10px] border px-3 text-[13px] font-semibold" style={{ borderColor: SURFACE.lineStrong, color: NEXURA_DEEP }}>Send</button>
            </form>
            {error[thread.id] && <p role="alert" className="mt-1.5 text-xs" style={{ color: TONE.danger.ink }}>{error[thread.id]}</p>}
          </section>))}
      </div>
    </div>
  );
}

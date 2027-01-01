// Setup (IT & System): one page for everything the hotel sets up, with a search, what changed last, and what
// department managers have asked IT to change.
import { useState } from "react";
import { BedDouble, Banknote, Bell, Building2, Car, CircleCheck, Clock, IdCard, KeyRound, Lock, Package, PenLine, Printer, ReceiptText, RefreshCw, Search, Shield, UserRoundCheck, Utensils, Wrench, type LucideIcon } from "lucide-react";
import type { AddToast, Screen } from "../../constants";
import { display } from "../../constants";
import { CARD_SHADOW, INK, STATUS, SURFACE, TONE } from "../../tokens";
import { controlClass, controlStyle } from "../../ui";
import { fmtWhen } from "../../mock/maintenance";
import { settingsLog } from "../../mock/settingsLog";
import { answerAsk, waitingAsks } from "../../mock/setupAsks";
import { findSettings, setupGroups, type SetupCard } from "../../mock/setupHome";
import { MainButton, PageHead, Panel, PlainButton } from "../kit";

const ICONS: Record<string, LucideIcon> = {
  hotel: Building2, papers: ReceiptText, printers: Printer, tax: Banknote, signing: PenLine, sync: RefreshCw, locks: KeyRound,
  roles: Lock, told: Bell, approvers: CircleCheck, deadlines: Clock,
  "front-office": Building2, housekeeping: BedDouble, maintenance: Wrench, "restaurant-pos": Utensils, finance: Banknote, inventory: Package, fleet: Car, "access-security": Shield, posts: UserRoundCheck, guards: IdCard,
};
type Go = (screen: Screen, label: string, param?: string) => void;

function Card({ card, go }: { card: SetupCard; go: Go }) {
  const Icon = ICONS[card.id];
  return (
    <button type="button" data-setup={card.name} onClick={() => go(card.screen, card.name, card.param)}
      className="flex min-w-0 items-center gap-3.5 rounded-2xl border bg-white px-4 py-4 text-left transition-transform duration-150 hover:-translate-y-px motion-reduce:transition-none"
      style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ backgroundColor: STATUS.checkedIn.pill, color: STATUS.checkedIn.ink }}><Icon size={18} aria-hidden="true" /></span>
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold" style={{ color: INK.primary }}>{card.name}</span>
        <span className="mt-0.5 block text-[12px]" style={{ color: INK.secondary }}>{card.note}</span>
      </span>
    </button>
  );
}

function Asks({ add, by, go }: { add: AddToast; by: { name: string; role: string }; go: Go }) {
  const [, redraw] = useState(0);
  const [no, setNo] = useState<{ id: number; reason: string } | null>(null);
  const list = waitingAsks(); if (!list.length) return null;
  const answer = (id: number, done: boolean, reason?: string) => {
    const why = answerAsk(by, id, done, reason);
    add(why ? { type: "error", title: why } : { type: "success", title: done ? "Marked as done. The manager is told." : "Turned down. The manager is told why." });
    if (!why) setNo(null);
    redraw(n => n + 1);
  };
  return (
    <Panel title={list.length === 1 ? "1 change asked for" : `${list.length} changes asked for`}>
      <ul className="m-0 flex list-none flex-col p-0">
        {list.map(a => (
          <li key={a.id} className="border-t py-3 first:border-t-0 first:pt-0" style={{ borderColor: SURFACE.line }}>
            <p className="m-0 text-[13px] font-semibold" style={{ color: INK.primary }}>{a.page}</p>
            <p className="m-0 mt-0.5 break-words text-[13px]" style={{ color: INK.secondary }}>{a.text}</p>
            <p className="m-0 mt-0.5 text-[12px]" style={{ color: INK.caption }}>{a.by}, {fmtWhen(a.at)}</p>
            {no?.id === a.id ? (
              <div className="mt-2 flex flex-col gap-2">
                <input aria-label="Why it is turned down" autoFocus placeholder="Say why" value={no.reason} onChange={e => setNo({ id: a.id, reason: e.target.value })} className={controlClass} style={controlStyle()} />
                <div className="flex gap-2"><PlainButton onClick={() => setNo(null)}>Back</PlainButton><PlainButton danger onClick={() => answer(a.id, false, no.reason)}>Turn down</PlainButton></div>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                <PlainButton onClick={() => go(a.screen, a.page)}>Open page</PlainButton>
                <MainButton onClick={() => answer(a.id, true)}>Done</MainButton>
                <PlainButton onClick={() => setNo({ id: a.id, reason: "" })}>Turn down</PlainButton>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function SetupHome({ add, nav, staffName, role }: { add: AddToast; nav: Go; staffName: string; role: string }) {
  const [text, setText] = useState("");
  const found = findSettings(text), changes = settingsLog().slice(0, 4);
  return (
    <div>
      <PageHead title="Setup" sub="Everything the hotel sets up. Only IT and managers open this."
        actions={<label className="relative block w-full sm:w-[320px]">
          <span className="sr-only">Find a setting</span>
          <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: INK.caption }} />
          <input type="search" value={text} onChange={e => setText(e.target.value)} placeholder="Find a setting, for example deposit" className={`${controlClass} h-10`} style={{ ...controlStyle(), paddingLeft: 36 }} />
        </label>} />

      {text.trim().length > 1 && (
        <section aria-label="Settings found" aria-live="polite" className="mb-6 overflow-hidden rounded-2xl border bg-white" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
          {found.length ? found.map((f, i) => (
            <button key={`${f.screen}-${f.label}-${i}`} type="button" onClick={() => nav(f.screen, f.page, f.param)} className="flex min-h-11 w-full items-center justify-between gap-4 border-t px-4 py-2.5 text-left first:border-t-0 hover:bg-[var(--bg-surface-subtle)]" style={{ borderColor: SURFACE.line }}>
              <span className="text-[14px] font-semibold" style={{ color: INK.primary }}>{f.label}</span><span className="flex-none text-[12px]" style={{ color: INK.secondary }}>{f.where}</span>
            </button>
          )) : <p className="m-0 px-4 py-3 text-[13px]" style={{ color: INK.secondary }}>No setting has "{text.trim()}" in its name. Try one word, such as VAT.</p>}
        </section>
      )}

      <div className="flex flex-col gap-6 xl:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          {setupGroups().map(g => (
            <section key={g.name} aria-label={g.name}>
              <div className="mb-3 flex flex-wrap items-baseline gap-x-2.5">
                <h2 className="m-0 text-[16px] font-bold" style={{ color: INK.primary, fontFamily: display }}>{g.name}</h2>
                <span className="text-[13px]" style={{ color: INK.secondary }}>{g.sub}</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{g.cards.map(c => <Card key={c.id} card={c} go={nav} />)}</div>
            </section>
          ))}
        </div>
        <aside aria-label="Changes" className="flex flex-col gap-4 xl:w-[300px] xl:flex-none">
          <Asks add={add} by={{ name: staffName, role }} go={nav} />
          <Panel title="Last changes">
            {changes.length ? <ol className="m-0 flex list-none flex-col p-0">
              {changes.map((c, i) => (
                <li key={`${c.at.getTime()}-${i}`} className="border-t py-2.5 first:border-t-0 first:pt-0" style={{ borderColor: SURFACE.line }}>
                  <p className="m-0 text-[13px] font-semibold" style={{ color: INK.primary }}>{c.what}</p>
                  <p className="m-0 mt-0.5 break-words text-[13px]" style={{ color: INK.secondary }}>{c.before ? `${c.after}, was ${c.before}` : c.after}</p>
                  <p className="m-0 mt-0.5 text-[12px]" style={{ color: INK.caption }}>{c.by}, {fmtWhen(c.at)}</p>
                </li>
              ))}
            </ol> : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Nothing has been changed yet. Each change shows here with who made it.</p>}
            <PlainButton className="mt-2" onClick={() => nav("audit-log", "Activity log")}>Open the activity log</PlainButton>
          </Panel>
          <Panel title="Department managers">
            <p className="m-0 text-[13px] leading-5" style={{ color: INK.secondary }}>They can read their own department's page and send IT a change to make. They cannot change it themselves.</p>
          </Panel>
        </aside>
      </div>
    </div>
  );
}

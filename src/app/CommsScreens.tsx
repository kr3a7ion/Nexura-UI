// Communications screens (PRD E4, B): the Inbox in three panes (concept A) and Announcements.
// Threads and alerts share one list; a thread opens as a conversation with a box to write in.
import { BRAND_COLOR, INK, STATUS, SURFACE, TONE } from "./tokens";
import { MainButton, PageHead, PlainButton } from "./suite/kit";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Role, Toast } from "./constants";
import { display } from "./constants";
import { NEXURA_DEEP } from "./AuthFrame";
import { Dialog, Field, controlClass, controlStyle, useShortcuts } from "./ui";
import { announcementsFor, markSeen, notSeenBy, postAnnouncement, seenBy } from "./mock/announcements";
import { accountsAll } from "./mock/accounts";
import { messagesIn, messagesVersion, markThreadRead, reply, sendToDepartment, sendToPerson, subscribeMessages, teamDepartments, threadOf, threadsFor, threadTitle } from "./mock/messages";
import { getVersion, isRead, markRead, noticesFor, subscribe, type Notice } from "./mock/notify";
import { inboxUnread } from "./mock/inbox";
import { TITLE_MAX } from "./mock/announcements";
import { staffAll, staffRecord } from "./mock/staff";
import { roleOpens, type DepartmentId } from "./suite/departments";

type Add = (t: Omit<Toast, "id">) => void;
type Props = { add: Add; staffName: string; role: Role; nav?: (screen: string, label: string, param?: string) => void; param?: string };
const LINE = SURFACE.line;
const clock = (at: number) => new Date(at).toTimeString().slice(0, 5);
const Main = ({ className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <MainButton {...p} className={`shrink-0 ${className}`} />;
const Plain = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <PlainButton {...p} />;
const useLive = () => { useSyncExternalStore(subscribe, getVersion); useSyncExternalStore(subscribeMessages, messagesVersion); };

type Row = { key: string; kind: "thread" | "alert"; title: string; line: string; at: number; unread: number; notice?: Notice };

// ─── Inbox: list, conversation, write ────────────────────────────────────────────────────────────────────────
export function InboxScreen({ add, staffName, role, nav, param }: Props) {
  useLive();
  const [show, setShow] = useState<"All" | "Messages" | "Alerts">("All");
  const [q, setQ] = useState("");
  const target = param?.split("~")[0] || undefined; // "~<n>" lets the bell reopen the same thread
  const [picked, setPicked] = useState<string | undefined>(target);
  const [composing, setComposing] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => { if (target) setPicked(target); }, [param]);
  useShortcuts({ "/": () => search.current?.focus(), n: () => setComposing(true), Escape: () => composing ? setComposing(false) : setPicked(undefined) });

  const rows: Row[] = [
    ...threadsFor(staffName, role).filter(t => t.last).map(t => ({ key: t.thread.id, kind: "thread" as const, title: t.title, line: `${t.last!.by === staffName ? "You" : t.last!.by}: ${t.last!.text}`, at: t.last!.at, unread: t.unread })),
    ...noticesFor(staffName, role).map(n => ({ key: `n${n.id}`, kind: "alert" as const, title: n.title, line: n.body || n.by, at: n.at, unread: isRead(n, staffName) ? 0 : 1, notice: n })),
  ].filter(r => (show === "All" || (show === "Messages") === (r.kind === "thread")) && (!q || `${r.title} ${r.line}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.at - a.at);
  const unread = inboxUnread(staffName, role); // the same number as the bell
  const sel = rows.find(r => r.key === picked) ?? (picked?.startsWith("dept:") || picked?.startsWith("dm:") ? { key: picked, kind: "thread" as const, title: threadOf(picked) ? threadTitle(threadOf(picked)!, staffName) : "", line: "", at: 0, unread: 0 } : undefined);
  const open = (r: Row) => { setPicked(r.key); if (r.notice) markRead(r.notice.id, staffName); };

  return (
    <div className="flex h-[calc(100vh-200px)] min-h-[520px] overflow-hidden rounded-2xl border bg-white" style={{ borderColor: SURFACE.line }}>
      <section aria-label="Inbox list" className={`${sel ? "hidden md:flex" : "flex"} w-full shrink-0 flex-col border-r bg-white md:w-[360px]`} style={{ borderColor: SURFACE.line }}>
        <div className="px-4 pb-2.5 pt-4">
          <div className="flex items-baseline justify-between"><h1 className="m-0 text-2xl font-extrabold" style={{ fontFamily: display, letterSpacing: "-0.03em", color: INK.primary }}>Inbox</h1>
            <span className="text-[13px]" style={{ color: INK.caption }}>{unread ? `${unread} unread` : "All read"}</span></div>
          <div className="mt-3 flex gap-1.5">{(["All", "Messages", "Alerts"] as const).map(x => <button key={x} onClick={() => setShow(x)} aria-pressed={show === x} className="h-8 rounded-lg border px-3 text-[13px] font-semibold"
            style={show === x ? { backgroundColor: NEXURA_DEEP, borderColor: NEXURA_DEEP, color: "white" } : { borderColor: SURFACE.lineStrong, color: INK.caption }}>{x}</button>)}
            <Main className="ml-auto !h-8 !px-3 text-[13px]" onClick={() => setComposing(true)} title="New message (N)">New message</Main></div>
          <input ref={search} aria-label="Search the inbox" value={q} onChange={e => setQ(e.target.value)} placeholder="Search  ( / )" className={`${controlClass} mt-3 h-9`} style={controlStyle()} />
        </div>
        <div className="flex-1 overflow-y-auto">
          {!rows.length && <p className="px-5 py-8 text-sm" style={{ color: INK.caption }}>{q ? "Nothing matches. Clear the search." : "Nothing here yet. Messages and alerts for you appear as they arrive."}</p>}
          {rows.map(r => { const on = r.key === sel?.key; return (
            <button key={r.key} onClick={() => open(r)} aria-current={on ? "true" : undefined} className="flex w-full gap-2.5 px-4 py-3 text-left" style={{ borderTop: `1px solid ${SURFACE.line}`, backgroundColor: on ? TONE.info.bg : undefined, boxShadow: on ? `inset 3px 0 0 ${NEXURA_DEEP}` : undefined }}>
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" aria-label={r.unread ? "Unread" : undefined} style={{ backgroundColor: r.unread ? (r.kind === "alert" ? STATUS.dirty.ink : BRAND_COLOR.solid) : "transparent" }} />
              <span className="min-w-0 flex-1"><span className="flex justify-between gap-2 text-[13px]"><b className="truncate" style={{ color: INK.primary, fontWeight: r.unread ? 700 : 500 }}>{r.title}</b><span className="shrink-0" style={{ color: INK.caption }}>{clock(r.at)}</span></span>
                <span className="mt-0.5 block truncate text-[13px]" style={{ color: INK.caption }}>{r.kind === "alert" ? `Alert. ${r.line}` : r.line}{r.unread > 1 ? ` (${r.unread} new)` : ""}</span></span>
            </button>); })}
        </div>
      </section>
      <section aria-label="Conversation" className={`${sel ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
        {sel && <button onClick={() => setPicked(undefined)} className="border-b bg-white px-5 py-3 text-left text-sm font-semibold md:hidden" style={{ borderColor: LINE, color: NEXURA_DEEP }}>Back to the inbox</button>}
        {!sel && <div className="m-auto max-w-sm text-center text-sm" style={{ color: INK.caption }}>Choose a conversation or an alert. To start one, press <b>New message</b>.</div>}
        {sel?.kind === "alert" && sel.notice && <AlertView n={sel.notice} nav={nav} />}
        {sel?.kind === "thread" && <Conversation key={sel.key} threadId={sel.key} title={sel.title} staffName={staffName} role={role} add={add} />}
      </section>
      {composing && <NewMessage staffName={staffName} role={role} add={add} onClose={() => setComposing(false)} onSent={id => { setComposing(false); setPicked(id); }} />}
    </div>
  );
}

function AlertView({ n, nav }: { n: Notice; nav?: Props["nav"] }) {
  return (
    <div className="p-8">
      <p className="text-xs font-semibold" style={{ color: INK.caption }}>{n.level} alert, {clock(n.at)}{n.by ? `, from ${n.by}` : ""}</p>
      <h2 className="mt-1 text-2xl font-bold" style={{ fontFamily: display, color: INK.primary }}>{n.title}</h2>
      {n.body && <p className="mt-3 max-w-xl text-[15px] leading-relaxed" style={{ color: INK.secondary }}>{n.body}</p>}
      {n.link && nav && <Main className="mt-6" onClick={() => nav(n.link!.screen, n.link!.label, n.link!.param)}>Open {n.link.label}</Main>}
    </div>
  );
}

function Conversation({ threadId, title, staffName, role, add }: { threadId: string; title: string; staffName: string; role: Role; add: Add }) {
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const msgs = messagesIn(threadId, staffName, role);
  const t = threadOf(threadId);
  useEffect(() => {
    // Read only while someone is looking: a thread left open in a background tab keeps new messages unread.
    const look = () => { if (document.visibilityState === "visible" && document.hasFocus()) markThreadRead(threadId, staffName); };
    look(); end.current?.scrollIntoView({ block: "end" });
    window.addEventListener("focus", look); document.addEventListener("visibilitychange", look);
    return () => { window.removeEventListener("focus", look); document.removeEventListener("visibilitychange", look); };
  }, [threadId, msgs.length, staffName]);
  const send = () => { const r = reply({ name: staffName, role }, threadId, text); if (typeof r === "string") add({ type: "error", title: r }); else setText(""); };
  return (
    <>
      <div className="border-b bg-white px-7 py-4" style={{ borderColor: LINE }}>
        <h2 className="m-0 text-lg font-bold" style={{ fontFamily: display, color: INK.primary }}>{title}</h2>
        <p className="text-[13px]" style={{ color: INK.caption }}>{t?.kind === "department" ? `Everyone in ${title}, and anyone who writes to it` : `Just you and ${title}`}</p>
      </div>
      <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-7 py-5">
        {!msgs.length && <p className="text-sm" style={{ color: INK.caption }}>No messages yet. Say what you need below.</p>}
        {msgs.map(m => { const mine = m.by === staffName; return (
          <div key={m.id} className={`flex max-w-[70%] flex-col gap-1 ${mine ? "items-end self-end" : "self-start"}`}>
            <span className="text-xs" style={{ color: INK.caption }}>{mine ? "You" : m.by}, {clock(m.at)}</span>
            <span className="whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed" style={mine ? { backgroundColor: NEXURA_DEEP, color: "white" } : { backgroundColor: "white", border: `1px solid ${LINE}`, color: INK.primary }}>{m.text}</span>
          </div>); })}
        <div ref={end} />
      </div>
      <div className="flex items-end gap-2.5 border-t bg-white px-7 pb-5 pt-3.5" style={{ borderColor: LINE }}>
        <textarea aria-label={`Write to ${title}`} value={text} onChange={e => setText(e.target.value)} rows={1} maxLength={2000}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } if (e.key === "Escape") { e.nativeEvent.stopPropagation(); e.currentTarget.blur(); } }}
          placeholder={`Write to ${title}. Enter sends, Shift+Enter starts a new line.`} className={`${controlClass} min-h-[44px] flex-1 resize-none py-2.5`} style={controlStyle()} />
        <Main className="!h-11 px-5" onClick={send}>Send</Main>
      </div>
    </>
  );
}

function NewMessage({ staffName, role, add, onClose, onSent }: { staffName: string; role: Role; add: Add; onClose: () => void; onSent: (threadId: string) => void }) {
  const [to, setTo] = useState("");
  const [text, setText] = useState("");
  const people = useMemo(() => staffAll().filter(s => s.status !== "Left" && s.name !== staffName).map(s => s.name).sort(), [staffName]);
  const send = () => {
    if (!to) { add({ type: "error", title: "Choose who it is for." }); return; }
    const by = { name: staffName, role };
    const r = to.startsWith("dept:") ? sendToDepartment(by, to.slice(5) as DepartmentId, text) : sendToPerson(by, to, text);
    if (typeof r === "string") add({ type: "error", title: r }); else { add({ type: "success", title: "Message sent" }); onSent(r.thread); }
  };
  return (
    <Dialog title="New message" onClose={onClose} footer={<><Plain onClick={onClose}>Cancel</Plain><Main onClick={send}>Send message</Main></>}>
      <Field label="To" htmlFor="msg-to"><select id="msg-to" value={to} onChange={e => setTo(e.target.value)} className={`${controlClass} h-10`} style={controlStyle()}>
        <option value="">Choose a department or a person</option>
        <optgroup label="Departments">{teamDepartments().map(d => <option key={d.id} value={`dept:${d.id}`}>{d.name}</option>)}</optgroup>
        <optgroup label="People">{people.map(p => <option key={p} value={p}>{p}</option>)}</optgroup>
      </select></Field>
      <Field label="Message" htmlFor="msg-text"><textarea id="msg-text" value={text} onChange={e => setText(e.target.value)} rows={4} maxLength={2000} className={`${controlClass} py-2.5`} style={controlStyle()} /></Field>
    </Dialog>
  );
}

// ─── Announcements ───────────────────────────────────────────────────────────────────────────────────────────
export function AnnouncementsScreen({ add, staffName, role }: Props) {
  useLive();
  const [, redraw] = useState(0);
  const [posting, setPosting] = useState(false);
  const list = announcementsFor(staffName, role);
  const everyone = useMemo(() => accountsAll().filter(a => a.kind === "staff" && !a.closed).map(a => ({ name: a.name, role: a.role as Role })), []);
  useEffect(() => { list.forEach(a => markSeen(a.id, staffName, role)); }, [list.length, staffName, role]);
  const canPost = role === "MGT" || (staffRecord(staffName)?.level ?? "Staff") !== "Staff";
  useShortcuts({ n: () => canPost && setPosting(true), Escape: () => setPosting(false) });
  return (
    <div className="max-w-3xl">
      <PageHead title="Announcements" sub="Managers tell everyone; team leads tell their own team. Each one arrives in people's inbox."
        actions={canPost ? <Main onClick={() => setPosting(true)} title="Post an announcement (N)"><Plus size={16} />Post an announcement</Main> : undefined} />
      {!list.length && <div className="rounded-2xl border bg-white px-6 py-10 text-center" style={{ borderColor: SURFACE.line }}><p className="m-0 text-[15px] font-semibold" style={{ color: INK.primary }}>No announcements yet</p><p className="m-0 mt-1 text-[13px]" style={{ color: INK.caption }}>{canPost ? "Post one to tell your team or the whole hotel." : "Announcements from managers and team leads appear here."}</p></div>}
      <div className="space-y-3">{list.map(a => { const mine = a.by === staffName || role === "MGT", missing = mine ? notSeenBy(a.id, everyone) : []; return (
        <article key={a.id} className="rounded-2xl border bg-white px-5 py-4" style={{ borderColor: LINE }}>
          <p className="text-xs" style={{ color: INK.caption }}>{a.by}, {new Date(a.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, to {a.to === "everyone" ? "everyone" : a.to.map(id => teamDepartments().find(d => d.id === id)?.name).join(", ")}</p>
          <h2 className="mt-1 text-lg font-bold" style={{ fontFamily: display, color: INK.primary }}>{a.title}</h2>
          {a.body && <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed" style={{ color: INK.secondary }}>{a.body}</p>}
          {mine && <p className="mt-3 text-xs" style={{ color: INK.caption }}>Seen by {seenBy(a.id).length}.{missing.length ? ` Not yet: ${missing.slice(0, 6).join(", ")}${missing.length > 6 ? ` and ${missing.length - 6} more` : ""}.` : " Everyone it was for has seen it."}</p>}
        </article>); })}</div>
      {posting && <PostDialog staffName={staffName} role={role} onClose={() => setPosting(false)} onPost={(title, body, to) => {
        const r = postAnnouncement({ name: staffName, role }, { title, body, to });
        if (typeof r === "string") add({ type: "error", title: r }); else { add({ type: "success", title: "Announcement posted" }); setPosting(false); redraw(x => x + 1); }
      }} />}
    </div>
  );
}

function PostDialog({ role, onClose, onPost }: { staffName: string; role: Role; onClose: () => void; onPost: (title: string, body: string, to: "everyone" | DepartmentId[]) => void }) {
  const teams = teamDepartments().filter(d => roleOpens(role, d));
  const [to, setTo] = useState<string>(role === "MGT" ? "everyone" : teams[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  return (
    <Dialog title="Post an announcement" onClose={onClose} footer={<><Plain onClick={onClose}>Cancel</Plain><Main onClick={() => onPost(title, body, to === "everyone" ? "everyone" : [to as DepartmentId])}>Post</Main></>}>
      <Field label="For" htmlFor="ann-to"><select id="ann-to" value={to} onChange={e => setTo(e.target.value)} className={`${controlClass} h-10`} style={controlStyle()}>
        {role === "MGT" && <option value="everyone">Everyone</option>}{teams.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
      <Field label="Title" htmlFor="ann-title"><input id="ann-title" value={title} onChange={e => setTitle(e.target.value)} placeholder="Linen count on Friday" maxLength={TITLE_MAX} className={`${controlClass} h-10`} style={controlStyle()} /></Field>
      <Field label="Details (optional)" htmlFor="ann-body"><textarea id="ann-body" value={body} onChange={e => setBody(e.target.value)} rows={4} maxLength={2000} className={`${controlClass} py-2.5`} style={controlStyle()} /></Field>
    </Dialog>
  );
}

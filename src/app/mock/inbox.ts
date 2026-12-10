// One inbox per person (PRD E4): the bell's notices and chat messages together. The bell's number is inboxUnread,
// so it always matches the inbox.
import type { Role } from "../constants";
import { LEVEL_ORDER, isRead, markAllRead, markRead, noticesFor, type Notice } from "./notify";
import { counts, isUnread, markThreadRead, messagesFor, threadOf, threadTitle, type Message, type Thread } from "./messages";

export type InboxItem =
  | { kind: "notice"; notice: Notice; at: number; unread: boolean }
  | { kind: "message"; message: Message; thread: Thread; title: string; at: number; unread: boolean };

/** Urgent and High notices first, then everything newest first. */
export const inboxFor = (name: string, role: Role): InboxItem[] => {
  const notices: InboxItem[] = noticesFor(name, role).map(n => ({ kind: "notice", notice: n, at: n.at, unread: !isRead(n, name) }));
  const messages: InboxItem[] = messagesFor(name, role).map(m => {
    const thread = threadOf(m.thread)!;
    return { kind: "message", message: m, thread, title: threadTitle(thread, name), at: m.at, unread: counts(thread, name, role) && isUnread(m, name) };
  });
  const top = (i: InboxItem) => i.kind === "notice" && LEVEL_ORDER.indexOf(i.notice.level) < 2 && i.unread ? 0 : 1;
  return [...notices, ...messages].sort((a, b) => top(a) - top(b) || b.at - a.at);
};

/** Unread notices (Low ones are listed, never counted) plus unread messages that count for this person. */
export const inboxUnread = (name: string, role: Role) =>
  inboxFor(name, role).filter(i => i.unread && !(i.kind === "notice" && i.notice.level === "Low")).length;

export const markAllInboxRead = (name: string, role: Role) => { markAllRead(name, role); inboxFor(name, role).forEach(i => { if (i.kind === "message" && i.unread) markThreadRead(i.thread.id, name); }); };

/** Opening a message reads its whole thread, as in any chat. */
export const markItemRead = (item: InboxItem, name: string) =>
  item.kind === "notice" ? markRead(item.notice.id, name) : markThreadRead(item.thread.id, name);

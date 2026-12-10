// Communications home (PRD E4, concept C): the alerts waiting for me, and a card for each conversation I can read.
import type { Role } from "../constants";
import { isRead, noticesFor } from "./notify";
import { threadsFor } from "./messages";

export const commsToday = (name: string, role: Role) => ({
  alerts: noticesFor(name, role).filter(n => n.level !== "Low").slice(0, 4).map(n => ({ notice: n, unread: !isRead(n, name) })),
  threads: threadsFor(name, role).filter(t => t.last).slice(0, 9),
});

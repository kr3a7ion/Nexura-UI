# Communications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One inbox for each person, holding the bell's notices and chat messages (PRD E4). Chat runs on the data, in department threads and one-to-one. Announcements run on the data too. Communications is redone in the new Nexura look.

**Architecture:**
- `mock/notify.ts` stays the bell's source.
- A new `mock/messages.ts` holds threads and messages.
- A new `mock/inbox.ts` merges the two for one person. It covers what they can see, what is unread, and marking things read.
- The bell, the Communications home and the Inbox screen read only `inbox.ts`.

**Tech Stack:** React, TypeScript, Tailwind, vitest, Playwright journeys.

**Spec:** `docs/PRD.md` (E4, with A1–A6 and B1–B6).

## Global Constraints

- A3: alerts still go through `notify()` and `ROUTES`. A chat message is not a notice. It is its own record in the same inbox.
- A4: no screen holds people, departments or messages. Department threads come from `DEPARTMENTS` in `suite/departments.ts`, people from `staff.ts`, and the demo's opening messages are seeded in `messages.ts`.
- A5: tsc (baseline error only), vitest, build, journeys and the sweep with 0 problems before each merge.
- A6: a department thread opens for the roles that department lists. Managers can read every thread.
- Nobody is told about their own message. A message is unread for each person who can see it until they open it.
- Someone who has left can't send messages, and isn't offered as someone to message.
- Copy is in sentence case, with no emoji, and buttons say what they do.

## Review Focus

1. **Managers and noise.** A manager can read every department thread. Only messages to them by name count as unread for them. Otherwise the count is always high and means nothing.
2. **A message to Front Office.** It is unread for every Front Office person, separately. Chioma opening it doesn't mark it read for Amina.
3. **A person who left.** Their old messages stay, under their name with "(left)". They can't be messaged, and they can't send.
4. **Empty or very long text.** Empty is refused: "Write a message first." The limit is 2,000 characters: "Keep a message under 2,000 characters."
5. **The bell's count.** It equals the unread count in the inbox, including messages, so the two never disagree.

---

### Task 1: Messages and the shared inbox

**Files:**
- Create: `src/app/mock/messages.ts`, `src/app/mock/inbox.ts`
- Test: `src/app/mock/messages.test.ts`

**Interfaces:**
- `messages.ts`
  - `type Thread = { id: string; kind: "department" | "direct"; dept?: DepartmentId; people?: [string, string] }`. A department thread's id is `dept:<id>`. A direct thread's id is `dm:<a>|<b>`, with the names sorted.
  - `type Message = { id: number; thread: string; by: string; text: string; at: number; readBy: string[] }`
  - `sendToDepartment(by: {name, role}, dept: DepartmentId, text): Message | string`
  - `sendToPerson(by, to: string, text): Message | string`
  - `threadsFor(name, role): { thread: Thread; title: string; last?: Message; unread: number }[]`
  - `messagesIn(threadId, name, role): Message[]`. Refused (empty) for a thread the person can't see.
  - `markThreadRead(threadId, name)`
- `inbox.ts`
  - `type InboxItem = { kind: "notice"; notice: Notice } | { kind: "message"; message: Message; thread: Thread; title: string }`
  - `inboxFor(name, role): InboxItem[]`: newest first, with urgent notices at the top.
  - `inboxUnread(name, role): number`: unread notices (not Low) plus unread messages that count for this person.
  - `markItemRead(item, name)`

- [ ] Write the tests:
  - The PRD acceptance test: Chioma (FD) sends "Room 204 needs towels" to Housekeeping. Fatima (HK) has an `inboxFor` item of kind "message" that is unread, and `inboxUnread` goes up by 1. Chioma's own inbox doesn't show it.
  - A message to Front Office is unread for Chioma and for Amina separately. After `markThreadRead("dept:front-office", "Chioma Nwosu")`, it's still unread for Amina.
  - A manager can see the Housekeeping thread, but it doesn't add to their `inboxUnread`. A direct message to the manager does.
  - Messages from someone without a role in a department can't be read: `messagesIn("dept:finance", "Fatima Musa", "HK")` is empty.
  - `sendToPerson` to someone who left gives `"<name> has left and can't be messaged."`. Sending as someone who left gives `"You are no longer on the staff list."`.
  - Empty text gives `"Write a message first."`. 2,001 characters give `"Keep a message under 2,000 characters."`.
  - `inboxUnread` equals the unread notices plus the unread messages.
- [ ] Run `npx vitest run src/app/mock/messages.test.ts` and expect FAIL.
- [ ] Implement it. Seed a few of the demo morning's messages in the Front Office, Housekeeping and Maintenance threads, from people on the staff list.
- [ ] Run it again and expect PASS, then the whole suite. Commit.

### Task 2: Announcements on the data

**Files:**
- Create: `src/app/mock/announcements.ts`
- Test: `src/app/mock/announcements.test.ts`

**Interfaces:**
- `postAnnouncement(by, { title, body, to: "everyone" | DepartmentId[] }): Announcement | string`: MGT, or a department manager for their own department. It sends `notify("announcement.posted")` (Normal) to the roles it reaches.
- `announcementsFor(name, role)` and `markSeen(id, name)`. `seenBy(id)` shows who has seen it, so a manager can see who hasn't.

- [ ] Tests:
  - FD can't post: `"Only a manager posts announcements."`.
  - A Housekeeping supervisor (level Manager) posts to Housekeeping only. Posting to Finance gives `"You can post to your own department only."`.
  - It reaches Fatima's inbox as a notice.
  - `markSeen` adds her to `seenBy`.
- [ ] Run, implement, run again. Commit.

### Task 3: The bell reads the inbox

**Files:**
- Modify: `src/app/App.tsx` (the bell's panel and count)

- [ ] The bell's count is `inboxUnread`. Its panel lists `inboxFor`, where messages show the thread name and text, and an "Open inbox" link goes to the Inbox screen.
- [ ] Run the journeys. Every journey that reads the bell's count must still pass.
- [ ] Commit.

### Task 4: Communications screens in the new look

**Files:**
- Create: `src/app/CommsScreens.tsx`
- Modify: `src/app/suite/home/communicationsHome.tsx`, `src/app/mock/communicationsHome.ts` (`commsToday()` replaces `COMMUNICATIONS_KPIS`, `GUEST_CARE_QUEUE` and `COMMUNICATIONS_EXCEPTIONS`), `src/app/App.tsx`, `src/app/suite/departments.ts`

**Screens.** Gideon picked two concepts from the Communications canvas (https://claude.ai/artifact/PM1agbGCXMVwNjRi8YL6qj). Each one is used for a different screen:
- **Communications home (concept C, department rooms):** a strip of alerts for me at the top, then a card for each thread I can see (departments and people) with its last message, an unread count, and a box to reply on the card. A "New message" button sits beside them.
- **Inbox (concept A, three panes):** notices and messages together, with threads, the conversation, and a box to write in. Enter sends and Shift+Enter starts a new line. `/` searches, `N` starts a new message, and `Esc` closes.
- **Announcements:** post (managers), the list, and seen-by.

Menu: Home, Inbox, Announcements, Store requests.

- [ ] Before and after screenshots at 1440 px go in the PR (B6).
- [ ] Commit.

### Task 5: Review and journeys

- [ ] Journey `/tmp/fo/comms.py`:
  1. Sign in as `chioma.nwosu`, open Inbox, write to Housekeeping "Room 204 needs towels", then sign out.
  2. Sign in as `fatima.musa`. The bell shows 1 more, and the inbox shows the message unread next to her notices.
  3. Open it. It turns read, and the bell goes down by 1.
- [ ] Run tsc, vitest, the build, all journeys and the sweep.
- [ ] Get a separate review of the branch. Fix what it finds, in a follow-up PR.

## Decisions (Gideon, 10 Dec)

1. Guest messaging, Complaints and Front Office's shift handover are hidden from the menu until a later pass. Their routes stay.
2. For a manager, only messages to them by name count as unread. They can still read every department thread.
3. The Communications home uses concept C, and the Inbox uses concept A.

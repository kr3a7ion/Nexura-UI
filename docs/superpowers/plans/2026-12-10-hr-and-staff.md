# HR and Staff Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put HR and Staff on the data (PRD E3): staff records, a sign-in role per person, marking someone as left (sign-in and keys stop), and today's attendance feeding Housekeeping's room assignment. Then redo HR's screens in the new Nexura look.

**Architecture:** People stay in `mock/staff.ts`, and sign-ins stay in `mock/accounts.ts`. A new `mock/attendance.ts` holds who came in on each business day. A new `mock/hr.ts` does the one job that touches several modules: marking someone as left. Screens read only these functions.

**Tech Stack:** React, TypeScript, Tailwind, vitest, Playwright journeys.

**Spec:** `docs/PRD.md` (E3, with A1–A6 and B1–B6).

## Global Constraints

- A1: username and password only. The attendance screen's manual PIN field goes.
- A2: nothing in HR waits for approval. Leaving, roles and attendance are not money decisions.
- A3: alerts go through `notify()` with keys in `ROUTES`. Nobody is told about their own action.
- A4: no screen holds people, shifts or departments. They come from `staff.ts`, leave and setup.
- A5: tsc (baseline error only), vitest, build, journeys and the sweep with 0 problems before each merge.
- A6: HR screens open for MGT, and for anyone whose staff record is in the HR department.
- Nobody changes their own role, records themselves as left, or marks their own attendance.
- The last active manager account can't be closed or moved off the manager role. Otherwise nobody could run the hotel.
- Copy is in sentence case, and buttons say what they do.

## Review Focus

1. **A person who left still holds a key.** The key shows as stopped and is flagged on Security's list. It doesn't vanish silently.
2. **Marking yourself, or the last manager, as left.** Refused, with the reason given.
3. **Someone on approved leave.** They show as "On leave" in attendance. They can't be clocked in, and they aren't offered as a Housekeeping attendant.
4. **The night audit moves the day on.** Attendance starts empty for the new day. Yesterday's record stays readable.
5. **A role change while the person is signed in.** Their sidebar changes on their next sign-in, not mid-task.

---

### Task 1: Leaving and sign-in roles

**Files:**
- Modify: `src/app/mock/accounts.ts`, `src/app/mock/staffLogin.ts` (account type gets `closed?: boolean`)
- Create: `src/app/mock/hr.ts`
- Modify: `src/app/mock/staffKeys.ts` (add `stopKeysHeldBy`)
- Modify: `src/app/mock/notify.ts` (ROUTES: `hr.left` to Security High and managers Normal; `hr.role` to the person Normal)
- Test: `src/app/mock/hr.test.ts`

**Interfaces:**
- Produces:
  - `signIn(...)`: refuses a closed account with `"This account is closed"`. This is checked after the password, so a wrong password still says "Wrong username or password".
  - `setAccountRole(by: {name, role}, username: string, role: string): string | null`: allowed for MGT and HR. Only MGT sets the MGT or IT role. Nobody sets their own. The last active MGT can't be moved off MGT.
  - `accountOf(name: string): LoginAccount | undefined`.
  - `stopKeysHeldBy(name: string, by: string): string[]`: the ids of the keys it stopped.
  - `markLeft(by: {name, role}, target: string, input: {date: string; reason: string}): string | null`: sets the staff status to "Left", closes the account and stops keys. It also sends `notify("hr.left")`.

- [ ] Write the tests:
  - Marking `test.user` as left, then `signIn("test.user", <their password>)` gives reason `"This account is closed"`.
  - Their keys show `status: "Stopped"`.
  - `markLeft` of yourself gives `"Nobody records themselves as leaving."`.
  - `markLeft` of the only active MGT gives `"The hotel needs at least one manager account."`.
  - `markLeft` without a reason gives `"Give a reason for leaving."`.
  - `setAccountRole` by FD gives `"Only HR or a manager can change roles."`.
  - HR setting MGT gives `"Only a manager can give the manager or IT role."`.
  - Setting your own role gives `"Nobody changes their own role."`.
- [ ] Run `npx vitest run src/app/mock/hr.test.ts` and expect FAIL.
- [ ] Implement the functions above.
- [ ] Run it again and expect PASS. Then run the whole suite.
- [ ] Commit.

### Task 2: Staff records

**Files:**
- Modify: `src/app/mock/staff.ts`
- Test: `src/app/mock/staff.test.ts`

**Interfaces:**
- Produces:
  - `addStaff(by, byRole, input: {name; jobTitle; dept; phone; email?; empType; hireDate; shift}): StaffRecord | string`. `dept` must be one of the hotel's departments, taken from setup or seed.
  - `updateStaff(by, byRole, id, patch): string | null`. It reuses `whyNotManage`, and status "Left" is only reachable through `markLeft`.
  - `HR_DEPTS()`: the departments in use, read from the staff list plus setup.

- [ ] Write the tests:
  - `addStaff` with an empty name gives `"Enter the person's name."`.
  - Phone `"123"` gives `"Enter a phone number like 0803 123 4567."`.
  - A duplicate name gives `"Someone with that name is already on the staff list."`.
  - `updateStaff(..., {status: "Left"})` gives `"Use Mark as left."`.
  - A new record gets the next `EMP-` id.
- [ ] Run, then implement, then run again. Commit.

### Task 3: Attendance on the business day

**Files:**
- Create: `src/app/mock/attendance.ts`
- Test: `src/app/mock/attendance.test.ts`

**Interfaces:**
- Consumes: `dayNo()` and `businessDay()` from `day.ts`, `leaves()` from `leave.ts`, and `staffAll()`.
- Produces:
  - `type AttendanceState = "Not in yet" | "In" | "Late" | "Absent" | "On leave" | "Off"`.
  - `attendanceToday(): {name; dept; shift; state; inAt?; outAt?; reason?}[]`. It lists every employed person. Approved leave covering today gives "On leave". A shift of "Rotating" or no shift gives "Off" unless they clock in.
  - `clockIn(name, at: Date, by): string | null`: "Late" if they arrive more than 15 minutes after the shift starts.
  - `clockOut(name, at, by)`.
  - `markAbsent(name, by, reason): string | null`.
  - `isInToday(name): boolean`: true for "In" or "Late" without a clock-out.
  - Records carry `day`. `startNextDay` gives an empty new day.

- [ ] Write the tests:
  - Clocking in at 07:20 for "Morning 07:00–15:00" gives "Late".
  - At 07:10 it gives "In".
  - Clocking in a person on approved leave gives `"<name> is on leave today."`.
  - Marking yourself gives `"Nobody marks their own attendance."`.
  - After `startNextDay()`, `attendanceToday()` shows no one "In".
- [ ] Run, then implement, then run again. Commit.

### Task 4: Housekeeping assigns from who is in

**Files:**
- Modify: `src/app/mock/housekeeping.ts`, `src/app/HKOpsScreens.tsx`, `src/app/OperationsScreens.tsx`
- Test: `src/app/mock/housekeeping.test.ts` (new)

**Interfaces:**
- Produces:
  - `attendantsToday(): string[]`: Housekeeping staff with `isInToday`. This replaces the fixed `ATTENDANTS` list everywhere.
  - `updateRoom(id, {attendant})`: refuses someone not in, with `"<name> is not in today. HR's attendance shows who is."`.

- [ ] Write the tests:
  - Before anyone clocks in, `attendantsToday()` is empty.
  - After `clockIn("Fatima Musa", …)`, it contains her.
  - Assigning a room to Amaka Osei while she isn't in is refused.
  - `HK_ATTENDANTS` and `ATTENDANTS` are gone (grep).
- [ ] Run, then implement, then run again. Commit.

### Task 5: HR home and screens in the new look

**Files:**
- Modify: `src/app/mock/hrHome.ts` (`hrToday()` replaces `HR_KPIS`, `TODAY_ROSTER` and `HR_EXCEPTIONS`)
- Create: `src/app/HRScreens.tsx`
- Modify: `src/app/App.tsx` (routes), `src/app/suite/departments.ts` (HR menu)

**Interfaces:**
- `hrToday()`: how many are in out of those expected, late, absent, on leave, leave requests waiting, accounts waiting for first sign-in, and people who left this month. Each count links to its screen.

**Screens.** Gideon picked two concepts from the HR canvas (https://claude.ai/artifact/MhvSLWoGDhvDvzmAHr3yV7). Each one is used for a different screen, so nothing shows twice:
- **HR home (concept A, roll call by department):** a card per department lists each person with a state pill (In, Late, Absent, On leave, Not in yet). The heading reads "N of M in today", and a "Needs doing" list sits on the side.
- **Attendance (concept B, today's shifts on a timeline):** one bar per person from 06:00 to midnight. It shows time worked, a late start, absent and still to come, with a line for now. Clicking a row opens a side panel with Clock in, Clock out and Mark absent.
- **Staff:** the list with the record in a side panel (`SplitView`). The panel holds edit, change role and Mark as left (which asks for a date and a reason).
- **Staff accounts:** gets "Change role".

Menu, in sentence case: Home, Staff, Attendance, Staff accounts, Leave, Department team, Store requests.

- [ ] `hrToday` test: after one clock-in and one absence, "in" and "absent" each go up by 1.
- [ ] Build the screens, using `SplitView`, `useShortcuts`, Plus Jakarta Sans headings and one deep-teal main button per screen.
- [ ] Before and after screenshots at 1440 px go in the PR (B6).
- [ ] Commit.

### Task 6: Review and journeys

- [ ] Journey `/tmp/fo/hr.py`:
  1. Sign in as `adaeze.okonkwo`, open HR, then Staff accounts, and make `test.user`.
  2. Open Staff, open test.user and mark them as left with a reason.
  3. Sign out, then sign in as `test.user` and see "This account is closed".
- [ ] Journey `hkin.py`: clock in Fatima Musa on Attendance. She is then offered on Housekeeping's assign list and Amaka Osei is not.
- [ ] Run tsc, vitest, the build, all journeys and the sweep.
- [ ] Get a separate review of the branch. Fix what it finds, in a follow-up PR.

## Decisions (Gideon, 10 Dec)

1. Shift scheduler, Payroll and Roles & Permissions are hidden from the menu until they run on the data. Their routes stay, so a link still opens them.
2. HR, managers, and supervisors (for their own department's people) mark attendance. Staff don't clock themselves in on the web suite.
3. The HR home uses concept A, and Attendance uses concept B.

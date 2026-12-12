# Properties & Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the hotel's admin change the rules the app runs on, from one place, without code (PRD E8). The rules are who can open which screens (role access), the maintenance deadlines (SLA targets), who is told about what (the who-is-told table), and who approves each department's requests. Then redo Properties & Settings in the new Nexura look.

**Architecture:** Today each rule lives in code or in a screen that's hard to find:
- **Role access:** each department's `roles` and screen list in `suite/departments.ts`. Fixed in code. `roleReaches` and `departmentsForRole` read them.
- **Who is told:** `ROUTES` in `mock/notify.ts`, about 70 events, each with a level and the roles it goes to. Fixed in code.
- **SLA targets:**
  - The four priorities' respond and resolve times are `PRIORITIES` in `mock/maintenance.ts`, fixed in code.
  - The narrower deadline rules (`saveRule`, `removeRule`) are already editable on Maintenance Setup.
- **Approvers:** `approverRoles`, `setApproverRoles` and `setApproverNames` in `mock/approvals.ts` are already editable. The only screen for them is the "Who approves" card under the fixed Roles & Permissions matrix, which is parked under HR and not on any menu.

New and changed modules:
- `mock/roleAccess.ts`:
  - `roleAccess(role)`: the screens a role can open, starting from `departments.ts`.
  - `setRoleScreen(by, role, screen, on)` and `setRoleDepartment(by, role, dept, on)`.
  - `departmentsForRole` and `roleReaches` read this module, so the sidebar and the router change together (A6).
  - Guards: a manager keeps every screen, and nobody can take Properties & Settings away from the last role that edits settings.
- `mock/notify.ts`:
  - `ROUTES` becomes the starting table.
  - `route(event)` and `setRoute(by, event, { level, roles })`.
  - `EVENT_NAMES`: a plain name and department for each event, such as "A door alarm goes off" under Access & Security.
  - Guard: an Urgent event must reach at least one role.
- `mock/maintenance.ts`: `setPriorityTargets(by, priority, respondMin, resolveMin)`, with the same checks as the rules. Jobs keep the deadlines they were raised with.
- `mock/settingsLog.ts`: who changed which rule, when, from what to what. The activity log (IT) reads it too.

**Tech Stack:** React, TypeScript, Tailwind, vitest, Playwright journeys.

**Spec:** `docs/PRD.md` (E8, with A1–A6 and B1–B6).

**Concepts:** [Nexura Properties & Settings concepts](https://claude.ai/artifact/VUpTPgKHDbm1bJVqTPY9TH)
- A. Settings home: one list of the hotel's rules by subject, each row saying what it's set to now, with the recent changes beside it.
- B. Role access as a board: a column per role. Departments and screens are cards you switch on or off, or drag from one role to another.
- C. Who is told, by event: each department's events as cards, with a level chip and the roles' chips. Change one on the card and see a preview of a bell.

## Global Constraints

- A3: every event still goes through `notify()`. Only its level and roles come from the editable table. Nobody is told about their own action.
- A4: no settings screen holds a fixed list. Every row comes from `departments.ts`, `roleAccess.ts`, `notify.ts`, `maintenance.ts` or `approvals.ts`.
- A5: tsc (baseline error only), vitest, build, journeys and the sweep with 0 problems before each merge.
- A6: a screen taken from a role disappears from that role's sidebar and links on their next screen change, and the router refuses it.
- Who edits: see decision 2. Everyone else who opens Properties & Settings sees the rules but can't change them.
- Every change is logged with who, when, and the before and after.
- Copy is in sentence case and buttons say what they do.

## Review Focus

1. **PRD acceptance.** Removing Store House from the HK role hides it from every HK user's sidebar on their next screen change, and the router refuses its screens for HK.
2. **No lockout.** A manager can't lose a screen. The last role that can edit settings can't lose Properties & Settings.
3. **Who is told.** Moving "A door alarm goes off" from Security to Security and Front Office makes the next alarm reach Front Office's bell at the set level. An Urgent event can't be left with no roles.
4. **SLA targets.** Changing P2's resolve time to 12 hours gives the next P2 job a 12-hour deadline. Jobs already open keep theirs.
5. **Approvers.** Naming a Housekeeping supervisor as an approver lets them approve the next Housekeeping request. Nobody approves their own request.
6. **A fresh hotel** starts from the defaults, with an empty change log.

---

### Task 1: Data

**Files:**
- Create: `mock/roleAccess.ts`, `mock/settingsLog.ts`
- Modify: `suite/departments.ts`, `mock/notify.ts`, `mock/maintenance.ts`, `mock/approvals.ts` (log changes)
- Test: `src/app/mock/settings.test.ts`

- [ ] Write the tests: one per Review Focus line.
- [ ] Run them, implement, run them again. Commit.

### Task 2: Screens

**Files:**
- Create: `SettingsScreens.tsx`.
- Modify:
  - `App.tsx`: routes, and `dept-properties-settings` to the settings home.
  - `suite/departments.ts`: the menu (decision 3).
  - `mock/departmentHome.ts`: the Properties & Settings entry goes.
- Test: a journey.

- [ ] Build the home and screens from the picked concepts with `suite/kit.tsx`.
- [ ] Journey:
  1. Sign in as a manager.
  2. Take Store House from HK.
  3. Sign in as fatima.musa: Store House isn't in the sidebar.
  4. Put it back.
  5. Change who is told about a door alarm, fire one, and check Front Office's bell.
- [ ] Run the checks. Take before and after screenshots. Commit.

### Task 3: Review and fixes

- [ ] Get a separate review of the branch against this plan. Fix what it finds before merging.

## Questions for Gideon

1. Which concept or concepts, and for which screens?
2. Who can change these rules?
   - Recommended: managers only, with IT seeing them read-only.
   - Or managers and IT.
3. The four branch screens show fixed demo figures, and they need the backend and head-office sync, which come later:
   - Branch Overview
   - Branch Comparison
   - Central Sync Status
   - Sync Settings

   Recommended: take them off the menu until the backend, keeping the screens, as with Payroll. Or leave them as they are.
4. Hotel Configuration's Save button does nothing. Recommended: put the hotel's name, address, VAT and check-in and check-out times on the data that first-run setup already writes. Or leave it for later.
5. The old Roles & Permissions matrix (parked under HR, not on any menu) is fixed data. The new role access replaces it.
   - Recommended: move its "Who approves" card into Settings and delete the old matrix.
   - Or keep it parked.

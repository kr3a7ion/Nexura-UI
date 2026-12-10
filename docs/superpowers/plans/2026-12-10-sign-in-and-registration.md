# Sign-in and registration implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver PRD section C: sign-in redone in the software frame, a first-run setup that registers a new hotel, and HR-created staff accounts with a forced first password change.

**Architecture:**
- The rules live in two new data modules, each with tests:
  - `mock/accounts.ts`: sign-in, lockout, temporary passwords and account status.
  - `mock/hotelSetup.ts`: whether the hotel is set up, and saving each setup step.
- Screens only call these modules.
- `App.tsx` decides between setup, sign-in and the suite from `isSetUp()` and the result of `signIn()`.
- The sign-in screens share one new `AuthFrame`. It replaces the marketing-style showcase panel with a software window: a top bar, a centred work panel and a status bar.

**Tech stack:** React, Vite, Tailwind (Figma Make), vitest, `@phosphor-icons/react`, and the shared pieces in `src/app/ui.tsx`. No new packages.

**Spec:** `docs/PRD.md`, sections C1–C4, B1, B4 and B6, plus baseline rules A1 and A5.

## Global constraints

- Username and password only. No PINs and no email. Nothing needs the internet. (A1, PRD constraints)
- Lockout: 5 wrong tries lock that username for 15 minutes. The message is exactly "This username is locked for 15 minutes".
- No user or hotel data shows before sign-in. (C1)
- The owner and platform sign-in stays at `#/owner` and `#/platform`, as its own screen. (C2)
- Setup has 5 steps, with the heading "Set up your hotel" and the label "Step N of 5":
  1. Owner
  2. Property
  3. Rooms
  4. Departments
  5. Staff (can be skipped)
- New staff accounts show "Waiting for first sign-in" until the person changes the password, then "Active". (C4)
- Motion: none on load. Panels animate in under 200 ms. Respect `prefers-reduced-motion`. (B4)
- Typography: Plus Jakarta Sans, 13/14/24 px, sentence case. Buttons say what they do. Use the shared `Field`, `Card`, `Stepper` and `Dialog` from `ui.tsx`. (B6)
- Every PR passes before merging:
  - `npx tsc --noEmit -p .` (only the baseline error in `vite.figma.config.ts`)
  - `npx vitest run`
  - `npx vite build --config vite.figma.config.ts`
  - its journeys
  - `python3 -I scripts/sweep.py`, with 0 problems
- Commits are made as kr3a7ion and carry no AI mention. Each PR is squash-merged through `gh api`.

## Review focus

1. **Username typed with capitals or spaces** (`" Halima.Bako "`): it signs in, and its lockout is the same as for `halima.bako`. → test in Task 1.
2. **One locked username** must not lock the others. → test in Task 1.
3. **New password equal to the temporary one:** refused with "Choose a password different from the temporary one". → test in Task 1.
4. **Duplicate room numbers, or a room type with no rooms, in setup step 3:** refused with a reason, and the step stays open. → test in Task 3.
5. **Creating an account with a username already taken:** refused with "That username is taken". → test in Task 5.

---

## PR A: sign-in (Tasks 1–2)

### Task 1: Accounts and sign-in rules

**Files:**
- Create: `src/app/mock/accounts.ts`
- Create: `src/app/mock/accounts.test.ts`
- Modify: `src/app/mock/staffLogin.ts`. Add `mustChange?: boolean` to `LoginAccount`. Keep `LOGIN_ACCOUNTS` as the seed.

**Interfaces:**
- Produces:
  - `type SignInResult = { ok: true; account: LoginAccount; mustChange: boolean } | { ok: false; reason: string }`
  - `signIn(username: string, password: string, kind: LoginKind, now?: number): SignInResult`
  - `changePassword(username: string, current: string, next: string): string | null`. Returns a reason, or `null` on success.
  - `accountStatus(username: string): "Waiting for first sign-in" | "Active" | "Closed"`
  - `createAccount(by: { name: string; role: string }, input: { name: string; username: string; role: string }): { reason: string } | { username: string; temporaryPassword: string }`
  - `accountsAll(): LoginAccount[]`

- [ ] **Step 1: Write the failing tests in `accounts.test.ts`.** Each test name below is followed by what it asserts.
  - `"signs in ignoring case and spaces"`: `signIn(" Halima.Bako ", "demo123", "staff").ok === true`.
  - `"locks a username after five wrong tries"`:
    - Call `signIn("halima.bako", "x", "staff", t)` five times.
    - Then `signIn("halima.bako", "demo123", "staff", t)` gives `{ ok: false, reason: "This username is locked for 15 minutes" }`.
    - At `t + 15*60*1000`, the same call gives `ok: true`.
  - `"a locked username does not lock others"`: after locking `halima.bako`, `signIn("emeka.obi","demo123","staff").ok === true`.
  - `"wrong kind is refused"`: `signIn("musa.ibrahim","demo123","staff").ok === false`, with the reason `"Owners sign in at the owner address"`.
  - `"new account must change password"`:
    - `createAccount({name:"Adaeze Okonkwo",role:"MGT"}, {name:"Test User",username:"test.user",role:"HK"})` returns a 10-character `temporaryPassword`.
    - `accountStatus("test.user") === "Waiting for first sign-in"`.
    - `signIn` returns `mustChange: true`.
  - `"temporary password cannot be reused"`: `changePassword("test.user", temp, temp) === "Choose a password different from the temporary one"`.
  - `"changing password activates the account"`: after `changePassword(... , "newpass123")` returns `null`, `accountStatus` is `"Active"` and `signIn` returns `mustChange: false`.

- [ ] **Step 2: Run the tests and see them fail.** Run `npx vitest run src/app/mock/accounts.test.ts`. Expected: FAIL, because the module is not found.

- [ ] **Step 3: Implement `accounts.ts`.**
  - Normalise usernames with `trim().toLowerCase()`.
  - Lockout state: a module-level `Map<string, { fails: number; until: number }>`. `MAX_ATTEMPTS = 5`, `LOCK_MS = 15*60*1000`.
  - Wrong-password reason: `"Wrong username or password"`. Use the same reason for an unknown username.
  - Temporary passwords: generate them with `crypto.getRandomValues` over the alphabet `abcdefghjkmnpqrstuvwxyz23456789`.
  - `createAccount` permissions:
    - Allowed for roles `MGT`, `IT` and HR. HR is a staff record with `dept === "HR"`, read via `staffRecord`.
    - Anyone else gets `"Only HR, IT or a manager can create accounts"`.
    - An empty name or username gets `"Enter a name and username"`.

- [ ] **Step 4: Run the tests and see them pass.** Run `npx vitest run`. Expected: every test passes.

- [ ] **Step 5: Commit:** `Accounts: sign-in, lockout and temporary passwords on the data`.

### Task 2: AuthFrame and the sign-in screens on it

**Files:**
- Create: `src/app/AuthFrame.tsx`
- Modify: `src/app/AuthScreens.tsx`
  - Delete `ShowcasePanel`, `DEPARTMENT_LINES`, `OWNER_TILES` and `PANEL`.
  - `AuthLayout` becomes a thin wrapper on `AuthFrame`.
  - `LoginScreen` calls `signIn`. Move the lockout out of component state.
  - `ForceChangePasswordScreen` calls `changePassword`.
- Modify: `src/app/App.tsx:313-318`. Drop the `FD && !firstLoginDone` hack and the `firstLoginDone` state. Go to `force-change-password` when `signIn` returned `mustChange`.
- Create: `/tmp/fo/auth.py`, a Playwright journey.

**Interfaces:**
- Consumes: `signIn`, `changePassword` (Task 1).
- Produces:
  - `AuthFrame({ title, sub, kind, children, footer? }: { title: string; sub: string; kind: LoginKind; children: ReactNode; footer?: ReactNode })`
  - The frame has three parts:
    - A 48 px top bar: `BrandMark`, "Nexura", and on the right "Hotel terminal" or "Owner sign-in".
    - A centred 400 px `Card` holding the title, the sub line and the form.
    - A 32 px status bar: the server and online state (the existing `useOnline`), plus the app version from `BRAND`.
  - A plain `BG` background, with no gradient, tiles or marketing copy.

- [ ] **Step 1: Write the journey `/tmp/fo/auth.py`.** Each step is followed by what it checks.
  - Five wrong passwords for `halima.bako`, then the right one → shows "This username is locked for 15 minutes".
  - `emeka.obi` with `demo123` → reaches the suite.
  - `#/owner` → shows "Owner sign-in", with no staff form link.
  - The page before sign-in contains none of the names in `LOGIN_ACCOUNTS`.
- [ ] **Step 2: Run it against the current app.** Expected: FAIL on "Owner sign-in" (the frame text doesn't exist yet).
- [ ] **Step 3: Build `AuthFrame` and move the four screens onto it.** The screens are login, force-change, lock and choose-hotel. Panels use a 150 ms opacity transition, disabled under reduced motion.
- [ ] **Step 4: Run all the checks** listed in Global constraints, plus `auth.py`. Expected: all pass, and the sweep reports 0 problems.
- [ ] **Step 5: Commit, open PR A, and squash-merge it.** Include before and after screenshots at 1440 px and the 21st references:
  - Sign In Split Screen: https://21st.dev/@felipemenezes098/components/sign-in-6
  - Split Sign In Form: https://21st.dev/@diarmuradi/components/sign-in-3

## PR B: registering a new hotel (Tasks 3–4)

### Task 3: Hotel setup rules

**Files:**
- Create: `src/app/mock/hotelSetup.ts`
- Create: `src/app/mock/hotelSetup.test.ts`

**Interfaces:**
- Consumes: `replaceRoomTypes` and `ROOMS` (`mock/property.ts`), `createAccount` (Task 1).
- Produces:
  - `isSetUp(): boolean`. It is `true` while the demo data is loaded.
  - `startFresh(): void`. Clears the property, rooms and accounts. It is only reachable through `#fresh`.
  - `type SetupStep = 1 | 2 | 3 | 4 | 5`
  - `saveOwner(input: { name: string; username: string; password: string }): string | null`
  - `saveProperty(input: { name: string; address: string; currency: "NGN"; businessDate: string }): string | null`
  - `saveRooms(types: { name: string; base: number; rooms: string[] }[]): string | null`
  - `saveDepartments(ids: string[], shifts: { name: string; start: string; end: string }[]): string | null`
  - `finishSetup(): string | null`. Returns a reason if any of steps 1–4 is missing.

- [ ] **Step 1: Write the failing tests.** Each test name below is followed by what it asserts.
  - `"demo hotel counts as set up"`: `isSetUp() === true`.
  - `"fresh server is not set up"`: after `startFresh()`, `isSetUp() === false`.
  - `"owner needs an 8-character password"`: `saveOwner({..., password:"short"}) === "Use at least 8 characters"`.
  - `"duplicate room numbers refused"`: `saveRooms([{name:"Standard",base:25000,rooms:["101","101"]}]) === "Room 101 is listed twice"`.
  - `"room type with no rooms refused"`: gives `"Add at least one room to Standard"`.
  - `"finish needs every step"`: after only `saveOwner`, `finishSetup() === "Finish the property step first"`.
  - `"finished setup signs the owner in"`: after steps 1–4 and `finishSetup() === null`, `isSetUp() === true` and `signIn(owner.username, owner.password, "staff").ok === true`.
    - The owner gets the role `MGT` with `mustChange: false`, because they chose the password themselves.
- [ ] **Step 2: Run** `npx vitest run src/app/mock/hotelSetup.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Keep the pending answers in a module-level draft object. `finishSetup` applies them all at once.
- [ ] **Step 4: Run all tests.** Expected: all pass.
- [ ] **Step 5: Commit:** `Hotel setup rules for a new hotel server`.

### Task 4: The setup wizard screen

**Files:**
- Create: `src/app/SetupWizard.tsx`
- Modify: `src/app/App.tsx`
  - Before the login branch: `if (window.location.hash === "#fresh") startFresh();`, run once at startup.
  - `if (!isSetUp()) return <SetupWizard onDone={() => setAuthState("login")} />`.
- Create: `/tmp/fo/setup.py`, a Playwright journey.

**Interfaces:**
- Consumes: everything in Task 3.
- Produces: `SetupWizard({ onDone }: { onDone: () => void })`.
- Layout (installer style, inside `AuthFrame`'s top and status bars):
  - **Left rail (240 px):** the 5 numbered steps. Done steps show a check, and the current step is highlighted in teal.
  - **Right:** a `Card` with the heading "Set up your hotel", "Step N of 5", the step title and the fields.
  - **Sticky footer:** "Back", and "Continue to <next step>". The last step's button says "Finish setup".
  - Step 5 has "Skip for now".
- Step 3 fields: repeatable rows of room type name and base price, each with a room-number list entered as a comma-separated field.

- [ ] **Step 1: Write the journey `/tmp/fo/setup.py`.** Open `/#fresh`, then check each of these:
  - It shows "Set up your hotel" and "Step 1 of 5".
  - Fill all steps and skip staff, then click "Finish setup" → the staff sign-in shows.
  - Sign in as the new owner → Suite Home shows.
  - Reload `/` without `#fresh` → the demo sign-in shows, not setup.
- [ ] **Step 2: Run it.** Expected: FAIL, because "Set up your hotel" is not found.
- [ ] **Step 3: Build the screen.** Each Continue calls its `save*` function. A non-null reason shows under the form as an `ErrorText`, and the step does not advance.
- [ ] **Step 4: Run all the checks plus `setup.py` and `auth.py`.** Expected: all pass. The sweep must still see the demo hotel, so the sweep reports 0 problems.
- [ ] **Step 5: Commit, open PR B, and squash-merge it.** Include screenshots and the references:
  - Multi-Step Setup Wizard: https://21st.dev/@olewandowski1/components/onboarding-3
  - Onboarding Wizard Form: https://21st.dev/@cnippet-dev/components/v-form-8

## PR C: registering staff (Task 5)

### Task 5: Staff accounts screen for HR

**Files:**
- Create: `src/app/StaffAccountsScreen.tsx`
- Modify: `src/app/App.tsx` (screen router: `if (screen === "staff-accounts") …`)
- Modify: `src/app/suite/departments.ts`. Add "Staff accounts" to HR & Staff and IT & System.
- Modify: `src/app/mock/accounts.test.ts`

**Interfaces:**
- Consumes: `createAccount`, `accountsAll`, `accountStatus` (Task 1).
- Produces:
  - A table with the columns Name, Username, Role and Status. Filter by status.
  - An "Add account" button opens a `Dialog` with the fields Name, Username and Role.
  - On save, the dialog shows the temporary password once, with "Copy" and "Done".

- [ ] **Step 1: Add the failing test** `"duplicate username refused"`: `createAccount(..., {username:"halima.bako", ...})` returns `{ reason: "That username is taken" }`.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Add the duplicate check to `createAccount`, and build the screen.**
- [ ] **Step 4: Journey `/tmp/fo/accounts.py`.** Each step is followed by what it checks.
  - As `adaeze.okonkwo`, add `test.user` → the row shows "Waiting for first sign-in".
  - Sign out, then sign in as `test.user` with the temporary password → asked to change it.
  - Change it to `newpass123` → reaches the suite.
  - Back as the manager → the row shows "Active".
  - Run all the checks. Expected: all pass.
- [ ] **Step 5: Commit, open PR C, and squash-merge it.**

---

After PR C: update `claude/nexura-phase-3-plan.md` and the build plan's checklist. Then plan Store House S2 (PRD section D) the same way.

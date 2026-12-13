# Front Office redo in the new look

Date: 13 Dec 2026. Status: waiting for Gideon to pick a concept.
Concepts canvas: https://claude.ai/artifact/TELPbug9xFHCW5RYhGthbs

## Why

Front Office was the first department built, before the new look existed
(suite/kit.tsx, Plus Jakarta Sans headings, one deep-teal main button per
screen). Its home is still the old "command centre" of stat cards and strips.
It is also the busiest desk, so the home must answer one question fast:
who is coming, who is leaving, and is their room ready?

## What stays

- All Front Office data and rules in `mock/frontOffice.ts` (stays, arrivals,
  balances, room moves, payments, check-in and check-out). This is a UI redo,
  no data rule changes.
- The 21 screens, their routes and role access.
- The check-in wizard steps and the folio.

## The three concepts (pick one, or mix)

A. The desk's day as a timeline. An hour line from 06:00 to midnight with a
   "now" marker. Arrival cards sit at their ETA, departure cards at their
   check-out time, each saying if the room is ready or money is owed.

B. Three lanes: Arriving, In house, Leaving. Drag an arrival onto a room in
   the "Ready rooms" list to give it that room. The drop calls `assignRoom`
   in `mock/hotel.ts`, which checks the room is free for every night of the
   stay and not out of order; a refused drop springs back with the reason.
   The "Ready rooms" list itself comes from `roomsForBooking` for the card
   being dragged, so a room booked on a later night is never offered.
   Drag a leaving card to start check-out. Swipe on phones.

C. Room rack. Every room by floor, coloured by what it needs today
   (occupied, arriving, leaving, ready, being cleaned). Clicking a room opens
   its guest panel with Check out and Open the bill.

Recommendation: B as the home (it is the desk's real work and uses drag and
drop the way Gideon asked), with C as the "Room rack" screen, which replaces
today's availability board. A's hour strip can sit above B's lanes later if
wanted.

## Build steps after the pick

1. Home in the picked concept, with kit.tsx parts and ui.tsx drag/swipe.
2. Arrivals, In house and Check-out lists restyled to match.
3. Room rack (if C is picked).
4. Light motion only: cards lift on drag, a short slide when a card moves lane;
   all off under reduced motion.
5. Checks: tsc, vitest, build, Front Office journeys, the 135-screen sweep,
   before and after screenshots in the PR.

## Open questions

1. Which concept, or which mix?
2. Should dropping an arrival on a room also start check-in, or only assign
   the room? (Recommend: only assign; check-in stays a deliberate step.)

# Plan 22 (Dailies streaks polish): follow-ups

Work the plan deferred. Open items are taken by later plans or moved to `docs/backlog.md`. They come from the per-task
reviews, the final whole-plan review (2026-12-03, no Critical, no Important, 4 Minor) and the ledger; the final review's
one "fix now" point (spec §7.14 said the keyboard stops at the first whole dot "as the mouse does") was fixed at the end
of the plan. The owner checks review item 174. Plan 21's still open items (8 and 10) are items 5 and 6 here; plan 20's
item 17 is the same as item 6. Plan 23 did items 1 to 4; items 5 and 6 are open there (its items 5 and 6).

## Code

1. A mouse click on a half-cut dot marks that day, while the focus moves to the next dot (final review Minor 1, task 1
   Minor 4; `DailiesView.svelte`, about lines 322 to 330). The keyboard never reaches a half-cut dot, but the mouse can
   still click one, and `dotFocus` then moves the focus to the first dot that shows whole. Why deferred: the click marks
   the day the user pointed at, nothing is lost, and one more click undoes it. Suggested fix: decide whether a click on
   a half-cut dot should mark the day (then keep the focus on it) or do nothing (then ignore the click); spec §7.14
   says only what the keyboard does. (Done in plan 23 (owner: mark it, keep the focus).)
2. `dotClick` drops its pending refocus only when the command fails (final review Minor 3). A command the shell accepts
   but that changes nothing would leave the refocus set until the next redraw. Why deferred: no such command is known
   in normal use, and the refocus ends at the next redraw. Suggested fix: clear the refocus when the command settles
   whatever the answer, unless a list change came. (Done in plan 23.)

## Tests

3. e2e step 177's `ArrowLeft` and `Home` checks would pass from the focus redirect alone (task 1 Minor 3): the key
   logic is covered by the unit tests of `dotKey` and `firstDotShown`, but the step cannot tell a correct key rule from
   the redirect that follows a wrong one. Why deferred: the unit tests fail on a wrong rule, and the step still checks
   the bytes on disk. Suggested fix: add a width where the first dot that shows is not the one the redirect picks, or
   leave it. (Done in plan 23.)
4. `dailyRow.test.ts` misses a part of the row whose property is overridden rather than removed (task 3 Minor 1): it
   fails when a custom property is gone, not when a later rule sets a different value on the same part. Why deferred:
   step 175's measured check still catches it in the real layout. Suggested fix: also check that no other rule in
   `app.css` sets the width, padding or gap of a part of `.daily`. (Done in plan 23.)
5. Occasional unrelated e2e flakes, carried from plan 21 (its item 8): step 122 (journal, 2 s timeout) and step 115
   failed once each on a first run and passed on a rerun. Neither failed in plan 22's three runs (299 PASS each). Why
   deferred: not reproduced. Suggested fix, if they repeat: wait for the right state in the step instead of the short
   timeout, never a sleep. (Open: now item 5 of plan 23's follow-ups.)

## Docs

6. Release pause (next `just release`), carried from plan 21 (its item 10) and plan 20 (its item 17). The `chore(core)`
   commits 18229a8 and f0ee284 changed the file: from them on every tick writes a `done::` line into
   `breccia/dailies.md`, which a user who reads the file or syncs it with other tools sees. The `feat` lines speak only
   of the dots, the streak and the setting. Add one sentence to the changelog: "Ticking a daily now also records the
   day in a `done::` line in breccia/dailies.md". All of plan 22's commits are `chore`, `test` or `docs`, so none of
   them enters the changelog. (Open: now item 6 of plan 23's follow-ups.)

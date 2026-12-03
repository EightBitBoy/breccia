# Plan 21 (Dailies streaks follow-ups): follow-ups

Work the plan deferred. Open items are taken by later plans or moved to `docs/backlog.md`. They come from the per-task
reviews, the final whole-plan review (2026-12-03, no Critical, no Important, 7 Minor) and the ledger; the final
review's "fix now" points (the seed clamp docs, a duplicate DST test line, STATUS.md) were fixed at the end of the
plan. The owner checks review items 166 to 173. Plan 20's still open items are in
`2026-12-02-20-dailies-streaks-followups.md` (2, 7, 10, 13, 17). Plan 22 (2026-12-03) took or settled every item but
8 and 10; those two are in `2026-12-03-22-dailies-streaks-polish-followups.md` (items 5 and 6).

## Code

1. (Done in plan 22.) Keyboard focus on a dot that is clipped out of sight (final review M4). In a row above the hiding
   threshold but too short for all the dots, `Home` or the left arrow focuses a dot in the strip's left overflow, which
   cannot scroll (`.daily-dots` is `overflow: hidden`). No focus ring shows, and `Space` then marks a day the user
   cannot see (a screen reader does name it). Why deferred: needs a decision on how to stop; nothing is lost and one
   click or key undoes it. Suggested fix: let the arrows and `Home` stop at the first dot whose box is inside the strip,
   or scroll the strip so the focused dot shows.
2. (Done in plan 22.) A pending refocus can outlive its keypress (final review M5, `DailiesView.svelte`). The refocus is
   cleared only when a redraw comes. If the command fails without a new list (an error notice, nothing written), it
   stays set; if the user then clicks a spot that cannot take focus and an outside change redraws the list, the focus
   jumps back to the old dot. Likewise, a daily deleted outside Breccia while a tick is in flight sends the focus to the
   "Done (N)" header although nothing was ticked. Why deferred: rare, confined to the Dailies view, nothing is written.
   Suggested fix: clear the refocus when the command settles without a list change, or after one redraw.
3. (Settled in plan 22 (owner: keep the position, docs fixed).) "The dot last used" is stored as a position, not a day
   (final review M6, `lastDot`). After a reset (the strip shifts by one day) or a change of "Days shown", `Tab` lands on
   another day than the one last used. With "Days shown" 1, `Tab` lands on today's dot, while spec §7.14 and review item
   173 say yesterday's. Why deferred: low cost either way. Suggested fix: keep the day as text and look it up, falling
   back to yesterday; or change the spec and item 173 to "yesterday's dot, or today's when only one dot shows".
4. (Done in plan 22.) The narrow-row threshold is built from fixed measurements (task 4). `app.css` adds up the row
   padding, the gaps, the checkbox, the text's 6 em and the dots as numbers (about 73 px, written out in the CSS
   comment). If the row's parts change (padding, checkbox size, dot size) the threshold is silently wrong. A streak of
   four digits (for example 9832) grows the streak slot past the 3 digits allowed and can overflow by about 8 px just
   above the threshold (review item 172). Why deferred: the numbers are commented and the overflow needs a streak of
   years. Suggested fix: derive the threshold from custom properties shared with the parts, or allow four digits.
5. (Settled in plan 22 (owner: leave it, pinned by a test).) A hand-written future `checked::` date between midnight and
   the reset shows no dot until a write (task 2, ruling S3). The window reads the unclamped seed and draws no dot after
   today, so the daily shows ticked without a dot for today; the first write (any dot click) clamps the seed to today
   and today's dot appears. Why deferred: the case needs a hand edit at night; the window never shows a dot that a write
   removes. Suggested fix: clamp the seed on the read side as well, or add one sentence to review item 169.

## Tests

6. (Done in plan 22.) The test name `a_day_before_the_window_is_still_tidied_away` (`crates/core/tests/it/dailies.rs`,
   final review M7) is stale: its second case now asserts that a run before the window stays (the write is a no-op). Why
   deferred: a name only. Suggested fix: split that case into `tidy_keeps_a_broken_run_while_its_gap_is_shown` or rename
   the test.
7. (Done in plan 22.) e2e step 175 does not catch a threshold set too large (task 4, final review M7). It checks only
   that the narrowest width that still shows dots fits. Suggested fix: also check that a width a little above the
   threshold shows the dots, and one a little below hides them.
8. (Open: now item 5 of plan 22's follow-ups.) Occasional unrelated e2e flakes: step 122 (journal, 2 s timeout) failed
   once on a first run and passed on a rerun, and step 115 once. Neither touches Dailies. Why deferred: not reproduced;
   each passed on rerun. Watch them in the next `just e2e`. Suggested fix, if they repeat: wait for the right state in
   the step instead of the short timeout, never a sleep.

## Docs

9. (Done in plan 22.) Docs only mention the Tab landing day in one way (see item 3): when item 3 is decided, keep spec
   §7.14 and review item 173 in step with the code.
10. (Open: now item 6 of plan 22's follow-ups.) Release pause (next `just release`), still open from plan 20 (its item
    17). The `chore(core)` commits 18229a8 and f0ee284 changed the file: from them on every tick writes a `done::` line
    into `breccia/dailies.md`, which a user who reads the file or syncs it with other tools sees. The `feat` lines speak
    only of the dots, the streak and the setting. Add one sentence to the changelog: "Ticking a daily now also records
    the day in a `done::` line in breccia/dailies.md". The one `feat` of plan 21 (reach the dots with the keyboard) is
    changelog-ready as it is.

# Plan 20 (Dailies streaks): follow-ups

Work the plan deferred. Open items are taken by later plans or moved to `docs/backlog.md`. They come from the per-task
reviews, the final whole-plan review (2026-12-03) and the re-review of its fix wave; the final review's "fix now"
points were fixed in the fix wave. The owner checks review items 165 to 171 (170 and 171 are open questions).
Plan 21 (2026-12-03) took or settled every item but 17, which waits for the next `just release` pause (also item 10
of `2026-12-03-21-dailies-streaks-follow-ups-followups.md`).

## Owner questions

1. (Done in plan 21 (owner: text keeps ~6em, dots and streak hide).) Narrow windows (review item 170). Today's dot and
   the streak always stay and the oldest dots drop off at the left. At 560 px wide with the sidebar open and 125 % zoom
   the daily's text shrinks to about 40 px and wraps in the middle of a word. Why deferred: the owner chose "the newest
   dots and the streak always stay"; the extreme case needs the owner's word. Suggested fix: give the text a minimum
   width of about 6 em (one CSS rule), accepting that today's dot can then be cut off at the right, or leave it.
2. (Decided (owner, 2026-12-03): leave the dots at 14×20 px.) Dot size for touch (review item 171). Each dot is 14 by 20
   px: fine for a mouse, small for a finger, and a small target makes a mis-click on yesterday's dot likely. Why
   deferred: larger dots take room from the text and from the number of dots, and the owner has not said whether touch
   matters. Suggested fix: if it does, a larger hit area (padding around the dot, not a larger dot), or a touch-only
   size.

## Code

3. (Done in plan 21.) Keyboard access to earlier dots (pre-flight F14, ruling R9). Every dot, today's too, has
   `tabindex="-1"`, so a keyboard user cannot reach an earlier day. Today's day is the checkbox either way. Why
   deferred: ten tab stops per row was the reason for R9, which the owner approved. Cost: keyboard-only users cannot
   backfill a day. Suggested fix: one tab stop per row that opens the dots as a group, with Left and Right moving
   between days and Space or Enter marking the day.
4. (Done in plan 21.) A split streak loses its older part after another write (final review, fix wave re-review). A dot
   click inside a streak keeps the whole run on the record, so the next click on the same dot gives it back. If a
   different write to that daily comes first (an untick of today, a click on another dot, tomorrow's tick), the older
   part is cut to the window. Why deferred: spec §7.14 says "the next click", which is exact, and the fix review
   accepted this edge. Cost: days lost in a rare sequence. Suggested fix: keep every run that touches the window's edge
   when the record is tidied, and let the owner say whether that is wanted.
5. (Done in plan 21.) A hand-written plain `checked:: YYYY-MM-DD` read between 00:00 and the reset seeds a day after
   today's period day. `isChecked` shows it ticked, but if the user unticks it, `uncheck_daily` removes the period day,
   which is not in the record, and writes `done:: <date>`; the next day that day shows done. Why deferred: very narrow
   (a hand-written plain date, only between midnight and the reset, then an untick), one stray day, removable with one
   click. Suggested fix: seed `min(date, period day now)` in `done_days` (`crates/core/src/session/dailies.rs`), with a
   core test for the read before the reset.
6. (Done in plan 21.) The streak is counted day by day (final review M6). `app/src/lib/dailies.ts` (`streak`) makes one
   `addDays` and a scan of all runs per day of the streak, per row, on every redraw (each minute, each answer). A
   hand-written run of several years costs thousands of allocations per row. Why deferred: no problem at real sizes.
   Suggested fix: compute from the run that holds yesterday (`to - from + 1`, plus today).
7. (Done in plan 20's fix wave (d579ff9).) `has_hidden_lines` counts any line that starts with `done::` as shown (final
   review M3), also `done::soon` (no space, so not a property) or a `done::` line below a note line. The delete question
   then does not name text the view never shows. The same looseness exists for `checked::`. Suggested fix: count only
   real property lines (`inline::properties`) as shown. Related, a conscious choice (R11): unread pieces inside a real
   `done::` line are deleted with the daily without the question naming them.
8. (Done in plan 20's fix wave (047f146).) The shared fixture `crates/core/tests/it/period_day_cases.json` has no month
   or year boundary (final review M4, addressed in the fix wave; check it kept both cases). Suggested cases: `2026-01-01
   01:30 / 04:00` giving `2025-12-31` and `2026-03-01 00:30 / 04:00` giving `2026-02-28`.

## Tests

9. (Done in plan 21.) `unread_text_survives_every_write` asserts only `contains("soon")` (Task 1). Assert the exact
   bytes after each operation (tick, untick, dot click, edit).
10. (Done in plan 21.) A click on a before-window dot of a seed-only daily writes a `done::` with the seed and is
    untested (Task 3). Keep R10's "a day before the window is tidied away" and add the test.
11. (Done in plan 21.) The DST pins of the day rule (Task 4) have no mutation evidence. Low risk; show once that they
    fail when the rule is changed.
12. (Done in plan 21.) e2e step 169 checks that nothing is written with a loose first wait (`showRow169`), and step 172
    uses an add and delete barrier instead of leaving and reopening the view (F13). Both accepted in the re-review.
    Tighten when the steps are next touched. The `@DAY@` of the steps can fail across midnight (commented); fix only if
    it flakes.
13. (Done in plan 21 (cut to the `fn d_` wrapper, ruling S4).) Cosmetic: the `fn d_` wrapper (Task 1), test names and
    style (Task 3, 6), doc comment and naming (Task 6).

## Docs

14. (Superseded in plan 21 by the owner's rule for item 4.) Wording gap in `docs/format.md` §15 and review item 166.
    Both say that marking the day done again (clicking the dot again) gives back the whole run. Spec §7.14 is exact:
    only when it is the next change to that daily. Add "if it is the next change to that daily" to both. Why deferred:
    one sentence, found by the last re-review, no second fix wave.
15. (Done in plan 21.) Wording: the docs say a click on "earlier dots" (Task 8). Every dot has `tabindex="-1"`, so write
    "the dots". Fold into follow-up 3.
16. (Done in plan 21.) Three lines run past the docs' wrap width: `docs/format.md` (two places in §15) and
    `docs/spec.md` §7.14.
17. Release pause (next `just release`), final review M7. The `chore(core)` commits 18229a8 and f0ee284 changed the
    file: from them on every tick writes a `done::` line into `breccia/dailies.md`, which a user who reads the file or
    syncs it with other tools sees. The `feat` lines speak only of the dots, the streak and the setting. Add one
    sentence to the changelog: "Ticking a daily now also records the day in a `done::` line in breccia/dailies.md".

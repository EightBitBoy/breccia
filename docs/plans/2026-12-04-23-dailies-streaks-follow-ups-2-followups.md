# Plan 23 (Dailies streaks follow-ups 2): follow-ups

Work the plan deferred. Open items are taken by later plans or moved to `docs/backlog.md`. They come from the per-task
reviews, the final whole-plan review (2026-12-04) and the ledger. Plan 22's items 1 to 4 are done in this plan; its
items 5 and 6 are items 5 and 6 here.

## Code

1. A touch press that turns into a scroll never focuses the dot but leaves the pointer mark (`pointed`) set
   (`DailiesView.svelte`, about line 369; final review). If the next keyboard focus lands on that dot while it is cut
   in half, the focus stays there. Why deferred: it needs a touch scroll that starts on a half-cut dot, followed by a
   keyboard focus on that same dot; nothing is marked and the next focus change clears it. Suggested fix: drop the mark
   when the press ends without a click (on `pointercancel`, or at the next `focusin` on another dot).
2. A press on a half-cut dot becomes the row's Tab stop, so the next `Tab` lands there briefly and the redirect moves
   it to the first whole dot (task 2 Minor 2). Why deferred: the focus ends on a whole dot, and only a pointer user
   who then uses `Tab` sees it. Suggested fix: keep the Tab stop on the first whole dot while the pressed dot is half
   cut.

## Tests

3. The refocus path's `pointed = null` (fix wave) and the effect's `pointed = dot` have no test (ruling F5: a
   half-cut dot's row never moves). Why deferred: the e2e and unit tests check the focus that results, and a row that
   never moves gives them no way to see the mark. Suggested fix: a component test that presses a half-cut dot and
   checks that the next keyboard focus on it is redirected.
4. The focus log's listener cleanup in step 177 is skipped when an earlier assertion throws (task 3 Minor 3). Why
   deferred: harmless, because the run stops at the failed step. Suggested fix: remove the listener in a `finally`.
5. Occasional unrelated e2e flakes, carried from plan 22 (its item 5) and plan 21 (its item 8): step 122 (journal, 2 s
   timeout) and step 115 failed once each on a first run and passed on a rerun. Neither failed in plan 23's runs (299
   PASS each). Why deferred: not reproduced. Suggested fix, if they repeat: wait for the right state in the
   step instead of the short timeout, never a sleep.

## Docs

6. Release pause (next `just release`), carried from plan 22 (its item 6), plan 21 (its item 10) and plan 20 (its item
   17). The `chore(core)` commits 18229a8 and f0ee284 changed the file: from them on every tick writes a `done::` line
   into `breccia/dailies.md`, which a user who reads the file or syncs it with other tools sees. The `feat` lines speak
   only of the dots, the streak and the setting. Add one sentence to the changelog: "Ticking a daily now also records
   the day in a `done::` line in breccia/dailies.md".

## Closed by plan 26 (2026-12-09)

1. won't fix: touch only.
2. won't fix: a Tab lands right a moment later.
3. won't do: a test gap; the behaviour works.
4. won't do: a test gap; the behaviour works.
5. won't do: a test gap; not reproduced.
6. not needed: handled at the release pause; that release is out (1.10.0 has the `done::` line).

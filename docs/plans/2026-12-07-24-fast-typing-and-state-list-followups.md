# Plan 24 (Fast typing and the state list): follow-ups

Work the plan deferred. Open items are taken by later plans or moved to `docs/backlog.md`. They come from the
pre-flight scan, the per-task reviews, the final whole-plan review (2026-12-08) and the ledger
(`.superpowers/sdd/2026-12-07-24-fast-typing-and-state-list/progress.md`).

## Moved to the backlog

1. Leaving the block (`Esc` or a click elsewhere) while new rows are still saving drops the queued `Enter`s:
   `a Enter b Enter c Esc` ends as the rows `a`, `bc`. No letter is lost. Older than this plan (`split.ts`, the early
   return before `replay`, and the `keep` branch). A user would report it as #102 again. Now backlog #106 (final
   review finding 5). Possible fix: on leave, run the queued splits against the stored text without an editor.

## Code

2. A split that answers while the "Set to" list is open can close the list: the new row's editor takes the focus and
   the menu closes on focus loss (final review finding 6). Why deferred: it needs a right-click within one save's time
   of an `Enter`, and nothing is written wrongly. Suggested fix: none needed unless someone meets it.
3. A second right-click on another chip while the list is open may hand the focus to an element inside the closing
   list, so the block being edited loses the focus (task 3 Minor 1). Why deferred: not reproduced; it depends on
   bits-ui's event order. Suggested fix: on a second open, keep the focus target saved by the first.
4. On macOS a `Ctrl`+click opens the list without saving where the focus was, so it does not go back to the edited
   block (task 3 Minor 2). Why deferred: no macOS build yet. Suggested fix: save the focus on `contextmenu`, not only on
   the right press.
5. The list reads the current state from the chip's text (task 3 Minor 3). Why deferred: it works today. Suggested
   fix: a `data-state` attribute on the chip.
6. The new row's caret is off by any leading spaces or tabs the core trims from it (task 1 Minor 2, older than this
   plan). Why deferred: the text is right; only the caret is a few places off. Suggested fix: the split answer says how
   many characters were trimmed.
7. A `Delete` reached by a click between the split caret and the typing place is no longer held for the new block, so
   the deleted character comes back (task 1 Minor 4; pre-flight ruling F9 accepted it). Why deferred: nothing is lost.
8. A right-click on a subtask's chip inside a closed board card opens the list (final review finding 7). This matches
   owner decision Q3 (wherever a left-click on the chip works) and is listed only so the owner knows; no fix planned.

## Tests

9. The `!nb` branch of the shared carry-over helper (a new block the window does not show) has no test of its own
   (task 1 Minor 1). Suggested fix: a fake core that answers with a block it does not show.
10. A caret moved left of a replayed `Enter` has no test (task 1 Minor 3); the carry-over then keeps the text (ruling
    R2). Suggested fix: one `typeAhead` case with an arrow left after a queued `Enter`.
11. No unit test that `BRECCIA_TEST_SPLIT_DELAY` slows only `block.split` (task 2 Minor 1); step 178 covers it end to
    end.
12. The split delay stays on for the second app of step 166 to its end (task 2 Minor 2). Harmless while step 178 is
    the last step there; a later step in that app would be slowed.
13. Step 179's failing run was shown only for its first byte check (task 4 Minor 1). Note only.
14. Step 179 has one `.cm-content` wait not scoped to its block (task 4 Minor 2). Suggested fix: scope it to the row.
15. Step 179 leaves its journal file behind (task 4 Minor 3), and it depends on the states step 55 set (TODO, DOING,
    BLOCKED, DONE), guarded by an assert with a clear message. Suggested fix: keep later steps from relying on the
    file, or set the states the step needs itself.
16. Vitest timeouts under load in `just test`, in tests this plan did not touch (`changelog.test.mjs`,
    `release.test.mjs`, `theme.test.ts`): seen twice during the tasks, green when run alone and in the final runs.
    Why deferred: older than this plan, and not reproduced on demand. Suggested fix, if they repeat: raise those files'
    timeouts or run the script tests apart from the rest. A backlog candidate.

## Docs

17. Two spec lines this plan did not write are over 120 columns (§7.5's line with an unquoted `Ctrl Z`, and the
    "Rename" line). Tidiness only.

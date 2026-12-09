# Plan 25 (Typing ahead follow-ups): follow-ups

Work the plan deferred. Open items are taken by later plans or moved to `docs/backlog.md`. They come from the
pre-flight scan, the per-task reviews, the final whole-plan review (2026-12-08) and the ledger
(`.superpowers/sdd/2026-12-08-25-typing-ahead-follow-ups/progress.md`).

## Backlog

1. Backlog #106 stays open, partly closed: leaving the block during a save keeps the waiting `Enter`s (plan 25), but a
   click back into the old text that changes it during a save still drops them (ruling R3).
2. Backlog #107 (new): on macOS a `Ctrl`+click on a state chip does not save the focus (plan 24 follow-up 4); do it
   with the macOS port.
3. Backlog candidate: after a second right-click on another task's chip while the "Set to" list is open, the list
   stays open for the first task instead of switching to the second (Task 4 ruling). Nothing is lost; the user closes
   the list and right-clicks again.
4. Backlog candidate: a click into a row that is still being saved gives no sign that it waits. It now waits until the
   whole stored replay has ended (final review fix 1), and it waits for good if a live split's answer never arrives
   (a split that was already stuck before plan 25; before, the typed letters were lost instead).

## Code

5. A held click's `edit` ignores its `text` argument, and its caret is the old view's offset (final review findings 4
   and 5). Why deferred: the row opens on its final text and the caret is clamped; nothing is lost.
6. A stored command whose answer changes the block being edited leaves that editor stale (pre-flight P1's accepted
   cost). The final review's fixes removed the cases that can be reached; a general fix would refresh the edited block's
   editor when an answer issued from another block changes its text and nothing was typed since.
6a. Flagged: the replay that starts when the user leaves while the new row's editor is still opening
    (`split.ts` near line 45) does not hold the row left. A click back into that row in that split second can open a
    stale editor, so text a stored command merged into it can be overwritten by the next keys (fix-wave re-review;
    the live replay has the same window today). Suggested fix: hold the row there too, as final review fix 1 does.
7. The replay's final save also waits on unrelated commands, so a held click can open a little later (task 2 Minor).
8. A state key can clamp a queued caret to the end of the row before (task 2 re-review Minor), very rare.
9. An `Enter` between two trimmed blanks ends the replay, though splitting at the new row's start would give the same
   rows (task 2 re-review Minor). Nothing is lost.
10. With a stale view and nothing right of the split, a key on trailing blanks could send blanks the user typed back
    (task 2 re-review Minor), very rare.
11. The `Moved` record repeats `d`; the dropped clamp is safe (task 1 Minor). Tidy only.
12. Task 4's guard also keeps an open card open during a right press while the list is open (arguably better); its
    comment could say so. If the press logic moves out of `App.svelte` into `lib/`, the guard moves with it.

## Tests

13. No test of a folder switch during a stored replay (task 2 Minor); the code checks the folder after each wait.
14. The row-before guard's `Backspace` branch is not probed (task 2 re-review Minor).
15. Step 180's "no editor after `Esc`" wait is weak against a late reopen (task 3 re-review Minor): assert no editor
    again after the file check.
16. A hang in the vividness sweep surfaces after 60 s, and the load was not measured again after the change (task 5
    Minor).

## Plan 24's follow-ups with no action

Plan 24's items 2, 5, 7, 8, 11, 13 and 15 needed no action (reasons in plan 25's table). Its item 4 is now #107.

## Closed by plan 26 (2026-12-09)

1. won't fix: backlog #106 is closed.
2. won't fix: backlog #107 is closed; do it with the macOS port.
3. won't fix: rare, and nothing is lost.
4. won't fix: rare, and nothing is lost.
5. won't do: tidy only.
6. won't fix: a split-second case; the case in 6a is fixed.
6a. fixed by plan 26: the replay no longer overwrites a joined row (commit 6785fac). The live replay's window was left
    alone on purpose; it is follow-up 6, won't fix.
7. not needed: a note.
8. won't fix: rare, and nothing is lost.
9. not needed: a note.
10. won't fix: rare, and nothing is lost.
11. won't do: tidy only.
12. won't do: tidy only.
13. won't do: a test gap; the behaviour works.
14. won't do: a test gap; the behaviour works.
15. won't do: a test gap; the behaviour works.
16. won't do: a test gap; the behaviour works.

# SDD ledger — plan: docs/plans/2026-12-04-23-dailies-streaks-follow-ups-2.md

Started 2026-12-04 on main at 6dcce58 (owner approved execution on main per CLAUDE.md). Spec: docs/spec.md.

## Pre-flight (opus scan, 2026-12-04): 9 findings (1 Critical, 1 Important, 7 Minor), table in preflight.md (local). All proposed rulings accepted:
- F1 Ruling: Task 3 logs with document.addEventListener('focus', f, true) (capture), not focusin; Step 2's two mutations must still be run and seen failing — Blink skips focusin when a focus handler moves the focus — cost if wrong: none.
- F2 Ruling: Task 1's tests use numeric ids, literal day strings and typed lists, not 'x' or the file's d helper — BlockId is number, svelte-check checks tests — cost if wrong: none.
- F3 Ruling: implement R1 as written; the settle-drop fires only when no list came (refusal whose reload failed); the "accepted but unchanged" case already ended at the answer's redraw — premise slightly off, rule harmless and pinned — cost if wrong: a rule that almost never fires.
- F4 Ruling: dotClick calls refocus.settled(mine, dailies.list) only when mine is non-null — cost if wrong: none.
- F5 Ruling: keep the effect's pointed = dot before dot.focus() (R2); no test reaches it (a half-cut dot's row never moves); review does not demand one — cost if wrong: that rare refocus redirects to the first whole dot, as today.
- F6 Ruling: Task 2 replaces the strip comment's "The keyboard stops at the first dot that shows." and updates dotFocus's doc comment to name the exception — cost if wrong: comment text.
- F7 Ruling: Task 2's mouse block goes after the focus wait at smoke.mjs:4966, before the "row gets short" comment — cost if wrong: none.
- F8 Ruling: Task 3 keeps the listener on window (window.__focus177Fn) and removes it at the step's end before setWidth175('') — cost if wrong: a stray listener.
- F9 Ruling: Task 3 edits step 177's comment after Task 2, keeps Task 2's wording, adds only the focus-log sentence; line numbers read after Task 2 — cost if wrong: stale comment.

## Task 1
Task 1 review (sonnet): spec ✅, 0 Critical, 0 Important, 1 Minor. RED: 3 failed ("PendingRefocus is not a constructor"); mutation (drop r.list === list) failed the keep-for-redraw test, restored.
- Ruling: Minor (DailiesView.svelte:178 comment at 134 chars) goes to Task 2, which edits that file's comments — cost if wrong: one long line.
Task 1: complete (commits 52b9968..cf7d414, review clean). Controller e2e: exit 0, 299 PASS.


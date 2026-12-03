# SDD ledger — plan: docs/plans/2026-12-03-22-dailies-streaks-polish.md

Started 2026-12-03 on main at 535c8d9 (owner approved execution on main per CLAUDE.md). Spec: docs/spec.md. Q1 = A.

## Pre-flight (opus scan, 2026-12-03): 11 findings, full table in preflight.md (local)

All proposed rulings accepted by the controller:
- F1 Ruling: name the moved core case `set_day_keeps_a_run_before_the_window_while_its_gap_is_shown` (the plan's name already exists at tests/it/dailies.rs:375) — duplicate fn does not compile — cost if wrong: none.
- F2 Ruling: Task 3's RED comes from checks the row padding cannot absorb: measure175 checks the streak against the row's content-box right, two-sided check relative to need175 (F3); record which assertion failed — plan's `streak: false` cannot fail (≤4.8 px overflow inside 6 px padding) — cost if wrong: no RED.
- F3 Ruling: dots show at ceil(need175)+4, hide at floor(need175)-4; keep narrow175 <= ceil(need175)+4 — ±4 around narrow175 cannot fail — cost if wrong: flaky margin, widen to ±6.
- F4 Ruling: dotsKey handles Space/Enter on a clipped dot before its modifier early return — Shift+Space would mark a hidden day — cost if wrong: one reordered if.
- F5 Ruling: all commits chore/test/docs (P5) — plans 20/21 unreleased, their feat lines cover it — cost if wrong: one changelog line.
- F6 Ruling: Task 2's "false, nothing sent" test uses a stale dot {today: true, done: false} on a daily the list shows ticked, asserts sent == [] — only that reaches check's early return — cost if wrong: test misses the path.
- F7 Ruling: refocus $effect uses groupOf(r.id) === 'checked' (DailiesView.svelte:44) — reuse — cost if wrong: none.
- F8 Ruling: Task 1 writes review item 174 without the four-digit clause; Task 3 adds it — docs match each commit — cost if wrong: review.md briefly off.
- F9 Ruling: helper named `firstDotShown` (keepRows.ts exports a different `firstShown`) — cost if wrong: a rename.
- F10 Ruling: accept P7; the dotClick clear rule has no failing test; Task 2's reviewer reads it by hand — e2e cannot time it without sleeps — cost if wrong: stale refocus only review catches.
- F11 Ruling: step 177's narrowing loop waits a frame per width, fails if dots hide before first177() reaches 3, reuses mark169 for bytes177 — avoid stale layout/hang — cost if wrong: flaky 177.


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

## Task 1
Task 1: complete (commits 563e01b..350e7a1, review clean; opus review: spec ✅, 0 Critical, 0 Important, 5 Minor)
- Ruling: Minor 2 (item 174 cites step 175 too early; retitle) goes to Task 3, which adds the four-digit clause — cost if wrong: one sentence.
- Ruling: Minors 1 and 5 (review.md:570 at 177 chars; dailies.test.ts:423 test name at 124 chars) go to Task 4 (docs/tests) — cost if wrong: two long lines.
- Ruling: Minor 3 (step 177's ArrowLeft/Home pass via the focus redirect alone; unit tests cover the key logic) and Minor 4 (a mouse click on a half-cut dot still marks it) go to the follow-ups — cost if wrong: a gap only unit tests close / an exact-width edge.
- ⚠️ Space key-up click on the newly focused dot: step 177's byte check would catch a stray click and passes — accepted.

## Task 2
Task 2: complete (commits f606d45..1e0e6e1, review clean; sonnet review: spec ✅, F10 clear path read by hand and correct, 1 Minor). Controller e2e: exit 0, 299 PASS.
- Ruling: Minor (dailies.ts:143 doc line at 173 chars) goes to Task 4 with the other long lines — cost if wrong: one long line.

## Task 3
Task 3: complete (commits 91a5e04..35dc19a, review clean; opus review: spec ✅, 0 Critical, 0 Important, 3 Minor). e2e 299 PASS (implementer); RED from the content-box check; the new show bound shown to fail with the query at 6em + 120px.
- Ruling: Minor 1 (dailyRow.test.ts misses a property overridden rather than removed; step 175's measured check still catches it in the real layout) goes to the follow-ups — cost if wrong: a CSS override only e2e catches.
- Ruling: Minor 2 (app.css:638 at 123 chars) accepted: the 120 limit is for docs and app.css has longer lines — cost if wrong: none.
- Ruling: Minor 3 (step 175 fails if four digits render wider than 28px) accepted as the right outcome — cost if wrong: none.

## Task 4
Task 4: complete (commits 1be857f..4374ee4, review clean; sonnet review: spec ✅, 0 Critical, 0 Important, 2 Minor). Two mutations each failed the new pinning test (implementer).
- Ruling: Minors (streak==1 assertion not hit by mutation 1; other pre-existing long code lines in dailies.ts) accepted — code files already have many lines over 120; the dot assertion is the pinned behaviour — cost if wrong: none.

## Final review
Final review (opus, 535c8d9..54db065): ready to merge, 0 Critical, 0 Important, 4 Minor, nothing to fix now. No fix wave.
- Ruling: Minor 2 (spec §7.14 "as the mouse does" overstates: the mouse can click a half-cut dot) fixed at finish by dropping those words — cost if wrong: one phrase.
- Ruling: Minors 1 and 3 (mouse click on a half-cut dot; refocus kept after an accepted no-op command) plus Task 1 Minor 3 and Task 3 Minor 1 go to the plan 22 follow-ups doc — none loses data — cost if wrong: small keyboard/focus edges until a later plan.
- Ruling: Minor 4 (4374ee4 also rewrapped review item 135, words unchanged) accepted — cost if wrong: none.

Finish: just test (Vitest 1556, cargo 980/102/53 passed), just lint clean, just e2e exit 0 with 299 PASS; steps 122 and 115 passed. Follow-ups doc written, STATUS updated, spec 'as the mouse does' removed. Workspace scratch deleted.

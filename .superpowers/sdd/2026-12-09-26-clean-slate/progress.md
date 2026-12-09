# SDD ledger — plan: docs/plans/2026-12-09-26-clean-slate.md

Owner approved 2026-12-09 ("Approve, start"). Spec: docs/spec.md. Base 895841e.

## Pre-flight scan (controller)

| Rows | Produces / consumes | Found |
|---|---|---|
| T1 ↔ T2 | review.md: T1 adds heading `## Clean slate (plan 26)` + item 180; T2 adds item 181 under it | ordered, no conflict |
| T1 ↔ T3 | backlog.md/backlogged.md: T1 moves #95 to the end of backlogged.md; T3 appends #85…#107 after it | ordered, no conflict |
| T2 ↔ T3 | T3 marks plan 25 follow-up 6a "fixed by plan 26": needs T2 done | ordered (T3 last) |
| T1 self | e2e step 182 RED first, unit test RED, helper in lib/, wired in treeDrag; R3 stop if not RED | consistent |
| T2 self | RED test, pin with mutation, one-branch change at split.ts:114 | consistent |
| T3 self | verdict list per file, backlog moves, STATUS candidates; docs only | consistent |

Scan clean; no rulings needed.
Task 1: dispatched (opus), BASE aea1b60
Task 1: BLOCKED under R3 — step 182 passed without the fix (scrollTop 623→623, the right file moved). Owner asked: "Close: not reproduced". Trial code reverted, nothing committed. Task 1 dropped; #95 moves in Task 3 as not reproduced; Task 2's review item becomes 180 under the new heading `## Clean slate (plan 26)`.
Task 2: dispatched (sonnet), BASE 0d4200e
Task 2: implementer DONE_WITH_CONCERNS, 6785fac (pin not shown to fail by mutation). Review (sonnet): spec 1 issue, Important 1 (pin cannot fail for the editingId check), Minor 2.
Task 2: minor (deferred): pin uses two Promise.resolve yields as a timing proxy (brittle).
Task 2: fix round 1 sent to the implementer (Important + comment Minor).
Task 2: fix round 1: d7d2786 (comment reworded); pin still cannot fail (16 runs, 0–8 yields, mutation stays green): implementer BLOCKED on the pin.
Ruling: keep the `editingId` check in split.ts, delete the pin test — the check is the plan's design (never hold the row of an open editor) and no reachable timing was found; a test that cannot fail breaks the project rule — cost if wrong: the check is untested; if it were wrong, a click back into the row before could wait for the replay instead of opening at once (no text lost).
Task 2: fix round 1 closed by 92c06ee (pin deleted per ruling); scoped re-review (sonnet) dispatched on 6785fac..92c06ee.
Task 3: dispatched (sonnet), BASE 92c06ee; adds #95 move as not reproduced, 6a verdict fixed (6785fac).
Task 2: re-review 1 (sonnet): both findings ADDRESSED, no new issues (its quote "editingId !== nb.id" is the outer condition; the new check at split.ts:116 is `h.editingId !== s.id`, verified by the controller).
Task 2: complete (commits 0d4200e..92c06ee, review clean after 1 round)
Task 3: implementer DONE 055b017 + controller rulings round (release-pause items not needed; #85/#89 reasons reworded) 0cbe936; review (sonnet) dispatched
Task 3: review (sonnet): spec compliant, Approved, 0 Critical/Important.
Task 3: minor (deferred): STATUS plan 25 paragraph still says "#106 partly closed" and "6a flagged" — fix in the finish's STATUS update.
Task 3: minor (deferred): backlog.md intro's "accepted items" sentence no longer fits a file with only #83, #84 — tidy at the finish.
Task 3: complete (commits 92c06ee..0cbe936, review clean)
All tasks complete. Final review (opus) dispatched over aea1b60..HEAD.
Final review (opus): verdict ready; 0 Critical/Important; Minors M1–M6. M1 (STATUS plan 25 paragraph) done by the controller in the finish's STATUS update. Fix wave (opus) dispatched for M2–M6.
Ruling: no re-review of the fix wave beyond the controller's read — it is docs text plus one doc comment, verdict was "ready" — cost if wrong: a wording slip in a closed item's reason.
Fix wave (opus): 10c682d, M2–M6 fixed (M5 is a doc comment; src/editor 135/135).
Finish: just test (Vitest 1612, core 53 + 980 with 3 ignored, shell 103), just lint clean, just e2e 308 PASS, highest step 181 — run on 0cbe936; later commits are docs and one comment. STATUS updated, follow-ups doc written (none). Plan 26 done.

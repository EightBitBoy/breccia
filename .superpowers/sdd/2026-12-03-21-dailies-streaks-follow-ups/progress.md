# SDD ledger — plan: docs/plans/2026-12-03-21-dailies-streaks-follow-ups.md

Started 2026-12-03 on main at e7d9892 (owner approved execution on main per CLAUDE.md). Spec: docs/spec.md.

## Pre-flight (opus scan, 2026-12-03)

# Plan 21 pre-flight scan

Scanned 2026-12-03 at e7d9892 against `docs/plans/2026-12-03-21-dailies-streaks-follow-ups.md` (owner decisions 1-4,
Q1 = A binding), spec §2 and §7.14, `docs/format.md` §15, and the code. Checked facts that hold: `tidy_keeping` at
`crates/core/src/dailies.rs:148-167` with the cut branch at 162-163; tidy/change doc comments 131-140; test names
`tidy_keeps_the_streak_run`, `tidy_cuts_a_broken_run`, `a_day_before_the_window_is_still_tidied_away`,
`unread_text_survives_every_write`, `d_` (used at lines 444 and 505); helpers `tidied`, `set_day`, `run_text`, `now`,
`rule_at`, `t`, `LONG`; spec lines 642/643/662-672/681-684; format lines 1217/1228-1234/1245; review next free 172
(highest 171); e2e 295 PASS, highest step 173, step 147 starts at smoke.mjs:4736; helpers `showRow169`,
`writeOutside169`, `dRow`, `dFold`, `dAdd`, `openDailies`, `dView`, `waitDailies` exist; app.css dailies block 592-625;
DailiesView strip 250-273 with `{#each strip.dots as dot (dot.day)}`; `streak` at dailies.ts:81-92; follow-ups 7 and 8
really done (session/dailies.rs:97, period_day_cases.json has 8 rows incl. the three boundary rows).

Every new test expectation was worked by hand against the code and the S1 rule: Task 1's six `tidied` cases, the
after-other-writes test, the S2 test, the changed old expectations; Task 2's exact bytes (all four) and both new tests;
Task 3's 9832/9833 (26 y = 9497 d, + 334 to 1 Dec, inclusive 9832); e2e 174's bytes. All agree.

## Task 1 rule change: everything that becomes wrong (update in Task 1)

Code/tests:
- `crates/core/src/dailies.rs:131-133` doc of `tidy` ("cuts a run that starts before the window").
- `crates/core/src/dailies.rs:138-140` doc of `change`: still true, reword to S1 (the keep now matters only for a
  piece before `first - 1`).
- `tests/it/dailies.rs:355` `tidy_keeps_the_streak_run`, second case (`2026-11-23..` → `2026-11-20..2026-11-25`).
- `tests/it/dailies.rs:375` `tidy_cuts_a_broken_run`, cases 1 and 5 (now kept whole); cases 2-4 (days 0) unchanged.
- `tests/it/dailies.rs:556` `a_day_before_the_window_is_still_tidied_away`, case 2 and its comment (now a no-op write).
Docs:
- `docs/spec.md:681-684` (record/cleanup sentence), `docs/format.md:1228-1234` (Cleanup), `docs/review.md` items 166
  (undo wording) and 168 ("cut back to the window", "tidied away at once").
- `docs/STATUS.md:274-275` "clicking again gives it back if nothing else was changed first": stale; fix at Finishing.
Checked and NOT affected: `dailies_session.rs` `days_shown_rules_the_cleanup` (10-24, window 3), 
`set_day_before_the_window_changes_nothing` (09-01), move/delete tests (no tidy); `edit_tidies_only_an_existing_line`;
`a_dot_click_inside_the_streak_is_undone_by_the_next_click`; `untick_and_tick_inside_a_long_run_keep_it_whole`;
e2e 169-173 (171: `ymd(-20)..ymd(-15)` ends before `first - 1` = `ymd(-10)`, still dropped); `format_doc.rs` (reads
with `done_days`, never tidies); plan 20's R4/R10 text (historical record, leave).

## Table

| # | Tasks | Shared file / interface: produces vs consumes | Finding | Ruling |
|---|---|---|---|---|
| 1 | T1 self | test rename | `tidy_cuts_a_broken_run` becomes `tidy_drops_a_run_once_its_gap_left_the_window`, but its 10-day cases now assert the run is KEPT; only the days-0 cases drop. Name contradicts content. | Ruling: name it `tidy_keeps_a_broken_run_while_its_gap_is_shown` (days-0 cases stay in it) — a test name must say what it asserts; the drop at 10 days is already in `tidy_keeps_a_run_before_a_gap_in_the_window` — cost if wrong: a rename. |
| 2 | T1 self | rule vs docs | The plan lists most stale spots; missing: `change` doc comment rewording and `docs/STATUS.md:274-275`. | Ruling: Task 1 updates every item in the list above; STATUS.md lines at Finishing — completeness — cost if wrong: one stale sentence. |
| 3 | T1 ↔ T2 | `dailies.rs`, `tests/it/dailies.rs` | T1 changes `tidy_keeping`; T2 adds `done_days_on` and edits the three writes, removes `d_`. T2's new tests do not depend on S1 (11-15 is below `first - 1`), so order-independent; sequential anyway. | No conflict. |
| 4 | T2 self | mutation step | "skip `tidy` in `set_daily_day`": `set_daily_day` has no own tidy call, it calls `change`. | Ruling: mutate `days.change(day, done, today, rule.days)` to `days.set(day, done)` — the only way to skip the tidy there — cost if wrong: none. |
| 5 | T2 self | review.md | S3 changes what a user sees in the file (untick no longer leaves a stray future day), but T2 has no `docs/review.md` step (CLAUDE.md: an item for every visible change). | Ruling: T2 appends one sentence to review item 169 (plan 20 items are unticked and unreleased, so amend, no new number) — rule of the repo — cost if wrong: one review line. |
| 6 | T3 self | `dailiesDst.test.ts` | Files says "unchanged, mutation only", Step 5 adds a case and the commit stages the file. Step 1 also puts `daysBetween('2026-03-28','2026-03-30')` in `dailies.test.ts`, which runs in the machine's TZ and cannot catch a DST bug on a UTC runner (duplicate). | Ruling: the DST case lives only in `dailiesDst.test.ts` (modified: one case); `dailies.test.ts` keeps the other three `daysBetween` cases — no duplicated test, the DST one runs under Europe/Berlin — cost if wrong: one test line. |
| 7 | T3 self | mutation must fail | Local-date `daysBetween` with `Math.round` gives 2 across the spring gap (47 h), so the mutation would not fail; the `addDays` mutation as written fails from the UTC offset, not from DST. | Ruling: mutate `daysBetween` to `(local(to) - local(from)) / 86_400_000` with `Math.floor` (or no rounding, so 1.958 ≠ 2), and `addDays` to local midnight + `n * 86_400_000` ms read back with local getters (fails 03-29 −1 → 03-27); record both — evidence must prove DST sensitivity — cost if wrong: weak evidence only. |
| 8 | T1 ↔ T3 | wire `DailyView.done` runs | T3 assumes runs arrive merged; `DoneDays::parse` merges (dailies.rs:61) and S1 keeps more runs, never splits them. | No conflict. |
| 9 | T4 self | container query calc | In a container query condition `em`/`ch` resolve against the container's (`.daily`'s) font, not the 12 px streak slot, so "3ch at 12 px" cannot be written `3ch` in the `calc()`. A streak of 4+ digits (e.g. 9832, Task 3's case) grows the slot past 3ch, so a row just above the threshold can overflow by ~1ch. | Ruling: write the streak allowance in px (3 × 12 px × the font's ch ratio, rounded up, e.g. `22px`) or as the row's em fraction; accept the 4-digit overflow and note it in the follow-ups — CSS only — cost if wrong: one number; a 4-digit streak row may overflow by a few px near the threshold. |
| 10 | T4 ↔ T5 | `app.css`, spec §7.14 lines 670-672, `smoke.mjs`, `review.md` | T4 replaces the "narrow window" sentence (671-672), T5 the "Tab key" sentence (670-671), same paragraph; T4 adds review 172, T5 173 under the same new heading; steps 175 then 176. Hidden dots (`display: none`) leave the Tab order, consistent with T5. | No conflict if run in order; T5 must keep T4's sentence. |
| 11 | T5 self + e2e 176 | focus survives a tick | `End`, `Space` ticks the daily: the row moves from the open group to after the Done fold (`dailyEntries`); Svelte's keyed each may re-insert the row node (Chromium blurs a moved focused node) and with the Done section closed the row is not rendered at all. Step 176 then needs a second `Space`, `Tab` out and `Shift Tab` back from that dot. Review Focus 3 covers only same-group answers. | Ruling: Task 5 Step 4 restores the focus after the answer: when the focused element was a dot of daily `id` for `day` and focus is no longer on it, focus `[data-daily=id] [data-day=day]` after `tick()`; step 176 opens the Done section first if closed (as `showRow169` does) — Q1-A says Space on today's dot ticks/unticks, so the focus must survive it — cost if wrong: step 176 fails, a keyboard user loses the place after a tick. |
| 12 | T5 self | key modifiers | `dotKey(key, index, count)` ignores modifiers; the strip would swallow `Shift/Ctrl/Alt + ←/→/Home/End`. `Alt ↑/↓` are safe (null). | Ruling: the strip's `onkeydown` calls `dotKey` only with no Alt/Ctrl/Meta/Shift — leaves other shortcuts alone — cost if wrong: one condition. |
| 13 | T1 ↔ T5 | `review.md` item 166 | T1 rewrites the undo half of one sentence ("there is no undo, click the dot again: …"), T5 drops the "not in the Tab order" half of the same sentence. | Ruling: T5 removes only the Tab clause and keeps T1's wording — cost if wrong: a lost sentence. |
| 14 | T1/T4/T5 ↔ T6 | `smoke.mjs` `showRow169` (T1 step 174 consumes it, T6 changes it) | T6's `dRow(text).or(dFold).waitFor()` is a Playwright strict-mode violation when both the row and the fold exist (a ticked row shown with the Done section open: steps 169, 174). | Ruling: `dRow(text).or(dFold).first().waitFor()` — strictness throws on 2 matches — cost if wrong: e2e error in 169/174. |
| 15 | T6 self | count | PASS count after the plan: steps 174-176 use `waitDailies`, no `expectFile`, so 295 + 3 = 298 unless a step adds `expectFile`. | No conflict; record the measured count. |
| 16 | T2 self | — | Text agrees with itself; `done_days_on` only clamps when no `done::` line (an empty `done::` counts as a line, so no clamp), `edit_daily` correctly keeps `done_days`. | — |
| 17 | T4 self (other) | — | Row padding 12 px, 3 gaps (grip is absolute), checkbox 13 px, specificity of `.daily .daily-text/.daily-edit` beats the later `min-width: 0` rules. Agrees. | — |
| 18 | T6 self | — | Helper and mutation step agree. | — |

No finding contradicts the owner decisions, the Global Constraints or the spec. Nothing blocks the plan without the
owner.

Controller: all 12 proposed rulings accepted as written.

Task 1: dispatched (sonnet), BASE 08f6c48
Task 1: review → 1 Important (docs lines over 120 cols). Fix round 1 dispatched (resume), FIX_BASE 584d475. Minor (deferred): a_day_before_the_window_is_still_tidied_away case 2 now a no-op unmark; no separate e2e RED for step 174.
Task 1: fix round 1/5 (1 addressed, 0 open — docs wrap; commits 584d475..b24e6d8)
Task 1: complete (commits 08f6c48..b24e6d8, review clean after round 1). e2e 296 PASS (implementer).
Task 2: dispatched (sonnet), BASE 7ea44c2
Task 2: complete (commits 7ea44c2..be1cbb1, review clean; 1 minor). Mutation evidence in task-2-report (days.change→days.set failed 3 tests; one byte changed failed the exact-bytes test).
  Ruling: accept the S3 edge — a hand-written future plain checked:: date read between midnight and the reset shows no dot until a write clamps it to today, so a past-day click also makes today's dot appear — the window never shows a dot a write removes, and the case needs a hand edit at night — cost if wrong: one extra sentence in review item 169 or a read-side clamp.
Task 3: dispatched (sonnet), BASE 3f25b64
Task 3: complete (commits 3f25b64..779d9f3, review clean; 2 minor).
Task 3: minor (deferred): 4th daysBetween case (DST span) still in dailies.test.ts, duplicating dailiesDst.test.ts (ruling 5); streak relies on the core merging runs — add a one-line comment.
Task 4: dispatched (opus), BASE 0ef36f3
Task 4: complete (commits 0ef36f3..1f49227, review clean; 4 minor). e2e 297 PASS (implementer).
Task 4: minor (deferred): override relies on source order at equal specificity; step 175 doesn't catch a too-large threshold; 73px built from fixed measurements; one isVisible check not in waitFor; 4-digit streak may overflow ~8px near the threshold (→ follow-ups).
Note: controller cited "ruling 7" for Task 4 by its summary order; preflight.md numbers it 9/10 — the implementer followed the right ones.
Task 5: dispatched (opus), BASE 876a2e3
Task 5: e2e step 122 (journal, 2 s timeout) failed once on the first GREEN run, passed on rerun (298 PASS) — watch at finish.
Task 5: review → 1 Important (focus restore after a tick runs on the command answer, not on the redraw; step 176 may pass without it). Fix round 1 dispatched (resume), FIX_BASE c3fb949.
Task 5: minor (deferred): Home on a clipped oldest dot may show no visible focus; tick with the Done section closed sends focus to the body (not in item 173); "Tab leaves the dots" check weak; last-used dot stored as a position.
Task 5: fix round 1/5 (1 addressed + 2 asked alongside, 0 open — refocus on redraw, closed-Done → header, Tab target asserted; commits c3fb949..9fac52b)
  Ruling: a tick with the Done section closed moves focus to the "Done (N)" header — the ticked row isn't shown, Enter opens the section — cost if wrong: one branch in dotRefocus; recorded in review item 173.
Task 5: minor (deferred): a pending refocus stays set if no new list arrives; a later redraw could then pull focus from the page body back to the dot. e2e flakes seen in unrelated steps 122 and 115.
Task 5: complete (commits 876a2e3..9fac52b, review clean after round 1). e2e 298 PASS (implementer).
Task 6: dispatched (sonnet), BASE 94c42e1
Task 6: complete (commits 94c42e1..c6291ce, review clean; 3 minor). e2e 298 PASS (implementer); no flakes.
Task 6: minor (deferred): .or(dFold) wait not mutated; a write after the final barrier would escape; reopening resets the Done fold.
Final review (opus, e7d9892..1a74ce0): 0 Critical, 0 Important, 7 Minor. Fix wave (sonnet), FIX_BASE 1a74ce0: M1 (docs: the seed clamp covers any seed after today), M2 (remove duplicate DST daysBetween case). M3 (STATUS stale sentence) by controller at finish.
  Ruling: M4–M7 go to the follow-ups doc — keyboard focus on a clipped dot, pending refocus after a failed command, last-used dot stored as a position (Days shown 1 lands on today), stale test name / step 175 threshold too large — none loses data or blocks the feature — cost if wrong: a keyboard user can mark an unseen day until a later plan.
Fix wave: re-review — M1, M2 ADDRESSED; no new breakage (commits 1a74ce0..f2e7a0d).
Finish: controller ran just test (Vitest 1549, cargo 979+102+53, 0 failed), just lint clean, just e2e 298 PASS on f2e7a0d. Follow-ups doc written (10 items), plan 20 follow-ups marked, STATUS updated. Plan 21 done 2026-12-03.

# SDD ledger — plan: docs/plans/2026-12-02-20-dailies-streaks.md

Started 2026-12-03 on main at ec45c5f (owner approved execution on main per CLAUDE.md). Spec: docs/spec.md.

## Pre-flight (opus scan, 2026-12-03)

# Pre-flight scan: plan 20, dailies streaks

Scanned 2026-12-03 at `ec45c5f` against `docs/plans/2026-12-02-20-dailies-streaks.md`, CLAUDE.md, `docs/spec.md`
(§2, §7.12, §7.14), `docs/format.md` (§8, §11, §14, §15) and the code each task touches.

Facts checked and correct: format version 10 (next 11); e2e baseline 290 PASS, highest step 168; next `docs/review.md`
number 165 (review.md ends at 164, reviewed.md at 118); next backlog number 106 (highest 105); backlog #93 is open in
`docs/backlog.md`; `app.svelte.ts:1359` calls `dailies.setReset`; `undoView()` at line 542; `plain_day`,
`checked_at`, `inline::with_property` (writes `key:: ` for an empty value, replaces the first line in place, else
appends after the last property line) exist as the plan says; `bounded_key!` rows, the notice wording
(`session/view.rs:584`) and `contract.test.ts`'s REPLACED-vs-`bounded_key!` check match Task 2's design;
`support::DAY`, `emptyOutput.testing.ts`, `DailiesSection.svelte`, `dailiesDst.test.ts` (sets TZ Europe/Berlin) exist.

## Pairs of tasks sharing a file or an interface

| Tasks | Produced by one / consumed by the other | Finding |
|---|---|---|
| T1 ↔ T3 | T1 changes the signatures of `check_daily`, `uncheck_daily`, `edit_daily` (new `now`, `rule`); T3 "passes `now` and `day_rule()`" in `session/mod.rs` | **F1.** T1 does not list `session/mod.rs`, so the core does not compile at T1's end (`cargo test -p breccia-core` is T1's gate). And once the call sites pass a rule, a tick writes `done::` from T1 on, so the existing byte expectations in `it/dailies_session.rs` (lines ~75, 223, 330) change in T1, not T3. |
| T1 ↔ T3 (wire) | T1 adds `EditError::DayNotPast` → new `ErrorCode::InvalidDay` in `session/error.rs` | **F2.** `ErrorCode` is a ts-rs wire type (`generated.ts:203`) and has an `ALL` list; T1 neither runs `just types` nor lists `generated.ts`, so `wire_types.rs` fails T1's own gate. |
| T1/T3 ↔ T5, T6, T7 (e2e) | T1/T3 make every tick write `done:: <today>`; T5 and T6 run `just e2e` expecting "290 PASS, nothing broken" | **F3.** Existing steps 139, 140, 141, 142, 143 and 146 assert exact bytes after a tick (`- Check emails\n  checked:: @STAMP@\n…`, `smoke.mjs` 4354–4486, 4570). They fail as soon as ticks write `done::`. No task updates them. |
| T1 ↔ T4 | R1's five-row table: "the same table" in `it/dailies.rs` and `dailies.test.ts` | **F6.** The table is copied, not shared; a reviewer will call it duplicated test data that can drift. The rule itself being in both sides is justified: the core stamps days from its own `Clock` for writes and the seed; the window redraws at the reset with no core call (existing `lastReset`/`nextReset`), and `periodDay` is just `lastReset(...).slice(0, 10)`, so the window gains no new rule. Precedent for Vitest reading a core file: `due.test.ts` reads `error.rs`, `contract.test.ts` reads `range.rs`. |
| T1 ↔ T7 | T1's write order (`with_property` places a new line after the last property line) | Agrees: 169 (`done::` exists → `checked::` appended after it) and 172 (`checked::` exists → `done::` appended after it) match. No finding. |
| T1 ↔ T8 | `done_days`/`render` used by `describe_dailies` in `format_doc.rs` | **F9.** With the seed, `describe_dailies` prints a `done` line for every daily with a readable `checked::`, so the two existing §15 `dailies-reads` fences (Check emails 11-18, Water 11-17, Stretch 11-18) change. T8 does not say so; its RED sentence is also ambiguous about order. |
| T1 ↔ T2 | T1 defines `DayRule`; T2's `DailiesSettings::day_rule()` returns it; both list `session/view.rs` | T1 does not need `view.rs` (the EditError→code mapping is in `session/error.rs:248`). **F12** (stale, harmless). |
| T2 ↔ T3 | `day_rule()`, `reset_time()`; both touch `session/mod.rs`, `command.rs`, `generated.ts` | Sequential, consistent. No finding. |
| T2 ↔ T4 | `ConfigView.dailiesDaysShown` → `app.svelte.ts` → `Dailies.setDaysShown`; `REPLACED` key; `DEFAULT_DAYS_SHOWN` | **F4.** T2's `ConfigStore.dailiesDaysShown = $state(10)` needs the default before T4 creates `DEFAULT_DAYS_SHOWN`; T4's `DAYS_SHOWN_KEY = '[dailies] days_shown'` duplicates the `REPLACED` entry T2 adds (required by `contract.test.ts`, which compares `bounded_key!` rows with `REPLACED`). Two constants for one label. |
| T2 ↔ T6 | T2 replaces `setDailiesReset` with `setDailies`; `SettingsView.svelte:83` calls `config.setDailiesReset` | **F5.** T2's interface text says `ondailiesreset` calls `setDailies({ reset })`, but `SettingsView.svelte` is only in T6's file list; `svelte-check` fails at T2's gate. |
| T2 ↔ T7 | `write_dailies` bytes; step 173 | **F8** (below, with T7's own text). |
| T3 ↔ T4 | `DailyView.done` (seed computed in the core with the reset at list time); `dailies.setDay` payload; `invalidDay` | **F7.** When the reset changes (Settings, or a hand edit), `applyConfig` → `Dailies.setReset` only redraws; it does not reload the list, so a seed-only daily's dot stays on the day computed with the old reset until the next command. Payload and code agree otherwise. |
| T4 ↔ T5 | `dayDots`, `streak`, `dotLabel`, `streakLabel`, `daysShown`, `toggleDay` | Agree. **F14** (R9): earlier dots are `tabindex="-1"`, so a keyboard-only user cannot mark an earlier day at all; a UI reviewer on opus may flag it as an accessibility defect. |
| T4 ↔ T6 | `daysShownProblem` | Agree. No finding. |
| T5 ↔ T7, T6 ↔ T7 | `data-testid`s `daily-dots`, `daily-dot` (`data-day`, `data-done`, `data-today`), `daily-streak`, `dailies-days` | Agree. No finding. |
| T3/T1 ↔ T8 (spec) | R6 (dot click writes), R11 (`done::` not nested) | **F10.** Spec §7.14 says the delete question names "a `note::` or any other property but `checked::`" and "A daily Breccia changes (tick, untick, edit)"; format §15 "Everything else is kept" says "(ticked, unticked, edited)". T8 does not list these sentences, so the docs would contradict R11 and R6. |

## Each task against itself

| Task | Finding |
|---|---|
| T1 | **F11.** `add_daily` "keeps calling `edit_daily` (pass any rule)", but `edit_daily` also takes `now`, which `add_daily` does not have. Tests vs interfaces otherwise agree (checked by hand: `check_writes_today_into_done`, `uncheck_removes_today`, the tidy cases and R2's empty line all follow R1, R2, R4, R5). Plus F1, F2, F12. |
| T2 | Tests and interfaces agree (`-1` fails `u32::try_from` and is replaced; `"10"` fails serde; `write_section`'s `put` skips a missing key equal to its default). Plus F4, F5. |
| T3 | **F15.** `dailies.setDay` refuses a day that is not `YYYY-MM-DD` with `invalidDay`, but `plain_day` is private to `dailies.rs` and only R10's message exists. `move_and_delete_keep_the_done_line` and `list_never_writes` pass before the change (pins): RED by mutation, as the Global Constraints say. The existing session tests whose bytes change are not named (folded into F1). |
| T4 | Agrees with itself (DST cases, streak cases, labels). Plus F4, F6, F7. |
| T5 | Agrees with itself. Its "290 PASS, nothing broken" cannot hold without F3. |
| T6 | Agrees with itself. Same e2e note as T5. |
| T7 | **F8.** Stale: "after the Dailies steps 138 to 143 … as step 143 leaves it": the Dailies block is steps 138 to 146 (its header says 138 to 144; 145 and 146 are Dailies too) and the reset is set back to `"00:00"` by step 144. Step 173's "config.toml ends with `[dailies]\nreset = "00:00"\ndays_shown = 5\n`" is wrong: step 144 shows the `[dailies]` section sits before a trailing comment left by step 68. **F13.** Step 172 "wait for the save state": the Dailies view has no save state. 169–171 computed by hand: expected bytes agree with R4/R5 and T1's write order. |
| T8 | F9, F10. Review items 165–170 and format version 11 are right. |

Note (no finding): owner decision 4 says the kept run is the one "ending today or yesterday"; R4 says "holds today or
yesterday". They differ only for a run that also covers future days (another computer's clock), where R4 keeps it,
which is the intent. R4 rules.

## Proposed rulings

- **F1.** Ruling: T1 also edits the three dispatch calls in `session/mod.rs` (pass `now` and a `DayRule` with the folder's reset parsed, 00:00 if not, and `days: 10`) and updates the expected bytes of the existing `it/dailies_session.rs` tests that tick; T3 swaps in `day_rule()` — the core must compile at every task's gate, and the tick bytes change where the call sites change — cost if wrong: T1 cannot pass its own gate and the implementer improvises.
- **F2.** Ruling: T1 adds `ErrorCode::InvalidDay` to `ErrorCode::ALL`, runs `just types` and commits `generated.ts` — `wire_types.rs` fails otherwise — cost if wrong: red `cargo test` at T1.
- **F3.** Ruling: the task whose commit makes ticks write `done::` (T1 under F1) updates the exact-byte expectations of e2e steps 139, 140, 141, 142, 143 and 146 (add `  done:: <today>` lines, today from the local clock); T5's run then checks 290 PASS — those steps assert bytes on disk and would turn red — cost if wrong: T5 and T6 report a broken e2e that is not theirs.
- **F4.** Ruling: T2 creates `DEFAULT_DAYS_SHOWN = 10` in `app/src/lib/dailies.ts` (beside `DEFAULT_RESET`) and `REPLACED.daysShown`; T4 consumes both and drops `DAYS_SHOWN_KEY` — one constant per value, and the contract test already pins `REPLACED` — cost if wrong: a duplicate constant a reviewer sends back.
- **F5.** Ruling: T2 adds `app/src/components/SettingsView.svelte` to its files (the one call `setDailies({ reset })`) — `svelte-check` is T2's gate — cost if wrong: T2's lint fails.
- **F6.** Ruling: keep the rule on both sides (justified: core writes from its Clock, window redraws at the reset without a call), but put the five rows in one fixture (`crates/core/tests/it/period_day_cases.json`) read by the Rust test (`include_str!` + serde_json) and by `dailies.test.ts` (`readFileSync`, as `due.test.ts` does) — then the table really is shared and cannot drift — cost if wrong: two copies drift and the "never disagree" pin tests nothing.
- **F7.** Ruling: T4's `Dailies.setReset` reloads the list quietly when the reset value changes and a list is loaded (one `dailies.list`), with a `dailiesState.test.ts` case — the seed's day depends on the reset and is computed in the core — cost if wrong: after a reset change, a seed dot shows on the neighbouring day until the next command.
- **F8.** Ruling: T7 inserts steps 169–173 after step 146 (before 147, which re-reads config.toml itself); reset is "00:00" as step 144 leaves it; step 173 asserts like step 144 (the file includes `[dailies]\nreset = "00:00"\ndays_shown = 5\n` and, with that removed, the earlier bytes) — matches the file as the run leaves it — cost if wrong: step 173 fails on a correct build.
- **F9.** Ruling: T8 adds the new example first (RED: its reads fence lists `done` lines `describe_dailies` does not print yet), then changes `describe_dailies` and updates the two existing §15 reads fences with the seed `done` lines — the seed is read, so the doc must show it — cost if wrong: `format_doc::` fails or the doc hides the seed.
- **F10.** Ruling: T8 also updates spec §7.14 (delete question: "any other property but `checked::` and `done::`"; "a daily Breccia changes (tick, untick, a dot click, edit)") and format §15's "Everything else is kept" list the same way — R6 and R11 otherwise contradict the binding spec — cost if wrong: spec and code disagree.
- **F11.** Ruling: T1 splits the first-line change into a private helper that `add_daily` calls; `edit_daily` = helper + tidy of an existing `done::` line — no fake `now` — cost if wrong: none beyond a reviewer note.
- **F12.** Ruling: drop `session/view.rs` from T1's files — the mapping lives in `session/error.rs` — cost if wrong: none.
- **F13.** Ruling: step 172 waits for yesterday's dot `data-done="true"` and streak `1`, leaves and reopens Dailies (a second `dailies.list`), then compares the bytes — "wait for states, never sleep" — cost if wrong: a step that checks nothing or flakes.
- **F14.** Ruling: keep R9 as written (the plan the owner approved) and add a follow-up "keyboard access to earlier dots"; the T5 reviewer is told it is a ruling, not a defect — ten tab stops per row was the reason — cost if wrong: keyboard-only users cannot backfill until a later plan.
- **F15.** Ruling: make `plain_day` `pub(crate)` (or a `pub fn parse_day`) and answer a malformed `day` with `invalidDay` and R10's message — one code, one sentence — cost if wrong: a slightly odd message for a request only a bug can send.

## Blockers

None. Every finding is mechanical or a low-cost ruling the controller can make; no owner decision or answer is
contradicted. F1–F3 must be applied before T1 is dispatched, or T1's gate fails.

Controller: all proposed rulings F1–F15 accepted as written. F6 fixture is created in Task 1 (core test) and read in Task 4 (Vitest).

Task 1: dispatched (sonnet), BASE 44a6b05
Task 1: complete (commits 44a6b05..18229a8, review clean; 4 minor). Minor 3 (setDay before the window is dropped by tidy; DayNotPast checked before lookup) → carried to Task 3. Minor 4 (e2e @DAY@ within 36 h) → carried to Task 7. Minors 1-2 left for the final review.
  Cannot-verify: e2e 290 PASS taken from implementer's report; re-run at finish.
Task 2: dispatched (sonnet), BASE b91f7fd; F7 deferred to Task 4 (file ownership).
Task 2: complete (commits b91f7fd..87d62c2, review clean; 4 minor). Cannot-verify resolved: config_set_dailies calls check() (settings.rs:109); format/review docs are Task 8. Minor 1 (range.rs hard-coded 10) and Minor 4 (reset_time/day_rule untested) → carried to Task 3.
Task 3: dispatched (sonnet), BASE 0d18cb1
Task 3: complete (commits 0d18cb1..f0ee284, review clean; 4 minor).
  Ruling: a day before the window is accepted and tidied away (Ok, bytes unchanged) — the window only offers in-window dots, so it is unreachable from the UI — cost if wrong: one refusal branch and a test.
  Ruling: done:: keeps its existing position relative to checked:: (a new done:: goes after checked::) — Breccia never reorders lines it did not need to change (anti-goal §2) — cost if wrong: a one-line ordering rule in rewrite_daily.
  Cannot-verify (reset change must reload the list, seed depends on reset) = F7 → Task 4.
Task 4: dispatched (sonnet), BASE 1dde29b
Task 4: complete (commits 1dde29b..bdc5e37, review clean; 3 minor). Vitest 1534/1534 run by controller. Minor (duplicate setDaysShown line in applyConfig) → carried to Task 5. Cannot-verify resolved: fixture read by Rust test (Task 1 review, F6 ✅); load({quiet}) checked by svelte-check.
Task 5: dispatched (opus), BASE c0be06d
Task 5: review clean (opus; 5 minor). Waiting on controller's e2e re-run.
  Ruling: narrow extreme (560 px + sidebar + 125 % zoom) keeps today's dot and the streak, text may shrink to ~40 px — owner's choice said newest dots and streak always stay — cost if wrong: one CSS min-width; recorded as an owner question in Task 8's review.md item.
  Carried to Task 7: e2e covers the drag guard and that a dot click opens no edit field; Minor WEEKDAYS spacing → Task 7/8 trivial fix.
Task 5: complete (commits c0be06d..163cdb8, review clean; 5 minor). e2e 290 PASS run by controller on 163cdb8.
Task 6: dispatched (opus), BASE e2f7e7e
Task 6: complete (commits e2f7e7e..d4a69a1, review clean; 3 minor). Missing RED accepted by reviewer (view copies archive-days field; logic already unit-tested).
  Ruling: hint text becomes "0 hides the dots and the streak" (owner decision 2) — brief text was incomplete — cost if wrong: one string. → Task 7.
  Carried to Task 7: dailies-days step asserts config.toml bytes and that 0 hides dots and streak.
Task 7: dispatched (sonnet), BASE e1bab80
Task 7: review → 1 Important (step 170 drag-from-dots check has no positive control). Fix round 1 dispatched (resume implementer), FIX_BASE 6a3b84c.
Task 7: minor (deferred): 172 uses add/delete barrier instead of reopen (F13); @DAY@ false fail across midnight; config.toml gains days_shown line after 173; 169 no-write check lacks a wait; showRow169 loose first wait. (Comments for midnight/config asked in round 1.)
Task 7: fix round 1/5 (1 addressed, 0 open — step 170 positive control + RED; commits 6a3b84c..ceb0f07)
Task 7: complete (commits e1bab80..ceb0f07, review clean after round 1). e2e 295 PASS (implementer).
Task 8: dispatched (sonnet), BASE 7ee35b8
Task 8: complete (commits 7ee35b8..3456aaa, review clean; 1 minor: tabindex -1 is on every dot, not only earlier ones).
Final review (opus, ec45c5f..a07f1e2): 0 Critical, 1 Important, 9 Minor. Fix wave dispatched (opus), FIX_BASE a07f1e2: I1, M1, M2, M3, M4, M5, M8.
  Ruling: M5 — a plain-date checked:: (YYYY-MM-DD) seeds that same day, not the day before, when the reset is after 00:00 — a hand-written date means that day — cost if wrong: one branch in the seed and a doc line.
  Ruling: M6 (streak counted day by day) and the remaining deferred minors go to the follow-ups doc; M7 (chore commits hid that ticks now write done::) is reported to the owner for the release-notes pause; M9 (STATUS 295) is done by the controller at finish.
Fix wave: re-review (opus) — I1, M1, M2, M3, M4, M5, M8 all ADDRESSED; no new Critical/Important (commits a07f1e2..d579ff9).
  Ruling: residual minor — after a dot click splits the streak run, a different write to that daily before the re-click trims the older part to the window — parked for the owner (review item + follow-up); the fix review's proposal accepted this edge — cost if wrong: days lost in a rare sequence; a later plan keeps all runs touching the window's edge.
  Ruling: residual minor — format.md §15 and review item 166 say a re-click restores the whole run without the "next change to that daily" condition (spec §7.14 is exact) — parked as a follow-up docs fix, no second fix wave — cost if wrong: one sentence of docs.
  Ruling: residual minor — a hand-written plain checked:: date read between 00:00 and the reset seeds a day after the current period day (cheap fix: seed min(date, period_day(now))) — parked as a follow-up — cost if wrong: one stray done day in a rare hand-edit case.
Finish: controller ran just test (Vitest 1539, cargo 973+102+53, 0 failed), just lint clean, just e2e 295 PASS on 207a94b. Follow-ups doc written (17 items), STATUS updated. Plan 20 done 2026-12-03.

# Plan 21: Dailies streaks follow-ups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the follow-ups of plan 20 (`docs/plans/2026-12-02-20-dailies-streaks-followups.md`, items 1 to 16):
narrow rows hide their dots instead of squeezing the text, a mistaken dot click can always be undone, a hand-written
plain `checked::` date never records a day after today, the keyboard reaches the dots (if the owner agrees, Q1), the
streak is counted from its run, and the tests and docs are tightened.

**Architecture:** The cleanup rule lives in one function, `DoneDays::tidy_keeping` (`crates/core/src/dailies.rs`); the
seed in `done_days` and the three writes that call it. The window's streak is `streak` in `app/src/lib/dailies.ts`. The
narrow-row rule is CSS only (a container query on the row, `app/src/styles/app.css`); the keyboard rule is a pure
function in `app/src/lib/dailies.ts` bound in `app/src/components/DailiesView.svelte`.

**Tech Stack:** Rust 1.90 (`crates/core`), chrono; Svelte 5 + TypeScript, Vitest; Playwright e2e over WebView2
(`app/e2e/smoke.mjs`).

**Spec:** this plan's "Owner decisions" (binding), `docs/spec.md` §2 (anti-goals) and §7.14, `docs/format.md` §15,
plan 20 (`docs/plans/2026-12-02-20-dailies-streaks.md`: its owner decisions and rulings R1 to R14 hold unless changed
here), its follow-ups doc.

## Summary for the owner (plain words)

What changes for you:

- In a very narrow window a daily's text keeps room for about six letters; when even that does not fit, the dots and
  the streak of that row hide (as with "Days shown" 0). Nothing is cut in half.
- A dot clicked by mistake can always be put back by clicking it again, also after you ticked or changed that daily in
  between. To make that possible, Breccia keeps an older run of days in the file a little longer (until the missing
  day has left the dots), then drops it as before. You see no difference in the dots.
- A hand-typed `checked::` date that is today's date, read after midnight but before your reset time, no longer leaves a
  stray done day behind when you untick.
- If you agree (Q1): the keyboard reaches the dots, one `Tab` stop per row, arrow keys between days, Space or Enter
  marks the day.
- Behind the scenes: the streak is counted faster for very long runs; tests check exact file bytes; docs are worded
  and wrapped right.

The tasks:

1. The cleanup keeps a run that ends just before a missing day still shown, with an e2e step (follow-up 4; docs 14
   and 16).
2. The seed never lands after today; tighter core tests (follow-ups 5, 9, 10, 13).
3. The streak from its run; proof the summer-time tests can fail (follow-ups 6, 11).
4. Narrow rows: the text keeps about 6em, else the row's dots and streak hide (follow-ups 1, 2).
5. The keyboard reaches the dots (follow-ups 3, 15), only as the owner answers Q1.
6. End-to-end: the two loose waits of steps 169 and 172 (follow-up 12).

## State

Written 2026-12-03 at commit `7b2ad34` (plan 20 done, not released). Waiting for the owner's review.

## Follow-ups checked against the code

- **Done already:** 7 (`has_hidden_lines` counts only real `checked::`/`done::` property lines, commit `d579ff9`,
  `crates/core/src/session/dailies.rs:97`, tested in `crates/core/tests/it/dailies_session.rs` around line 675);
  8 (`crates/core/tests/it/period_day_cases.json` has `2026-01-01 01:30 / 04:00 → 2025-12-31`,
  `2026-03-01 00:30 / 04:00 → 2026-02-28` and the leap day `2028-03-01 → 2028-02-29`, commit `047f146`; both test files
  check the row count, 8). Close both in the follow-ups doc at finish.
- **Superseded:** 14 (the "if it is the next change to that daily" wording): the owner's rule for item 4 makes the
  re-click work after any change, so Task 1 rewrites those sentences instead.
- **Not in this plan:** 17 (the changelog sentence that ticks now write a `done::` line) belongs to the next
  `just release` pause. It stays open in the follow-ups doc and in `docs/STATUS.md`.
- **Decided, no code:** 2 (dot size stays 14×20 px; Task 4 records it in review item 171).

## Owner decisions (2026-12-03)

Binding. Recorded from the owner's answers.

1. **Narrow windows (follow-up 1, review item 170).** The daily's text keeps a minimum width of about 6em. When even
   that does not fit, all dots and the streak hide for that row (as with "Days shown" 0). Nothing is cut in half; the
   checkbox still shows today.
2. **Dot size (follow-up 2, review item 171).** Leave it at 14×20 px. No change; note the decision in review item 171.
3. **Split streak (follow-up 4).** Keep the older part. The cleanup also keeps a run that ends just before a gap inside
   the window, so a mistaken dot click can always be undone by clicking the same dot again, even after other changes
   to that daily. A broken streak's old run lingers until the gap leaves the window, then is trimmed as usual. Spec
   §7.14, `docs/format.md` §15 and the related review items state the new rule (this supersedes follow-up 14's
   wording fix).
4. **Changelog sentence (follow-up 17)** is for the next `just release` pause, not this plan; it stays open in the
   follow-ups doc and in `docs/STATUS.md`.

## Rulings made while writing the plan

Binding unless the owner overrides them at review. "Cost if wrong" is what changes later.

- **S1. The cleanup rule, exactly.** On every write, a run `a..b` is kept whole when `b` is on or after the day before
  the window's first day (`b >= first - 1`: it has a day in the window, or the day after it is the window's first day),
  when it is the streak run (holds today or yesterday), when it lies after today, or when it is a piece of the streak
  run a dot click just split (plan 20's `keep`, unchanged). Every other run goes. No run is cut any more: the old
  "a run that starts before the window is cut to the window's first day" disappears, because such a run always ends
  just before a gap inside the window (or is the streak run). Once the gap leaves the window, every day of the old run
  is before the window too, so dropping it whole is the same as "trimmed as usual". With `days_shown = 0`,
  `first - 1` is today, so only the streak run (and future runs) stay, as before. Cost if wrong: one condition.
- **S2. A dot click on the day just before the window now stays** (R10 refined). It only happens from a view drawn
  before the reset and clicked just after it. Under S1 that day is a run ending just before the window's first day, so
  it is kept instead of tidied away; a click further back still goes at once unless it joins a kept run. The spec and
  format say "a day further back". Cost if wrong: one stray day, visible as nothing (it is outside the dots).
- **S3. The seed is clamped only when Breccia writes** (follow-up 5). `check_daily`, `uncheck_daily` and
  `set_daily_day` read the seed as `min(seed day, today)`. `dailies.list` keeps reading a plain date as that day (the
  read writes nothing and the dot of a later day is not drawn anyway). Cost if wrong: one argument.
- **S4. Follow-up 13 is cut to the `d_` wrapper.** The other cosmetic notes (test names and style of plan-20 Tasks 3
  and 6, a doc comment) were in task reports that are deleted; nothing specific is left to act on. They are closed as
  "won't fix" in the follow-ups doc. Cost if wrong: none.
- **S5. The narrow-row rule is a container query on each row**, not script: the row is `container: daily / inline-size`
  and below a threshold the dots and the streak slot get `display: none`. Hidden dots are out of the `Tab` order and
  the accessibility tree by themselves. The threshold is the row width at which the text would fall under 6em with
  today's dot (14 px) and the streak slot shown. Cost if wrong: one CSS number.
- **S6. Commit types.** Plan 20 is not released; its `feat` lines already announce the dots, the streak and the
  setting. Tasks 1 to 4 and 6 change that unreleased feature without adding anything a 1.9.3 user would read as new, so
  they are `chore`, `refactor`, `test` or `docs`. Task 5 (keyboard reach) is a new ability and gets a `feat` line.
  Cost if wrong: one changelog line.

## Questions for the owner

### Q1. Keyboard access to the dots (follow-up 3)

Today only the mouse and a screen reader reach the dots; a keyboard user cannot mark yesterday. Options:

- **A (recommended): one `Tab` stop per row.** `Tab` from a daily's text lands on the row's dots as one group. The
  first time it lands on yesterday's dot; afterwards on the dot last used in that row (while the view stays open).
  `←` and `→` move between the days (today's dot included; they stop at the ends), `Home` and `End` jump to the oldest
  and to today. `Space` or `Enter` marks the focused day, like a click (on today's dot it ticks or unticks). The
  focused dot shows the usual accent focus ring. A screen reader hears a toolbar "Days of ‹daily›" and each dot's name
  as now ("Mon 30 Nov: done"). `Alt ↑` / `Alt ↓` still move the row. Cost: one more `Tab` stop per row.
- **B: leave it.** Keyboard users tick today through the checkbox and cannot backfill. Cost: none to build.
- **C: every dot a `Tab` stop.** Simplest, but ten stops a row bury the list (plan 20's reason for R9).

**Owner answer (2026-12-03): A**, one `Tab` stop per row.

Task 5 is written for A. With B, Task 5 shrinks to its docs step (follow-up 15's wording, "the dots", and the spec
saying why). With C, Task 5 keeps its e2e step but drops the arrow keys.

## Global Constraints

- Spec anti-goal §2: never silently drop, reorder or reformat text the user wrote. Unread pieces of a `done::`
  line stay.
- Tauri event names `noun:verb`; command names keep their dots (`dailies.setDay`). No new command or wire type here.
- No colour literals or `color-mix` outside `app/src/styles/tokens.css` (a test checks it). Use `var(--accent)`,
  `var(--muted)`, `var(--text)`.
- Every test must be able to fail: capture a failing (RED) run before implementing; for a test that pins existing
  behaviour, show it fails under a deliberate mutation and record that in the ledger.
- e2e steps assert the bytes on disk where a file changes, and wait for the right state, never sleep. New steps are
  numbered 174, 175, 176 (the highest now is 173; `just e2e` prints 295 PASS lines before this plan).
- `docs/review.md`: a numbered item for every change a user can see, next free number 172. Never reuse a number.
- Docs wrap at 120 characters.
- Commits: conventional, LF, no attribution lines; `feat`/`fix` subjects in plain words for the changelog (see S6).
- Run `cargo fmt --all` after Rust edits; `just lint` must pass.

## Review Focus

1. **A one-word daily** (`Supercalifragilisticexpialidocious`) in a narrow row: the text keeps 6em and wraps inside the
   word only within those 6em; nothing overlaps the dots. Task 4's e2e step uses such a word.
2. **The edit field in a narrow row:** while a daily is edited (`.daily-edit`), the same 6em minimum and the same
   hiding apply. Task 4's e2e step opens the edit field at the narrow width.
3. **Focus survives an answer.** After `Space` on a focused dot the core answers and the list redraws; the focus must
   stay on the same day's dot so a second `Space` undoes it. Task 5's e2e step presses `Space` twice and checks bytes
   both times.
4. **`days_shown` 0 and 1 under the new cleanup:** 0 keeps only the streak run; 1 keeps a run ending yesterday only as
   the streak run. Task 1 pins both in `tidy_keeps_a_run_before_a_gap_in_the_window`.
5. **Future runs** (another computer's clock) stay whole under S1 and do not count as the gap's run. Task 1's test keeps
   the existing `tidied("2026-12-05", 10)` line and adds a future run next to a kept run.

---

### Task 1: The cleanup keeps a run that ends just before a gap in the window (model: sonnet; review: sonnet)

Follow-ups 4, 14 (superseded), 16.

**Files:**
- Modify: `crates/core/src/dailies.rs` (`DoneDays::tidy_keeping`, about lines 147–167, and the doc comments of `tidy`
  and `change`)
- Test: `crates/core/tests/it/dailies.rs`; `app/e2e/smoke.mjs` (new step 174, after step 173, before step 147 at about
  line 4736)
- Docs: `docs/spec.md` §7.14 (lines 642, 662–672 wording, 681–684), `docs/format.md` §15 (lines 1217, 1228–1234,
  1245), `docs/review.md` items 166 and 168

**Interfaces:**
- Produces: no signature change. `DoneDays::tidy(today, days)` and `DoneDays::change(day, done, today, days)` keep
  their signatures; only the kept set changes (S1).

- [ ] **Step 1: Write the failing tests.** In `crates/core/tests/it/dailies.rs` (today is 2026-12-02, window of 10 is
  11-23..12-02, so `first - 1` is 11-22):

```rust
#[test]
fn tidy_keeps_a_run_before_a_gap_in_the_window() {
    // Ends the day before the window's first day: kept whole.
    assert_eq!(tidied("2026-11-01..2026-11-22", 10), "2026-11-01..2026-11-22");
    // Ends one day earlier: the gap has left the window, the run goes.
    assert_eq!(tidied("2026-11-01..2026-11-21", 10), "");
    // A future run next to a kept run: both stay.
    assert_eq!(tidied("2026-11-01..2026-11-25, 2026-12-05", 10), "2026-11-01..2026-11-25, 2026-12-05");
    // 1 day shown: a run ending yesterday stays only as the streak run; one ending before it goes.
    assert_eq!(tidied("2026-11-01..2026-12-01", 1), "2026-11-01..2026-12-01");
    assert_eq!(tidied("2026-11-01..2026-11-30", 1), "");
    // 0 days shown: only the streak run.
    assert_eq!(tidied("2026-11-01..2026-11-29, 2026-12-01", 0), "2026-12-01");
}

#[test]
fn a_dot_click_is_undone_by_the_same_dot_after_other_writes() {
    let r = rule_at(NaiveTime::MIN, 10);
    let off = set_day(LONG, d(2026, 11, 29), false);
    // Another write first: untick today. The older part stays whole.
    let unticked = run_text(&off, |doc, a| doc.uncheck_daily(a, now(9, 0), r).unwrap());
    assert_eq!(unticked, "- a\n  done:: 2026-11-12..2026-11-28, 2026-11-30..2026-12-01\n");
    assert_eq!(set_day(&unticked, d(2026, 11, 29), true), "- a\n  done:: 2026-11-12..2026-12-01\n");
}

#[test]
fn a_click_on_the_day_before_the_window_stays() {
    // S2: 11-22 is the day before the window's first day.
    let src = "- a\n  done:: 2026-12-01\n";
    assert_eq!(set_day(src, d(2026, 11, 22), true), "- a\n  done:: 2026-11-22, 2026-12-01\n");
}
```

  Change the existing expectations that S1 changes: in `tidy_keeps_the_streak_run` the second case becomes
  `"2026-11-20..2026-11-25, 2026-11-30..2026-12-01"`; rename `tidy_cuts_a_broken_run` to
  `tidy_drops_a_run_once_its_gap_left_the_window` with `tidied("2026-10-01..2026-11-29", 10)` →
  `"2026-10-01..2026-11-29"` and `tidied("soon, 2026-10-01..2026-11-29", 10)` → `"2026-10-01..2026-11-29, soon"`
  (the `days = 0` cases stay); in `a_day_before_the_window_is_still_tidied_away` the second case keeps its input
  unchanged (`"- a\n  done:: 2026-11-12..2026-11-29, 2026-12-01\n"`) and its comment says the run is kept because the
  gap 11-30 is shown. Keep its first case (11-15 goes at once).

- [ ] **Step 2: Write the e2e step 174.** After step 173's last line (dailies empty, the view closed): write
  `- Long
  done:: <ymd(-20)>..<ymd(-1)>
` outside, open Dailies, wait for the streak `20`. Click the dot of
  `ymd(-2)` (index 7): wait for the bytes `- Long
  done:: <ymd(-20)>..<ymd(-3)>, <ymd(-1)>
`. Tick the daily (another
  write): `waitDailies` with `- Long
  done:: <ymd(-20)>..<ymd(-3)>, <ymd(-1)>..<ymd(0)>
  checked:: @STAMP@
` (the
  old rule cuts the first run to `<ymd(-9)>..<ymd(-3)>`). `showRow169('Long')`, click the `ymd(-2)` dot again:
  `waitDailies` with `- Long
  done:: <ymd(-20)>..<ymd(0)>
  checked:: @STAMP@
`, and the streak is `21`. Clean up as
  step 173 does (`writeOutside169('')`, wait for no rows, leave the view). Print
  `PASS 174 a dot clicked by mistake is clicked back after a tick in between, and the whole run returns`.

- [ ] **Step 3: Run them and see them fail.**
  Run: `cargo test -p breccia-core dailies::`
  Expected: FAIL in the new tests and the changed expectations (the old rule cuts to `2026-11-23..`).
  Run: `just e2e` → FAIL at step 174 (the tick wrote `<ymd(-9)>..<ymd(-3)>`).

- [ ] **Step 4: Implement S1 in `DoneDays::tidy_keeping`.** Replace the cut branch
  (`else if b >= first { push((a.max(first), b)) }`) with "keep `(a, b)` whole when `b >= first.pred()`" (mind
  `NaiveDate::MIN`: use `pred_opt().unwrap_or(first)`). Update the doc comments of `tidy` and `change` to S1's
  words (no "cuts").

- [ ] **Step 5: Run the tests and see them pass.**
  Run: `cargo test -p breccia-core dailies::` → PASS; then `cargo test -p breccia-core` → PASS (the session tests and
  `format_doc` too); `just e2e` → PASS through 174.

- [ ] **Step 6: Docs.**
  - `docs/spec.md` §7.14 "The record": replace "When Breccia writes the line it drops the days before the window, …
    goes again at once." with: when Breccia writes the line it keeps whole every run that has a day in the window or
    ends the day before it, the run that holds today or yesterday (the streak), and days after today; it drops the
    other runs and cuts none. So a dot clicked by mistake can always be clicked back, also after other changes to that
    daily: the run before the gap stays until the gap leaves the window. With "Days shown" at 0 only the streak's run
    stays. A day further back that a click marks goes again at once, unless it joins a kept run. Also in the "no undo"
    sentence (line 643) keep "(a click on a dot is its own undo: click it again)". Wrap every changed line at 120,
    including line 642 (follow-up 16).
  - `docs/format.md` §15 "Cleanup": the same rule in the format's words; remove "is cut back to the window once it no
    longer holds either day" and "A run that starts before the window and ends inside it is cut …". Wrap lines 1217,
    1232 and 1245 at 120 (follow-up 16). The format version stays 11 (not released).
  - `docs/review.md` item 166: "click the dot again: that gives back the whole run, also after you ticked or changed the
    daily in between"; item 168: replace "which stays whole until the streak breaks (then it is cut back to the
    window)" and "Marking a day before the window is accepted and tidied away at once" with the S1/S2 wording, and add
    the by-hand check "unmark a day in the middle of a long streak, tick and untick today, click the day again: the
    whole run is back".

- [ ] **Step 7: Commit.**

```bash
cargo fmt --all
git add crates/core/src/dailies.rs crates/core/tests/it/dailies.rs app/e2e/smoke.mjs docs/spec.md docs/format.md docs/review.md
git commit -m "chore(core): dailies: keep a run whole while the day after it is shown"
```

---

### Task 2: The seed never lands after today; tighter core tests (model: sonnet; review: sonnet)

Follow-ups 5, 9, 10, 13 (S3, S4).

**Files:**
- Modify: `crates/core/src/dailies.rs` (`check_daily`, `uncheck_daily`, `set_daily_day`; a private helper)
- Test: `crates/core/tests/it/dailies.rs`
- Docs: `docs/format.md` §15 "The seed"

**Interfaces:**
- Consumes: `done_days(text: &str, reset: NaiveTime) -> DoneDays` (unchanged, still used by `DailyView::list` and
  `edit_daily`).
- Produces: private `fn done_days_on(text: &str, reset: NaiveTime, today: NaiveDate) -> DoneDays` in
  `crates/core/src/dailies.rs`: `done_days`, then, only when the text has no `done::` line (the seed), the seed day
  becomes `min(seed day, today)`. `check_daily`, `uncheck_daily` and `set_daily_day` call it with their `today`.

- [ ] **Step 1: Write the failing tests** (now 2026-12-02 01:00, reset 04:00, so today is 12-01):

```rust
#[test]
fn a_plain_checked_date_after_today_seeds_today_on_a_write() {
    let r = rule_at(t(4, 0), 10);
    let src = "- a\n  checked:: 2026-12-02\n";
    assert_eq!(run_text(src, |doc, a| doc.uncheck_daily(a, now(1, 0), r).unwrap()), "- a\n");
    assert_eq!(
        run_text(src, |doc, a| doc.check_daily(a, now(1, 0), r).unwrap()),
        "- a\n  checked:: 2026-12-02 01:00\n  done:: 2026-12-01\n"
    );
}

#[test]
fn a_click_before_the_window_on_a_seed_only_daily_writes_the_seed() {
    // R10: the clicked day goes at once; the seed is written as the record.
    let src = "- a\n  checked:: 2026-11-30 07:00\n";
    assert_eq!(set_day(src, d(2026, 11, 15), true), "- a\n  checked:: 2026-11-30 07:00\n  done:: 2026-11-30\n");
}
```

  Tighten `unread_text_survives_every_write` (follow-up 9) to exact bytes, in the order of `outs`:
  `"- a\n  done:: 2026-12-02, soon\n  checked:: 2026-12-02 09:00\n"`, `"- a\n  done:: soon\n"`,
  `"- a\n  done:: 2026-12-01, soon\n"`, `"- b\n  done:: soon\n"`. Remove the `d_` wrapper and call `d` (follow-up 13).

- [ ] **Step 2: Run and see what fails.**
  Run: `cargo test -p breccia-core dailies::`
  Expected: FAIL in `a_plain_checked_date_after_today_seeds_today_on_a_write` (untick writes `done:: 2026-12-02`; tick
  writes `2026-12-01..2026-12-02`). The other two pin present behaviour and pass: break each once on purpose (an
  expected byte in `unread_text_survives_every_write`; skip `tidy` in `set_daily_day` for the before-window test), see
  it fail, restore, and note both in the ledger.

- [ ] **Step 3: Implement `done_days_on`** and use it in the three writes. `edit_daily` keeps `done_days` (it only
  tidies an existing line, so no seed is involved).

- [ ] **Step 4: Run and see them pass.** `cargo test -p breccia-core` → PASS.

- [ ] **Step 5: Docs.** `docs/format.md` §15 "The seed": add that when Breccia writes the daily, a plain date later
  than today's day (read after midnight, before the reset) counts as today's day.

- [ ] **Step 6: Commit.**

```bash
cargo fmt --all
git add crates/core/src/dailies.rs crates/core/tests/it/dailies.rs docs/format.md
git commit -m "chore(core): dailies: a plain checked date after today's day seeds today when a daily is written"
```

---

### Task 3: The streak from its run; the summer-time tests can fail (model: sonnet; review: sonnet)

Follow-ups 6, 11.

**Files:**
- Modify: `app/src/lib/dailies.ts` (`streak`, about lines 81–92; a helper `daysBetween`)
- Test: `app/src/lib/dailies.test.ts`, `app/src/lib/dailiesDst.test.ts` (unchanged, mutation only)

**Interfaces:**
- Produces: `export function daysBetween(from: string, to: string): number` (whole days from `from` to `to`, both
  `YYYY-MM-DD`, by `Date.UTC`, so summer time cannot skew it). `streak` keeps its signature: 1 if ticked, plus
  `daysBetween(r.from, yesterday) + 1` for the run `r` with `r.from <= yesterday <= r.to`, else plus 0. The core sends
  runs merged, so one run holds yesterday.

- [ ] **Step 1: Write the tests.** In `dailies.test.ts`:
  `daysBetween('2026-12-01', '2026-12-02')` is 1, `daysBetween('2026-12-02', '2026-12-02')` is 0,
  `daysBetween('2025-12-31', '2026-01-01')` is 1, `daysBetween('2026-03-28', '2026-03-30')` is 2; and in `streak`:
  `streak(dailyOf(null, [run('2000-01-01', '2026-12-01')]), now, '00:00')` is `9832`, and with a tick at 08:00 `9833`.
  Check the number by hand before writing it (2000-01-01..2026-12-01 inclusive).

- [ ] **Step 2: Run and see `daysBetween` fail** (not exported). Run: `cd app; npx vitest run src/lib/dailies.test.ts`.
  The long-run streak values pass on the old code (they pin behaviour, not speed): note that.

- [ ] **Step 3: Implement `daysBetween` and the new `streak`.**

- [ ] **Step 4: Run and see all pass.** `cd app; npx vitest run src/lib/dailies.test.ts src/lib/dailiesDst.test.ts`.

- [ ] **Step 5: Mutation evidence (follow-up 11).** Change `addDays` to local-time arithmetic
  (`new Date(y, m - 1, d + n)` formatted with `toISOString().slice(0, 10)`), run `dailiesDst.test.ts`, see "addDays
  never skips or repeats a day" or "dayDots on 30 Mar 2026" fail; do the same for `daysBetween` with local dates and a
  new `dailiesDst.test.ts` case `daysBetween('2026-03-28', '2026-03-30')` is 2 (add it). Restore; record both failures
  (test names and messages) in the ledger.

- [ ] **Step 6: Commit.**

```bash
git add app/src/lib/dailies.ts app/src/lib/dailies.test.ts app/src/lib/dailiesDst.test.ts
git commit -m "refactor(app): dailies: count the streak from the run that holds yesterday"
```

---

### Task 4: Narrow rows keep 6em of text, else hide their dots and streak (model: opus; UI integration; review: opus)

Follow-ups 1, 2. Owner decisions 1 and 2; S5.

**Files:**
- Modify: `app/src/styles/app.css` (the dailies block, lines 592–625)
- Modify: `app/e2e/smoke.mjs` (new step 175, after step 174, before step 147)
- Docs: `docs/spec.md` §7.14 (the sentence "In a narrow window the oldest dots drop off at the left; today's dot and the
  streak always stay."), `docs/review.md` (items 170 and 171: an "Owner decision 2026-12-03" line each; new item 172)

**Interfaces:**
- Consumes: nothing new. The DOM keeps `data-testid="daily-dots"`, `daily-dot`, `daily-streak`, `daily-text`,
  `daily-edit`.
- Produces: CSS only. `.daily { container: daily / inline-size; }`; `.daily .daily-text, .daily .daily-edit`
  get `min-width: 6em`; `@container daily (width < <threshold>) { .daily-dots, .daily-streak-slot { display: none; } }`.

- [ ] **Step 1: Write the e2e step 175 (RED).** After step 174 (dailies are empty, the view closed):
  write `- Supercalifragilisticexpialidocious\n  done:: <ymd(-3)>..<ymd(-1)>\n` outside, open Dailies, wait for 10 dots.
  Then set the list's width from the page (`document.querySelector('[data-testid="dailies"] .daily-list').style.width`)
  and check, waiting for the state each time:
  - at `360px`: dots visible (`daily-dots` has a non-zero box), the text's width is at least 6 × its computed font size;
  - at the narrowest width that still shows today's dot (find it by stepping down 4 px at a time while the last dot
    is visible), the text is still at least 6em wide and today's dot is wholly inside the row (its right edge ≤ the
    row's right edge);
  - at `120px`: the dots and the streak are not visible (`isVisible()` false) and the text is at least 6em wide;
  - at `120px` click the text: the edit field opens, is at least 6em wide, no dot is visible; press `Escape`.
  - Reset the width (`''`), wait for 10 dots, and assert the file's bytes are still exactly what was written (nothing is
    written by resizing), then clean up as step 173 does (`writeOutside169('')`, wait for no rows, leave the view).
  Print `PASS 175 a narrow daily keeps about six letters of text; narrower, its dots and streak hide; nothing is
  written`.
  Run: `just e2e` → FAIL at 175 (the text shrinks under 6em; the dots never hide).

- [ ] **Step 2: Implement the CSS.** `min-width: 6em` on the text and edit field, the container on the row, and the
  container query. Work out the threshold from the layout (row padding 12 px, checkbox, three 8 px gaps, 6em of text,
  today's dot 14 px, the streak slot's `3ch` at 12 px) as one `calc()` in the query, and update the comment above
  `.daily .daily-text` (it says "about 8em … only then does the text get narrower"). Tokens only.

- [ ] **Step 3: Run.** `just e2e` → PASS through 175; `just test` → PASS (the tokens test included).

- [ ] **Step 4: Docs.**
  - Spec §7.14: "In a narrow window the oldest dots drop off at the left first; the text keeps room for about six
    letters, and when even that does not fit, the row's dots and streak hide (the checkbox still shows today)."
  - `docs/review.md` item 170: add "Owner decision 2026-12-03: the text keeps about 6em; narrower, the dots and streak
    hide (item 172)". Item 171: add "Owner decision 2026-12-03: the size stays 14 by 20 px."
  - New item 172 under "Dailies streaks (plan 20)" or a new heading "Dailies streaks follow-ups (plan 21)": a narrow
    row keeps about six letters of text; narrower, its dots and streak hide; by hand: shrink the window with the
    sidebar open at 125 % zoom and watch a long daily.

- [ ] **Step 5: Commit.**

```bash
git add app/src/styles/app.css app/e2e/smoke.mjs docs/spec.md docs/review.md
git commit -m "chore(app): dailies: a narrow row keeps six letters of text and hides its dots and streak instead"
```

---

### Task 5: The keyboard reaches the dots (model: opus; UI integration; review: opus)

Follow-ups 3, 15. **Only as the owner answers Q1**; written for option A.

**Files:**
- Modify: `app/src/lib/dailies.ts` (a pure key function)
- Modify: `app/src/components/DailiesView.svelte` (the dots strip, lines 250–273)
- Modify: `app/src/styles/app.css` (a focus ring for `.daily-dot`)
- Modify: `app/e2e/smoke.mjs` (new step 176)
- Test: `app/src/lib/dailies.test.ts`
- Docs: `docs/spec.md` §7.14 (the sentence "The earlier dots are buttons that the mouse and a screen reader reach but
  not the `Tab` key …"), `docs/review.md` item 166 ("The earlier dots are not in the `Tab` order") and new item 173

**Interfaces:**
- Produces: `export function dotKey(key: string, index: number, count: number): number | null` in
  `app/src/lib/dailies.ts`: the index the focus moves to for `ArrowLeft` (index − 1, not below 0), `ArrowRight`
  (index + 1, not above count − 1), `Home` (0), `End` (count − 1); `null` for any other key (the browser handles
  `Space` and `Enter` as a click). `export function dotStop(count: number, last: number | null): number`: the index
  holding `tabindex="0"`: `last` when it is below `count`, else `count − 2` (yesterday), or 0 when `count` is 1.

- [ ] **Step 1: Write the unit tests** in `dailies.test.ts`: `dotKey('ArrowLeft', 0, 10)` is 0, `('ArrowLeft', 5, 10)`
  is 4, `('ArrowRight', 9, 10)` is 9, `('Home', 5, 10)` is 0, `('End', 2, 10)` is 9, `('a', 2, 10)` is null,
  `('ArrowUp', 2, 10)` is null; `dotStop(10, null)` is 8, `dotStop(1, null)` is 0, `dotStop(10, 3)` is 3,
  `dotStop(5, 7)` is 3.
  Run: `cd app; npx vitest run src/lib/dailies.test.ts` → FAIL (not exported).

- [ ] **Step 2: Implement `dotKey` and `dotStop`**; run → PASS.

- [ ] **Step 3: Write the e2e step 176 (RED).** Write `- Check emails\n  done:: <ymd(-3)>..<ymd(-1)>\n` outside, open
  Dailies. Focus the daily's text button (`focus()`) and press `Tab`: the focused element
  is the dot with `data-day=ymd(-1)`. Press `ArrowLeft`: focus is on `ymd(-2)`. Press `Space`: wait for the bytes
  `- Check emails\n  done:: <ymd(-3)>, <ymd(-1)>\n`; the focused element is still the `ymd(-2)` dot; press `Enter`: wait
  for the original bytes. Press `End`, then `Space`: the daily is ticked (`waitDailies` with
  `done:: <ymd(-3)>..<ymd(0)>` and `checked:: @STAMP@`); press `Space` again: the original bytes. Press `Tab` once
  more: focus leaves the row's dots (it is not on any `daily-dot` of this row). Shift `Tab` back lands on the dot
  last used (today's). Clean up as in step 173. Print
  `PASS 176 the keyboard reaches a daily's dots as one Tab stop; arrows move between days, Space and Enter mark the day`. Run `just e2e` → FAIL at 176 (`Tab` skips the dots).

- [ ] **Step 4: Implement in `DailiesView.svelte`.** Wrap the dots in the existing `span.daily-dots` with
  `role="toolbar"` and `aria-label={`Days of ${d.text}`}`; keep a `$state` map from daily id to the last focused index;
  each dot gets `tabindex={i === dotStop(strip.dots.length, last) ? 0 : -1}`, `onfocus` stores its index, and the strip
  gets `onkeydown` that calls `dotKey` and, when not null, prevents the default and focuses that dot. Keep the
  `{#each … (dot.day)}` key so a redraw keeps the focused node. Leave `rowKey` as is (`Alt ↑`/`Alt ↓` still bubble to
  the row). Update the comment above the strip. CSS: `.daily-dot:focus-visible { outline: 2px solid var(--accent);
  outline-offset: -2px; border-radius: 3px; }`.

- [ ] **Step 5: Run.** `just e2e` → PASS through 176; `just test` and `just lint` → PASS.

- [ ] **Step 6: Docs.** Spec §7.14: replace "The earlier dots are buttons that the mouse and a screen reader reach but
  not the `Tab` key (ten stops a row would bury the list); today's day stays reachable through the checkbox." with the
  Q1-A behaviour in a sentence or two, saying "the dots" (follow-up 15). Review item 166: drop "The earlier dots are not
  in the `Tab` order (the mouse and a screen reader reach them)". New review item 173: the keyboard reaches the dots;
  by hand: `Tab` to a row's dots, arrows, `Space`, look at the focus ring in light and dark.

- [ ] **Step 7: Commit.**

```bash
git add app/src/lib/dailies.ts app/src/lib/dailies.test.ts app/src/components/DailiesView.svelte app/src/styles/app.css app/e2e/smoke.mjs docs/spec.md docs/review.md
git commit -m "feat(app): Dailies: reach the day dots with the keyboard and mark a day with Space or Enter"
```

  With Q1 = B: only Step 6, saying "the dots" instead of "the earlier dots" and keeping the reason; commit
  `docs: dailies: the dots are out of the Tab order`. With Q1 = C: every dot `tabindex="0"`, no `dotKey`/`dotStop`,
  step 176 checks `Tab` from dot to dot and `Space`.

---

### Task 6: End-to-end: the loose waits of steps 169 and 172 (model: sonnet; review: sonnet)

Follow-up 12.

**Files:**
- Modify: `app/e2e/smoke.mjs` (steps 169 and 172 and the helper `showRow169`)

**Interfaces:**
- Consumes: the helpers `writeOutside169`, `dRow`, `dFold`, `dAdd`, `openDailies`, `dView` of steps 169 to 173.
- Produces: a helper `noWriteOnDraw169(label, bytes)` next to `showRow169`: leaves the view (`nav-journal`, wait for
  `dView` detached), opens it again (`openDailies`), waits for the row, then the add-and-delete barrier of step 172
  (add `Barrier`, wait for `bytes + '- Barrier\n'`, delete it, wait for `bytes`).

- [ ] **Step 1: Show the new check can fail.** Write the helper, then pass it a wrong `bytes` once (`mark169 + 'x'`)
  and see step 169 fail at the barrier; restore. Record it in the ledger.

- [ ] **Step 2: Tighten 169 and 172 (follow-up 12).** In 169 replace the two `frames()` and the `assert(readAt(…) ===
  mark169, …)` with `await noWriteOnDraw169('169', mark169)`; in 172 replace the barrier lines with
  `await noWriteOnDraw169('172', old172)`. In `showRow169` replace the first loose wait (rows or the fold exist) with a
  wait for the daily's row or for the fold (`dRow(text).or(dFold)`), so it cannot pass on another daily's row. Leave
  the `@DAY@` midnight note as it is (follow-up 12: only if it flakes).

- [ ] **Step 3: Run.** `just e2e` → all PASS. Record the PASS count (295 plus the lines of steps 174 to 176, including
  the `expectFile` lines they print) for `docs/STATUS.md`.

- [ ] **Step 4: Commit.**

```bash
git add app/e2e/smoke.mjs
git commit -m "test(e2e): dailies: no write on draw is checked by reopening the view and a barrier"
```

---

## Finishing (controller)

- Run `just test`, `just lint` and `just e2e` yourself; record the PASS count.
- Write `docs/plans/2026-12-03-21-dailies-streaks-follow-ups-followups.md` with what is left, and mark plan 20's
  follow-ups: 1 to 16 done, closed or superseded (7 and 8 found done, 13 partly won't fix per S4, 14 superseded), 17
  still open for the release pause.
- Update `docs/STATUS.md`: plan 21 in the plan table and "Next", the PASS count and highest step in "Test baseline",
  and keep the changelog sentence of follow-up 17 named for the next `just release` pause.
- Report to the owner: what was built, the checks, rulings S1 to S6 with their costs, the open items.

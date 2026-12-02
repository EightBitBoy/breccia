# Plan 20: Dailies streaks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the Dailies view, each daily shows a row of day dots (newest on the right; filled = done, hollow =
missed) and a streak count. The days a daily was done are recorded in a new `done::` line in `breccia/dailies.md`;
how many days are shown (and kept) is a new setting, Settings > Dailies > "Days shown" (`[dailies] days_shown`,
default 10). Backlog #93.

**Architecture:** The core reads every `done::` line of a daily into a set of day runs (`DoneDays`), falling back to the
day of its `checked::` time when there is no `done::` line (the seed). Tick, untick, a dot click and an edit write the
line back in Breccia's form and tidy it to the window (keeping the current streak's run). "Today" is the reset day,
computed by the same rule in the core (for writes) and in the window (for display). The window draws dots and the
streak from `DailyView.done`; nothing is written when the list is read.

**Tech Stack:** Rust 1.90 (`crates/core`), chrono, toml_edit; Svelte 5 + TypeScript, Vitest; ts-rs (`just types`);
Playwright e2e over WebView2 (`app/e2e/smoke.mjs`).

**Spec:** this plan's "Owner decisions" (binding), `docs/spec.md` (§2 anti-goals, §7.12, §7.14), `docs/format.md`
(§8, §11, §14, §15). Earlier plan: `docs/plans/2026-11-18-13-dailies.md` (its rulings W1 to W15 and P1 to P27 still
hold unless changed here).

## Summary for the owner (plain words)

What you get: in Dailies, every daily has a short row of dots on its right, one per day, today on the far right. A
filled dot is a day you ticked it, a hollow one a day you did not. Today's dot is the checkbox: tick the daily and it
fills. After the dots, a number says how many days in a row you have done it (your streak); a daily still open today
does not break the streak until the next reset. Clicking an earlier dot marks that day done, or not done again, for
the days you forgot to tick. Settings > Dailies gets "Days shown" (10 unless you change it; 0 hides the dots and the
streak). The record is a plain line under each daily in `breccia/dailies.md`, such as
`done:: 2026-11-24, 2026-11-26..2026-11-28, 2026-12-01`. It stays short: days older than the shown ones are dropped
when Breccia next writes that daily, except the run of your current streak. The status bar is unchanged.

The tasks:

1. The core reads, changes and tidies the `done::` line (dates, ranges, the seed, the reset day).
2. The setting `[dailies] days_shown` in `breccia/config.toml` (0 to 31, default 10).
3. The core's commands write `done::` on tick, untick and edit; a new command marks an earlier day; the window gets
   each daily's done days.
4. The window's rules for the dots and the streak, and its Dailies state.
5. The dots and the streak in the Dailies view.
6. Settings > Dailies: "Days shown".
7. End-to-end steps that check the bytes on disk.
8. The format description (version 11), the spec, the word list and the review items.

## State

Written 2026-12-02 at commit `48fbf8a` (after 1.9.3). Waiting for the owner's review.

## Undo in the Dailies view today (checked while writing)

The Dailies view has no undo. `Ctrl Z` there does nothing: `AppController.undoView()`
(`app/src/lib/app.svelte.ts`, about line 542) returns `null` for every view but a board, the journal and a page, so
`viewHistoryKey` returns early; the core keeps no undo state for dailies (`crates/core/src/session/dailies.rs`, header
comment), as plan 13 decided (W6, owner answer Q1: delete asks first, no undo; spec §7.14 "There is no undo or redo in
the Dailies view"). Inside the inline edit field the WebView's own text undo works on the typed text only. A dot click
therefore has no undo unless the owner decides otherwise (Q5).

## Owner decisions (2026-12-02)

Binding. Recorded from the owner's answers.

1. **Look.** In the Dailies view, a row of day dots beside each daily, newest on the right (like Android habit trackers
   such as Loop), plus a streak count. A filled dot is a day done, a hollow dot a day missed. Today's dot follows the
   checkbox. The status bar stays unchanged.
2. **Window.** A setting "Days shown" in Settings > Dailies, default 10, stored in `breccia/config.toml` under
   `[dailies]` (key name proposed in Q3: `days_shown`); 0 hides the dots and the streak. `config.toml` keeps its
   comments and unknown keys (anti-goal §2).
3. **Record.** A new property line `done::` under each daily lists the done days: single dates `YYYY-MM-DD` and runs of
   consecutive days `YYYY-MM-DD..YYYY-MM-DD`, comma-separated, e.g.
   `done:: 2026-11-24, 2026-11-26..2026-11-28, 2026-12-01`. `checked::` keeps its meaning (the last tick time). An
   existing `checked::` counts as one done day (the seed), so nothing starts blank. Days are reset days: they follow
   `[dailies] reset` (a tick at 01:30 with the reset at 04:00 counts for the day before). Hand-written single dates and
   ranges are read; malformed entries keep their text (Breccia never silently drops text the user wrote; the rule is
   R5, confirmed in Q6).
4. **Cleanup.** Dates and ranges entirely outside the window are dropped, except the run that holds the current streak
   (the run ending today or yesterday); once that streak breaks, the run is trimmed back to the window. Cleanup runs
   only when Breccia already writes that daily (tick, untick, dot click, edit); nothing is written when the app opens.
   Ticking adds today (joining a range), unticking removes it (splitting a range if needed).
5. **Streak.** The number of consecutive done days ending today; a daily still open today does not break the streak
   until the next reset (the streak then counts from yesterday).
6. **Backfill.** Clicking an older dot inside the window marks that day done or not done (ranges split and join).
7. **Before a daily existed.** Those days show as missed; no start date is recorded.
8. **Backlog #93** is reopened and taken by this plan (moved back from `docs/backlogged.md` to `docs/backlog.md`,
   2026-12-02).

## Rulings made while writing the plan

Binding unless the owner overrides them at review. "Cost if wrong" is what changes later.

- **R1. Today is the reset day, worked out twice by one rule.** The day of a moment is its date when its wall time is at
  or after `reset`, else the date before (`period_day` in the core, `periodDay` in the window, which is
  `lastReset(now, reset).slice(0, 10)`). The core uses it for what it writes (from its `Clock`), the window for what
  it shows. Both test files carry the same table of cases. Cost if wrong: a tick in the minute around the reset could be
  recorded for the other day.
- **R2. The seed.** Only a daily with no `done::` line reads its `checked::` day as done (that day by R1). Once
  Breccia writes a `done::` line, the `checked::` line no longer adds a day. When a write leaves no done day and no
  unread text, Breccia writes an empty `done::` line if the daily still has a `checked::` line (else the old tick
  would come back as a done day), and removes the `done::` line otherwise. Cost if wrong: a dot the user cleared comes
  back.
- **R3. Today's dot is the checkbox.** It is filled when the daily is ticked (`checked::` in the current period),
  whatever `done::` says about today. A click on it ticks or unticks the daily (the same commands as the checkbox). Only
  earlier dots use the new command. Cost if wrong: none for the file.
- **R4. The window and the streak run.** The window is today and the `days_shown - 1` days before it. The streak run
  is the run that holds today or yesterday. On a write: runs that end before the window go (except the streak run); a
  run that starts before the window and ends inside it is cut to start at the window's first day (except the streak
  run); runs after today (another computer's clock) are kept. With `days_shown = 0` the window is empty, so only the
  streak run stays (Q7 recommends exactly this). Cost if wrong: one function.
- **R5. Breccia's form of the line.** Every `done::` property line of a daily is read and merged; a write puts one
  line in the place of the first and removes the others (as `checked::` is written). Breccia writes runs sorted,
  merged (overlaps and touching days join: `2026-11-24, 2026-11-25` becomes `2026-11-24..2026-11-25`), separated by
  `, `, a single day as `YYYY-MM-DD`. Spaces around `..` and `,` are read. A piece that is not a date or a range with
  its first day not after its last (`soon`, `31.11.`, `2026-02-30`, `2026-11-28..2026-11-26`) is unread text: it is
  never dropped, counts for nothing, and is written back unchanged after the dates, in its order. Empty pieces (`,,`,
  a trailing comma) are not text and go. Cleanup never drops unread text. Cost if wrong: a parser tweak (Q6).
- **R6. What writes the line.** Tick, untick and a dot click always write it (creating it if needed). An edit of the
  daily's text tidies an existing `done::` line and adds none. Move and delete do not touch it; `dailies.list`, a
  folder open and the watcher never write. A changed "Days shown" writes nothing at once. Cost if wrong: one call.
- **R7. The setting.** `[dailies] days_shown`, a whole number 0 to 31, default 10. Out of range in a hand-edited file:
  read as 10 with one notice naming the key, the file unchanged (plan 11's rule); a wrong type (`"10"`) refuses the
  file like any wrong type. Written only when it differs from the file (a missing key counts as 10), so a folder that
  never changes it gets no line. Cost if wrong: one constant (the upper bound).
- **R8. The streak count.** A number right of the dots (`12`), muted, with the tooltip and accessible name "12 days in
  a row" ("1 day in a row"); nothing when the streak is 0; hidden with the dots when "Days shown" is 0. The streak can
  be longer than the dots shown (the streak run is kept whole). Cost if wrong: one condition.
- **R9. Dots and the keyboard.** Each dot is a button with an accessible name such as "Mon 30 Nov: done" (today:
  "Today: missed"), also its tooltip, `aria-pressed` for done, but not in the Tab order (`tabindex="-1"`): ten tab
  stops per row would bury the rows. Today's day stays reachable through the checkbox. A click on a dot neither starts
  a drag nor opens the edit field. Cost if wrong: one attribute.
- **R10. A dot click for today or later is refused by the core** (`invalidDay`, "Only a day before today can be marked
  from its dot."); the window sends today's dot as a tick or untick (R3). A day before the window is accepted and then
  tidied away (harmless). Cost if wrong: none.
- **R11. The flag `nested`** (which makes the delete question say "and the lines written under it") ignores `done::`
  lines, as it ignores `checked::`. Cost if wrong: a wrong delete question on every daily with a record.
- **R12. Format version 11.** A `done::` line in `breccia/dailies.md` was kept text until now and is read from now on
  (format.md §1's rule). Cost if wrong: one history line.
- **R13. Dot look.** Filled: the accent token; hollow: a ring in the muted-text token; today's dot a little larger
  ring so it can be found. Tokens only, no colour literals (the test in `tokens.css` rules). The dots also show on ticked
  rows in the open "Done (N)" section. Cost if wrong: CSS.
- **R14. Two computers ticking between syncs** can make a Git conflict on the `done::` line like on any line; Breccia's
  conflict handling (spec §7.9) applies. No merge rule of its own. Cost if wrong: a later plan.

## Questions for the owner

Asked one at a time on 2026-12-02; the owner chose the recommendation for each.

- **Q1. The spelling `done::`.** On tasks in pages, `done::` already means the moment a task was finished
  (`done:: [[2026-10-29]] 14:05:09`); in `breccia/dailies.md` it would mean a list of days. The file is not indexed and
  dailies are not tasks, so nothing in Breccia mixes them up; a person reading both may. Options: (a) `done::` as
  decided; (b) `days::`; (c) `done-days::`. *Recommendation: (a)*, short and plain, and the docs say the meaning
  differs in `dailies.md`.
  **Owner answer (2026-12-02): (a)**, `done::`.
- **Q2. Day letters above the dots.** Options: (a) none; each dot has its date as a tooltip ("Mon 30 Nov: done");
  (b) one header line above the list with a letter per dot (M T W T F S S), aligned with the dots; (c) letters under
  each row. *Recommendation: (a)* for the first version: one-letter days repeat (T, S), and a header must stay aligned
  across the open rows and the "Done" section. (b) can come later.
  **Owner answer (2026-12-02): (a)**, none; each dot shows its date on hover.
- **Q3. The config key and its range.** Options: (a) `days_shown = 10`; (b) `days = 10`; (c) `history_days = 10`.
  *Recommendation: (a)*, it matches the label "Days shown", and `days` alone could be mistaken for the weekday idea of
  closed backlog #92 (`days:: mon-fri`). Range 0 to 31 (R7) unless the owner wants more.
  **Owner answer (2026-12-02): (a)**, `days_shown`, range 0 to 31.
- **Q4. A narrow window.** Options: (a) the oldest dots are cut off at the left as the row gets narrower; the newest
  dots and the streak always show (CSS only); (b) the dots wrap onto a second line under the text; (c) below a width
  the dots hide and only the streak shows. *Recommendation: (a)*, like Loop, and today's dot never goes.
  **Owner answer (2026-12-02): (a)**, the oldest dots drop off at the left; the newest dots and the streak always show.
- **Q5. Undo for dot clicks.** Options: (a) none, as for the rest of Dailies (clicking the dot again puts it back);
  (b) `Ctrl Z` in the Dailies view steps back dot clicks and ticks (needs an undo stack for the dailies file in the
  core and a Dailies entry in the window's history keys). *Recommendation: (a)*: a click is its own undo, and plan 13
  chose no undo for Dailies.
  **Owner answer (2026-12-02): (a)**, no undo; clicking the dot again puts it back.
- **Q6. A malformed `done::` entry** (`soon`, `31.11.`, a range written backwards). Options: (a) kept as written at
  the end of the line, read as nothing, never dropped (R5); (b) kept in its place (harder: Breccia rewrites the dates
  around it); (c) Breccia stops writing that line while it holds one, and says so. *Recommendation: (a)*.
  **Owner answer (2026-12-02): (a)**, kept as written at the end of the line, read as nothing, never dropped.
- **Q7. "Days shown" 0 and the record.** Options: (a) the rule as written: with no window, a write keeps only the
  current streak's run (R4); (b) with 0 Breccia stops recording: ticks write only `checked::`, and an existing
  `done::` line is left as it is; (c) record every day and drop nothing. *Recommendation: (a)*: no special case, the
  line stays short, and turning the dots back on shows the current streak.
  **Owner answer (2026-12-02): (a)**, the rule as written: only the current streak's run stays.

## Global Constraints

- Spec anti-goal §2: never silently drop, reorder or reformat text the user wrote. Dailies Breccia does not change keep
  their bytes; a daily Breccia changes is written in Breccia's form (plan 13 P22); unread `done::` text is never
  dropped (R5). Dropping done days outside the window is the owner's decision 4 and is documented in `docs/format.md`
  §15, so it is not silent. `breccia/config.toml` keeps comments and unknown keys.
- Values: the line is `done:: <runs>`; a run is `YYYY-MM-DD` or `YYYY-MM-DD..YYYY-MM-DD`; separator `, `. Default
  `days_shown = 10`, range 0 to 31. Reset days by R1. Error code `invalidDay`, message
  "Only a day before today can be marked from its dot."
- Command names keep dots (`dailies.setDay`); payload fields camelCase; every new command gets its `CommandKind`
  (Edit), an entry in `app/src/lib/commands.ts`'s table and its type from `just types` (`app/src/lib/generated.ts`;
  `cargo test` fails while the file is out of date).
- Every test must be able to fail: capture the RED run before implementing. A pin of behaviour that already holds is
  shown to fail by a temporary mutation, noted in the task report.
- Logic with tests lives in `app/src/lib/` (Vitest); components and `App.svelte` have none.
- No colour literals or `color-mix` outside `app/src/styles/tokens.css`.
- e2e: assert the bytes on disk where a file changes; wait for states, never sleep. Baseline 290 PASS lines, last step
  168; new steps from 169. The counted number goes into `docs/STATUS.md`.
- Commits: conventional subjects on `main`, push after each commit (CLAUDE.md). `feat`/`fix` subjects are changelog
  lines in plain user words, at most about 90 characters, no trailing period; core plumbing is `chore`, tests `test`,
  docs `docs`. No attribution lines.
- `docs/review.md` items start at 165, under `## Dailies streaks (plan 20)`. New backlog numbers start at 106.
- Vocabulary: "daily", "Dailies", "tick"; new: "day dots", "done days", "streak". Never "habit" or "routine" in the
  app's texts (Loop is named only in this plan).

## Review Focus

- **A hand-written `done::` line** with a malformed piece, a backwards range, overlapping and touching runs, spaces
  around `..`, a trailing comma and two `done::` lines: read as R5, merged, unread text written back after the dates,
  nothing else lost. Pinned in Task 1 (`done_parses_hand_written_lines`, `unread_text_survives_every_write`).
- **The reset at 04:00 and a tick at 01:30:** the core records the day before, and the window draws the same day as
  today; the two sides never disagree. Pinned in Task 1 (`period_day_follows_the_reset`) and Task 4 (the same table in
  `dailies.test.ts`).
- **The seed coming back:** a daily with only `checked::` from three days ago, its dot clicked off: the dot stays off
  after the list is read again. Pinned in Task 1 (`clearing_the_seed_leaves_an_empty_line`) and Task 3
  (`set_day_off_the_seed_stays_off`).
- **A streak longer than the window, then broken; "Days shown" lowered:** the streak run is kept whole while it lasts,
  cut back to the window once broken, and older days go only at the next write of that daily. Pinned in Task 1
  (`tidy_keeps_the_streak_run`, `tidy_cuts_a_broken_run`) and Task 3 (`list_never_writes`).
- **Day arithmetic across summer time** (29 Mar and 25 Oct 2026 in Europe/Berlin): the dots and the streak count each
  calendar day once. Pinned in Task 4 (`dailiesDst.test.ts`: `addDays` and `dayDots` across both changes).

---

### Task 1: The `done::` line in the core (model: sonnet)

**Files:**
- Modify: `crates/core/src/dailies.rs`, `crates/core/src/error.rs` (one `EditError` variant),
  `crates/core/src/session/view.rs` and `crates/core/src/session/error.rs` (its mapping, plan 13 P1)
- Test: `crates/core/tests/it/dailies.rs`

**Interfaces:**
- Produces in `dailies.rs`:
  - `pub const DONE_KEY: &str = "done";`
  - `pub fn period_day(at: NaiveDateTime, reset: NaiveTime) -> NaiveDate` (R1).
  - `#[derive(Clone, Copy, Debug)] pub struct DayRule { pub reset: NaiveTime, pub days: u32 }`.
  - `#[derive(Clone, Debug, Default, PartialEq, Eq)] pub struct DoneDays { pub runs: Vec<(NaiveDate, NaiveDate)>,
    pub unread: Vec<String> }` with `runs` always sorted, merged, `from <= to`;
    `impl DoneDays { pub fn parse(value: &str) -> DoneDays; pub fn render(&self) -> String; pub fn has(&self, day:
    NaiveDate) -> bool; pub fn set(&mut self, day: NaiveDate, done: bool); pub fn tidy(&mut self, today: NaiveDate,
    days: u32); pub fn is_empty(&self) -> bool }` (`is_empty`: no runs and no unread).
  - `pub fn done_days(text: &str, reset: NaiveTime) -> DoneDays` — every `done::` property line merged; with none, the
    seed (R2) from `checked_at`.
  - `impl Document` changes: `check_daily(&mut self, id, now: NaiveDateTime, rule: DayRule)`,
    `uncheck_daily(&mut self, id, now: NaiveDateTime, rule: DayRule)`, `edit_daily(&mut self, id, text: &str, now:
    NaiveDateTime, rule: DayRule)`, new `set_daily_day(&mut self, id, day: NaiveDate, done: bool, now: NaiveDateTime,
    rule: DayRule) -> Result<(), EditError>` (refuses `day >= period_day(now, rule.reset)` with
    `EditError::DayNotPast`). `add_daily` keeps calling `edit_daily` (pass any rule; a new daily has no `done::`).
  - One private `fn with_done(text: &str, done: &DoneDays) -> String` applying R2's empty-line rule; an empty value is
    written `done::` with no trailing space (`inline::with_property` writes `done:: `, so trim that one line).
- `EditError::DayNotPast` maps to error code `invalidDay` with R10's message.

- [ ] **Step 1: RED tests** in `it/dailies.rs` (today 2026-12-02 unless said; `d(…)` builds a `NaiveDate`):
  - `period_day_follows_the_reset`: (2026-12-02 01:30, 04:00) → 2026-12-01; (2026-12-02 04:00, 04:00) → 2026-12-02;
    (2026-12-02 03:59, 04:00) → 2026-12-01; (2026-12-02 00:00, 00:00) → 2026-12-02; (2026-12-02 23:59, 00:00) →
    2026-12-02. The same five rows go into Task 4's test.
  - `done_parses_hand_written_lines`: `2026-11-24, 2026-11-26..2026-11-28, 2026-12-01` → three runs, `render` gives the
    same text; `2026-11-26 .. 2026-11-28` → one run; `2026-11-24, 2026-11-25` → render `2026-11-24..2026-11-25`;
    `2026-11-26, 2026-11-26..2026-11-27` → `2026-11-26..2026-11-27`; `2026-11-28..2026-11-26` → `unread ==
    ["2026-11-28..2026-11-26"]`; `soon, 2026-11-24, 31.11., 2026-02-30` → runs `[11-24]`, render
    `2026-11-24, soon, 31.11., 2026-02-30`; `2026-11-24,, ` → render `2026-11-24`; `""` → empty.
  - `done_days_merges_every_line_and_seeds`: `- a\n  done:: 2026-11-24\n  done:: 2026-11-25` → one run 11-24..11-25;
    `- a\n  checked:: 2026-11-30 07:00` (reset 00:00) → `[11-30]`; the same at 01:30 with reset 04:00 → `[11-29]`;
    `- a\n  checked:: 2026-11-30 07:00\n  done::` → empty (no seed once a line exists); a `done::` after a plain text
    line is not read.
  - `set_splits_and_joins`: on `2026-11-24..2026-11-29`, `set(11-27, false)` → `2026-11-24..2026-11-26,
    2026-11-28..2026-11-29`; `set(11-27, true)` joins again; `set` on an unread-only value keeps the unread text.
  - `tidy_keeps_the_streak_run`: days 10, `2026-10-01..2026-12-01` → unchanged; `2026-11-01..2026-11-10,
    2026-11-20..2026-11-25, 2026-11-30..2026-12-01` → `2026-11-23..2026-11-25, 2026-11-30..2026-12-01`; a run holding
    today (`2026-10-01..2026-12-02`) → unchanged; `2026-12-05` kept (future).
  - `tidy_cuts_a_broken_run`: days 10, `2026-10-01..2026-11-29` → `2026-11-23..2026-11-29`; days 0,
    `2026-11-20..2026-11-25, 2026-11-30..2026-12-01` → `2026-11-30..2026-12-01`; days 0, `2026-11-20..2026-11-25` →
    empty; unread text is kept in every case.
  - `check_writes_today_into_done`: `- a\n  checked:: 2026-11-30 07:00\n` check at 2026-12-02 08:15, rule (00:00, 10)
    → `- a\n  checked:: 2026-12-02 08:15\n  done:: 2026-11-30, 2026-12-02\n`; checking a daily with
    `done:: 2026-11-30..2026-12-01` → `done:: 2026-11-30..2026-12-02`; at 01:30 with reset 04:00 the day is 12-01.
  - `uncheck_removes_today`: `- a\n  checked:: 2026-12-02 08:15\n  done:: 2026-11-30..2026-12-02` → `- a\n  done::
    2026-11-30..2026-12-01`; `- a\n  checked:: 2026-12-02 08:15` (seed only) → `- a` (no `checked::`, so no empty
    line).
  - `clearing_the_seed_leaves_an_empty_line`: `- a\n  checked:: 2026-11-29 07:00` `set_daily_day(11-29, false)` →
    `- a\n  checked:: 2026-11-29 07:00\n  done::`; `done_days` of that text is empty.
  - `set_daily_day_refuses_today_and_later`: today and 2026-12-03 → `DayNotPast`, document unchanged.
  - `edit_tidies_only_an_existing_line`: edit of `- a\n  done:: 2026-11-01, 2026-12-01` → `- b\n  done:: 2026-12-01`;
    edit of `- a\n  checked:: 2026-11-30 07:00` → `- b\n  checked:: 2026-11-30 07:00` (no line added).
  - `unread_text_survives_every_write`: a daily with `done:: soon, 2026-11-01` through check, uncheck, set and edit:
    `soon` is in the line after each.
  - The existing tests of `check_daily`, `uncheck_daily` and `edit_daily` get the new arguments; their expected bytes
    change only where a `done::` line is now written (say which in the report).
  Run `cargo test -p breccia-core dailies::` → FAIL (items missing).
- [ ] **Step 2: Implement.** `DoneDays::parse` splits on `,`, trims, reads `YYYY-MM-DD` with the existing
  `plain_day`, or two such days around `..`; `render` joins runs then unread. `tidy` follows R4. Date arithmetic uses
  `NaiveDate` (`pred_opt`, `succ_opt`, `checked_sub_days`).
- [ ] **Step 3:** `cargo test -p breccia-core`, `just lint` → green. Commit
  `chore(core): record the days a daily was done in a done line under it`.

### Task 2: The setting `[dailies] days_shown` (model: sonnet)

**Files:**
- Modify: `crates/core/src/config/model.rs`, `crates/core/src/config/range.rs`, `crates/core/src/config/file.rs`,
  `crates/core/src/session/command.rs`, `crates/core/src/session/settings.rs`, `crates/core/src/session/mod.rs`
  (dispatch), `crates/core/src/session/view.rs` (`ConfigView`), `app/src/lib/generated.ts` (`just types`),
  `app/src/lib/config.svelte.ts` (send the new field), `app/src/lib/settingsForm.ts` (`REPLACED`) and the fixtures that
  build a `ConfigView` (`configChange.test.ts`, `autoArchive.test.ts`, `config.svelte.test.ts`, `appEnv.testing.ts`
  as `svelte-check` reports)
- Test: `crates/core/tests/it/config.rs`, `crates/core/tests/it/session.rs`, `app/src/lib/config.svelte.test.ts`

**Interfaces:**
- Produces: `DailiesSettings { pub reset: String, pub days_shown: u32 }` (default `"00:00"`, `10`);
  `pub const DAYS_SHOWN: RangeInclusive<u32> = 0..=31` on `DailiesSettings`; `check()` also refuses `days_shown` out
  of range ("days shown must be from 0 to 31"); `pub fn reset_time(&self) -> NaiveTime` (parses `reset`, 00:00 if it
  cannot); `pub fn day_rule(&self) -> DayRule` (Task 1's type).
- `range.rs`: `bounded()` gets a fourth row `bounded_key!("dailies", "days_shown", DailiesSettings::DAYS_SHOWN, 10)`;
  its notice reads `breccia/config.toml: [dailies] days_shown = 40 is outside 0 to 31, so Breccia uses 10 instead.
  Change it in Settings or in the file.`
- `Config::write_dailies` writes both entries (`reset`, then `days_shown`) through `write_section`.
- Command: `config.setDailies { reset: String, daysShown: u32, version: u64 }`. `ConfigView.dailiesDaysShown: u32`
  right after `dailiesReset`. Window: `ConfigStore.dailiesDaysShown` ($state, default 10),
  `dailiesDaysShownInvalid` (from `replaced`), and `setDailies(patch: { reset?: string; daysShown?: number })`
  replacing `setDailiesReset` (it sends the shown values with the patch over them, as `setBoardSettings` does);
  `SettingsView.svelte`'s `ondailiesreset` calls `setDailies({ reset })`.

- [ ] **Step 1: RED tests** in `it/config.rs`: `days_shown_defaults_to_ten` (no section; `[dailies]` without it);
  `days_shown_is_read` (`0`, `31`); `an_out_of_range_days_shown_is_read_as_ten_with_a_notice` (`32`, `-1`, `40`: one
  `Replaced` each, the text above, file unchanged); `a_days_shown_of_another_type_refuses_the_file` (`"10"`);
  `write_dailies_keeps_comments_and_unknown_keys` (a `# how many` comment above `days_shown = 5` and `other = 1` →
  only the value changes); `write_dailies_appends_only_a_change` (a file with `[dailies]\nreset = "00:00"\n`: writing
  10 leaves the bytes, 5 makes it `[dailies]\nreset = "00:00"\ndays_shown = 5\n`). In `it/session.rs`:
  `config_set_dailies_days` answers `dailiesDaysShown: 5`, refuses 32 with `invalidSetting`, refuses a stale `version`
  with `configChanged`. In `config.svelte.test.ts`: `setDailies({ daysShown: 5 })` sends the shown `reset` with
  `daysShown: 5`. Run → FAIL.
- [ ] **Step 2:** Implement; `just types`.
- [ ] **Step 3:** `cargo test --workspace`, `just test`, `just lint` → green. Commit
  `chore(core): a shared setting for how many days the dailies show`.

### Task 3: The commands write the record; mark an earlier day (model: sonnet)

**Files:**
- Modify: `crates/core/src/session/dailies.rs`, `crates/core/src/session/mod.rs` (dispatch),
  `crates/core/src/session/command.rs` (new command and its kind), `crates/core/src/session/error.rs` (if Task 1 left
  the code there), `app/src/lib/generated.ts` (`just types`), `app/src/lib/commands.ts` (table entry),
  `app/src/lib/emptyOutput.testing.ts` and fixtures building a `DailyView` (as `svelte-check` reports)
- Test: `crates/core/tests/it/dailies_session.rs`, the `command_kinds` unit test in `command.rs`,
  `app/src/lib/contract.test.ts` (runs as is)

**Interfaces:**
- Consumes: Task 1 (`DayRule`, `done_days`, the `Document` ops), Task 2 (`DailiesSettings::day_rule`,
  `reset_time`).
- Produces: `#[derive(Clone, Debug, Serialize, PartialEq)] pub struct DoneRun { pub from: String, pub to: String }`
  (ts-rs); `DailyView.done: Vec<DoneRun>` after `checked` (the runs of `done_days`, seed included, unread text left
  out); `DailyView::list(doc: &Document, reset: NaiveTime)`. `has_hidden_lines` skips `done::` lines too (R11).
- Produces: command `dailies.setDay { id: BlockId, shown: String, day: String, done: bool }` (Edit), refused with
  `invalidDay` when `day` is not `YYYY-MM-DD` or not before today; dispatched through `dailies_change` with
  `set_daily_day`. `dailies.check`, `.uncheck` and `.edit` pass `now` and the folder's `day_rule()`. Table entry
  `'dailies.setDay': { editor: 'other', holdsEvents: true }`.

- [ ] **Step 1: RED tests** in `it/dailies_session.rs` (test `Clock`, `support::DAY`; write `breccia/dailies.md`
  first where needed, dates relative to the clock's day):
  - `check_and_uncheck_write_the_done_line`: bytes after each; the answer's `done` runs.
  - `the_reset_decides_the_day`: config `[dailies] reset = "04:00"`, a clock at 01:30 → the `done::` day is the day
    before.
  - `set_day_marks_and_clears_an_earlier_day`: bytes after marking two days ago, and after clearing it again.
  - `set_day_off_the_seed_stays_off`: `checked::` three days ago, no `done::`; `setDay` that day `false` → a
    following `dailies.list` has no done run.
  - `set_day_refuses_today_and_bad_days`: today, tomorrow and `"30.11."` → `invalidDay`; the file's bytes unchanged.
  - `set_day_checks_the_shown_text`: the daily renamed outside → `unknownDaily` (plan 13 P7 holds for the new command).
  - `days_shown_rules_the_cleanup`: `days_shown = 3` in the config; a tick drops a run five days back.
  - `list_never_writes`: a file with an old `done::` run outside the window and a seed-only daily: `dailies.list`,
    a reopen and `files.changed` leave the bytes unchanged.
  - `move_and_delete_keep_the_done_line`: a move keeps the `done::` line's bytes, old runs included.
  - `the_done_line_is_not_nested`: a daily with `checked::` and `done::` only → `nested: false`; with a `note::`
    too → `true`.
  - `command_kinds`: `dailies.setDay` is an Edit.
  Run → FAIL.
- [ ] **Step 2:** Implement; `just types`.
- [ ] **Step 3:** `cargo test --workspace`, `just test` (the contract test sees the new name), `just lint` → green.
  Commit `chore(core): keep each daily's done days and mark an earlier day done`.

### Task 4: The window's dots and streak rules, and the Dailies state (model: sonnet)

**Files:**
- Modify: `app/src/lib/dailies.ts`, `app/src/lib/dailies.svelte.ts`, `app/src/lib/settingsForm.ts`,
  `app/src/lib/app.svelte.ts` (hand `dailiesDaysShown` to the state where `setReset` is called, about line 1359)
- Test: `app/src/lib/dailies.test.ts`, `app/src/lib/dailiesDst.test.ts`, `app/src/lib/dailiesState.test.ts`,
  `app/src/lib/settingsForm.test.ts`

**Interfaces:**
- Consumes: `DailyView.done: DoneRun[]` (Task 3), `ConfigView.dailiesDaysShown` (Task 2).
- Produces in `dailies.ts`:
  - `export const DEFAULT_DAYS_SHOWN = 10`, `export const DAYS_SHOWN_KEY = '[dailies] days_shown'`.
  - `export function periodDay(now: Date, reset: string): string` (R1).
  - `export function addDays(day: string, n: number): string` — `YYYY-MM-DD` arithmetic in UTC, so summer time never
    skips or repeats a day.
  - `export interface DayDot { day: string; done: boolean; today: boolean }`.
  - `export function dayDots(d: DailyView, now: Date, reset: string, days: number): DayDot[]` — oldest first, length
    `days`; earlier days from `d.done`, today from `isChecked(d.checked, now, reset)` (R3).
  - `export function streak(d: DailyView, now: Date, reset: string): number` (decision 5: from today if ticked, else
    from yesterday; uses all runs, not only the shown days).
  - `export function dotLabel(dot: DayDot): string` — `"Mon 30 Nov: done"`, `"Tue 1 Dec: missed"`, today
    `"Today: done"`; English weekday and month, computed in UTC from the day string.
  - `export function streakLabel(n: number): string` — `"1 day in a row"`, `"12 days in a row"`.
- In `settingsForm.ts`: `export function daysShownProblem(v: string): string | null` →
  `"Enter a whole number from 0 to 31."` (`REPLACED` got the key in Task 2).
- In `Dailies`: `daysShown = $state(DEFAULT_DAYS_SHOWN)`, `setDaysShown(n: number): void`,
  `toggleDay(d: DailyView, dot: DayDot): Promise<void>` — today → `check`/`uncheck` by the checkbox state; else
  `dailies.setDay { id, shown: d.text, day, done: !dot.done }` through `send` (a refusal is one notice and a quiet
  reload, as today).

- [ ] **Step 1: RED tests** in `dailies.test.ts` (dates built with `new Date(y, m, d, h, min)`):
  - `periodDay` with Task 1's five rows (same values).
  - `addDays('2026-12-01', 1)` = `'2026-12-02'`, `('2026-03-01', -1)` = `'2026-02-28'`, `('2026-12-31', 1)` =
    `'2027-01-01'`.
  - `dayDots`: days 10 on 2 Dec with `done` 11-24, 11-26..11-28, 12-01 and not ticked → ten dots 11-23 … 12-02, done
    on 24, 26, 27, 28 Nov and 1 Dec, today hollow; ticked → today filled; `done` holding today but not ticked → today
    hollow (R3); days 0 → `[]`; at 01:30 with reset 04:00 the last dot is 1 Dec.
  - `streak`: 11-26..12-01, not ticked → 6; ticked → 7; 11-26..11-30, not ticked → 0; nothing but ticked → 1; a run
    of 40 days ending yesterday with days 10 → 40.
  - `dotLabel` and `streakLabel` for the forms above.
  - In `dailiesDst.test.ts` (TZ Europe/Berlin, as it sets today): `addDays('2026-03-29', -1)` = `'2026-03-28'`,
    `addDays('2026-10-25', 1)` = `'2026-10-26'`; `dayDots` on 30 Mar 2026 09:00 with days 3 → 28, 29, 30 Mar.
  - In `dailiesState.test.ts`: `toggleDay` on today's dot sends `dailies.check` (open) or `dailies.uncheck` (ticked);
    on 30 Nov sends `{ type: 'dailies.setDay', id, shown, day: '2026-11-30', done: true }`; a refusal is one notice
    and one `dailies.list`.
  - In `settingsForm.test.ts`: `daysShownProblem` for `'0'`, `'31'` (ok), `'32'`, `'-1'`, `'1.5'`, `''`.
  Run `npx vitest run src/lib/dailies src/lib/settingsForm` → FAIL.
- [ ] **Step 2:** Implement. Run → PASS; `just test`, `just lint`. Commit
  `chore(app): the rules for the dailies' day dots and streaks`.

### Task 5: Day dots and the streak in the Dailies view (model: opus; UI integration; review: opus)

**Files:**
- Modify: `app/src/components/DailiesView.svelte`, `app/src/styles/app.css` (or the view's own style block),
  `app/src/styles/tokens.css` only if a token is missing

**Interfaces:**
- Consumes: Task 4 (`dayDots`, `streak`, `dotLabel`, `streakLabel`, `Dailies.daysShown`, `Dailies.toggleDay`).
- Produces `data-testid`s: `daily-dots` (one per row), `daily-dot` (with `data-day`, `data-done`, `data-today`),
  `daily-streak`.

- [ ] **Step 1:** The row: after the text, a dots strip and the streak (R8, R9, R13). Oldest dot on the left, today
  on the right. A click on a dot calls `toggleDay`; it must not start the row's drag, open the edit field or toggle
  the checkbox (stop the event where the row would take it). Nothing shows when `daysShown` is 0. The narrow window
  follows the owner's answer to Q4 (recommended: the strip is right-aligned and clips its oldest dots on the left when
  the row is short; the text keeps at least about 8em). The dots update at the reset with the rest of the view
  (`dailies.now`).
- [ ] **Step 2:** `just test`, `just lint`, `just e2e` (290 PASS, nothing broken), then a look in `just dev` (light and
  dark theme, the "Done" section open, a narrow window, zoom 125 %). Commits:
  `feat(app): Dailies: a row of day dots and a streak count beside each daily` (the strip and the streak), then
  `feat(app): Dailies: click an earlier day's dot to mark it done or not done` (the click), if they can be split
  cleanly; else the first subject alone.

### Task 6: Settings > Dailies: "Days shown" (model: opus; UI integration; review: opus)

**Files:**
- Modify: `app/src/components/settings/DailiesSection.svelte`, `app/src/components/SettingsView.svelte`

**Interfaces:**
- Consumes: Task 2 (`ConfigStore.dailiesDaysShown`, `dailiesDaysShownInvalid`, `setDailies`), Task 4
  (`daysShownProblem`), `numberCommit`, `keepDraft`/`settledDraft` in `settingsForm.ts`.
- Produces `data-testid="dailies-days"`.

- [ ] **Step 1:** Below the reset field: "Days shown [10]", a number field like the Git minutes (saved on Enter or
  blur, `daysShownProblem` under it, a refused save shows the file's value again; typing the default over a refused
  file value writes it, as plan 14 made the number fields do). Hint: "0 hides the dots. Days before these are dropped
  from breccia/dailies.md the next time Breccia writes that daily (your current streak is kept)."
- [ ] **Step 2:** `just test`, `just lint`, `just e2e`. Commit
  `feat(app): Settings: choose how many days the dailies' dots show`.

### Task 7: End-to-end steps (model: sonnet)

**Files:** Modify `app/e2e/smoke.mjs` (new steps 169 to 173 after the Dailies steps 138 to 143; they run with the reset
at `"00:00"`, as step 143 leaves it).

- [ ] **Step 1:** Write the steps. Each computes its dates once from the local clock (`day(-3)` = three days before
  today as `YYYY-MM-DD`) and must fail against a mutated build (note the mutation in the report):
  - 169: from outside write `- Check emails\n  done:: <day(-3)>..<day(-1)>\n` → the row has 10 `daily-dot`s, the
    three before today `data-done`, today not, `daily-streak` reads `3`. Tick → the file is
    `- Check emails\n  done:: <day(-3)>..<day(0)>\n  checked:: @STAMP@\n` (check the order Task 1 writes and use it),
    streak `4`. Untick → `- Check emails\n  done:: <day(-3)>..<day(-1)>\n`.
  - 170: click the dot of `day(-2)` → `done:: <day(-3)>, <day(-1)>`, streak `1`; click it again → the bytes of 169's
    end.
  - 171: from outside write a daily with `note:: keep` and `done:: <day(-40)>, soon, <day(-20)>..<day(-15)>,
    <day(-6)>` → tick → the file keeps `note:: keep` and the line is `done:: <day(-6)>, <day(0)>, soon`.
  - 172: from outside write `- Water\n  checked:: <day(-1)> 08:00\n` → yesterday's dot is filled, streak `1`, and the
    file's bytes stay the same after the view has drawn (no write on read: wait for the save state, then compare).
    Tick → `- Water\n  checked:: @STAMP@\n  done:: <day(-1)>..<day(0)>\n`.
  - 173: Settings > Dailies: type `5` in `dailies-days`, Enter → `breccia/config.toml` ends with
    `[dailies]\nreset = "00:00"\ndays_shown = 5\n`, earlier bytes unchanged; the rows show 5 dots; `0` → no
    `daily-dots` and no `daily-streak`; back to `10` → the value line reads `days_shown = 10`.
- [ ] **Step 2:** `just e2e` → 290 + the new PASS lines (count them; the number goes to STATUS). Commit
  `test(app): end-to-end steps for the dailies' day dots and streaks`.

### Task 8: Format, spec, vocabulary and review items (model: sonnet)

**Files:** `docs/format.md`, `crates/core/tests/it/format_doc.rs`, `docs/compatibility.md`, `docs/spec.md`,
`docs/vocabulary.md`, `docs/review.md`

- [ ] **Step 1: RED:** `describe_dailies` in `format_doc.rs` adds, under a daily, `  done <render>` when `done_days`
  (reset 00:00) has runs or unread text. Add to `docs/format.md` §15 a `markdown dailies` example with a `done::`
  line, a seed-only daily, a malformed piece and an empty `done::`, and its `text dailies-reads` fence. Run
  `cargo test -p breccia-core format_doc::` → FAIL (before the `describe_dailies` change: the reads differ).
- [ ] **Step 2:** `docs/format.md`: title and §1 version 11; §15 the `done::` rules (decisions 3, 4, 7 and R1 to R6 in
  plain words; the note that `done::` here is a list of days, not a task's finish time; Q1's answer); §11 table row
  `[dailies] days_shown | integer, 0 to 31 | 10 | …` and the range sentence; §8 one line that `done::` in
  `breccia/dailies.md` is §15's; §14 version 11 (R12). `docs/compatibility.md`: "format version 11". Run → PASS.
- [ ] **Step 3:** `docs/spec.md` §7.14: a bullet "Day dots and streak" (decisions 1, 5, 6, 7; R3, R8, R9; Q2 and Q4
  answers), the record and its cleanup (decisions 3, 4), the undo sentence covering dot clicks (Q5); §7.12 Settings >
  Dailies lists "Days shown".
- [ ] **Step 4:** `docs/vocabulary.md`: rows **streak** (the number of days in a row a daily was done, ending today
  or, while today is open, yesterday) and **done days** (the days a daily was done, recorded in its `done::` line);
  the **Dailies** row mentions the day dots; the **property** row notes that `done::` in `breccia/dailies.md` lists
  done days.
- [ ] **Step 5:** `docs/review.md` `## Dailies streaks (plan 20)` from 165: the dots and the streak (165); clicking an
  earlier dot (166); "Days shown", 0 hiding the dots (167); the `done::` line in the file, its cleanup and the kept
  streak run (168); the seed from an old tick (169); a narrow window (170); one question item per answer the owner gave
  differently from the recommendation, if any.
- [ ] **Step 6:** `cargo test -p breccia-core`, `just lint`. Commit
  `docs: dailies' done days and streaks in the format (version 11), the spec, the word list and the review list`.

## Finishing (controller)

`just test`, `just lint`, `just e2e`; move backlog #93 to `docs/backlogged.md` as done ("(done 2026-12-xx, plan 20)");
write `docs/plans/2026-12-02-20-dailies-streaks-followups.md`; update `docs/STATUS.md` (plan 20 row, "Next", test
baseline, e2e count, format version 11, the owner decisions in force); delete the workspace's scratch files except
`progress.md` and `plan-path`; report to the owner (what was built, verification, rulings with their cost if wrong,
open items).

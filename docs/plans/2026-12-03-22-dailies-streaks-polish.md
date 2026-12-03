# Plan 22: Dailies streaks polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the follow-ups of plan 21 (`docs/plans/2026-12-03-21-dailies-streaks-follow-ups-followups.md`, items 1
to 7 and 9): the keyboard never lands on a dot clipped out of sight, a pending refocus cannot outlive its keypress, the
narrow-row width is built from the row's parts and a four-digit streak fits, the seed's today dot is pinned by a test,
and a stale core test is split.

**Architecture:** The key rules stay pure functions in `app/src/lib/dailies.ts` (`dotKey`, a new `firstShown`,
`dotRefocus`), bound in `app/src/components/DailiesView.svelte`. The narrow-row rule stays one container query in
`app/src/styles/app.css`; its parts become custom properties on `.daily`, and a Vitest test recomputes the query's width
from them. No core code changes (see Q1 for the seed).

**Tech Stack:** Svelte 5 + TypeScript, Vitest; Rust 1.90 (`crates/core` tests only); Playwright e2e over WebView2
(`app/e2e/smoke.mjs`).

**Spec:** this plan's "Owner decisions" (binding), `docs/spec.md` §7.14, `docs/format.md` §15, plans 20 and 21 (their
owner decisions and rulings hold unless changed here) and plan 21's follow-ups doc.

## Summary for the owner (plain words)

What changes for you:

- In a row too short for all its dots, the keyboard stops at the oldest dot you can see, as the mouse does. `Tab` never
  lands on a dot that is cut off, and `Space` or `Enter` never marks a day you cannot see.
- After a dot click that Breccia refused (or that had nothing to do), the focus no longer jumps back to that dot later.
  If a daily is deleted outside Breccia while you tick it, the focus no longer goes to the "Done (N)" header.
- The streak number has room for four digits, so a streak of years no longer sticks out of a narrow row. The width at
  which a row hides its dots now follows the row's parts by itself.
- No behaviour change, docs only: `Tab` lands on yesterday's dot, or on today's when only one dot shows, and later on
  the place you last used in that row.
- Behind the scenes: a test pins that a hand-typed future `checked::` date shows today's dot at once; a stale test name
  is fixed; the e2e step for narrow rows also catches a hiding width set too large.

The tasks:

1. The keyboard stops at the first dot that shows (follow-ups 1, 3 docs, 9).
2. A pending refocus ends when the click settles (follow-up 2).
3. The streak slot fits four digits; the narrow-row width comes from the row's parts; e2e step 175 checks both sides
   of the width (follow-ups 4, 7).
4. Tests and docs: the seed's today dot at once; split the stale cleanup test (follow-ups 5, 6).

## State

Written 2026-12-03 at commit `5d8a0c6` (plan 21 done, not released; the latest tag is `v1.9.3`). Waiting for the
owner's review.

## Follow-ups checked against the code

- **Item 5 does not happen as written.** The follow-up says a future plain `checked::` date read between midnight and
  the reset shows no dot for today. Checked at `5d8a0c6` with a throwaway Vitest probe (now 2026-12-02 01:00, reset
  04:00, `checked: '2026-12-02 00:00'`, `done: [{ from: '2026-12-02', to: '2026-12-02' }]`): `dayDots` gives today
  (2026-12-01) `done: true` and `streak` is 1. Today's dot follows the tick (`isChecked`, and a tick from the future
  counts), not the runs, and a run on or after today is never drawn. A clamp on the read side would change nothing on
  screen. See Q1 and ruling P4.
- **Not in this plan:** 8 (unrelated e2e flakes of steps 122 and 115): watched in the finishing `just e2e`, no task.
  10 (the changelog sentence for the `done::` line) stays open for the owner's next `just release` pause.

## Owner decisions (2026-12-03)

Binding. Recorded from the owner's answers.

1. **Keyboard focus on a clipped dot (follow-up 1): "Stop at visible".** `←` and `Home` stop at the oldest dot whose
   box is fully inside the strip; clipped days are not reachable by keyboard, the same as by mouse. `Space` or `Enter`
   can never mark a hidden day. When the remembered `Tab` stop is clipped, `Tab` lands on the nearest dot that shows
   (ruling P1).
2. **Where `Tab` lands (follow-ups 3 and 9): "Keep position, fix docs".** No behaviour change. Spec §7.14 and review
   item 173 say "yesterday's dot, or today's when only one dot shows" and that the row remembers the position last
   used (after a reset or a change of "Days shown" that position may hold another day).
3. **Narrow threshold and a four-digit streak (follow-up 4): fix.** The streak slot fits four digits, and the
   threshold is derived from shared CSS custom properties of the row's parts (gaps, checkbox, 6em text, dot, streak
   slot) instead of hard numbers, so it cannot drift. How, given that a container query cannot use `var()`: ruling P2.
4. **A future `checked::` seed on read (follow-up 5): fix** — the window clamps the seed to today when reading, so
   today's dot shows at once, with one source of truth. Overtaken by the check above: today's dot already shows at
   once. See Q1 (Task 4 is written for its recommended answer).
5. **Follow-ups 2, 6 and 7: fix as suggested** (the refocus is cleared when the command settles without a list change;
   the stale test is split; e2e step 175 also checks that a width a little above the threshold shows the dots and one
   a little below hides them).
6. **Follow-up 8 (e2e flakes 122 and 115):** no task; watch them in the final `just e2e`.
7. **Follow-up 10 (changelog sentence):** no task; stays open for the owner's `just release`.

## Rulings made while writing the plan

Binding unless the owner overrides them at review. "Cost if wrong" is what changes later.

- **P1. "Shows" is measured when the key is pressed or the dot takes focus.** A dot shows when its left edge is at or
  right of the strip's left edge (0.5 px slack); the strip is right-aligned, so only the left side clips. A dot cut in
  half is not reachable by keyboard (the mouse can still click its visible half). When a clipped dot takes focus (`Tab`
  onto a remembered stop that a narrower window clipped, or a refocus after a redraw), the focus moves on to the first
  dot that shows. `Space` or `Enter` on a dot that became clipped while focused (the window shrank) moves the focus to
  the first dot that shows and marks nothing. No `ResizeObserver`: the roving `tabindex` stays where it is and the
  redirect fixes the landing. Cost if wrong: one comparison, or an observer.
- **P2. The threshold stays one number in the query, checked by a test.** Container query conditions cannot read
  custom properties, and hiding by wrap-and-clip would keep hidden dots in the `Tab` order. So `.daily` declares
  `--daily-gap: 8px`, `--daily-check: 13px`, `--daily-text-min: 6em`, `--daily-dot-w: 14px` and
  `--daily-streak-w: 28px`; every part's rule uses its property, and the query is `calc(6em + 79px)`
  (13 + 3 × 8 + 14 + 28). A Vitest test reads `app.css` and fails when the query is not `--daily-text-min` plus the
  sum of the other four, or when a part's rule stops using its property. The real layout (the font's four digits) is
  checked by e2e step 175. Cost if wrong: one number, or a script measurement instead.
- **P3. The streak slot is 28 px, in px, not `ch`.** `ch` in the query is the row's font and in the slot it is 12 px,
  so a `ch` width cannot be summed exactly; 28 px holds four tabular digits at 12 px in Segoe UI (about 26 px). It
  costs every row about 7 px of text room (the old slot was about 20 px). Cost if wrong: one value.
- **P4. No read-side clamp of the seed (follow-up 5).** Today's dot already shows at once (see the check above). A
  clamp in the core's `DailyView` would make the list depend on the time it was read (the window does not read the
  list again at the reset), and a clamp in the window draws nothing different. Task 4 pins the behaviour with a test
  and adds one sentence to review item 169. Cost if wrong: Q1's option B.
- **P5. Commit types.** Plans 20 and 21 are not released (latest tag `v1.9.3`); their `feat` lines already announce the
  dots, the streak and the keyboard. Polishing them adds nothing a 1.9.3 user would read as new or fixed, so every task
  is `chore`, `test` or `docs` (plan 21's S6). Cost if wrong: a changelog line.
- **P6. Review items are updated in place.** Items 169, 172 and 173 are unticked and describe the unreleased feature,
  so they are reworded where they stand (as plan 21 did for 170 to 172). One new item, 174, under a new heading lists
  what to check by hand for this plan. Cost if wrong: one more item.
- **P7. No e2e step for the refocus fix (Task 2).** It needs a refused command or an outside delete racing a tick;
  e2e cannot time either without sleeps. Unit tests pin both rules; steps 176 and 177 guard the normal path. Cost if
  wrong: a rare focus jump unseen by e2e.

## Questions for the owner

### Q1. The future `checked::` seed (follow-up 5, owner decision 4)

Today's dot already shows at once for a hand-typed future date: it follows the tick, and a tick from the future
counts. What a read-side clamp was meant to fix does not happen. What does differ, rarely: with a reset after midnight,
`checked:: 2026-12-02` typed at 01:00 (reset 04:00) ticks the day 2026-12-01; if nothing is written before 04:00, after
the reset 2026-12-01 shows as missed (the date seeds 2026-12-02, which is then today and not ticked), while any write
before 04:00 records 2026-12-01 as done.

- **A (recommended): leave it.** It needs a hand-typed date and a reset after midnight. Task 4 pins today's dot with a
  test and adds one sentence to review item 169. Cost: none to build.
- **B: a plain date counts as the day its tick counts for.** The seed of a plain date becomes the reset day of that
  date at 00:00 (`period_day`), like a full time. Then the history no longer depends on a write, but with a reset after
  midnight `checked:: 2026-11-30` seeds 2026-11-29, which a user who typed "11-30" may not expect. Changes
  `done_days`, `docs/format.md` §15 and spec §7.14; Task 4 grows a core test.
- **C: clamp on read anyway** (as first decided). Shows nothing different now and makes the list depend on when it was
  read. Not recommended.

Owner answer (2026-12-03): A. Leave it; Task 4 pins today's dot with a test and adds the sentence to review item 169.

## Global Constraints

- Spec anti-goal §2: never silently drop, reorder or reformat text the user wrote.
- No new command, event or wire type. Tauri event names `noun:verb`; command names keep their dots.
- No colour literals or `color-mix` outside `app/src/styles/tokens.css` (a test checks it).
- Every test must be able to fail: capture a failing (RED) run before implementing; for a test that pins existing
  behaviour, show it fails under a deliberate mutation and record that in the ledger.
- e2e steps assert the bytes on disk where a file changes, and wait for the right state, never sleep. The one new step
  is 177, after step 176 and before step 147. `just e2e` prints 298 PASS lines before this plan and 299 after it.
- `docs/review.md`: next free number 174 (P6). Never reuse a number.
- Docs wrap at 120 characters. Use `docs/vocabulary.md` words (daily, dot, streak, "Days shown").
- Commits: conventional, LF, no attribution lines (P5 for the types).
- Run `cargo fmt --all` after Rust edits; `just lint` must pass.

## Review Focus

1. **"Days shown" 1:** one dot, today's. `Tab` lands on it; `←`, `Home` and `Space` behave (`firstShown` 0, `dotKey`
   keeps 0). Task 1's unit tests pin `dotKey('Home', 0, 1, 0)` and `dotKey('ArrowLeft', 0, 1, 0)`.
2. **A dot cut in half at the left edge** is not a stop: Task 1 tests `firstShown` with a left edge 3 px outside.
3. **The window shrinks while a dot has focus:** `Space` then marks nothing. Task 1's e2e step 177 does this and uses
   a following mark as the barrier.
4. **A daily deleted outside Breccia while its tick is in flight:** the focus does not go to "Done (N)". Task 2 tests
   `dotRefocus(true, 'lost', false, true, false)`.
5. **A four-digit streak at the narrowest width that still shows dots:** the number stays inside the row. Task 3's e2e
   step 175 uses a 1200-day streak.

---

### Task 1: The keyboard stops at the first dot that shows (model: opus; UI integration; review: opus)

Follow-ups 1, 3 (docs), 9. Owner decisions 1 and 2; P1.

**Files:**
- Modify: `app/src/lib/dailies.ts` (`dotKey`, new `firstShown`)
- Modify: `app/src/components/DailiesView.svelte` (`dotFocus`, `dotsKey`, the comment above the strip)
- Modify: `app/e2e/smoke.mjs` (new step 177, after step 176)
- Test: `app/src/lib/dailies.test.ts`
- Docs: `docs/spec.md` §7.14, `docs/review.md` item 173 and new item 174

**Interfaces:**
- Produces: `export function firstShown(stripLeft: number, dotLefts: readonly number[]): number` — the index of the
  first dot whose left edge is `>= stripLeft - 0.5`; `dotLefts.length - 1` when none is (today's dot always shows above
  the hiding width).
- Changes: `dotKey(key: string, index: number, count: number, first = 0): number | null` — `ArrowLeft`:
  `max(index - 1, first)`; `Home`: `first`; `ArrowRight` and `End` as before; `' '` or `'Enter'` with `index < first`:
  `first` (the caller then prevents the click); every other key, and `' '`/`'Enter'` on a dot that shows: `null`.
- `dotStop` is unchanged.

- [ ] **Step 1: Write the unit tests** in `dailies.test.ts` (keep the existing `dotKey` cases; they call without
  `first`):
  - `firstShown(100, [58, 72, 86, 100, 114])` is 3; `firstShown(100, [97, 111])` is 1 (half cut);
    `firstShown(100, [99.6, 113.6])` is 0 (slack); `firstShown(100, [50])` is 0.
  - `dotKey('ArrowLeft', 3, 10, 3)` is 3; `dotKey('ArrowLeft', 5, 10, 3)` is 4; `dotKey('Home', 7, 10, 3)` is 3;
    `dotKey('ArrowLeft', 1, 10, 3)` is 3; `dotKey(' ', 1, 10, 3)` is 3; `dotKey('Enter', 0, 10, 3)` is 3;
    `dotKey(' ', 4, 10, 3)` is null; `dotKey('End', 4, 10, 3)` is 9; `dotKey('Home', 0, 1, 0)` is 0;
    `dotKey('ArrowLeft', 0, 1, 0)` is 0.
  Run: `cd app; npx vitest run src/lib/dailies.test.ts` → FAIL (`firstShown` not exported; `dotKey('Home', 7, 10, 3)`
  gives 0).

- [ ] **Step 2: Implement `firstShown` and the new `dotKey`**; run → PASS.

- [ ] **Step 3: Write e2e step 177 (RED).** After step 176 (dailies empty, view closed). Reuse `setWidth175`,
  `dots169`, `focused176`, `dRow`, `writeOutside169`, `waitDailies`/`readAt`. A page helper `first177()` returns the
  index of the first dot of the row whose left edge is `>= ` the strip's left edge − 0.5 (the same rule as
  `firstShown`). Write `bytes177 = '- Check emails\n  done:: <ymd(-3)>..<ymd(-1)>\n'` outside, open Dailies, wait for 10
  dots, `setWidth175('360px')`, wait until `first177()` is 0.
  - Focus the daily's text, `Tab` (yesterday), `Home`: focus on `ymd(-9)`. `Shift+Tab`: focus back on the text.
  - Step the width down 4 px at a time from 360 until `first177()` is 3 (a 4 px step never skips a 14 px dot); assert
    today's dot is visible. The first dot that shows is `ymd(-6)`.
  - `Tab`: focus on `ymd(-6)` (the remembered `ymd(-9)` is clipped). `ArrowLeft`: still `ymd(-6)`. `Home`: still
    `ymd(-6)`. `ArrowRight`: `ymd(-5)`. `ArrowLeft`: `ymd(-6)`.
  - `Space`: wait for `- Check emails\n  done:: <ymd(-6)>, <ymd(-3)>..<ymd(-1)>\n`; `Space`: wait for `bytes177`.
  - Shrink while focused: `setWidth175('360px')`, wait for `first177()` 0, `Home` (focus on `ymd(-9)`), set the narrow
    width again, wait for `first177()` 3. `Space`: wait for the focus on `ymd(-6)`. `Space` again: wait for the
    `ymd(-6)` bytes above (the barrier: had the first `Space` marked `ymd(-9)`, the file would hold it). `Space`: wait
    for `bytes177`.
  - `setWidth175('')`, wait for 10 dots; clean up as step 176 does (`writeOutside169('')`, no rows, `nav-journal`,
    view detached).
  Print `PASS 177 in a short row the keyboard stops at the first dot that shows; Space never marks a hidden day`.
  Run `just e2e` → FAIL at 177 (`Tab` lands on the clipped `ymd(-9)`).

- [ ] **Step 4: Bind it in `DailiesView.svelte`.** A local `shownFrom(strip: HTMLElement): { dots: HTMLElement[];
  first: number }` measures with `getBoundingClientRect` and calls `firstShown`. `dotsKey` passes `first` to `dotKey`
  and also handles `' '` and `'Enter'`: when `dotKey` returns an index, prevent the default and focus that dot (no
  click). `dotFocus` gets the event: when its dot's index is below `first`, focus `dots[first]` and return (that focus
  stores its own index). Update the strip's comment ("the keyboard stops at the first dot that shows").

- [ ] **Step 5: Run.** `just e2e` → PASS through 177 (299 PASS lines); `just test` and `just lint` → PASS.

- [ ] **Step 6: Docs.**
  - Spec §7.14: "`Tab` lands on yesterday's dot, later on the dot last used in that row while the view stays open;
    `←`/`→` move between the days, `Home` and `End` go to the oldest day and to today" becomes "`Tab` lands on
    yesterday's dot, or today's when only one dot shows, later on the place last used in that row while the view stays
    open (after a reset or a change of "Days shown" that place may hold another day); `←`/`→` move between the days,
    `Home` and `End` go to the oldest day that shows and to today". Add after the narrow-window sentence: "When a short
    row clips its oldest dots, the keyboard stops at the first dot that shows whole, as the mouse does: `Tab` never
    lands on a clipped dot, and `Space` or `Enter` never marks a day that does not show."
  - Review item 173: the same two changes in its words ("yesterday's dot, or today's when only one dot shows"; "the
    place you last used"; `Home` "the oldest day that shows"; "Covered by e2e steps 176 and 177").
  - New heading "## Dailies streaks polish (plan 22)" after item 173, with a one-line intro, and item 174: "**Short
    rows, the keyboard and a long streak:** in a row too short for all its dots, `←` and `Home` stop at the oldest dot
    you can see and `Tab` never lands on a cut-off dot; the streak has room for four digits. Covered by e2e steps 175
    and 177. By hand: narrow the window until a few dots drop off, `Tab` to the dots, press `Home` and `Space`; with
    the sidebar open at 125 % zoom, look at a long daily near the width where its dots hide." (Task 3 adds nothing to
    174; it only rewords 172.)

- [ ] **Step 7: Commit.**

```bash
git add app/src/lib/dailies.ts app/src/lib/dailies.test.ts app/src/components/DailiesView.svelte \
  app/e2e/smoke.mjs docs/spec.md docs/review.md
git commit -m "chore(app): dailies: the keyboard stops at the first dot that shows in a short row"
```

---

### Task 2: A pending refocus ends when the click settles (model: sonnet; review: sonnet)

Follow-up 2. Owner decision 5; P7.

**Files:**
- Modify: `app/src/lib/dailies.ts` (`dotRefocus`)
- Modify: `app/src/lib/dailies.svelte.ts` (`toggleDay`, `check`, `uncheck`)
- Modify: `app/src/components/DailiesView.svelte` (`dotClick`, the refocus `$effect`)
- Test: `app/src/lib/dailies.test.ts`, `app/src/lib/dailiesState.test.ts`

**Interfaces:**
- Changes: `dotRefocus(changed, focus, dotShown, foldShown, ticked: boolean)` — `'fold'` only when `ticked` (the daily
  is in the list's ticked group); a row that left the list ends with `'done'`. Every other answer as before.
- Changes: `Dailies.toggleDay(d, dot): Promise<boolean>`, `check(d): Promise<boolean>`, `uncheck(d): Promise<boolean>`
  — true when a command was sent and accepted; false when it was refused (`send` gives false) or nothing was sent
  (`check` on a daily already ticked).

- [ ] **Step 1: Write the tests.**
  - `dailies.test.ts`, `describe('dotRefocus')`: add `ticked` to every existing call (`true` where `'fold'` is
    expected, `false` elsewhere), and add `expect(dotRefocus(true, 'lost', false, true, false)).toBe('done')`.
  - `dailiesState.test.ts`: `toggleDay` resolves `true` for an accepted `setDay` and an accepted check; `false` in the
    existing refused case (`'a refused toggleDay is one notice and one quiet reload'`); `false` for today's dot on a
    daily the list already shows ticked, with no command sent.
  Run: `cd app; npx vitest run src/lib/dailies.test.ts src/lib/dailiesState.test.ts` → FAIL (`'fold'` instead of
  `'done'`; `undefined` instead of `true`/`false`).

- [ ] **Step 2: Implement** `dotRefocus`'s `ticked`, and the booleans in `Dailies`.

- [ ] **Step 3: Bind it in `DailiesView.svelte`.** `dotClick` keeps the refocus object it set, awaits
  `dailies.toggleDay`, and when that gives false and `refocus` is still the same object, sets `refocus = null`. The
  `$effect` passes `ticked = dailies.groups.checked.some((x) => x.id === r.id)`. Update the comment above the effect
  (a refused or empty click drops the refocus; a row that left the list sends the focus nowhere).

- [ ] **Step 4: Run.** `npx vitest run` (app) → PASS; `just e2e` → steps 176 and 177 PASS; `just lint` → PASS.

- [ ] **Step 5: Commit.**

```bash
git add app/src/lib/dailies.ts app/src/lib/dailies.test.ts app/src/lib/dailies.svelte.ts \
  app/src/lib/dailiesState.test.ts app/src/components/DailiesView.svelte
git commit -m "chore(app): dailies: a refused dot click no longer moves the focus back later"
```

---

### Task 3: Four-digit streak; the narrow-row width from the row's parts (model: opus; UI integration; review: opus)

Follow-ups 4, 7. Owner decisions 3 and 5; P2, P3.

**Files:**
- Modify: `app/src/styles/app.css` (the dailies block, about lines 592–635)
- Modify: `app/e2e/smoke.mjs` (step 175)
- Create: `app/src/lib/dailyRow.test.ts`
- Docs: `docs/review.md` item 172

**Interfaces:**
- Produces (CSS): on `.daily`: `--daily-gap: 8px; --daily-check: 13px; --daily-text-min: 6em; --daily-dot-w: 14px;
  --daily-streak-w: 28px;` used by `.daily { gap }`, `.daily input[type='checkbox'] { width; height }`,
  `.daily .daily-text, .daily .daily-edit { min-width }`, `.daily-dot { width }`, `.daily-dots { min-width }`,
  `.daily-streak-slot { min-width }`. The query: `@container daily (width < calc(6em + 79px))`.

- [ ] **Step 1: Write the unit test** `app/src/lib/dailyRow.test.ts` (`import appCss from '../styles/app.css?raw'`):
  `test('the narrow-row width is the sum of the row parts')` reads the five properties from the `.daily {` rule
  (each must be there; four in `px`, `--daily-text-min` in `em`), asserts each part's rule uses its `var(...)` (the
  selectors in Interfaces), and asserts `appCss` contains
  `` `@container daily (width < calc(${textMin} + ${check + 3 * gap + dot + streak}px))` ``.
  Run: `cd app; npx vitest run src/lib/dailyRow.test.ts` → FAIL (no `--daily-gap`).

- [ ] **Step 2: Extend e2e step 175 (RED).**
  - `bytes175` becomes `- ${text175}\n  done:: ${ymd(-1200)}..${ymd(-1)}\n` (a streak of 1200); at 360 px wait for the
    streak's text `1200`.
  - At 360 px measure in the page `need175`: the list's width minus the row's content width, plus the checkbox's
    width, three times the row's `column-gap`, 6 × the text's font size, today's dot's width and the streak slot's
    width.
  - After the loop, check both sides of the width: at `narrow175 + 4` the dots show, at `narrow175 - 4` they hide
    (wait for each); assert `narrow175 <= Math.ceil(need175) + 4` (a hiding width set too large fails here; the existing
    `measure175` at `narrow175` fails when it is too small).
  Run `just e2e` → FAIL at 175: at `narrow175` the four-digit streak sticks out (`streak: false`).
  Then, after Step 3 passes, prove the new bound can fail: set the query to `calc(6em + 120px)` once, see step 175 fail
  at the `need175` assertion, restore; record both in the ledger.

- [ ] **Step 3: Implement the CSS.** Declare the properties on `.daily`, use them in the part rules, give the streak
  slot `min-width: var(--daily-streak-w)`, write the query as `calc(6em + 79px)`, and rewrite the comment above
  `.daily .daily-text`: the parts are the properties on `.daily`; a query cannot read them, so the width is their sum
  written out, and `dailyRow.test.ts` fails when they disagree; the slot holds four digits. Tokens only, no colours.

- [ ] **Step 4: Run.** `cd app; npx vitest run src/lib/dailyRow.test.ts` → PASS; `just e2e` → PASS through 177;
  `just test` and `just lint` → PASS.

- [ ] **Step 5: Docs.** Review item 172: drop "A streak of four digits can stick out by a few px just above that
  width." and add "The streak has room for four digits."

- [ ] **Step 6: Commit.**

```bash
git add app/src/styles/app.css app/src/lib/dailyRow.test.ts app/e2e/smoke.mjs docs/review.md
git commit -m "chore(app): dailies: the streak fits four digits and the narrow-row width follows the row's parts"
```

---

### Task 4: Tests and docs: the seed's today dot; the split cleanup test (model: sonnet; review: sonnet)

Follow-ups 5, 6. Written for Q1 = A (P4).

**Files:**
- Test: `app/src/lib/dailies.test.ts`, `crates/core/tests/it/dailies.rs` (about line 585)
- Docs: `docs/review.md` item 169

- [ ] **Step 1: Pin today's dot.** In `dailies.test.ts`: `test('a plain checked date after today shows today\'s dot
  done at once')`: `now = new Date(2026, 11, 2, 1, 0)`, reset `'04:00'`, a daily with `checked: '2026-12-02 00:00'`
  and `done: [{ from: '2026-12-02', to: '2026-12-02' }]`: the last of `dayDots(d, now, '04:00', 3)` is
  `{ day: '2026-12-01', done: true, today: true }` and `streak(d, now, '04:00')` is 1. It passes on the current code:
  make `dayDots` read today's dot from `inRuns` once, see it fail, restore; record it in the ledger.

- [ ] **Step 2: Split the stale core test.** In `crates/core/tests/it/dailies.rs`,
  `a_day_before_the_window_is_still_tidied_away` keeps only its first case; the second case (with its comment) moves
  to a new `tidy_keeps_a_broken_run_while_its_gap_is_shown`. Prove the new test can fail: drop `|| b >= before_first`
  from the kept-run condition in `DoneDays::tidy_keeping` (`crates/core/src/dailies.rs`) once, run
  `cargo test -p breccia-core dailies::`, see it fail, restore; record it in the ledger.

- [ ] **Step 3: Docs.** Review item 169, after "counts as that day, also with the reset after midnight.": "A plain
  date after today's day (typed after midnight, before the reset) shows today's dot done at once, because a tick from
  the future counts."

- [ ] **Step 4: Run.** `cd app; npx vitest run src/lib/dailies.test.ts`; `cargo fmt --all`;
  `cargo test -p breccia-core dailies::` → PASS.

- [ ] **Step 5: Commit.**

```bash
git add app/src/lib/dailies.test.ts crates/core/tests/it/dailies.rs docs/review.md
git commit -m "test: dailies: pin today's dot for a future plain checked date; split a stale cleanup test"
```

  With Q1 = B: add a core test in `crates/core/tests/it/dailies.rs` (`- a\n  checked:: 2026-12-02\n`, reset 04:00:
  `DailyView` done is `2026-12-01`), RED first; change the plain-date branch of `done_days` to
  `period_day(at, reset)`; update `docs/format.md` §15 "The seed" and spec §7.14; commit
  `chore(core): dailies: a plain checked date counts as the day its tick counts for`. With Q1 = C: ask again; this plan
  has no task for it.

---

## Finishing (controller)

- Run `just test`, `just lint` and `just e2e` yourself; expect 299 PASS lines (highest step 177). Note whether steps
  122 and 115 flaked (follow-up 8); if one does, rerun once and record it.
- Write `docs/plans/2026-12-03-22-dailies-streaks-polish-followups.md` with what is left, and mark plan 21's follow-ups:
  1 to 7 and 9 done (5 as "not a bug as written", per Q1), 8 watched, 10 still open for the release pause.
- Update `docs/STATUS.md`: plan 22 in the plan list and "Next", the PASS count (299) and the highest step (177) in
  "Test baseline", the Vitest count, and keep the changelog sentence of follow-up 10 named for the next
  `just release` pause.
- Commit and push the ledger (`.superpowers/sdd/2026-12-03-22-dailies-streaks-polish/progress.md`) and the docs.
- Report to the owner: what was built, the checks, rulings P1 to P7 with their costs, the Q1 answer, the open items.

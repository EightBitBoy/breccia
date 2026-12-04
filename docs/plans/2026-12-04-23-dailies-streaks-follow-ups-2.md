# Plan 23: Dailies streaks: plan 22 follow-ups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the follow-ups of plan 22 (`docs/plans/2026-12-03-22-dailies-streaks-polish-followups.md`, items 1
to 4): a mouse click on a half-cut dot keeps the focus on it, a pending refocus ends when its command settles without
a new list, e2e step 177 can fail on a wrong key rule, and the row test catches an overriding rule.

**Architecture:** The refocus bookkeeping moves from a bare `let` in `app/src/components/DailiesView.svelte` into a
small class `PendingRefocus` in `app/src/lib/dailies.ts`, so its settle rule has unit tests. The focus redirect gets a
pure rule `dotFocusTo` in the same file; the component marks the dot a pointer pressed (or the refocus puts the focus
back on) so the redirect lets it keep the focus. The e2e step 177 logs every focus in the strip; `dailyRow.test.ts`
lists every sizing declaration on a part of `.daily`. No core code changes.

**Tech Stack:** Svelte 5 + TypeScript, Vitest; Playwright e2e over WebView2 (`app/e2e/smoke.mjs`).

**Spec:** this plan's "Owner decisions" (binding), `docs/spec.md` §7.14, plans 20 to 22 (their owner decisions and
rulings hold unless changed here) and plan 22's follow-ups doc.

## Summary for the owner (plain words)

What changes for you:

- A mouse click on a dot cut in half at the left edge of a short row marks that day (as now), and the focus now stays
  on that dot instead of jumping to the first whole dot. The keyboard still never goes to a half-cut dot: `Space` or
  `Enter` there moves the focus to the oldest dot you can see and marks nothing.
- Behind the scenes: a dot click that changes nothing no longer leaves a "put the focus back" note waiting; the e2e
  check for short rows now fails if the arrow or `Home` rule is wrong; and the test of the row's widths also fails
  when a later style rule quietly overrides a part's width, padding or gap.

The tasks:

1. A pending refocus ends when its command settles without a new list (follow-up 2).
2. A mouse click on a half-cut dot keeps the focus on it (follow-up 1).
3. Tests: step 177 tells the key rule from the redirect; the row test catches overrides (follow-ups 3, 4).

## State

Written 2026-12-04 at commit `e4a893d` (plan 22 done, not released; the latest tag is `v1.9.3`). Waiting for the
owner's review.

## Follow-ups checked against the code

- **Item 2: the answer's list comes before `dotClick` resumes.** `createClient` (`app/src/lib/api.ts`, `enqueue`)
  hangs `onOutput` on the command's promise before the caller's `await`, so `App.apply` hands `out.dailies` to
  `Dailies.apply` first. At settle, "a list change came" is `dailies.list !== list clicked on`. A refused command
  reloads (`send` awaits `load`), which also brings a new list. An outside `dailies:changed` event can come later
  (`idle.run`); it is not this click's answer.
- **Item 3: no width can separate the key rule from the redirect.** `dotFocus` always redirects to `first` (the first
  whole dot), which is exactly where `ArrowLeft` and `Home` must stop, so the focus ends in the same place under a
  right and a wrong key rule at every width. The step tells them apart by logging each focus instead (ruling R3).
- **Not in this plan:** 5 (unrelated e2e flakes of steps 122 and 115): watched in the finishing `just e2e`, no task.
  6 (the changelog sentence for the `done::` line) stays open for the owner's next `just release` pause.

## Owner decisions (2026-12-04)

Binding. Recorded from the owner's answer.

1. **A mouse click on a half-cut dot (follow-up 1): "Mark it, keep focus".** A mouse click on a dot cut in half marks
   the day pointed at (as now), and the focus stays on that dot instead of jumping to the first whole dot. The
   keyboard still never reaches a half-cut dot (`←` and `Home` stop at the first whole dot; `Space` or `Enter` on a
   clipped dot moves the focus there and marks nothing). Spec §7.14 gets a sentence on the mouse; review item 174 is
   updated (ruling R5).

## Rulings made while writing the plan

Binding unless the owner overrides them at review. "Cost if wrong" is what changes later.

- **R1. Follow-up 2 fixed as suggested.** `dotClick` drops its pending refocus when the command settles, whatever the
  answer, unless a list change came (the list is not the one the dot was clicked on). A refused command that reloads
  the list keeps it; the redraw's `dotRefocus` then decides, as for an accepted one. A second click before the first
  settles keeps the second's refocus. Cost if wrong: one condition.
- **R2. "Pointed" is marked on `pointerdown` and cleared on the next `focus` or `blur` of a dot.** The redirect skips
  only the dot a pointer pressed, or the dot the refocus effect puts the focus back on (so the redraw after a click on
  a half-cut dot does not move the focus either). A focus that comes from the keyboard or `Tab` still redirects.
  Cost if wrong: a stale mark could let one later `Tab` land on a clipped dot; `Space` there still marks nothing.
- **R3. Step 177 logs every focus in the strip (follow-up 3).** A `focusin` listener records the `data-day` of each
  focused element; after `ArrowLeft` and `Home` at the narrow width the log must hold no clipped day. A wrong key rule
  focuses a clipped dot first (the redirect follows), so the log catches it. Proved by two recorded mutations. Cost if
  wrong: one listener in one step.
- **R4. The row test pins an allowlist (follow-up 4).** Every declaration of width, min-width, max-width, padding*,
  margin*, gap or column-gap in `app.css` (at any nesting, comments stripped) on a selector whose last compound is a
  part of `.daily` (no pseudo-element) must be one of the declarations there now; a new one fails the test, even one
  that loses on specificity. `DailiesView.svelte` must have no `<style>` block. Flex shorthands are not checked. Cost
  if wrong: one list to edit when a part's style changes on purpose.
- **R5. Review item 174 is updated in place.** It is unticked and describes unreleased work (plan 22's P6). No new
  number; the next free number stays 175. Cost if wrong: one more item.
- **R6. Commit types.** Plans 20 to 22 are not released; the dots' `feat` lines cover this, so every commit is
  `chore`, `test` or `docs`. Cost if wrong: a changelog line.
- **R7. No e2e for Task 1.** It needs an accepted command that changes nothing, or a refusal racing a click; e2e cannot
  time either without sleeps. The unit tests pin the rule; steps 176 and 177 guard the normal path. Cost if wrong: a
  rare focus jump unseen by e2e.

## Global Constraints

- Spec anti-goal §2: never silently drop, reorder or reformat text the user wrote.
- No new command, event or wire type.
- No colour literals or `color-mix` outside `app/src/styles/tokens.css` (a test checks it).
- Every test must be able to fail: capture a failing (RED) run before implementing; for a test that pins existing
  behaviour, show it fails under a deliberate mutation, restore, and record both runs in the ledger.
- e2e steps assert the bytes on disk where a file changes, and wait for the right state, never sleep. No new step:
  step 177 grows. `just e2e` prints 299 PASS lines before and after this plan; the highest step stays 177.
- `docs/review.md`: next free number 175 (R5 adds none). Never reuse a number.
- Docs wrap at 120 characters. Use `docs/vocabulary.md` words (daily, dot, streak, "Days shown").
- Commits: conventional, LF, no attribution lines (R6 for the types).

## Review Focus

1. **`Space` on a half-cut dot the mouse focused:** moves the focus to the first whole dot and marks nothing. Task 2's
   step 177 presses `Space` there and uses a following mark as the barrier.
2. **The redraw after a click on a half-cut dot:** the focus stays on that dot (no redirect from the refocus). Task 2's
   step 177 waits for the bytes, two frames, then the focus on that dot.
3. **Two clicks before the first settles:** the first settle leaves the second's refocus. Task 1's unit test.
4. **A refused click that reloads the list:** the refocus stays for the redraw. Task 1's unit test (settled with
   another list keeps it).
5. **An override inside an at-rule** (`@container`, `@media`): the row test sees it. Task 3's second mutation.

---

### Task 1: A pending refocus ends when its command settles with no new list (model: sonnet; review: sonnet)

Follow-up 2. R1, R7.

**Files:**
- Modify: `app/src/lib/dailies.ts` (new `PendingRefocus`, `Refocus`)
- Modify: `app/src/components/DailiesView.svelte` (`refocus`, `dotClick`, the refocus `$effect` and its comment)
- Test: `app/src/lib/dailies.test.ts`

**Interfaces:**
- Produces: `export type Refocus = { id: BlockId; day: string; list: readonly DailyView[] | null }` and
  `export class PendingRefocus { current: Refocus | null; start(id: BlockId, day: string, list: readonly DailyView[]
  | null): Refocus; settled(r: Refocus, list: readonly DailyView[] | null): void }`. `start` sets and returns
  `current`; `settled` sets `current = null` only when `current === r` and `r.list === list`.
- `dotRefocus` and `Dailies.toggleDay` are unchanged (its boolean stays, tested, unused by `dotClick`).

- [ ] **Step 1: Write the tests** in `dailies.test.ts`, `describe('PendingRefocus')`, with lists `a = []`, `b = []`:
  - `'a click that settles with no new list drops it'`: `start('x', d, a)`, `settled(r, a)` → `current` is null.
  - `'a click whose answer brought a list keeps it for the redraw'`: `settled(r, b)` → `current` is `r`.
  - `'an older click settling leaves a newer one'`: `r1 = start('x', d1, a)`, `r2 = start('x', d2, a)`,
    `settled(r1, a)` → `current` is `r2`.
  Run: `cd app; npx vitest run src/lib/dailies.test.ts` → FAIL (`PendingRefocus` not exported).
- [ ] **Step 2: Implement `PendingRefocus`**; run → PASS. Mutation: drop the `r.list === list` check once, see the
  second test fail, restore; record it in the ledger.
- [ ] **Step 3: Bind it.** `const refocus = new PendingRefocus()`; `dotClick` calls `refocus.start(...)` when the dot
  has the focus, awaits `dailies.toggleDay`, then `refocus.settled(mine, dailies.list)`. The `$effect` reads and
  clears `refocus.current`. Comment above the effect: "A click that settles without a new list drops the refocus".
- [ ] **Step 4: Run.** `cd app; npx vitest run` → PASS; `just lint` → PASS; `just e2e` → 299 PASS (176, 177 guard it).
- [ ] **Step 5: Commit.**

```bash
git add app/src/lib/dailies.ts app/src/lib/dailies.test.ts app/src/components/DailiesView.svelte
git commit -m "chore(app): dailies: a dot click that changes nothing drops its pending refocus"
```

---

### Task 2: A mouse click on a half-cut dot keeps the focus on it (model: opus; UI integration; review: opus)

Follow-up 1. Owner decision 1; R2, R5.

**Files:**
- Modify: `app/src/lib/dailies.ts` (new `dotFocusTo`)
- Modify: `app/src/components/DailiesView.svelte` (`dotFocus`, a `pointed` mark, the dot's `onpointerdown` and
  `onblur`, the refocus `$effect`, the strip's comment)
- Modify: `app/e2e/smoke.mjs` (step 177)
- Test: `app/src/lib/dailies.test.ts`
- Docs: `docs/spec.md` §7.14, `docs/review.md` item 174

**Interfaces:**
- Consumes: `PendingRefocus` (Task 1).
- Produces: `export function dotFocusTo(index: number, first: number, pointed: boolean): number` — `index` when
  `pointed`, else `Math.max(index, first)`.

- [ ] **Step 1: Write the unit tests** (`describe('dotFocusTo')`): `dotFocusTo(2, 3, true)` is 2;
  `dotFocusTo(2, 3, false)` is 3; `dotFocusTo(5, 3, false)` is 5; `dotFocusTo(0, 0, false)` is 0.
  Run: `cd app; npx vitest run src/lib/dailies.test.ts` → FAIL (not exported). Implement; run → PASS.
- [ ] **Step 2: Extend e2e step 177 (RED).** At `narrow177`, after `'177 Space clears it'` (line ~4965) and before
  the "row gets short while focused" part, the dot `ymd(-7)` (index 2) is cut in half (its left edge is within 4.5 px
  outside the strip). Assert that in the page (`left < stripLeft - 0.5 && right > stripLeft + 4`).
  - `page.mouse.click` at (`ymd(-7)`'s right − 4, its vertical centre): wait for
    `` `- Check emails\n  done:: ${ymd(-7)}, ${ymd(-3)}..${ymd(-1)}\n` ``; `frames()`; wait for the focus on
    `dot176(-7)`.
  - Click there again: wait for `bytes177`; `frames()`; wait for the focus on `dot176(-7)`.
  - `Space`: wait for the focus on `dot176(-6)`; `Space`: wait for `one177` (the barrier: the first `Space` marked
    nothing); `Space`: wait for `bytes177`.
  PASS text: `'PASS 177 in a short row the keyboard stops at the first dot that shows; a click on a half-cut dot marks
  it and keeps the focus; Space never marks a hidden day'`. Update the step's comment.
  Run `just e2e` → FAIL at 177 (the focus is on `ymd(-6)` after the click).
- [ ] **Step 3: Bind it in `DailiesView.svelte`.** `let pointed: HTMLElement | null = null`. The dot's
  `onpointerdown` sets `pointed = e.currentTarget`; its `onblur` clears it when it is that dot. `dotFocus` reads
  `keep = pointed === e.currentTarget`, clears `pointed`, and focuses `dots[dotFocusTo(i, first, keep)]` when that is
  not `i` (then returns). The refocus `$effect` sets `pointed = dot` before `dot.focus()`. Strip comment: "A mouse
  click on a half-cut dot marks that day and keeps the focus there; the keyboard stops at the first dot that shows."
- [ ] **Step 4: Run.** `just e2e` → 299 PASS through 177; `just test` and `just lint` → PASS.
- [ ] **Step 5: Docs.**
  - Spec §7.14, after "never marks a day that does not show.": "A mouse click on a dot cut in half marks that day,
    and the focus stays on that dot."
  - Review item 174: after "instead of marking a day.": "A mouse click on a dot cut in half marks that day and keeps
    the focus there (`Space` then moves the focus to the oldest dot you can see)." "step 177 (the keyboard)" becomes
    "step 177 (the keyboard and the mouse)"; "By hand" ends "press `Home` and `Space`, then click a half-cut dot and
    press `Space`."
- [ ] **Step 6: Commit.**

```bash
git add app/src/lib/dailies.ts app/src/lib/dailies.test.ts app/src/components/DailiesView.svelte \
  app/e2e/smoke.mjs docs/spec.md docs/review.md
git commit -m "chore(app): dailies: a mouse click on a half-cut dot keeps the focus on it"
```

---

### Task 3: Step 177 tells the key rule from the redirect; the row test sees overrides (model: sonnet; review: sonnet)

Follow-ups 3, 4. R3, R4. Both tests pin existing behaviour: their RED runs are recorded mutations.

**Files:**
- Modify: `app/e2e/smoke.mjs` (step 177)
- Test: `app/src/lib/dailyRow.test.ts`

- [ ] **Step 1: Focus log in step 177.** Before the narrow-width `Tab` (line ~4951), add in the page a capturing
  `focusin` listener on `document` that pushes `e.target.dataset?.day ?? ''` to `window.__focus177`; a helper
  `clipped177()` returns the logged days among `ymd(-9)`, `ymd(-8)`, `ymd(-7)`. Empty the log right before each
  narrow-width `ArrowLeft` and `Home` press (lines ~4953, ~4955, ~4959); after each existing `waitFor` on the focus,
  assert `clipped177()` is `[]`. Remove the listener in the step's cleanup. Run `just e2e` → 299 PASS.
- [ ] **Step 2: Prove it can fail.** Once each, restoring after: `dotKey`'s `Home` returns `0`; `ArrowLeft` returns
  `Math.max(index - 1, 0)`. Each run → FAIL at 177 on the new log assertion (the existing focus waits pass through
  the redirect). Record both in the ledger.
- [ ] **Step 3: Row test.** `test('no other rule sets the width, padding or gap of a part of the row')` in
  `dailyRow.test.ts`: strip comments, collect each innermost `selector { body }` (at any nesting), split selectors on
  `,`, keep those whose last compound has class `daily`, `daily-text`, `daily-edit`, `daily-dots`, `daily-dot` or
  `daily-streak-slot` (exact class, `daily-dot` is not `daily-dots`) or is `input[type='checkbox']` after `.daily`,
  and no `::`; of their declarations keep `width`, `min-width`, `max-width`, `padding*`, `margin*`, `gap`,
  `column-gap`. Expect exactly (sorted) the declarations there now:
  `.daily` gap `var(--daily-gap)`, padding `3px 6px`; `.daily input[type='checkbox']` width `var(--daily-check)`,
  margin `0`; `.daily-text` min-width `0`, padding `2px 4px`; `.daily .daily-text` and `.daily .daily-edit` min-width
  `var(--daily-text-min)`; `.daily-dots` min-width `var(--daily-dot-w)`; `.daily-dot` width `var(--daily-dot-w)`,
  padding `0`; `.daily-streak-slot` min-width `var(--daily-streak-w)`; `.daily-edit` min-width `0`, padding `2px 4px`.
  Also assert `DailiesView.svelte?raw` has no `<style`. Run → PASS.
- [ ] **Step 4: Prove it can fail.** Once each, restoring after: append `.daily-streak-slot { padding-left: 4px; }`
  after the dailies block; add `min-width: 10px;` to the `.daily-dots` rule inside the `@container` rule. Each run →
  FAIL. Record both in the ledger.
- [ ] **Step 5: Run.** `cd app; npx vitest run src/lib/dailyRow.test.ts` → PASS; `just e2e` → 299 PASS; `just lint`.
- [ ] **Step 6: Commit.**

```bash
git add app/e2e/smoke.mjs app/src/lib/dailyRow.test.ts
git commit -m "test: dailies: step 177 tells the key rule from the focus redirect; the row test catches overrides"
```

---

## Finishing (controller)

- Run `just test`, `just lint` and `just e2e` yourself; expect 299 PASS lines (highest step 177). Note whether steps
  122 and 115 flaked (follow-up 5); if one does, rerun once and record it.
- Write `docs/plans/2026-12-04-23-dailies-streaks-follow-ups-2-followups.md` with what is left, and mark plan 22's
  follow-ups: 1 to 4 done, 5 watched, 6 still open for the release pause.
- Update `docs/STATUS.md`: plan 23 in the plan list and "Next", the Vitest count, the PASS count (299) and highest step
  (177) in "Test baseline", and keep the changelog sentence of follow-up 6 named for the next `just release` pause.
- Commit and push the ledger (`.superpowers/sdd/2026-12-04-23-dailies-streaks-follow-ups-2/progress.md`) and the docs.
- Report to the owner: what was built, the checks, rulings R1 to R7 with their costs, the owner decision, the open
  items.

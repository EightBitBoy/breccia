# Plan 25: Plan 24's follow-ups: leaving a block while its new rows save, and loose ends Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `Enter`s typed ahead of the core still make their rows when the user leaves the block (`Esc` or a click
elsewhere) before the saves end (backlog #106); the new row's caret and queued keys skip the blanks the core trims;
the loose ends of plan 24 are closed, tested, or given a reason.

**Architecture:** Window-only. `finishSplit` (`app/src/editor/split.ts`) gains a "stored replay": when no editor can
take the queued keys, it runs them against the stored text with `block.split` and the block commands, one answer at a
time, without opening an editor. A caret-mapping helper used by both replays counts past trimmed blanks. No core
change, no wire type change.

**Tech Stack:** Svelte 5 + TypeScript, CodeMirror 6, Vitest; Playwright e2e over WebView2 (`app/e2e/smoke.mjs`).

**Spec:** `docs/spec.md` (§2 anti-goals, §7.2 editing keys), `docs/backlog.md` #106, plan 24
(`docs/plans/2026-12-07-24-fast-typing-and-state-list.md`, rulings R1 to R10), its follow-ups
(`docs/plans/2026-12-07-24-fast-typing-and-state-list-followups.md`, items 1 to 17) and its ledger rulings F1 to F12
(`.superpowers/sdd/2026-12-07-24-fast-typing-and-state-list/progress.md`).

## Summary for the owner (plain words)

**#106, an `Enter` lost when you leave.** Plan 24 made fast typing land in the right rows while Breccia saves each new
row. One case was left: if you press `Esc` or click elsewhere before those saves end, the `Enter`s still waiting are
dropped. `a Enter b Enter c Esc` gives the rows `a` and `bc` instead of `a`, `b`, `c`. No letter is lost, but two rows
become one. The fix (if you agree, Q1) applies the waiting `Enter`s after you leave, without opening the block again,
so you get `a`, `b`, `c` and stay where you went.

**A caret a few places off.** When `Enter` splits a row before text that starts with spaces (`foo|  bar`), Breccia
drops those spaces from the new row. If you move the caret into that text while the new row saves, the caret (and an
`Enter` pressed there) lands a few places too far right. Fixed in the same code.

**Loose ends.** A second right-click on another state chip while the "Set to" list is open may lose the keyboard
focus; a test tries to reproduce it and the fix follows only if it does. Some unit tests time out when the whole test
run is busy; the cause is found (below) and they get room to run. Everything else on plan 24's list needs no change
now, each with a reason (the table below).

The tasks:

1. The new row's caret and queued keys skip trimmed blanks (follow-up 6, with follow-up 10's test).
2. Queued keys still apply after you leave the block (#106, with follow-up 9's test).
3. An end-to-end step for #106 in the real app, and two small e2e and spec tidy-ups (follow-ups 14, 17).
4. A second right-click on another chip keeps the focus (follow-up 3; a test first, a fix only if it fails).
5. Unit tests that time out under load (follow-up 16).

## State

Written 2026-12-08 at commit `63d8d94` (plan 24 done). The owner answered Q1 and approved the plan on 2026-12-08.

## Root cause of #106 (checked while writing)

Line numbers at `63d8d94`. `a Enter b Enter c Esc` with the first split's answer still out:

- `a`, `Enter`: `split` (`host.svelte.ts:644`) sends `block.split` and sets `splitting = { t0: 'a', c: 1, at: 1 }`.
- `b`: stays in the old editor (`onChange` sends nothing during a split, `host.svelte.ts:563`). `Enter`: queued with
  its caret, `{ a: 'split', at: 2 }` (`host.svelte.ts:571`). `c`: the old editor holds `abc`.
- `Esc`: `leave` runs at once, not queued (`host.svelte.ts:569`); `close` → `dropEditor` (`host.svelte.ts:365-368`)
  saves `t1 = 'abc'` in the split and destroys the editor; `editingId` becomes null.
- The answer: `finishSplit` (`split.ts:52`) carries `bc` into the new row (`carryOver`, `lib/sync.ts:149`;
  `carried`, `split.ts:89`) and sends it, then returns at `split.ts:75` (`if (!here) return`) because no editor is
  open. `replay` (`split.ts:82`) is never reached, so the queued `Enter` is dropped: rows `a`, `bc`.
- The same early return without `replay` is in the branch for a new row the window does not show
  (`split.ts:65-71`, the "`!nb`" branch) and in the `keep` branch (`split.ts:57-64`).

So the root cause: `replay` (`split.ts:117`) needs a live editor (it moves the editor's caret and calls `act`, which
returns without one, `host.svelte.ts:660`), and `finishSplit` has no other way to run the queue. A click on another
block goes the same way: `edit` → `dropEditor` (`host.svelte.ts:422`). The fix (Task 2) adds a replay that needs no
editor: it applies the queued keys to the stored text, one `block.split` answer at a time.

The `keep` branch stays as it is (ruling R3): it is reached only when the user clicked into text before the typing
place and changed it, where the queued carets no longer say where an `Enter` belongs (plan 24 R2, the ledger's note
after F12).

Follow-up 6's cause, same code: `finishSplit` maps the old editor's caret and the queued carets to the new row by
`x - s.c` (`split.ts:77`, `split.ts:82`), but the core trims the new row's leading spaces and tabs (`edit.rs:226`), so
a caret right of them lands that many places too far right. `carried` (`split.ts:89`) already counts from the end for
the text; the carets do not.

## The 17 follow-ups of plan 24

| # | Item | Fate | Reason |
|---|------|------|--------|
| 1 | Queued `Enter`s dropped on leaving (#106) | Task 2 (code), Task 3 (e2e) | The one real bug left; rows join |
| 2 | A split answer closes an open "Set to" list | No action | Needs a right-click within one save of an `Enter`; nothing written wrongly; the list closes as any menu does on focus loss |
| 3 | Second right-click on another chip may lose focus | Task 4 | Test first; fix only if the step fails |
| 4 | macOS `Ctrl`+click skips the focus save | No action now; backlog #107 | No macOS build: a fix cannot be run or tested; it belongs with the macOS port |
| 5 | The list reads the state from the chip's text | No action | Works today; a fix has no test that can fail; if ever needed, read `BlockView.state`, no core change |
| 6 | New row's caret off by trimmed blanks | Task 1 | Same mapping Task 2's replay needs for queued carets |
| 7 | `Delete` between split caret and typing place not held | No action | Accepted by ruling F9; nothing lost; needs a click into queued text |
| 8 | Right-click on a subtask's chip in a closed card | No action | Note only; matches owner decision Q3 of plan 24 |
| 9 | `!nb` branch untested | Folded into Task 2 | Task 2 changes that branch; its test comes with it |
| 10 | Caret moved left of a replayed `Enter` untested | Folded into Task 1 | One pin in the same test file |
| 11 | No unit test that the delay slows only `block.split` | No action | One `matches!` line (`commands.rs:235`), covered end to end by steps 178 and 180 |
| 12 | Split delay stays on for app166's whole life | No action (comment in Task 3) | Step 180 now needs it on; a comment at app166's env says so |
| 13 | Step 179's RED shown for its first check only | No action | Note only |
| 14 | Step 179's unscoped `.cm-content` wait | Folded into Task 3 | One line |
| 15 | Step 179 leaves its journal file; relies on step 55's states | No action | No later step reads the file; the states are guarded by an assert with a clear message; new steps use their own files |
| 16 | Vitest timeouts under load | Task 5 | Cause found (below); not a flake, a budget |
| 17 | Two spec lines over 120 columns, an unquoted `Ctrl Z` | Folded into Task 3 | Tidiness; same commit as Task 3's spec line |

### Follow-up 16, the cause (checked while writing)

All three files run in Vitest's `unit` project with the default 5 s `testTimeout` (`app/vite.config.ts:19-21` sets
none), in parallel with ~140 other files:

- `scripts/changelog.test.mjs` `cliff_puts_a_breaking_commit_first_under_its_own_group` spawns about ten `git`
  processes and one `git-cliff` in one test (lines 46-70).
- `scripts/release.test.mjs` builds git repositories (`makeRepo`: `git init`, `add`, `commit`) and spawns the release
  script with `node` per test (lines 328-376).
- `src/lib/theme.test.ts` sweeps every hue for every theme, and every vividness step (lines 317-441): pure CPU.

Process starts on Windows are slow and slower under load (and in temp folders that the virus scanner reads); a CPU
sweep slows when every core runs a test file. Nothing waits on a timer, so none is a race: the work is deterministic,
and only the time budget is too small for a busy run. No sleep is involved or added.

## Owner decisions (2026-12-08)

Binding. The scope: plan 24's follow-ups with backlog #106 (owner, 2026-12-08, "do the followup now").

- Q1 (a): leaving the block while new rows are still saving keeps the waiting `Enter`s: `a Enter b Enter c Esc` gives
  the rows `a`, `b`, `c`, and the block is not reopened.

## Rulings made while writing the plan

Binding unless the owner overrides them at review. "Cost if wrong" is what changes later.

- **R1. The stored replay runs every queued key that needs no editor.** `Enter` (a split), a held `Backspace` or
  `Delete`, `Tab`, `Shift Tab`, `Alt ↑`/`Alt ↓`, `Ctrl Enter`, `Ctrl Shift Enter`, `Ctrl Z`/`Ctrl Y` and a
  `Backspace` merge are sent for the row they were pressed in, in order, under the same open-card rule as in the
  editor (`cardKey`). Keys that move to another block, extend a selection or open the due-date picker (`↑`/`↓` across
  rows, `Shift ↑`/`Shift ↓`, the due-date key) end the replay, and the keys after them are dropped: they need the
  editor the user left. A merge or a block delete ends it too, as in `replay` today. Cost if wrong: one more key kind
  sent or dropped.
- **R2. The user stays where they went.** The stored replay's answers never open an editor or move the caret: after
  `Esc` no block is edited, after a click the clicked block keeps the editor. Cost if wrong: none.
- **R3. The `keep` branch stays.** After a click into the old text and a change there during a save, the queued
  `Enter`s are still dropped (plan 24 R2; nothing typed is lost). #106 stays in the backlog as partly closed for this
  case. Cost if wrong: a later plan maps queued carets through the user's edit.
- **R4. Coming back into the row being split waits for it.** A click into the row whose stored split is still out
  opens its editor when that replay ends (at most the time of the saves left), so the editor never starts from text
  the core is about to cut. A later click elsewhere wins over the waiting one. Cost if wrong: a click that seems slow
  during a first index build.
- **R5. A refused stored split ends the replay.** `insideFence` puts a newline at the caret, as in the editor
  (`splitFailed`); any other refusal (the row deleted from outside, the folder closed) shows the core's notice as any
  refused command does, and the keys after it are dropped. What was carried is already sent. Cost if wrong: none.
- **R6. The caret mapping counts from the nearest fixed text.** A caret right of the carried text keeps its distance
  from the end of the row; one inside it keeps its distance from the carried text's start; one left of it keeps its
  distance to it, never below 0. Equal to `x - c` whenever the core trimmed nothing. Cost if wrong: a caret a few
  places off in a rare case, as before.
- **R7. Follow-up 3 needs a failing test first.** If step 181 passes without a fix, no code changes; the step stays as
  a pin (shown to fail by a temporary mutation) and follow-up 3 is closed as not reproduced. Cost if wrong: one e2e
  step.
- **R8. Timeouts, not retries.** Follow-up 16 gets a measured time budget per test kind; no retries, no sleeps, no
  global change for the window's tests. Cost if wrong: a hung script test takes 30 s to fail.

## Questions for the owner

Ask one at a time, with the options; the recommendation is marked.

- **Q1 (#106). When you leave a block while new rows are still saving.** You type `a Enter b Enter c` fast and press
  `Esc` (or click elsewhere) before Breccia has saved the new rows. (a) Every `Enter` still makes its row: you get
  `a`, `b`, `c`, a moment later, and you stay where you went (the block is not opened again). Other outline keys
  pressed before you left (`Tab`, `Alt ↑`, `Ctrl Enter`, …) still apply to their rows too; keys that would move to
  another block are dropped (R1). (b) As today: the waiting `Enter`s are dropped, every letter is kept (`a`, `bc`);
  the spec says so. (c) Leaving waits: the block stays open until the saves end (up to a second or two during a first
  index build), then `Esc` or the click takes effect. *Recommendation: (a)*: it gives what you typed, in the rows you
  typed it into (spec anti-goal §2), and it never pulls you back. (c) makes `Esc` and clicks feel stuck while a big
  folder is being indexed, and a click on another page cannot wait well.

## Global Constraints

- Spec anti-goal §2: never silently drop, reorder or reformat text the user wrote. Every letter typed ends in the row
  it was typed into, in order; no letter is lost or doubled, also when the user leaves during a save.
- Commands are unchanged: `block.split` (`at` in UTF-8 bytes of the stored text), `block.setText`, and the block
  commands `act` sends. No wire type change, so no `just types`.
- Logic with tests lives in `app/src/editor/` or `app/src/lib/` (Vitest); `App.svelte` and components have none.
- Every test must be able to fail: capture the RED run before implementing. A pin of behaviour that already holds is
  shown to fail by a temporary mutation, noted in the task report.
- e2e: assert the bytes on disk where a file changes; wait for states, never sleep (Playwright's typing `delay` is the
  reproduction, not a wait). Baseline 304 PASS lines, highest step 179; new steps 180 and 181. The counted number goes
  into `docs/STATUS.md` at the finish.
- Test baseline (plan 24's finish): Vitest 1576 tests in 138 files, core lib 53, integration 980 (3 ignored), shell 103.
- `docs/review.md` items start at 177, under a new heading `## Typing ahead follow-ups (plan 25)`. New backlog numbers
  start at 107.
- Commits: conventional subjects on `main`, push after each commit (CLAUDE.md). `feat`/`fix` subjects are changelog
  lines in plain user words, at most about 90 characters, no trailing period. No attribution lines.
- Vocabulary (`docs/vocabulary.md`): "block", "row" for a shown block, "state chip", "task"; never "status" for a state.

## Review Focus

- **`Esc` while a replayed split is in flight in the editor** (one answer came, the editor moved to the new row, a
  queued `Enter` is out again): the rest of the queue still applies. Pinned in Task 2 (`Esc while a replayed split is
  saving keeps the rest`).
- **Coming back into the row the stored replay is splitting:** no letter lost or doubled; the editor opens on the
  row's final text (R4). Pinned in Task 2 (`a click back into the row being split opens it after its split`).
- **Letters outside ASCII** (`é`, `😀`) before a queued `Enter` after leaving: the stored split's `at` is in UTF-8
  bytes, the carets in UTF-16. Pinned in Task 2 (`letters outside ASCII split in place after leaving`), with the fake
  core reading `at` as UTF-8.
- **An `Enter` inside a code fence, queued, then `Esc`:** a newline at its place, every letter kept (R5). Pinned in
  Task 2 (`a queued Enter inside a fence becomes a newline after leaving`).
- **A stored split refused** (the row deleted from outside): the replay stops, the carried text stays, no editor
  opens. Pinned in Task 2 (`a refused stored split ends the replay and keeps the text`).

---

### Task 1: The new row's caret and queued keys skip trimmed blanks (model: sonnet; review: sonnet)

**Files:**
- Modify: `app/src/editor/split.ts` (`finishSplit`, `carried`)
- Test: `app/src/editor/typeAhead.test.ts`; `app/src/editor/host.test.ts` and `app/src/lib/sync.test.ts` must still
  pass
- Modify: `docs/review.md` (heading and item 177)

**Interfaces:**
- Produces in `split.ts` (module-private, used by Task 2):
  `interface Moved { s: Splitting; t1: string; d: string; text: string; pos: number }` (the old editor's text `t1`,
  the carried text `d`, the new row's text `text` with `d` at `pos`), `carried` returning `{ text, pos }`, and
  `function caretIn(m: Moved, x: number): number` mapping an old-editor caret `x` to the new row by R6:
  - `x >= s.at + d.length`: `max(pos + d.length, text.length - (t1.length - x))`;
  - `s.at <= x < s.at + d.length`: `pos + (x - s.at)`;
  - `x < s.at`: `max(0, pos - (s.at - x))`.
- `finishSplit` uses `caretIn` for the editor's caret (today `cursor16() - s.c`, `split.ts:77`) and for every queued
  caret (today `q.at - s.c`, `split.ts:82`).

- [ ] **Step 1: RED tests** in `typeAhead.test.ts` (same fake core):
  - `a caret moved into the new row's trimmed blanks stays where it was`: `edit(1, 0)`; `ed.insert('foo  bar')`;
    caret to 3 (`ed.setText(ed.text(), 3)`); `onAction('split', { cursor16: 3 })`; caret to 6 (between `b` and `a`);
    `answerSplit()` → `ed.text()` is `'bar'`, `ed.cursor16()` is 1. Today 3.
  - `a queued Enter right of trimmed blanks splits where it was pressed`: as above, then
    `onAction('split', { cursor16: 6 })` before the answer; `drain()` → rows `['foo', 'b', 'ar']`. Today
    `['foo', 'bar', '']`.
  - Pin (follow-up 10): `a caret clicked left of a replayed Enter keeps every letter`: `pair('a')`, `pair('b')`,
    `insert('c')`, `answerSplit()`; a click to 1 in the new row (`ed.setText(ed.text(), 1)`), `insert('x')`;
    `drain()` → rows `['a', 'bx', 'c']` (plan 24 R2's `keep`). Show it can fail by a temporary mutation (for example,
    `carryOver` returning `carry` for any `t1`).
  Run `npx vitest run src/editor/typeAhead` → the first two FAIL.
- [ ] **Step 2: Implement** the interfaces above.
- [ ] **Step 3:** `npx vitest run src/editor src/lib/sync` → PASS; `just test`, `just lint` → green.
- [ ] **Step 4:** `docs/review.md`: heading `## Typing ahead follow-ups (plan 25)`, item 177: after `Enter` before text
  that starts with spaces, moving the caret into the new row while it saves (or pressing `Enter` there) lands where
  the caret was. By hand: `BRECCIA_TEST_SPLIT_DELAY=300 just dev` (PowerShell:
  `$env:BRECCIA_TEST_SPLIT_DELAY='300'; just dev`), type `foo  bar`, put the caret after `foo`, press `Enter`, `→`
  `→` `→`, `Enter` at once → rows `foo`, `b`, `ar`.
- [ ] **Step 5:** Commit `fix(app): Editor: the caret in a new row no longer lands right of where it was`.

### Task 2: Queued keys still apply after leaving the block (model: opus; review: opus)

Editor sync logic where a mistake moves or doubles the user's text; opus by its risk. Assumes Q1 (a); with (b) this
task shrinks to a spec sentence and a review item; with (c), re-plan.

**Files:**
- Modify: `app/src/editor/split.ts` (`SplitHost`, `finishSplit`, new `replayStored`),
  `app/src/editor/host.svelte.ts` (`makeSplitHost`, `apply`, `edit`, the stored-split bookkeeping)
- Test: `app/src/editor/typeAhead.test.ts` (fake core: an initial rows option, a `sent` log of commands, `at` read as
  UTF-8 bytes, an option to leave a new row out of `blocks()` while `out.page` holds it)
- Modify: `docs/spec.md` §7.2, `docs/review.md` (item 178)

**Interfaces:**
- Consumes: Task 1's `Moved`, `carried` and `caretIn`.
- Produces in `split.ts`:
  - `SplitHost.splitStored(id: BlockId, text: string, at16: number): Promise<{ id: BlockId; text: string } | 'fence' | null>`:
    sends `block.split` for block `id`, whose text is `text` (already handed to `setTextDebounced`), at
    `utf16ToUtf8(text, at16)`. Its answer opens no editor and runs no `finishSplit` (R2). Resolves the new row (its id
    from `out.focus`, its text from `out.page`'s blocks, else `blockOf`), `'fence'` for `insideFence`, null for any
    other refusal (whose notice shows as for any refused command) or a new row not found.
  - `SplitHost.actStored(id: BlockId, a: Action): void`: the command `act` sends for `a` on block `id`, without an
    editor, under `cardKey`; for the actions R1 lists. `act`'s switch is shared, not copied.
  - `export async function replayStored(h: SplitHost, id: BlockId, text: string, queue: Queued[]): Promise<void>`:
    carets in `text` (UTF-16). In order: a held delete edits `text` (one character before or after the caret; a
    surrogate pair is one character) and sends it; a held `Backspace` at 0 is a merge; a split calls `splitStored`
    and moves on in the new row with every later caret mapped by its distance from the end
    (`max(0, newText.length - (text.length - x))`); `'fence'` inserts `\n` at the caret and shifts later carets;
    other R1 keys call `actStored`; the end conditions are R1's and R5's.
  - `finishSplit`: where it returns today with a `carry` and queued keys, because no editor is here (`split.ts:75`) or
    the new row is not shown (`split.ts:65-71`), it calls `replayStored` with the new row's id (`nb` or `fresh`), its
    carried text, and the queue mapped by `caretIn`. The `keep` branch is unchanged (R3).
- In `host.svelte.ts`: a `WeakSet<Command>` of stored splits that `apply` skips; the row a stored replay is working on
  and the replay's promise, which `edit(id)` for that row awaits before opening (R4; a later `edit` call wins).

- [ ] **Step 1: RED tests** in `typeAhead.test.ts` (`a E b E c` is `pair('a')`, `pair('b')`, `ed.insert('c')`; the
  user leaves with `host.leave()` for `Esc`, or `await host.edit(other, 0)` for a click):
  - `Esc during a save keeps the queued Enters`: `a E b E c`, `leave()`, `drain()` → rows `['a', 'b', 'c']`,
    `host.editingId` null. Today `['a', 'bc']`.
  - `a click on another block during a save keeps the queued Enters and the editing there`: rows start
    `[{1, ''}, {2, 'z'}]`; `edit(1, 0)`, `a E b E c`, `edit(2, 1)`, `drain()` → texts `['a', 'b', 'c', 'z']`,
    `editingId` 2, the editor holds `'z'`.
  - `Esc while a replayed split is saving keeps the rest`: `pair` a, b, c, `insert('d')`, `answerSplit()` once,
    `leave()`, `drain()` → `['a', 'b', 'c', 'd']`.
  - `a Backspace held before leaving still deletes`: `a E b E c`, `onDelete(false, { cursor16: 3 })` → true,
    `leave()`, `drain()` → `['a', 'b', '']`.
  - `a Tab pressed before leaving is sent for its row`: `a E b E`, `onAction('indent', …)`, `insert('c')`, `leave()`,
    `drain()` → rows `['a', 'b', 'c']` and the `sent` log holds the indent command naming the id of the row `c`.
  - `a click back into the row being split opens it after its split`: `a E b E c`, `leave()`, `answerSplit()` (the
    stored split of the second row is now out), `edit(<second row>, 0)` started, `drain()` → rows `['a', 'b', 'c']`,
    the editor on the second row holds `'b'`; `insert('x')`, `drain()` → `['a', 'xb', 'c']`.
  - `letters outside ASCII split in place after leaving`: `pair('é')`, `pair('😀')`, `insert('c')`, `leave()`, `drain()`
    → `['é', '😀', 'c']` (the fake core cuts at UTF-8 bytes).
  - `a queued Enter inside a fence becomes a newline after leaving`: `a E b E c`, `leave()`, answer the first split,
    refuse the stored one with `insideFence` → `['a', 'b\nc']`.
  - `a refused stored split ends the replay and keeps the text`: as above, refused with `unknownBlock` → `['a', 'bc']`,
    no editor open.
  - Follow-up 9: `a new row the window does not show still gets the typed text and the queued Enters`: the first
    split's new row is left out of `blocks()` (in `out.page` only); `a E b E c`, `drain()` → `['a', 'b', 'c']`.
  Run `npx vitest run src/editor/typeAhead` → FAIL (the queued `Enter`s dropped). Note which cases pass at RED (the
  refusal case may) and show those can fail by mutation.
- [ ] **Step 2: Implement** the interfaces above.
- [ ] **Step 3:** `npx vitest run src/editor src/lib` → PASS; `just test`, `just lint` → green.
- [ ] **Step 4:** `docs/spec.md` §7.2, after the keys bullet: "Keys typed faster than Breccia saves the new rows are
  kept in order, each in its row, also when the block is left (`Esc` or a click elsewhere) before the saves end; the
  block is not opened again." `docs/review.md` item 178: `a Enter b Enter c` typed fast and `Esc` (or a click on
  another row) before the saves end gives the rows `a`, `b`, `c`, and the block is not opened again; `Tab` pressed in
  between still indents its row. By hand: as item 177's route, then `Esc` straight after the last letter, and once
  with a click on another row.
- [ ] **Step 5:** Commit `fix(app): Editor: Enters typed fast are kept when you leave the block before they save`.

### Task 3: The e2e step for #106, and e2e and spec tidy-ups (model: sonnet; review: sonnet)

**Files:** Modify `app/e2e/smoke.mjs` (app166's env comment, step 180 after step 178, step 179's wait),
`docs/spec.md` (follow-up 17), `docs/review.md` (item 178's "Covered by").

- [ ] **Step 1: RED.** Step 180 in page166 after step 178's `expectFile` (the split delay of 300 ms is on):
  1. `End`; `Enter`, `i`, `Enter`, `j`, `Enter`, `k` with `delay: 40` as step 178 types, then `Escape` at once →
     `expectFile('180 Enters typed fast are kept when Esc comes before they save', '- opened\n- a\n…\n- h\n- i\n- j\n- k\n', <journal>)`.
  2. Click the last row (`k`), `End`; `Enter`, `l`, `Enter`, `m`, `Enter`, `n` the same way, then click the first row
     (`opened`) at once; wait for the save state as `settled` does; `End`, type `!` →
     `expectFile('180 … and when a click on another row comes before they save', '- opened!\n- a\n…\n- k\n- l\n- m\n- n\n', <journal>)`.
     The `!` in the first row shows the editor stayed where the click put it.
  If `expectFile`'s 3 s is short behind the delayed splits, wait on page166's save state first (as step 178 does).
  Show RED: with Task 2's commit in place, check out Task 2's code files from its parent
  (`git checkout <T2>^ -- app/src/editor/split.ts app/src/editor/host.svelte.ts`), run `just e2e`, note the wrong
  bytes (expected `- i\n- jk\n` for part 1), restore with `git checkout HEAD -- <files>` (ruling F5 of plan 24;
  nothing reverted or committed).
- [ ] **Step 2:** A comment at app166's `BRECCIA_TEST_SPLIT_DELAY` (smoke.mjs:6226): steps 178 and 180 need the
  delay for the app's whole life (follow-up 12). Follow-up 14: scope step 179's `.cm-content` wait
  (smoke.mjs:5091) to the note row's block.
- [ ] **Step 3:** Follow-up 17 in `docs/spec.md`: backticks around `Ctrl Z` at line 281 and wrap that bullet and the
  §7.5 "Rename" line (420) to 120 columns; no other line changes. Item 178 in `docs/review.md` gets "Covered by e2e
  step 180."
- [ ] **Step 4:** `just e2e` → all PASS (304 + step 180's lines; count them), `just lint`. Commit
  `test(app): an end-to-end step for leaving a block while its new rows save`.

### Task 4: A second right-click on another chip keeps the focus (model: opus; UI integration; review: opus)

**Files:** Modify `app/e2e/smoke.mjs` (step 181, after step 179 in the main app); `app/src/App.svelte`
(`onContextMenu`) only if step 181 fails; `docs/review.md` (item 179) only if code changes.

- [ ] **Step 1: RED attempt.** Step 181 on the page `State list 179` after step 179 (its task is DONE; the journal
  day's linked reference `call` is a task): click the `note 179` row, `End`; right-click the task's chip → the list
  opens; right-click the linked reference's chip → the list is open again (for that task); `Escape` → closed; type
  `y` → `expectFile('181 a second right-click on another chip gives the focus back to the edited block', '…- note 179xy\n', file179)`.
  Run `just e2e`.
- [ ] **Step 2a, if it fails:** in `onContextMenu`, a right-click while the list is open keeps `stateFocus` as the
  first right-click saved it (the focus may sit inside the closing list). Rerun → PASS. `docs/review.md` item 179:
  right-click a chip, then another chip, then `Esc` → typing goes on in the block being edited. Commit
  `fix(app): Set to list: a second right-click on another chip no longer loses the typing place`.
- [ ] **Step 2b, if it passes:** no code change (R7). Show the step can fail by a temporary mutation
  (`stateFocus = null` in `onContextMenu`), note it in the report. Commit
  `test(app): an end-to-end step for a second right-click on another state chip`.

### Task 5: Unit tests that time out under load (model: sonnet; review: sonnet)

**Files:** Modify `app/vite.config.ts` (the Vitest projects), `app/src/lib/theme.test.ts` (per-test timeouts).

- [ ] **Step 1: Measure** (the RED evidence): `npx vitest run --reporter=verbose` in `app/`, once alone and once
  while `cargo test --workspace` runs; record the ten slowest tests and their times, and confirm the three files'
  slow tests are the ones that spawn processes or sweep hues. A test qualifies when it takes over half the 5 s budget
  under load; note any other file that qualifies.
- [ ] **Step 2:** A third Vitest project `scripts` with `include: ['scripts/**/*.test.mjs']` and `testTimeout: 30_000`
  (every script test spawns `git`, `git-cliff` or `node`); the `unit` project excludes `scripts/**`. In `theme.test.ts`
  the hue and vividness sweeps (`every custom hue is readable in every theme`, the vivid sweeps,
  `every vividness is readable in every theme`) get a 30 s timeout with a comment: CPU-bound, slow under a full
  parallel run. No retries, no sleeps (R8). Every other test keeps 5 s.
- [ ] **Step 3:** `just test` twice → green; the Vitest count is unchanged (1576 + Tasks 1 and 2's new tests).
  Commit `test(app): give the script tests and the colour sweeps room under a busy test run`.

## Finishing (controller)

`just test`, `just lint`, `just e2e` (count the PASS lines, highest step 181); write
`docs/plans/2026-12-08-25-typing-ahead-follow-ups-followups.md`; backlog: #106 stays in `docs/backlog.md` as partly
closed (leaving fixed in plan 25; the click into the old text, R3, open), new #107 "macOS: `Ctrl`+click on a state
chip does not save the focus" (follow-up 4: save it on `contextmenu` with `Ctrl` held, with the macOS port); update
`docs/STATUS.md` (plan 25 row, "Next", test baseline); delete the workspace's scratch files except `progress.md` and
`plan-path`; report to the owner (what was built, verification, rulings with their cost if wrong, open items).

Open follow-ups checked: plan 17's follow-up 3 (focus edge cases in the task menu) is near Task 4 but not taken; Task 4
must not make it worse.

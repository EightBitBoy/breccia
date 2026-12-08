# Plan 24: Fast typing with Enter, and setting a task's state from its chip Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Letters and `Enter`s typed faster than the core answers each land in their own row, in order (backlog #102,
spec anti-goal §2). A right-click on a task's state chip opens a short "Set to" list of the other states (backlog #105).

**Architecture:** #102 is a window-only bug in the split carry-over (`app/src/editor/split.ts`, `lib/sync.ts`): a
split replayed from the queue must take the user's typing at the user's caret, not at the split caret. A Vitest test
with a fake core reproduces it; a shell test hook (`BRECCIA_TEST_SPLIT_DELAY`) lets an e2e step reproduce it in the
real WebView. #105 needs no core change: the list sends `blocks.setState`, which the slash menu already uses, from a
new menu component opened by a capture-phase `contextmenu` handler on `.block .content .st`.

**Tech Stack:** Svelte 5 + TypeScript, CodeMirror 6, bits-ui, Vitest; Rust (the Tauri shell, `app/src-tauri`);
Playwright e2e over WebView2 (`app/e2e/smoke.mjs`).

**Spec:** this plan's "Owner decisions" (binding once filled in), `docs/spec.md` (§2 anti-goals, §7.2 editing and the
task menu, §7.5 task states, §7.6 boards), `docs/backlog.md` #102 and #105, `docs/backlogged.md` #1 (the older, accepted
form of #102).

## Summary for the owner (plain words)

**#102, letters in the wrong row.** When you type a letter, press `Enter`, type the next letter and so on faster than
Breccia can save each new row (this happens while a big folder is being indexed for the first time), letters end up
in the wrong rows: some rows stay empty and the last row collects several letters. Nothing is lost, but text lands
where you did not put it. The cause is found (below): while Breccia replays an `Enter` you pressed during an earlier
save, it puts the typing point back at that `Enter`'s place instead of where you are typing, so the next letters go
in before text that belongs to later rows. The fix keeps your typing point where it is. A test reproduces the bug
first, in the window's logic and in the real app (with a test switch that makes every new row save slowly).

**#105, set a task's state from its chip.** A right-click on a task's state chip (the coloured `TODO`, `DOING`, …)
opens a short list headed "Set to" with every other state, coloured as in the slash menu. A pick sets that state at
once, with the same `created::` and `done::` lines as `Ctrl Enter` or the slash menu write, and `Ctrl Z` undoes it.
A left-click on the chip still steps to the next state, and a right-click elsewhere in a task row still opens the task
menu ("Set due date…").

The tasks:

1. Fix #102 in the window's logic, test first (a fake core that answers late).
2. A test switch that slows every new row's save, and an end-to-end step that types fast and checks the file.
3. The "Set to" list on the state chip.
4. An end-to-end step for the list, checking the file.
5. The spec, the word list, the review items and the e2e count.

## State

Written 2026-12-07 at commit `d1098ee` (after 1.10.0). The owner answered Q1 to Q6 on 2026-12-08.

## Root cause of #102 (checked while writing)

Reproduced on 2026-12-07 with a throw-away Vitest probe (kept outside the repository: a fake core that applies
`block.setText` and `block.split` in order and answers each split only when the test says so). Twelve letters, each
followed by `Enter`, with one answer after every three letter-and-Enter pairs, gave the rows
`a, b, g, h, i, j, "", "", "", "", k, l, cdef` instead of `a … l` and one empty row: the bug of the 5,000-page run
(`docs/perf/2026-11-25-baseline.md`, "Found while measuring"), letters moved down, empty rows, the rest gathered in the
last row. The core plays no part; the probe has none.

How it goes wrong (line numbers at `d1098ee`):

- While a split is in flight, the old editor keeps the keys: letters stay in it (`host.svelte.ts:563` does not send
  them), and an `Enter` is queued with its caret (`host.svelte.ts:571`).
- When the answer comes, `finishSplit` (`split.ts:49`) moves the text typed at the split caret into the new block and
  replays the queued keys there (`split.ts:80`). `replay` (`split.ts:105`) puts the caret at each queued key's caret
  (`split.ts:111`). A queued `Enter` starts a new split, and `replay` then returns at once (`split.ts:128-134`): the
  line that puts the caret back where the user was (`split.ts:136`) never runs. It only stores that place in
  `s.resume`.
- The user goes on typing while that replayed split is in flight. The letters go in at the replayed split's caret,
  that is before the text that belongs to the rows after it, not at the end where the user is typing.
- When that answer comes, `carryOver(t0, c, t1)` (`lib/sync.ts:149`) treats whatever sits at the split caret `c` as
  typed there and moves it to the new block, and `s.resume` is used only when nothing was typed (`split.ts:75`). The
  queued `Enter`s, whose carets were taken before those letters went in, then cut the text in the wrong places. The
  caret floor (`host.svelte.ts:584`) and the held delete (`host.svelte.ts:578`) use the same split caret `c`.

So the root cause is one wrong assumption: during a split replayed from the queue, the place where the user types is
not the split caret but the caret the user had (`resume`). The fix (Task 1) makes that place part of the split
(`Splitting.at`), keeps the editor's caret there, and lets the carry-over look for the typing there.

## Owner decisions (2026-12-07)

Binding. The scope: backlog #102 and #105 (owner, 2026-12-07). Answers given 2026-12-08, all as recommended:

- Q1 (a): the list opens on the chip only; a right-click elsewhere in a task row keeps today's task menu.
- Q2 (a): every other state in Settings order, coloured, under a "Set to" heading; the current one left out; no
  "No state" item.
- Q3 (a): wherever a left-click on the chip works: journal days, pages, linked references and an open card.
- Q4 (a): board cards stay as they are.
- Q5 (a): no new key.
- Q6 (a): typing ahead stays, fixed; no key is ignored.

## Rulings made while writing the plan

Binding unless the owner overrides them at review. "Cost if wrong" is what changes later.

- **R1. #102 is fixed in the window, not by slowing typing down.** No key is refused or held longer than today. Cost if
  wrong: none for the file.
- **R2. A click into the old text during a split keeps today's rule.** If the user clicks (the pointer is free, the
  keyboard is not) into text before their typing place and types there, the carry-over finds no clean insert and the
  old block keeps the text, as today (`carryOver`'s "keep"; closed #1 accepted this). Cost if wrong: a rare duplicate,
  as today.
- **R3. The test switch.** `BRECCIA_TEST_SPLIT_DELAY=<ms>`: every `block.split` answers that many milliseconds late,
  after the session lock is released, so other commands wait behind it as they do during the first index build. A
  test hook, never set in normal use, listed in `CLAUDE.md` next to `BRECCIA_TEST_OPEN_DELAY`. e2e sets it only for the
  second app of step 166 (which presses no `Enter`), and step 178 runs in that app, so no other step slows down. Cost
  if wrong: one more app start if a later step needs its own.
- **R4. The perf-scale pacing.** `just perf-scale` keeps waiting for each new row before the next letter (it measures
  times, not this bug). Cost if wrong: none.
- **R5. The list sends `blocks.setState`.** The same command as the slash menu, so the core writes the same lines:
  the first state adds `created::`, a finished state adds `done::` (kept if there), an unfinished one removes it, any
  change of state removes `archived::` (the task comes back from the archive), a finished state removes `priority::`.
  Only that block changes; its children keep their states (§7.6). One `Ctrl Z` undoes it. No core change. Cost if
  wrong: none.
- **R6. A right press clears a block selection first** (it does today: `App.svelte` `onPointerDown`), so the list
  always acts on the one task whose chip was right-clicked. Cost if wrong: a later "set all selected" item.
- **R7. Typing in another block goes first.** The pick goes through `app.exec`, and the client sends pending text
  before any command, so a block being edited keeps its text; editing stays where it was (a press on a block does not
  leave the editor). Cost if wrong: none.
- **R8. Not in the editor, not on dailies.** In the block being edited the keyword is text, so a right-click there
  keeps the native menu (cut, copy, paste); the slash menu sets a state there. Dailies have no state and no chip, so
  the Dailies view and its `done::` lines are not touched. Cost if wrong: none.
- **R9. A keyword that is no longer a state** shows no chip, so no list. A state removed in Settings while the list
  is open: the pick is refused by the core (`unknownState`, shown as a notice) and nothing is written. Cost if wrong:
  none.
- **R10. Accessible names.** Each item is announced "Set to DOING" (its `aria-label`), the heading is not an item, and
  the menu is keyboard-navigable once open (arrows, `Enter`, `Esc`), as bits-ui menus are. `Esc` or a click outside
  closes it and gives the focus back to where it was before the right-click (as the task menu does). Cost if wrong:
  one attribute.

## Questions for the owner

Ask one at a time, with the options; the recommendation is marked.

- **Q1 (#105). Where the list opens.** (a) Its own small menu on the chip only; a right-click elsewhere in the task row
  still opens the task menu with "Set due date…" alone. (b) One task menu for the whole row: the states and
  "Set due date…" together, wherever the row is right-clicked. (c) Both: the chip opens the list, and the row's task
  menu gets a "Set state" submenu too. *Recommendation: (a)*: your words in the backlog, and the chip is the place
  where the state is shown; (b) makes the due-date menu longer for everyone.
- **Q2 (#105). What the list holds.** (a) Every state from Settings > Task states in their order, finished ones and
  ones outside the cycle included, the current one left out, each as its coloured keyword under a "Set to" heading.
  (b) As (a), plus a last item "No state" that removes the keyword (what `Ctrl Shift Enter` does). (c) As (a), but the
  current state shown too, ticked and greyed out. *Recommendation: (a)*, as you described it; removing a state stays
  `Ctrl Shift Enter` or deleting the word.
- **Q3 (#105). Where it works.** (a) Wherever a left-click on the chip steps the state today: journal days, pages,
  linked references and an open card on a board. (b) Only in journal days and on pages, where the task menu is (linked
  references and an open card have no task menu, §7.2). *Recommendation: (a)*: the chip then behaves the same
  everywhere it can be clicked.
- **Q4 (#105). Board cards.** A card shows no chip (its column is its state), and its card menu already has
  "Move to DOING" and the like for the board's other columns. (a) Leave cards as they are. (b) The card menu gets
  "Set to…" with every state, also states that are not columns of this board (the card then leaves the board).
  *Recommendation: (a)*.
- **Q5 (#105). The keyboard.** (a) Nothing new: in the editor the slash menu (`/`), `Ctrl Enter` and `Ctrl Shift Enter`
  already set states, and a card's state moves with its menu. (b) A new key in the editor that opens the "Set to" list
  at the caret. *Recommendation: (a)*: the slash menu already lists every state at the caret.
- **Q6 (#102). Typing ahead while a row is saved.** (a) Keep typing ahead as now, fixed: letters and `Enter`s typed
  while earlier rows are still saving go into their own rows, in order, as the answers come; you never wait.
  (b) Ignore an `Enter` pressed while the previous `Enter` is still saving (simpler, but fast typing would then join
  lines into one row). *Recommendation: (a)*.

## Global Constraints

- Spec anti-goal §2: never silently drop, reorder or reformat text the user wrote. For #102 that is the bug itself:
  every letter typed must end in the row it was typed into, in order; no letter may be lost or doubled.
- Commands are unchanged: `block.split`, `block.setText` and `blocks.setState` (`{ type: 'blocks.setState', ids:
  [id], keyword }`). No wire type changes, so no `just types`.
- The test switch is `BRECCIA_TEST_SPLIT_DELAY`, a whole number of milliseconds; anything else is ignored with the log
  line `BRECCIA_TEST_SPLIT_DELAY must be a number of milliseconds; ignored`.
- The list's heading is `Set to`; each item shows the keyword and is named `Set to <KEYWORD>`. `data-testid`s:
  `state-menu` on the menu (with a `data-state-menu` attribute for `onPointerDown`'s skip list), `state-menu-item` with
  `data-state="<KEYWORD>"` on each item.
- Every test must be able to fail: capture the RED run before implementing. A pin of behaviour that already holds is
  shown to fail by a temporary mutation, noted in the task report.
- Logic with tests lives in `app/src/lib/` or `app/src/editor/` (Vitest); components and `App.svelte` have none.
- No colour literals or `color-mix` outside `app/src/styles/tokens.css`; the items reuse `.st[data-color]`.
- e2e: assert the bytes on disk where a file changes; wait for states, never sleep (a typing pace through Playwright's
  `delay` option is the reproduction, not a wait). Baseline 299 PASS lines, highest step 177; new steps 178 and 179.
  The counted number goes into `docs/STATUS.md`.
- Commits: conventional subjects on `main`, push after each commit (CLAUDE.md). `feat`/`fix` subjects are changelog
  lines in plain user words, at most about 90 characters, no trailing period. No attribution lines.
- `docs/review.md` items start at 175, under `## Fast typing and the state list (plan 24)`. New backlog numbers start
  at 106.
- Vocabulary: "state", "task", "card", "block"; new: "state chip" (Task 5). Never "status" for a state in the app's
  texts.

## Review Focus

- **Answers arriving at any pace.** Letters and `Enter`s with an answer after every 1, 2, 3 or 4 key pairs, and all
  answers only at the end: every letter in its own row, in order, one empty row at the end. Pinned in Task 1
  (`typeAhead.test.ts`, one case per pace).
- **`Backspace` while a replayed `Enter` is still saving,** before any new letter: it deletes the letter before the
  caret in the row being typed into, and no other row changes. Pinned in Task 1 (`a Backspace at the typing place during a
  replayed split is held for the new block`).
- **A replayed `Enter` inside a code fence** (the core refuses the split as `insideFence`): the newline goes in at the
  replayed caret and every letter typed meanwhile stays. Pinned in Task 1 (`a refused replayed split inside a fence
  keeps every letter`).
- **A right-click on a chip while another block is being edited:** the edited block's text reaches the file, the task
  gets the picked state, both files are right. Pinned in Task 4 (step 179, part 3).
- **A state renamed or removed in Settings, then the chip right-clicked:** the list shows the states as they are now,
  never the old keyword, and the current keyword is left out even when it is no longer a state. Pinned in Task 3
  (`stateChoices` cases).

---

### Task 1: Typing ahead lands in the right rows (model: opus; review: opus)

Editor sync logic where a mistake moves the user's text; opus by its risk, though it has no UI.

**Files:**
- Modify: `app/src/lib/sync.ts` (`carryOver`, `Carry`), `app/src/editor/split.ts` (`Splitting`, `finishSplit`,
  `replay`, `splitFailed` if needed), `app/src/editor/host.svelte.ts` (`split`, `caretFloor`, `onDelete`),
  `app/src/editor/mount.testing.ts` (`deleteChar`)
- Create: `app/src/editor/typeAhead.test.ts`
- Test: `app/src/lib/sync.test.ts`, `app/src/editor/host.test.ts` (existing split tests must still pass)

**Interfaces:**
- Produces in `sync.ts`: `export type Carry = { kind: 'carry'; d: string; at: number } | { kind: 'keep'; text: string }`
  and `export function carryOver(t0: string, c: number, t1: string, at: number = c): Carry`: when `t1` is `t0` with
  `d` inserted at `at` (`t1` starts with `t0[..at]` and ends with `t0[at..]`), `{ kind: 'carry', d, at: at - c }`
  (`at - c` is where `d` goes in the new block); otherwise the `keep` rule of today, unchanged.
- Produces in `split.ts`: `Splitting.at: number` ("where the user types while this split runs: the split caret `c`
  for a fresh split, the user's caret for one replayed from the queue"), replacing `resume?`. `finishSplit` builds the
  new block's text as `nb.text` with `r.d` inserted at `min(r.at, nb.text.length)` and puts the caret at
  `live - s.c`. `replay`, when a replayed key starts a split `s`: `s.queued.push(...queue)`, `s.at = max(s.c, resume)`,
  and the editor's caret goes back to `resume` before it returns.
- `host.svelte.ts`: a fresh split sets `at: c`; `caretFloor` answers `s.at`; `onDelete` holds against `s.at`
  (`heldDelete(key, cursor16, s.at)`).

- [ ] **Step 1: RED tests.**
  - `typeAhead.test.ts`: a fake core inside the test (no `host.test.ts` globals): rows `{ id, text }`; its
    `setTextDebounced` keeps the latest text per id; its `run` moves that pending text into a FIFO first (as
    `lib/api.ts` `run` does), then the command; `serve()` takes one entry: a text sets the row, a `block.split` cuts
    the row at `at` (ASCII, so UTF-8 equals UTF-16), inserts the new row after it with the next id, answers
    `emptyOutput({ focus: { id: new, at: 0 } })` and calls `host.apply(cmd, out, true)`; `blocks()` returns the rows
    as `BlockView`s; `fakeMount` from `mount.testing.ts`; after each `serve`, let the host's background steps run (a
    few `await new Promise(r => setTimeout(r, 0))`). Start from `[{ id: 1, text: '' }]`, `host.edit(1, 0)`. For each
    letter of `abcdefghijkl`: `ed.insert(letter)`, `hooks.onAction('split', { cursor16: ed.cursor16() })`, and
    `serve()` after every `n`-th pair; then serve and flush until the FIFO is empty.
    - `each letter lands in its own row when answers come after every ${n} key pairs` for `n` = 1, 2, 3, 4 and 12
      (all at the end): rows' texts equal `['a', …, 'l', '']`. Today `n = 3` gives
      `a, b, g, h, i, j, "", "", "", "", k, l, cdef`.
    - `typing during a replayed split goes in at the user's caret`: two pairs `a`/Enter, `b`/Enter, type `c`; serve
      the first split; the editor (new row) holds `bc` with the caret at 2 and `hooks.caretFloor()` is 2; type `d` →
      the editor holds `bcd`, not `bdc`.
    - `a Backspace at the typing place during a replayed split is held for the new block`: as above, but before `d`
      a Backspace at the caret: `hooks.onDelete(false, { cursor16: 2 })` returns true (held; the fake editor is left
      as is); then type `d` and serve everything → rows `['a', 'b', 'd']` (the user typed a, Enter, b, Enter, c,
      Backspace, d). Today `onDelete` returns false at 2 (the floor is the split caret 1). For the replay to delete,
      `fakeMount`'s `deleteChar` must delete one character before (or after) the caret and call `onChange`, as
      CodeMirror does (today it does nothing); add that to `mount.testing.ts`.
    - `a refused replayed split inside a fence keeps every letter`: the fake core refuses the second split with
      `insideFence` (reject with an error whose code is `insideFence`); every letter typed is still in the rows'
      texts, in order.
  - `sync.test.ts`: `carryOver('fg', 1, 'fgh', 2)` → `{ kind: 'carry', d: 'h', at: 1 }`; `carryOver('fg', 1, 'fg', 2)`
    → `{ kind: 'carry', d: '', at: 1 }`; `carryOver('d', 1, 'def')` → `{ kind: 'carry', d: 'ef', at: 0 }` (the old
    call, now with `at: 0`); `carryOver('fg', 1, 'fhg', 2)` → `{ kind: 'keep', text: 'fh' }`.
  Run `npx vitest run src/editor/typeAhead src/lib/sync` → FAIL (wrong rows; `at` missing).
- [ ] **Step 2: Implement** the interfaces above. Keep `splitFailed`'s fence rule: it inserts the newline at the split
  caret and replays the queue; check it with the fence test and adjust only what that test needs.
- [ ] **Step 3:** `npx vitest run src/editor src/lib/sync` → PASS; `just test`, `just lint` → green. Commit
  `fix(app): Editor: letters typed fast between Enters no longer land in the wrong row`.

### Task 2: A slow split switch and the e2e step for #102 (model: sonnet; review: sonnet)

**Files:**
- Modify: `app/src-tauri/src/lib.rs` (the `App` field, reading the variable, a unit test),
  `app/src-tauri/src/commands.rs` (`run_blocking`: the wait), `app/e2e/smoke.mjs` (app166's env, step 178),
  `CLAUDE.md` (the environment variable list), `docs/review.md` (item 175)

**Interfaces:**
- Produces: `fn test_delay(var: Option<OsString>, name: &str) -> Option<Duration>` in `lib.rs` (what `open_delay` does
  today, with the variable's name in the log line); `open_delay` becomes a call to it. `App.split_delay:
  Option<Duration>` from `BRECCIA_TEST_SPLIT_DELAY`. In `run_blocking`, after the session lock is released and the
  result is `Ok`, a `block.split` sleeps `split_delay` (decide "is a split" before `request` is moved).

- [ ] **Step 1: RED:** `split_delay_needs_milliseconds` in `lib.rs`'s tests (`None`, `""`, `"3s"` → `None`;
  `"300"` → 300 ms), and step 178 in `smoke.mjs`: app166 gets `BRECCIA_TEST_SPLIT_DELAY: '300'`; after step 166's
  `expectFile`, in the same page, `End`, then `Enter` and the letters `a` to `h` typed with Playwright's `delay: 40`
  (`Enter`, `a`, `Enter`, `b`, …, `Enter`, `h`; check that `keyboard.type` with `\n` presses `Enter`, else use
  `press`), then `expectFile('178 letters typed fast between Enters each land in their own row', '- opened\n- a\n- b\n- c\n- d\n- e\n- f\n- g\n- h\n', <today's journal>)`.
  If `expectFile`'s 3 s is too short behind eight delayed splits, wait for the save state first, as `settled` does.
  Show the step fails without Task 1: with this task's changes in place, undo Task 1's commit in the working tree
  only (`git revert --no-commit <task-1 sha>`), run `just e2e`, note the wrong bytes in the report, then
  `git revert --abort` (never commit the revert). Run `cargo test -p breccia split_delay` → FAIL before the code.
- [ ] **Step 2:** Implement. `CLAUDE.md`: a line under "Environment variables" after `BRECCIA_TEST_OPEN_DELAY`:
  "`BRECCIA_TEST_SPLIT_DELAY=<ms>`: every `block.split` answers this much later, as during a slow first index build
  (a test hook: e2e step 178 uses it; never set it in normal use)."
- [ ] **Step 3:** `docs/review.md`: new heading `## Fast typing and the state list (plan 24)` with item 175: letters
  typed fast with `Enter` between them land in their own rows, also while the first index build runs. Covered by e2e
  step 178. By hand: open a big folder for the first time (or `just perf-scale` with its row wait removed locally) and
  type `a`, `Enter`, `b`, `Enter`, … quickly; every letter in its own row.
- [ ] **Step 4:** `cargo test --workspace`, `just lint`, `just e2e` (299 + the new PASS lines; count them). Commit
  `test(app): an end-to-end step for fast typing with Enter while rows save slowly`.

### Task 3: The "Set to" list on the state chip (model: opus; UI integration; review: opus)

**Files:**
- Create: `app/src/lib/stateMenu.ts`, `app/src/lib/stateMenu.test.ts`, `app/src/components/StateMenu.svelte`
- Modify: `app/src/lib/dom.ts` (`installDom` gets a capture-phase `contextMenu` handler), `app/src/App.svelte` (the
  handler, the menu, `[data-state-menu]` in `onPointerDown`'s skip list), `app/src/styles/app.css` (the heading and
  items, reusing `.st[data-color]`)

**Interfaces:**
- Produces in `stateMenu.ts`:
  - `export function stateChoices(states: readonly StateView[], current: string): StateView[]`: the states in
    Settings order without `current` (Q2 (a); with (b) or (c) the owner's answer changes this function only).
  - `export function stateItemLabel(keyword: string): string` → `Set to ${keyword}`.
  - `export interface StateMenuAt { id: BlockId; current: string; box: Box }`.
- `StateMenu.svelte` props: `at: StateMenuAt | null` (null = closed), `states: StateView[]`,
  `onpick: (id: BlockId, keyword: string) => void`, `onclose: () => void`. Built on bits-ui (a controlled
  `DropdownMenu` with `customAnchor` at `box`, as `LinkColorMenu`'s picker anchors its `Popover`; check the version in
  `package.json` supports it, else use a `ContextMenu` the same way `DailiesView` does). Heading "Set to" (not an
  item), then one item per `stateChoices`, each `<span class="st" data-color=…>KEYWORD</span>`.
- `App.svelte`: the `contextMenu` handler finds `.block .content .st` under the target, outside `.editor-slot` (and,
  if the owner answers Q3 (b), inside `.link-zone` only); it takes the row's `data-block-id` and the chip's text as
  `current`, calls `e.preventDefault()` and `e.stopPropagation()` (so `LinkColorMenu`'s trigger never opens), keeps
  the focus to give back (as `LinkColorMenu` keeps `taskFocus`), and opens the menu at the chip's box. A pick calls
  `app.exec({ type: 'blocks.setState', ids: [id], keyword })`.

- [ ] **Step 1: RED tests** in `stateMenu.test.ts`: with the default states (TODO, DOING, WAITING, DONE),
  `stateChoices(states, 'TODO')` → DOING, WAITING, DONE in that order; `'DONE'` → TODO, DOING, WAITING; a current
  keyword that is not a state (`'LATER'`) → all four; states reordered in Settings (DONE first) → that order;
  `stateItemLabel('DOING')` → `'Set to DOING'`. Run `npx vitest run src/lib/stateMenu` → FAIL.
- [ ] **Step 2:** Implement `stateMenu.ts` → PASS. Then the component and the wiring. A left-click on the chip still
  steps the state (`onAnchorClick`, unchanged); a right-click elsewhere in a task row still opens the task menu; a
  right-click in the editor keeps the native menu; a press on the open list leaves the edited block alone. The list
  closes on a pick, `Esc` or a click outside, and the focus goes back to where it was (R10).
- [ ] **Step 3:** `just test`, `just lint`, `just e2e` (nothing broken), then a look in `just dev`: a task in the
  journal, on a page, in linked references and in an open card (per Q3), light and dark themes, zoom 125 %, the list
  near the window's bottom edge (it flips up). Commit
  `feat(app): Tasks: right-click a task's state to set it to any other state`.

### Task 4: The e2e step for the list (model: sonnet; review: sonnet)

**Files:** Modify `app/e2e/smoke.mjs` (step 179, after step 177 in the main app).

- [ ] **Step 1:** Write the step. It reads the states the e2e folder has at that point (earlier steps change them)
  and uses those names; it must fail against a build without Task 3 (note how in the report):
  1. From outside write a page `pages/State list 179.md` with `- TODO step 179\n`; open it; right-click the row's
     `.st` → `state-menu` shows; its `state-menu-item`s' `data-state`s equal the states without `TODO`, in order.
     Click the one for an unfinished state other than TODO (WAITING by default) → `expectFile` `- WAITING step 179\n`.
  2. Right-click the chip, `Esc` → the menu closes, the file is unchanged (wait for the menu's closed state, then
     compare the bytes). Right-click the row's text away from its chip → the task menu (`data-task-menu`) opens, not
     the state list; close it.
  3. Click into another block's text on the page and type `x`; right-click the task's chip and pick the finished state
     (DONE by default) → the file holds the typed `x` in its row and `- DONE step 179\n  done:: [[<today>]] @TIME@\n`
     (match the time with the pattern earlier `done::` steps use).
  4. If the owner answered Q3 (a): the same right-click in the page's linked references on a journal day that links
     to it opens the list too.
- [ ] **Step 2:** `just e2e` → all PASS; count them for `docs/STATUS.md`. Commit
  `test(app): an end-to-end step for setting a task's state from its chip`.

### Task 5: Spec, word list, review items and the e2e count (model: sonnet; review: sonnet)

**Files:** `docs/spec.md`, `docs/vocabulary.md`, `docs/review.md`, `docs/STATUS.md` (the test baseline line only)

- [ ] **Step 1:** `docs/spec.md` §7.5: after the `Ctrl Enter` bullet, a bullet "**Set to.** A click on a task's state
  chip steps to the next state; a right-click opens a short list headed "Set to" with every other state …" (Q1 to Q5 as
  answered, R5, R8, R10); §7.2's task menu sentence notes the chip has its own menu (Q1). §7.6 only if Q4 is (b).
  No `docs/format.md` change: the file format is unchanged.
- [ ] **Step 2:** `docs/vocabulary.md`, "Tasks and boards": a row **state chip**: "The coloured keyword at the start
  of a task (TODO, DOING, …), shown as a small label. A click steps to the next state; a right-click opens "Set to"." |
  "Page view, journal, linked references". The **state** row's "Where" adds "the state chip".
- [ ] **Step 3:** `docs/review.md` under plan 24's heading: item 176, the "Set to" list (where it opens, what it
  lists, the lines it writes, `Ctrl Z`; covered by e2e step 179; by hand: a task in each place of Q3, light and dark,
  `Esc` and a click outside give the focus back); one question item per answer the owner gave differently from the
  recommendation, if any.
- [ ] **Step 4:** `docs/STATUS.md` "Test baseline": the e2e PASS count from Task 4 and "the highest step is 179".
  Commit `docs: the state chip's Set to list in the spec, the word list and the review list`.

## Finishing (controller)

`just test`, `just lint`, `just e2e`; move backlog #102 and #105 to `docs/backlogged.md` as done ("(done 2026-12-xx,
plan 24)"); write `docs/plans/2026-12-07-24-fast-typing-and-state-list-followups.md`; update `docs/STATUS.md` (plan 24
row, "Next", test baseline); delete the workspace's scratch files except `progress.md` and `plan-path`; report to the
owner (what was built, verification, rulings with their cost if wrong, open items).

Open follow-ups checked: none of plans 18, 19 and 23 touches the split code or the state chip. Plan 17's follow-up 3
(focus edge cases in the task menu) is near Task 3's code but is not taken: it is untested focus behaviour of the
task menu, not the new list; Task 3 must not make it worse.

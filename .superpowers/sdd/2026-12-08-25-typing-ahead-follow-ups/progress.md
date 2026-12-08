# SDD ledger — plan: docs/plans/2026-12-08-25-typing-ahead-follow-ups.md

Started 2026-12-08 on main at 474f81d. Spec: docs/spec.md. Owner answered Q1 (a) and approved on 2026-12-08.

## Pre-flight (opus, 2026-12-08)

# Plan 25 pre-flight scan

Scanned at HEAD `474f81d` (code identical to the plan's `63d8d94`; only the plan file differs). Read: the plan,
`split.ts`, `host.svelte.ts`, `lib/sync.ts` (`carryOver`, `afterOutput`), `lib/commands.ts` (kinds), `lib/cardKeys.ts`,
`lib/app.svelte.ts:1510`, `typeAhead.test.ts`, `edit.rs:220-229`, `commands.rs:235`, `smoke.mjs` (steps 166/178/179),
`vite.config.ts`, `theme.test.ts`, `App.svelte:132-159`, spec §7.2/§7.5, plan 24's follow-ups and ledger F1-F12.

**Verdict: not clean.** The #106 design is sound in shape (stored replay one answer at a time, FIFO keeps setText before
split, carry then replay cannot double text), but it has one hole that breaks R2 and can move the editor (P1), a test
that cannot pass as written (P2), a fake core that cannot catch P1 (P3), and gaps in R4 that can lose letters (P4).

## Facts checked against the code

All line references in "Root cause of #106" hold: `host.svelte.ts` 365-368, 422, 563, 569, 571, 644, 660; `split.ts`
52, 57-64, 65-71, 75, 77, 82, 89, 117; `lib/sync.ts:149`; `edit.rs:226`; `commands.rs:235`. `smoke.mjs:6226`
(`BRECCIA_TEST_SPLIT_DELAY`) and `:5091` (unscoped `.cm-content` wait) hold. Highest step 179, 304 PASS lines
(STATUS.md:345), review items end at 176, backlog at 106 (backlogged at 105), 138 Vitest files: all hold. Vitest
projects are `unit` and `client` with no `testTimeout` (`vite.config.ts:19-22`). Spec line 281 (unquoted `Ctrl Z`,
149 chars) is in §7.2, not §7.5 as follow-up 17 said; the plan's line number is right. Line 420 is 121 chars.

Wrong or stale:
- `edit.rs:225` also trims the **old** row's trailing blanks (`text[..at].trim_end_matches`). The fake core trims only
  the new row's leading blanks. No planned test depends on it (P10).
- Step 178 does not wait on the save state; it relies on `expectFile` alone (Task 3 says "as step 178 does").
- Task 5: "every script test spawns `git`, `git-cliff` or `node`" is false (`docs.test.mjs`, `cliff_tag_pattern`, ...
  read files only); harmless for the change. "The vivid sweeps" names no test; `vivid shades: pinned values` is a pin.
- Task 4's expected bytes: after step 179, `file179` holds a `done:: [[today]] TIME` line, so step 181 needs
  `expectFileLike`, not `expectFile`.
- Q1 (b) says "the spec says so" about dropped Enters; the spec says nothing about it (moot, Q1 is (a)).

## Pairs of tasks sharing a file or interface

| Pair | Shared | Producer gives | Consumer expects | Finding |
|------|--------|----------------|------------------|---------|
| T1 → T2 | `split.ts` `Moved`, `carried` → `{text,pos}`, `caretIn` | R6 mapping from the old editor's carets | queue mapped by `caretIn` before `replayStored` | Agrees. Checked by hand: `foo  bar` caret 6 → 1; `a E b E c` caret 2 → 1; `é😀c` caret 3 → 2 |
| T1 ↔ T2 | `typeAhead.test.ts` fake core | T1 uses the ASCII fake | T2 reads `at` as UTF-8, adds rows/`sent`/`out.page` options | Agrees (T1 runs first). T2's fake must also route **every** command through `host.apply` (P3) |
| T1 ↔ T2 | `docs/review.md` 177 / 178 | heading + 177 | 178 | Agrees |
| T2 → T3 | step 180 needs T2's code; RED by checking out `<T2>^ -- split.ts host.svelte.ts` | T2's commit | T1's `split.ts` stays (T2^ includes T1) | Agrees. RED bytes are timing-dependent; serial 300 ms splits make Esc land before the last answer, so it reproduces |
| T2 ↔ T3 | `docs/spec.md` | T2 inserts a sentence after the §7.2 keys bullet (line ~268) | T3 edits "line 281" | Line 281 moves down after T2: locate by text (P9) |
| T2 ↔ T3 | `docs/review.md` 178 | item 178 | "Covered by e2e step 180" | Agrees |
| T3 ↔ T4 | `smoke.mjs` | step 180 in app166's block; step 179's wait | step 181 after step 179 in the main app | Disjoint regions. Agrees |
| T4 ↔ T3 | `docs/review.md` 179 | only if T4 changes code | — | Agrees |
| T5 ↔ T1/T2 | Vitest count | T1/T2 add tests | "1576 + new tests" | Agrees |

## Each task against itself

| Task | Consistent? | Notes |
|------|-------------|-------|
| T1 | Yes | RED claims hold (today caret 3; rows `['foo','bar','']`). Pin (follow-up 10) clicks *at* the Enter's caret (1), not left of it; still exercises `keep` |
| T2 | No | P1 (R2 broken for non-split stored commands), P2 (Backspace test), P3 (fake), P4 (R4 gaps), P5 (await race), P6 (delete shift), P7 (R5 vs interface), P8 (spec sentence), P11 (`splitUnder`) |
| T3 | Mostly | Step 178 fact (above); spec line shift (P9) |
| T4 | Mostly | `expectFileLike`; mutation choice (P12) |
| T5 | Mostly | Name the sweeps from Step 1's measurement; fix the "every script test spawns" reason |

## Findings

**P1. Stored non-split commands can open or move an editor (high; breaks R2).** The plan skips `apply` only for stored
splits (a `WeakSet`). `actStored` sends `block.merge`, `block.delete`, `block.cycleState`, `blocks.setState`,
`history.undo/redo` through `exec`, which sets `issuedFrom` to the user's *current* `editingId` (null after `Esc`, the
clicked block after a click). All are kind `text` (`commands.ts`): `afterOutput` then sees `left === false` and returns
`{ do: 'edit', ...focus }` when the answer has a focus (merge, undo; delete via `deleteFocusOf`). So `a E b E Ctrl Enter
c Esc` reopens a block, and after a click the user is pulled out of the clicked block. `exec` also locks the user's
other editor for these. Note the `issuedFrom` rule already does what R2 needs: with `issuedFrom` = the stored row,
`left` is true when the user is elsewhere or nowhere, so `split`/`text` → `none` and `structure` → `keep` (re-focus).
Ruling: every stored command (splits included) is sent with `issuedFrom` = its row and without the editor lock (an
`exec` option); the existing `left` rule then never opens or moves an editor, and the `WeakSet` is not needed — reuses
the path built for "the user left while the command ran" instead of a second skip list — cost if wrong: a stale editor
when a stored merge or undo changes the very block the user went to (the same behaviour a live merge has today when the
user clicks away), or an editor pulled to a stored row.

**P2. Test "a Backspace held before leaving still deletes" cannot pass as written (high).** `onDelete(false,
{ cursor16: 3 })` is Backspace at 3; `heldDelete` holds a Backspace only at `s.at` (= 1 here), so it returns false, not
true, and nothing is queued. Ruling: use `Delete` at the start of `c`: `onDelete(true, { cursor16: 2 })` → true,
`leave()`, `drain()` → `['a', 'b', '']`; rename "a Delete held before leaving still deletes" — it is the reachable held
key (Backspace is held only at the typing place, where it becomes a merge) — cost if wrong: one test renamed.

**P3. The fake core cannot catch P1 (high).** `serve` calls `host.apply` only for `block.split`; other commands get
`emptyOutput()` with no focus and no `apply`. A test of R2 for `Ctrl Enter`/merge/undo after leaving passes whatever
the code does. Ruling: in Task 2 the fake applies every answer through `host.apply` and answers merge/delete/undo with
a focus like the core, and Task 2 adds one RED test: `a E b E`, `Ctrl Enter`, `c`, click row `z` (and once with `Esc`)
→ `editingId` stays `z` (null) — a test that can fail for the R2 promise — cost if wrong: one test.

**P4. R4 has gaps that can lose or misplace letters (medium-high).**
(a) The first, *live* split after leaving is not covered: `Esc`, then a click back into the original row before the
first answer. `edit` opens it from the view (`a`, without `bc`), `onChange` sends nothing (`splitting.id` matches),
and at the answer `textAfter` sees `here === true` and uses `s.t1`: letters typed in the reopened editor are lost and
the editor is pulled to the new row. Pre-existing, but it is the same "come back" case R4 is about, and the most likely
one (the row the user just left).
(b) One slot for "the row a stored replay is working on" is not enough: a second leave during the first replay starts
a second stored replay on another row.
(c) `leave()` after a click that is waiting must cancel it (else `Esc` is undone when the replay ends).
(d) The editor must open on the replay's final text for that row (held deletes may still be pending in
`setTextDebounced`), not `blockOf(id).text`.
Ruling: R4 covers every row whose split runs without its editor (a live split with `t1` set, and each stored replay's
current row), kept per row (a map row → promise resolving to the row's final text); `edit` waits on it and opens with
that text; a later `edit` or a `leave` cancels the wait; add the RED test `Esc, click back into the first row before
its answer, type x` → `['ax', 'b', 'c']` or equivalent — closes the letter loss in the case users hit first — cost if
wrong: a click into a row being saved opens up to one save later.

**P5. `finishSplit` races a leave during `await h.edit(nb…)` (medium).** Between the answer and `replay` (line 78-82)
`reconcile` awaits a tick. An `Esc` there leaves no editor and the queue is dropped (#106 again); a click there leaves
the *clicked* block's editor in `h.editor`, and `replay` moves its caret and sends the queued Enters/Tabs for the wrong
block (`replay` never checks `h.editor.id`). Ruling: after the `await`, replay in the editor only if `h.editor?.id ===
nb.id && h.editingId === nb.id`, else `replayStored(nb.id, text, queue)`; `replay` also stops when the editor is not
the block it started in — the stored path makes this a two-line guard — cost if wrong: a rare key sent to the wrong
block.

**P6. A held delete must shift later queued carets (medium).** Queued carets are recorded in the old editor, where the
held delete did not happen. After it is applied, later carets right of it are one character (two for a surrogate pair)
too far right, so a later `Enter` splits one letter off (`foo|bar`: Enter, Delete, →→, Enter gives `ar`/`` instead of
`a`/`r`). `replay` has the same flaw today (it shifts only `resume`); the plan's `replayStored` text shifts carets for
`'fence'` but not for deletes. Ruling: one helper shifts later carets after a held delete and after a fence newline,
used by both `replay` and `replayStored`, with one `typeAhead` test for each path — it keeps the two replays from
diverging (a reviewer would flag a copied rule) — cost if wrong: one Enter one letter off, as today.

**P7. R5 contradicts Task 2's interface on fences (low).** R5: "A refused stored split ends the replay"; the
interface: `'fence'` inserts `\n` and shifts later carets (continues, like `splitFailed`). Ruling: `insideFence`
continues the replay (as in the editor), any other refusal ends it; reword R5 — matches `splitFailed` — cost if wrong:
keys after a fenced Enter dropped.

**P8. The new spec sentence overclaims (low).** "Keys typed faster than Breccia saves the new rows are kept in order,
each in its row, also when the block is left" contradicts R1 (keys after `↑`/`↓`/selection/due are dropped) and R3
(Enters dropped after an edit before the typing place). Ruling: "Letters typed faster than Breccia saves the new rows
are kept in order, each in its row; `Enter` and the outline keys pressed meanwhile still apply when the block is left
(`Esc` or a click elsewhere) before the saves end, and the block is not opened again; a key that moves to another
block ends them" — the spec is binding, so it must not promise more than the code — cost if wrong: one sentence.

**P9. Task 3's "line 281" moves after Task 2's spec insertion (low).** Ruling: find the `Ctrl Z` line by its text
(`and Ctrl Z brings them back`) — cost if wrong: none.

**P10. Fake core fidelity (low).** The core also trims the old row's trailing blanks (`edit.rs:225`) and refuses an
offset off a char boundary (`InvalidOffset`). Ruling: Task 2's fake trims both sides as the core does; no new test —
keeps the fake honest for later plans — cost if wrong: none now.

**P11. `splitStored` and `cardKey`'s `splitUnder` (low).** The interface has no `under`. A stored row is always a new
row, never the open card's task, so `cardKey('split', row)` is `asIs`. Ruling: `actStored`/`splitStored` apply
`cardKey`; `'none'` skips the key, `'splitUnder'` cannot occur and is sent as a plain split — state it in Task 2 —
cost if wrong: none.

**P12. Task 4's mutation (low).** `stateFocus = null` in `onContextMenu` also breaks the *first* right-click, so step
179 (earlier in the run) may fail before 181 runs, showing nothing about 181. Ruling: mutate only the second open
(`if (stateMenuAt) stateFocus = null`), and use `expectFileLike` for the `done::` line — shows the step guards exactly
follow-up 3 — cost if wrong: none.

**P13. Global Constraint vs R3 (note).** "Every letter typed ends in the row it was typed into" is not true in R3's
`keep` case (letters typed after a dropped Enter join the row before). Ruling: add "except R3's case" to the
constraint — owner-approved exception, stated once — cost if wrong: none.

**P14. `splitStored` off the shown page (note).** After a click to another page, `out.page`/`blockOf` may not hold the
new row; the plan returns null and ends the replay (letters kept, later Enters dropped). Ruling: accept; resolve the id
from `out.focus` and the text from `out.page`, else `blockOf`, else end — no core change — cost if wrong: queued Enters
dropped after a jump to another page during a save.

## Anti-goal §2 judgment

No doubling: the carried text goes in by one `setTextDebounced` (whole-text replace) before `replayStored` starts, and
`run` flushes pending text before each `block.split`, so every stored split cuts the text the core holds. No reorder:
stored commands are awaited one split answer at a time through the FIFO. Loss risks are P4 (a) (letters typed into a
row reopened before its split answers), P1 (an editor pulled away, typing then going to the wrong block), and P5 (keys
for the wrong block). With P1, P4 and P5 ruled as above, the design is complete for #106.

Controller: all pre-flight rulings P1–P14 accepted as written. Routing: Task 1 ← P10; Task 2 ← P1–P7, P10, P11, P13, P14; Task 3 ← P8, P9 and the step 178 fact; Task 4 ← P12; Task 5 ← the script/theme fact errors.

Task 1: dispatched (sonnet implementer), BASE af52547
Task 1: implementer DONE, commit 471818d; RED 2 tests (caret 3 vs 1; queued Enter misplaced), pin shown failing by mutation; just test 1579 + cargo, lint clean. Helper: split.ts caretIn(m: Moved, x) with Moved {s,t1,d,text,pos}; carried returns {text,pos}. Review dispatched (sonnet).
Task 1 review (sonnet): spec ✅, quality Approved, 0 Critical/Important, 2 Minor (Moved repeats `d`; dropped max(0) clamp safe) → follow-ups. Reviewer regenerated the diff with git (package read garbled).
Task 1: complete (commits af52547..471818d, review clean)
Task 2: dispatched (opus implementer), BASE 6f2c103
Task 2: implementer DONE, commit a312d0b; 18/19 new tests RED (refused split passed, as predicted), 7 mutations caught; typeAhead 32/32; just test Vitest 1599, core 53+980, shell 103; lint clean; e2e 304.
Ruling (implementer, accepted): actStored returns Promise<string|null> so Ctrl Enter during a stored replay continues on the new text — cost if wrong: none found.
Ruling (implementer, accepted): undo/redo during a stored replay are sent and end the replay (like merge/delete); spec bullet says so — cost if wrong: Enters queued after a Ctrl Z are dropped, letters stay.
Ruling (implementer, accepted): switching notes folder ends a stored replay — cost if wrong: none (old ids would be invalid anyway).
Ruling (implementer, accepted): P8's spec wording landed in Task 2; Task 3 has nothing left for P8 — cost: none.
Ruling: P13's amendment recorded — the Global Constraint "every letter in its row, every Enter kept" has R3 (keep branch after editing old text) as its exception — cost: none.
Concern for review: a click waiting on a row being split waits for everything queued; if a live split's answer never arrives, the click waits forever (pre-existing stuck split). Review dispatched (opus).
Task 2 review (opus): spec ✅ (+⚠️), quality Needs fixes — 1 Important (plan-mandated): split.ts:309 `max(0, newText.length - (text.length - x))` maps a queued key whose caret is left of a queued Enter to the start of the new row; `a` Enter `bc`, Enter at 2, held Delete at 1 → rows a, b, '' instead of a, '', c (wrong letter deleted), both stored and live paths. Implementer rulings judged sound. Named risks: no hang (a later click or Esc wins; waiting forever only on a never-applied live split, which before lost the typed letters); no doubling/reordering/wrong block; holds cleaned on refusal, folder switch and reload.
Task 2: minor (deferred): a click into a row still being split gives no sign it waits.
Task 2: minor (deferred): no test of a folder switch during a stored replay.
Task 2: minor (deferred): the replay's final flush also waits on unrelated commands.
Ruling: Important 1 is fixed now in both paths, against the brief's formula — spec anti-goal §2 is binding over the plan's formula — preferred fix: a queued key whose caret lies left of the split caret applies to the old row at its own caret (it was typed there); if that cannot be done exactly, end the replay at that key (Enters after it dropped, no text changed) — cost if wrong: a few queued Enters dropped in a rare sequence.
Task 2: fix round 1/5 dispatched (resume implementer), FIX_BASE a312d0b
Task 2: fix round 1 implementer DONE, commit cc2a482: stored path applies a key left of a queued Enter in the row before, exactly (row list in replayStored; splitStored returns `before`); ends the replay at a key with no exact place. Live path ends the replay at the first such key (ruling's fallback). 5 new tests RED→GREEN, typeAhead 37/37, editor+lib 1395, lint clean; e2e not re-run (no host wiring change).
Implementer concern: a click into the row before a stored split now waits for the whole replay.
Task 2: fix round 1/5 (1 addressed, 1 new open — Important: a key on blanks the core trims off the start of the new row lands on its first letter, stored split.ts:292 and live caretIn split.ts:181; `a` Enter `b  cd`, Enter at 2, Delete at 3 → a, b, d instead of a, b, cd; commits a312d0b..cc2a482)
Task 2: minor (deferred): replayIn reads the row before from the view (blockOf) without a prefix check (split.ts:139) — sent to round 2 as a cheap guard.
Task 2: minor (deferred): a state key can clamp a caret to the end of the row before (split.ts:316-320), very rare.
Ruling: the trimmed-blank finding is fixed in this task (round 2), same rule as round 1 — the mapping was written by Tasks 1–2 of this plan and the spec's anti-goal §2 binds — a key on a trimmed blank has no exact place: in both paths the replay ends at it, no text changed (as the stored path already does for the row before) — cost if wrong: queued keys after such a key dropped in a rare sequence.
Task 2: fix round 2/5 dispatched (resume implementer), FIX_BASE cc2a482
Task 2: fix round 2 implementer DONE, commit b7a5b26: trimmedIn/onTrimmed end the replay on a key acting on a trimmed blank (both paths); shown-text prefix guard in replayIn, core row-before prefix check in replayStored. 3 new tests RED (a,b,d; guard a,c,c doubled) → GREEN; typeAhead 40/40, editor+lib 1398, lint clean. Re-review dispatched (opus).
Task 2: fix round 2/5 (2 addressed, 0 open; commits cc2a482..b7a5b26)
Task 2: minor (deferred): an Enter between two trimmed blanks ends the replay though splitting at the row start would give the same rows.
Task 2: minor (deferred): with a stale view and nothing right of the split, a key on trailing blanks could send those blanks back (only blanks the user typed; very rare).
Task 2: minor (deferred): the guard's Backspace branch is unprobed (reached only via re-queued keys).
Task 2: complete (commits 6f2c103..b7a5b26, review clean after 2 fix rounds)
Task 3: dispatched (sonnet implementer), BASE f478d10
Task 3: implementer DONE, commits d436a96..cffa7c1 (7); RED part 1 with Task 2 reverted: '- ijk' instead of '- i - j - k'; part 2 (click) not run against old code; e2e 306 PASS, highest 180. Concern: rows clicked by position (nth(11)). Review dispatched (sonnet).
Task 3 review (sonnet): spec ✅ with 2 ⚠️ (Q1 a "block not reopened" not asserted; part 2 click never shown RED), quality Approved, 4 Minor (positional nth(11) selector; no "no .cm-content" wait after Esc; part 2 RED; review.md:607 ~130 cols).
Ruling: both ⚠️ are confirmed gaps (Q1 a is an owner decision; CLAUDE.md: every test must be able to fail) → fix round 1, with Minors 1, 2, 4 folded in (cheap, same step) — cost: two more e2e runs.
Task 3: fix round 1/5 dispatched (resume implementer), FIX_BASE cffa7c1
Task 3: fix round 1 implementer DONE, commits 269dada, 5130a38, 3e3c3ed; part 2 RED shown (with part 1 slowed locally, not committed): '- lmn' and '- opened!'; no-editor wait after Esc; rows by text in today's day; review.md rewrapped; e2e 306, highest 180. Re-review dispatched (sonnet).
Task 3: fix round 1/5 (4 addressed, 0 open; commits cffa7c1..3e3c3ed)
Task 3: minor (deferred): the "no editor after Esc" wait is weak against a late reopen (the later focus wait would expose a stray editor).
Task 3: complete (commits f478d10..3e3c3ed, review clean after 1 fix round)
Task 4: dispatched (opus implementer), BASE 0adad3f
Task 4: implementer DONE, commit e0ec939 (fix(app): Set to list: a second right-click on another chip no longer loses the typing place); step 181 RED before fix ("after Esc the edited block has the focus: false"); root cause: the modal list makes the second right-press land on <html>, onPointerDown treated it as outside the editor and left the block (not the stateFocus guess; P12's mutation would not apply). Fix: App.svelte onPointerDown `if (stateMenuAt && e.button === 2) return`. e2e 308, highest 181; just test Vitest 1607, core 53+980, shell 103; lint clean. Review item 179.
Ruling: the list stays open for the first task after a right-click on another chip (does not reopen for the second) — accepted for this plan, it is what bits-ui's modal list does and nothing is lost — cost if wrong: a user right-clicks twice; follow-up/backlog candidate.
Review dispatched (opus).
Task 4 review (opus): spec ✅ (⚠️ justified: P12's mutation and "list reopens for the other task" don't fit the code; covered by the ruling), quality Approved, 0 Critical/Important.
Task 4: minor (deferred): the guard also keeps an open card open during a right press while the list is open (arguably better); comment could say so.
Task 4: minor (deferred): the guard lives in App.svelte's press logic; move it with that logic if it ever moves to lib/.
Task 4: complete (commits 0adad3f..e0ec939, review clean)
Task 5: dispatched (sonnet implementer), BASE a98439b
Task 5: implementer DONE, commit 7b0e000; measured: theme `every vividness is readable in every theme` 11.6 s alone, 23.0 s under load (timed out at 20 s); script tests peak 6.5 s alone, 9.2 s under load. Change: vite.config.ts `scripts` project (testTimeout 30_000), unit excludes scripts/**; the vividness sweep 20_000 → 60_000.
Ruling (implementer, accepted): 60 s, not the brief's 30 s, for the vividness sweep — 23 s measured under load leaves 30 s too tight — cost if wrong: a real hang in that one test takes 60 s to report.
Review dispatched (sonnet).
Task 5 review (sonnet): spec ✅, quality Approved, 0 Critical/Important/⚠️, 3 Minor (sweep list shrank to one test by measurement — accepted amendment; a hang in the vividness sweep surfaces after 60 s; no re-measure under load after the change). vitest list: all 17 scripts/*.test.mjs in `scripts`, none in `unit`.
Task 5: complete (commits a98439b..7b0e000, review clean)
All tasks complete. Final review dispatched (opus) over 474f81d..HEAD.
Final review (opus): no Critical, 2 Important, Minors. Important 1: a stored merge into a row the user clicked back into loses the merged text — the row's hold is released before replayIn sends the merge, the row opens on old text and the answer's `none` never refreshes it (probe: core ["ab","z"], editor "a", typing x → ["ax","z"], b lost). Important 2: a stored Ctrl Z/Ctrl Y (page undo) can be sent after the user typed elsewhere on the same page and undoes that newer typing. Minor: §7.2 sentence over-promises (selection key, due-date key, refusal, no-known-place key and R3 also end the replay). Fix now: 3. Follow-ups: 17.
Ruling: Important 1 fixed now — keep a clicked row held until the stored replay that can touch it ends — spec anti-goal §2 — cost if wrong: a click opens a little later.
Ruling: reverses the accepted implementer ruling on undo/redo — a stored Ctrl Z/Ctrl Y now ends the replay WITHOUT being sent (it is a page undo and may undo newer typing elsewhere) — anti-goal §2 outranks keeping the key — cost if wrong: an undo pressed during a save and before leaving does nothing; the user presses it again.
Fix wave dispatched (opus, fresh), FIX_BASE 15e11c6.
Fix wave: commits 493dc3d (clicked row held until the stored replay ends), 3b4a9e8 (stored undo/redo end the replay unsent; §7.2 sentence; review item 178 extended); 4 new tests RED→GREEN; typeAhead 44/44; just test Vitest 1611, core 53+980, shell 103; lint clean; e2e 308, highest 181. Re-review dispatched (opus).
Fix-wave re-review (opus): Important 1, Important 2 and the §7.2 Minor ADDRESSED; probe re-run: editor reopens on `ab`, typing x gives `axb`; folder switch while held: click returns, no hang; holds released in the replay's finally. Out of scope: the replay that starts when the user leaves while the new row's editor is opening (split.ts:45) does not hold the row left, so a click back there can still leave a stale editor (as the live replay can today) → follow-ups.
Ruling: that window (leave while the new row's editor opens, then click back) goes to the follow-ups, flagged, not fixed in plan 25 — it is a narrower race that the live replay already has, and the fix wave is spent — cost if wrong: in that split-second window, text a stored command merged into the row can be overwritten.
Controller checks at finish (2026-12-08): just test green (Vitest 1611/138 files, core lib 53, integration 980 + 3 ignored, shell 103, no timeouts); just lint clean; just e2e exit 0, 308 PASS, highest step 181.
Finish: follow-ups doc written (item 6a flagged), backlog #106 partly closed, #107 added, STATUS.md updated. Plan 25 done.

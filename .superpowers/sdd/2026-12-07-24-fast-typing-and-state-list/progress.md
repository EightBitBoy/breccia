# SDD ledger — plan: docs/plans/2026-12-07-24-fast-typing-and-state-list.md

Started 2026-12-08 on main at c11c082. Spec: docs/spec.md. Owner answered Q1–Q6 (all a) on 2026-12-08 and approved execution.

## Pre-flight (opus, 2026-12-08)

# Pre-flight scan: plan 24 (fast typing and the state list)

Scanned at HEAD `c11c082` (code unchanged since the plan's `d1098ee`; the commits between are docs only). Read-only:
no code changed, nothing committed.

Verdict: **not clean, but no blocker.** The #102 root cause and the `Splitting.at` fix are coherent and close the
bug for every pace the plan names. The findings are gaps in the plan's text (one branch the fix misses, existing
tests the change breaks, an e2e step that needs a block the page does not have, an unsafe RED procedure, a stale
`node_modules`). Each has a ruling below.

## Facts checked against the code

| Plan fact | Result |
|---|---|
| `host.svelte.ts:563` (letters not sent), `:571` (Enter queued), `:578` (held delete vs `s.c`), `:584` (caret floor = `s.c`) | Correct |
| `split.ts:49` `finishSplit`, `:75` `resume` used only when `t1 === t0`, `:80` replay, `:105` `replay`, `:111` caret to queued key, `:128-134` early return storing `s.resume`, `:136` caret restore | Correct |
| `lib/sync.ts:149` `carryOver(t0, c, t1)`; `Carry` at :137 | Correct |
| `lib/api.ts` `run` flushes pending text first, then a FIFO (`tail.then`) | Correct: the client sends one command at a time, so R3's "other commands wait behind it" holds even with the sleep after the session lock is released |
| `blocks.setState` `{ ids, keyword }`; slash menu uses it (`host.svelte.ts:504`); `commands.ts:50` kind `text` | Correct |
| R5: `task.rs` `with_state_lines`: `created::` only from no state (so never from the chip list, the block has a state), `done::` follows finished (kept if there), any change removes `archived::`, finished removes `priority::`; `batch::all` = the selected ids only, not children | Correct |
| R6: `App.svelte` `onPointerDown` clears `sel` on any button (mousedown, capture) | Correct |
| R7: a press on `.block .content` while editing returns before `host.leave()` | Correct |
| e2e: 299 PASS lines, highest step 177 (`docs/STATUS.md:332`); 178/179 unused | Correct |
| Step 166 is the second app (`app166`, port 9223, `BRECCIA_TEST_OPEN_DELAY: '3000'`), presses no `Enter`, ends with `expectFile('166 …', '- opened\n', …)`; `mainPage = page166` so `settled()` works there | Correct. It is the script's last step (after step 50 closes the main browser) |
| Step 179 "after step 177 in the main app" | Workable: 177 ends near `smoke.mjs:4960`; the main app runs on to step 50 (`:6131`) |
| `docs/review.md`: last item 174, 175+ unused in review.md and reviewed.md; backlog top is #105, so 106 next | Correct |
| bits-ui `customAnchor` on menus | Supported: `MenuContentProps` ⊃ `PopperLayerProps` ⊃ `FloatingLayerContentProps.customAnchor` (`string \| HTMLElement \| Measurable`). **But `app/node_modules/bits-ui` is 2.20.2 while `package.json`/lock say 2.20.6** (finding F8) |
| `Box` type for `StateMenuAt` | Exists in `lib/linkColor.ts:58` (as `LinkColorMenu`'s `anchorBox`) |
| `.block .content .st` is the chip (`render.rs:387`), left-click handled in `App.svelte:104-111` `onAnchorClick` | Correct |
| `data-task-menu` on the task menu (`LinkColorMenu.svelte:282`) and in the `onPointerDown` skip list | Correct |
| `open_delay` in `lib.rs:100`, used at :270, test `open_delay_needs_milliseconds` at :498 | Correct |
| `run_blocking` in `commands.rs:200`; `request` is moved into `session.run` at :243 | Correct (so "decide is a split before `request` is moved" is right) |
| Core split trims: `right = text[at..].trim_start_matches([' ', '\t'])` (`edit.rs:226`) | Not in the plan; affects F1 |

## #102: is `Splitting.at` coherent and complete?

Traced by hand through the code (the probe's fake core, `zz102probe.test.ts`, matches the plan's description).

- `a E b E c`, answer 1, `d`: today the replayed split leaves the caret at its own split caret 1, so `d` goes in
  as `bdc`. With the fix: `s2 = { t0: 'bc', c: 1, at: max(1, 2) = 2 }`, caret back to 2, `d` → `bcd`;
  `carryOver('bc', 1, 'bcd', 2)` = carry `d` at 1; new block `'c'` → `'cd'`; caret `3 - 1 = 2`. Correct.
- Deeper chains (`a E b E c E d`, answer, `e`, `E`, …): outer queued carets are all ≤ `resume` and come first in
  `s.queued`; keys pressed during the replayed split are queued at carets ≥ `s.at` and come after. Shifting by `s.c`
  keeps them in document order. Correct at every depth.
- No typing during a replayed split: `at` carries `d = ''`, the caret is `live - s.c` and `live` is `resume`
  because replay put it back, so dropping `resume?` loses nothing.
- Held Backspace at `s.at`: replays as `deleteBack` in the new block at `at - c`; at 0 it merges, as an `Enter`
  then `Backspace` should. Matches the plan's `['a', 'b', 'd']` case.
- Fence refusal of a replayed split: `splitFailed` puts `\n` at `s.c` (`t1` still starts with `t0[..c]`), the
  letters typed at `s.at > c` stay after it, and the caret moves on by one. Correct without changes.
- `!here` (the editor left during the replayed split): `t1 = s.t1`, the carry goes to `nb` with `at`. Correct.

Gaps: F1 (the `!nb` branch), F2 (leading whitespace trimmed by the core), and F9 (the caret floor rises to `s.at`,
an intended side effect).

## Table: task pairs that share a file or interface

| Tasks | Shared | Produces → consumes | Finding |
|---|---|---|---|
| 1 → 2 | the window's split code; step 178 | T1's fix makes step 178 pass; T2 proves 178 fails without T1 | OK in order. The RED procedure (`git revert --no-commit` / `--abort` over T2's uncommitted work) is unsafe: F5 |
| 1 ↔ 2 | `Splitting`, `block.split` command | T2's shell delay is wire-transparent; T1 changes no command | OK |
| 2 → 5 | `docs/review.md` | T2 creates the `## Fast typing and the state list (plan 24)` heading and item 175; T5 adds 176 under it | OK if order 2 before 5 holds. 176 lands two commits after the feature (F10) |
| 2 → 5 | e2e count | T2 counts 299 + 178's lines; T4 counts again; T5 writes T4's count to STATUS | OK |
| 3 → 4 | `state-menu`, `data-state-menu`, `state-menu-item` + `data-state` (Global Constraints) | T3 renders them; T4 selects them | OK: the testids live only in the Global Constraints, not in T3's Interfaces, so T3's brief must carry them |
| 3 → 4 | `[data-state-menu]` in `onPointerDown`'s skip list | T3 adds; T4 step 3 (pick while another block is edited) and Q3's open card depend on it (else a press on the portalled list closes the open card or leaves the editor) | OK, essential: keep it |
| 3 → 5 | the behaviour described in the spec | T5 describes what T3 built (R5, R8, R10, Q1-Q5) | §7.5 says "the others are set via `/`, the board or drag and drop" and "a click on the label": F11 |
| 1 ↔ 3 | `host.svelte.ts` | T1 edits `split`/`caretFloor`/`onDelete`; T3 does not touch the host (it uses `app.exec`) | No overlap |
| 4 ↔ 2 | `smoke.mjs` | T2 adds env + step 178 in app166 (end of file); T4 adds step 179 after 177 (middle) | No overlap |

## Table: each task against itself

| Task | Tests vs. code | Files created vs. touched | Finding |
|---|---|---|---|
| 1 | `sync.test.ts` new cases match the `carryOver` interface. `typeAhead` cases n = 1, 2, 12 already pass today: the bug needs letters typed after a queued Enter before its split's answer, and those paces give none. Only 3 and 4, the caret case, the Backspace case and probably the fence case are RED | Creates `typeAhead.test.ts`; modifies `sync.ts`, `split.ts`, `host.svelte.ts`, `mount.testing.ts`. Existing `sync.test.ts` carry assertions (lines 18, 22, 23, 27, 28) use `toEqual({ kind: 'carry', d })` and break once `at` is added. The plan does not say so | F3, F4. The `!nb` branch of `finishSplit` is not in the interface text: F1. The fence case's serve schedule is not given: F6 |
| 2 | Rust test RED is a compile error (no `test_delay`) | Touches `lib.rs`, `commands.rs`, `smoke.mjs`, `CLAUDE.md`, `review.md`: all named | RED procedure: F5. `expectFile` waits for `settled` (5 s max), then 3 s; 8 × 300 ms of splits fits, as the plan already says |
| 3 | `stateChoices` cases fail only because the module is missing (fine for a new module); they pin a filter | Creates `stateMenu.ts`, `stateMenu.test.ts`, `StateMenu.svelte`; touches `dom.ts`, `App.svelte`, `app.css` | The chip-finding logic sits in `App.svelte` untested (precedent: `onAnchorClick`); covered by e2e 179. Accept. Check `npm ci` first: F8 |
| 4 | — | `smoke.mjs` only | Part 3 says "click into another block's text on the page", but part 1's page has only the task row: F7. Part 4 asserts only that the list opens: F12 |
| 5 | — | spec, vocabulary, review, STATUS: all named | Vocabulary "Where" for **state chip** omits the open card (Q3 (a)): F11 |

## Findings and rulings

**F1. `finishSplit`'s `!nb` branch keeps prepending (medium).** `split.ts:66` writes `r.d + fresh.text` for a new
block that is not shown. The plan's interface changes only the shown-`nb` path. With `at > c` the carried text would
go in at the wrong place.
Ruling: one helper, `insertAt(text, d, pos)`, used by both branches with the same `r.at` — avoids duplicated logic and
keeps the branches in step — cost if wrong: in the rare case of a replayed split whose new block is outside a reference
root, typed letters land at the start of that row instead of in place.

**F2. The core trims leading spaces and tabs of the new block (low).** `edit.rs:226` trims `text[at..]` at the
start, so `nb.text` can be shorter than `t0[c..]` and `r.at` (counted from `c`) lands too far right by the number of
trimmed characters. `min(r.at, nb.text.length)` hides this only when the user types at the end.
Ruling: count the insert position from the end, `max(0, nb.text.length - (t0.length - at))`, which is exact whenever
`t0[c..at]` holds any non-blank character. Equal to the plan's formula in every case the tests name — cheap and
robust — cost if wrong: after an `Enter` followed by a space typed fast, a letter lands one place off inside its own
row. (Queued key carets `q.at - s.c` have the same old offset for fresh splits too. That predates this plan: leave it,
and file it in the follow-ups.)

**F3. Existing `carryOver` tests break (low).** `sync.test.ts` lines 18, 22, 23, 27 and 28 expect
`{ kind: 'carry', d }` with `toEqual`.
Ruling: Task 1 updates them to `at: 0` (the fresh-split value) in the same commit — they are the old call's pins —
cost if wrong: none; `just test` would fail otherwise.

**F4. Some `typeAhead` paces cannot fail today (low).** n = 1, 2 and 12 pass before the fix: no letter is typed
between a queued Enter and its split's answer.
Ruling: keep them as pins, and record in the report that they passed at RED. Show each can fail with a temporary
mutation (for example, drop the `- s.c` shift of queued carets). The other cases carry the RED. This follows the
Global Constraints' rule for pins — cost if wrong: a reviewer flags "test that cannot fail".

**F5. Task 2's RED procedure can destroy uncommitted work (medium).** `git revert --no-commit <T1>` over a working
tree that holds Task 2's uncommitted changes, then `git revert --abort` (a `reset --merge`), can drop staged changes.
Ruling: commit Task 2 first (step 178 passes with Task 1 in place). Then check out only Task 1's files from its
parent (`git checkout <T1>^ -- <files>`), run `just e2e`, note the wrong bytes, and restore with
`git checkout HEAD -- <files>`. Nothing is reverted or committed. If that order is unwanted, use
`git show <T1> | git apply -R` and then `git apply` — no reset touches Task 2's work — cost if wrong: one extra
e2e run.

**F6. The fence test's schedule is unspecified (low).** "Refuses the second split" does not say that it is a
replayed one, but the Review Focus asks for a replayed one.
Ruling: `a E b E c`, serve the first split (the second is now replayed with `at = 2`), type `d`, refuse it with
`insideFence`, then expect rows `['a', 'b\ncd']`. This makes the case assert the replayed path — cost if wrong: the
case tests the fresh-split fence path, which already works.

**F7. Step 179 part 3 needs a second block (medium).** Part 1 writes the page as `- TODO step 179\n` only. Part 3
"clicks into another block's text on the page".
Ruling: write the page from the start as `- TODO step 179\n- note 179\n` and include the second row in every
expected byte string (part 3: `- note 179x\n`, or wherever the click puts the caret, typed at its end) — the plan's
intent, made concrete — cost if wrong: none.

**F8. `app/node_modules` is stale (low).** The installed bits-ui is 2.20.2; `package.json` (`^2.20.6`) and the lock
say 2.20.6. `customAnchor` is in both.
Ruling: run `npm ci` in `app/` before Task 3 (the controller, once) — the component should be checked against the
locked version — cost if wrong: a behaviour difference seen only on a clean install or in CI.

**F9. The caret floor rises to `s.at` during a replayed split (note, accept).** `Home` and arrows stop at the user's
typing place, not at the split caret, and a `Delete` in `[c, at)` reached by a click is no longer held. This is the
point of the fix: keys in that range would cut rows that are still queued.
Ruling: accept, and name it in item 175's text only if the owner would see it (`Home` during fast typing) — it
follows R2's rule for the pointer — cost if wrong: a rare `Home` lands mid-line while a row saves.

**F10. Review item 176 lands two commits after the feature (low).** CLAUDE.md says "in the same commit or right
after it lands".
Ruling: keep it in Task 5, but run Task 5 straight after Task 4 with no other work in between — the spec text and the
review item belong together — cost if wrong: none.

**F11. Spec and vocabulary wording (low).** §7.5's `Ctrl Enter` bullet says the non-cycle states "are set via `/`,
the board or drag and drop" and calls the chip "the label". The vocabulary row's "Where" lists no open card, though
Q3 (a) includes it.
Ruling: Task 5 adds "or the state chip's Set to list" to that sentence, uses "state chip" in place of "label" in
§7.5, and gives the vocabulary row the "Where" `Page view, journal, linked references, an open card` — one term
everywhere, as `docs/vocabulary.md` requires — cost if wrong: none.

**F12. Step 179 part 4 asserts only that the list opens (low).** The linked-references case changes no file in the
plan.
Ruling: make the journal day's block a task that links the page (`- TODO ref 179 [[State list 179]]`), pick a state
in the linked references, and `expectFile` the journal day's bytes. This follows "assert the bytes on disk" and shows
the pick reaches a block on another page — cost if wrong: one more PASS line.

**Note (no ruling needed).** A `keep` outcome on a replayed split drops the outer queued `Enter`s along with the
split's own queue (`finishSplit` returns before `replay`). That is today's behaviour, it is covered by R2, and it is
reached only by a pointer click into the queued text.

Controller: all pre-flight rulings F1–F12 accepted as written above; implementers and reviewers get them via the brief addendum.

F8 done: npm ci, bits-ui 2.20.6.
Task 1: dispatched (opus implementer), BASE 30bba84
Task 1: implementer DONE_WITH_CONCERNS, commit c8da948 (fix(app): Editor: letters typed fast between Enters no longer land in the wrong row). Concerns noted: F4 differs (n=1,2 fail at RED; all 9 fail under mutation); added F2 trim case and answerSplit(); `!nb` branch of `carried` untested; new block's caret off by trimmed leading blanks (pre-existing) → follow-ups. Review dispatched (opus).
Task 1 review (opus): spec ✅, quality Approved, 0 Critical/Important, 4 Minor (→ follow-ups: `!nb` branch untested; new-block caret off by trimmed blanks (pre-existing); caret left of replayed Enter untested; Delete between split caret and typing place not held — F9 side effect). ⚠️ push/test evidence: controller checked main is in sync with origin after c8da948.
Task 1: complete (commits 30bba84..c8da948, review clean)
Task 2: dispatched (sonnet implementer), BASE 4bc5d12
Task 2: implementer DONE, commit 94a2de8; RED step 178 failed with Task 1 reverted (F5), GREEN e2e 300 PASS, highest 178. Review dispatched (sonnet).
Task 2 review (sonnet): spec ✅, quality Approved, 0 Critical/Important, 2 Minor (→ follow-ups: no unit test that the delay applies only to block.split; delay stays on for app166's life).
Ruling: ⚠️ expectFile settle for step 178 accepted — expectFile polls 3 s; 8×300 ms splits ≈ 2.4 s, partly overlapped by typing (~1.2 s margin), and settled() watches mainPage, not page166 — e2e passed — cost if wrong: step 178 flakes on a busy machine; fix by waiting on page166's busy flag (→ follow-ups).
Task 2: complete (commits 4bc5d12..94a2de8, review clean)
Task 3: dispatched (opus implementer), BASE 3a2b087
Task 3: implementer DONE, commit 40d8ebf; stateMenu 5/5 (RED shown), just test/lint green (2 unrelated timeouts on first run, green on rerun), e2e 300. Deviations: StateMenu extra focus prop; list closes on scroll. Not hand-checked: dark theme/125% zoom, linked refs/pages, keyboard in list (→ Task 4). Review dispatched (opus).
Task 3 review (opus): spec ✅, quality Approved, 0 Critical/Important, 3 Minor (→ follow-ups: second right-click while list open may move focus; macOS Ctrl+click skips focus save; `current` read from chip text, a data-state attribute would be sturdier). Both deviations (focus prop, close on scroll) judged sound.
Ruling: ⚠️ keyboard navigation in the list and Q3 places beyond the journal are routed to Task 4 — step 179 adds one pick by ArrowDown+Enter and one pick on a page (or linked reference), asserting bytes — Task 4 is the e2e task for the list — cost if wrong: one more PASS line or two.
Ruling: ⚠️ dark theme and 125 % zoom are by-hand checks for the owner — Task 5's review item 176 names them — cost if wrong: none (visual only, colours come from existing .st[data-color]).
Task 3: complete (commits 3a2b087..40d8ebf, review clean)
Task 4: dispatched (sonnet implementer), BASE a9ed173
Task 4: implementer DONE, commit 1d4b111; e2e 304 PASS, highest 179 (step 179 = 4 PASS lines). RED by wrong expected byte only (no build without Task 3). States at that point are TODO, DOING, BLOCKED, DONE (step 55 renamed WAITING). Review dispatched (sonnet).
Task 4 review (sonnet): spec ✅, quality Approved, 0 Critical/Important, 3 Minor (→ follow-ups: RED covers only part 1's byte check; one unscoped `.cm-content` wait; journal file not cleaned up). Also follow-up: step 179 depends on step 55's state set (TODO, DOING, BLOCKED, DONE).
Ruling: ⚠️ PASS count (304, 4 lines from step 179 via expectFile helpers) is confirmed by the controller's own `just e2e` at finish — cost if wrong: STATUS count corrected then.
Task 4: complete (commits a9ed173..1d4b111, review clean)
Task 5: dispatched (sonnet implementer), BASE b4b157b
Task 5: implementer DONE, commit 1dadc1b; cargo test --workspace green; just test's Vitest had 3 load timeouts (changelog.test.mjs, release.test.mjs, theme.test.ts), green when rerun alone. Same flake family seen in Task 3 → follow-up. Review dispatched (sonnet).
Task 5 review (sonnet): spec ✅, quality Approved, 0 Critical/Important, 3 Minor (spec lines over 120 cols at 284, 406–408; `Ctrl Z` lacks backticks in §7.5; item 176 repeats "linked reference and page") → carried into the final fix wave.
Task 5: complete (commits b4b157b..1dadc1b, review clean)
All tasks complete. Final review dispatched (opus) over c11c082..HEAD.
Final review (opus): no Critical/Important; 7 Minor. Fix now (docs only): F-1 Ctrl Z per-page wording in §7.5 and item 176; F-2 item 175 by-hand route → `BRECCIA_TEST_SPLIT_DELAY=300 just dev`; F-3 STATUS test counts (Vitest, shell); F-4 drop the step 178 wait follow-up (smoke.mjs:6243 already waits on page166); Task 5 Minors (wrap, backticks, repeat). Follow-ups: 17 (findings 5–7 + deferred Minors a–f, h–n, r; g dropped).
Ruling: correction — the earlier ruling that step 178's settled() watches mainPage was wrong (final review finding 4: it watches page166); its follow-up is dropped — cost if wrong: none.
Ruling: final finding 5 (Esc or a click away while splits are pending drops queued Enters, `a Enter b Enter c Esc` → `a`, `bc`; pre-existing) becomes backlog #106, not fixed in plan 24 — it is outside the owner's scope and a behaviour choice (keep or drop queued Enters on leaving) — cost if wrong: a user meets it before a later plan.
Fix wave dispatched (opus), FIX_BASE 62377f2.
Fix wave: commit 7f236f9 (docs only); just test green, no timeouts: Vitest 1576, core lib 53, integration 980 (3 ignored), shell 103. Undo wording 'on the page that holds the task' accepted (more exact). Re-review dispatched (sonnet).
Fix-wave re-review (sonnet): all fix-now items fixed; finding 4 is in this ledger (correction ruling above); 1 trivial Minor (uneven wrap spec.md:284-285) → not acted on. Final review closed.
Controller checks at finish (2026-12-08): just test green (Vitest 1576/138 files, core lib 53, integration 980 + 3 ignored, shell 103, no timeouts); just lint clean; just e2e exit 0, 304 PASS, highest step 179.
Finish: follow-ups doc written (17 items), backlog #102 and #105 moved to backlogged.md (done), #106 open, STATUS.md updated. Plan 24 done.

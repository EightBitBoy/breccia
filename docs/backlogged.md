# Backlogged items

Items from `docs/backlog.md` that are closed: done, decided, not a bug or won't fix. They keep their number, heading
and notes, so the decisions stay findable. Plans, commits and review items may cite "backlog #N". Open and partly closed
items stay in `docs/backlog.md`.

## 1. Rare duplicate or misplaced text while typing fast (Editor) (closed as accepted, 2026-11-13)

Pressing keys inside the short save round-trip can, rarely, duplicate a block or a pasted piece, or put text in the
wrong place: a reshape then Enter within 0.3 s, keys queued while a split runs, Ctrl+Backspace or Ctrl+Delete during a
split, a cancel that cannot reach a queued save, a paste put back after leaving a block. Nothing is lost. One cheap fix:
reset the editor to the saved text after an "invalid offset" answer (`app/src/editor/`; no such handling exists today).
Accepted so far; decide whether to harden.

Owner, 2026-11-13: closed as accepted. Rare, no text is lost, nobody has reported it. Checked: the core answers `invalidOffset` (`crates/core/src/session/view.rs`) and the editor host has no special handling, so the user sees the refusal. The suggested fix (reset the editor to the saved text) could throw away unsaved typing; a safe version would show the typed text as a Keep-mine conflict first. Reopen if someone reports a duplicated or misplaced piece.


## 2. Keys typed while a task command runs are lost (Editor) (done 2026-11-12, no plan)

After `Ctrl Enter`, `Ctrl Shift Enter` or a state picked from the slash menu, the block is read-only until the core
answers, and anything typed in that moment disappears. Queue those keys, as a block split already does
(`app/src/editor/split.ts`), or keep the editor editable (`app/src/editor/host.svelte.ts`).

## 3. Unfinished IME input is lost when clicking away (Editor) (won't fix for now, 2026-11-13)

Text being composed with an input method (Japanese, Chinese, some keyboards) and not yet committed disappears when the
user clicks elsewhere. Matters once non-Latin input is a goal. Accepted so far.

Owner, 2026-11-13: closed for now. Only IME users are affected (Japanese, Chinese, Korean and similar), Latin keyboards are not. Checked: the editor ignores keys while composing (`blockEditor.ts`, `menu.ts`) but nothing commits a composition when a block is left, so an unconfirmed word is lost. A fix would commit it before the editor closes, and can only be verified with a real IME and a person to try it (the Node tests have none). Re-open once non-Latin input is a goal and someone can test it.


## 4. Menu keyboard edge cases (Editor) (closed as accepted, 2026-11-13)

Enter does nothing while the slash menu is open and the editor is busy; the slash menu opens when the cursor is merely
placed after `/x`; other keys do not clear an old selection; in two cases the link menu leaves the slash menu closed.
Small polish; accepted so far (to check: which of these still happen).

Owner, 2026-11-13: closed as accepted. Checked in `app/src/editor/menu.ts`: (1) Enter while the editor is busy calls `choose`, which returns silently, so nothing happens until the next Enter; (2) any caret move refreshes the menu, so a caret placed after `/x` opens it (Esc dismisses it for that trigger); (3) an old selection that other keys do not clear and (4) the two cases where the link menu leaves the slash menu closed could not be found in the code. Reopen with a concrete case.


## 5. A paste can be dropped without a message (Editor) (done 2026-11-12, no plan)

An outline paste that arrives at a bad moment (stale editor state) is ignored silently; the text stays on the
clipboard. Show a notice, as the other dropped-paste case does.

## 6. "Keep mine" can resend old typed text (Editor) (done 2026-11-13: stale typing forgotten)

The record of typed text that "Keep mine" uses grows per block and may be resent after a change that was not typing
(undo, cycling a state). It is cleared when the page is switched. (to check: whether growth and the stale resend still
happen, in `app/src/editor/host.svelte.ts`.)

Owner, 2026-11-13: fixed. The editor host (`forgetTyped` in `app/src/editor/host.svelte.ts`) now forgets a block's remembered typing when undo, redo or a state change replaces it, so "Keep mine" sends the notice's own text and not text the user had undone. Five tests (one per command), each red before the fix; one e2e run, 206 PASS lines. The list holds one entry per block edited and is cleared with a folder switch, so its size was never a problem.


## 7. Email links in angle brackets do not link (Editor) (done 2026-11-12, no plan)

`<name@example.com>` shows as plain text instead of a mail link. The renderer accepts only http, https and mailto
targets and adds no `mailto:` prefix (`crates/core/src/render.rs`).

## 8. Small rendering flaws (Editor) (closed 2026-11-13: the BOM fixed, two accepted)

A finished task whose link spans two lines is crossed out unevenly; the done chip and properties are placed by
searching for the first paragraph end, which is fragile (`crates/core/src/render.rs`); a plain-text paste keeps an
invisible byte-order mark at its start (to check: the last one).

Owner, 2026-11-13: (3) fixed: a byte-order mark (U+FEFF) at the start of pasted text is dropped, in the core for an outline paste (`Document::paste` in `crates/core/src/edit.rs`, only there: a U+FEFF in a block's own text may be the file's) and in the editor for a plain paste (`noBomOnPaste`, CodeMirror's `clipboardInputFilter`, `app/src/lib/paste.ts`); tests red first; one e2e run, 206 PASS lines. Accepted, no change: (1) a finished task whose link spans two lines is crossed out unevenly (cosmetic, text readable), (2) the done chip and the properties are placed after the first paragraph (`insert_after_first_paragraph`, `crates/core/src/render.rs`), which works for every shape the editor produces and has no reported case.


## 22. Move a card with the keyboard (Boards) (won't fix, 2026-11-12)

Owner, 2026-11-12: closed. Boards stay mouse-first for ordering; moving between columns already works from the card menu. Original note: moving a card up or down in its column (its priority) is mouse-only. Also, a focused card opens on `Ctrl Enter` and
`Ctrl Shift Enter` as on plain Enter (`BoardCard.svelte` ignores modifiers); harmless, but those keys could do nothing
there.

## 23. Dragging a card does not scroll the board sideways (Boards) (done 2026-11-12, no plan; own scroller, no new dependency)

With wide columns, a column off screen cannot be reached while dragging. The drag-and-drop library's auto-scroll
add-on would fix it.

## 24. Explain the order of finished columns (Boards) (won't fix, 2026-11-13)

Owner, 2026-11-13: closed. The cards show their done date and the spec states the order. Original note: a finished column shows no drop line because cards sort by done time. A short hint could say so.

## 25. Created time on board cards (Boards) (done 2026-11-13, no plan)

Owner, 2026-11-13: open cards show `created 26 Oct` after the source (a finished card keeps its done day; a task without a `created::` line shows nothing extra). Original note: the Archive view shows when a task was created and how long it took; open cards show nothing. Decide whether cards
should (the text is available to the card renderer).

## 26. Boards need a stable identity (Boards) (won't fix, 2026-11-13)

Owner, 2026-11-13: closed. A rename by hand or by a pull is rare and only costs hidden columns and a skipped Back step; an id would change the config format for a small gain. Original note: boards have no id in `config.toml`, so hidden columns and Back steps follow a rename only when it is made in the board
dialog. A rename by hand or by a pull loses them, and a deleted board's hidden columns apply to a new board of the same
name. Also prune the entries in `settings.json` of folders that no longer exist.

## 27. Old finished tasks from outside wait up to an hour (Boards) (won't fix, 2026-11-13)

Owner, 2026-11-13: closed. They archive by themselves within the hour, and archiving right after a pull would touch the "file changed on disk" safeguard and cause extra Git commits. Original note: a finished task older than the archive limit that arrives by a hand edit or a pull is archived on the next hourly run,
not at once.

## 28. Decide: should Enter in search create the page? (Search) (decided 2026-11-13: keep as it is)

Owner, 2026-11-13: kept as it is; "Create page" is picked with the arrow keys. Original note: today Enter opens the first matching page, not "Create page", when the typed name does not exist exactly. The owner was
to judge this while trying the app.

## 29. The indexing status item can go missing (Search) (won't fix, 2026-11-13)

Owner, 2026-11-13: closed. Rare, only the progress label is affected, search works, and the timing cannot be reproduced to test a fix. Original note: in rare timings (a folder just opened, the first index message of a new folder, or an index loop ending just as a
request arrives) the status bar does not show indexing progress until the next step. Search still works.

## 31. Link filters in search are paired by position (Search) (done 2026-11-11, plan 9)

Typed links and the query's link filters are matched by order. Add a `debug_assert` and tests for a mixed query and for
the fallback of an unknown page.

## 32. During the Git set-up question only the search box is blocked (Git sync) (decided 2026-11-13: keep as it is)

Owner, 2026-11-13: kept as it is. Original note: other actions stay usable while the "set up Git?" question is open. Decide whether that is fine.

## 33. A stale "could not be saved" notice can flash after a Git step (Git sync) (won't fix, 2026-11-13)

Owner, 2026-11-13: closed. A few milliseconds, cosmetic, cleared by the next save; a fix would number messages across core, shell and frontend. Original note: a window of a few milliseconds remains between the saved-key filter and the frontend; the next save removes the notice.
Accepted so far.

## 34. A small list of renames is never cleared (Git sync) (closed 2026-11-13: no such list found)

Checked 2026-11-13: the Git engine keeps no rename list (Git finds renames itself at commit, `git diff -M`); the only rename memory is `JustRenamed` (`app/src/lib/followRename.ts`), which expires entries after 5 seconds and is cleared on a folder switch. Closed; reopen if a growing list is found. Original note: Breccia remembers each page it renamed for the Git step and never forgets them (a few bytes per rename, until restart).

## 35. Stricter SSH address check (Git sync) (won't fix, 2026-11-12)

Owner, 2026-11-12: bracketed addresses are never used, so this stays as it is. `is_ssh_url` (`crates/core/src/git/sync.rs`) treats `]:` anywhere as the bracketed `[host]:path` form; anchor it on the
first `]`.

## 36. Git history after a failed folder open (Git sync) (not a bug, verified 2026-11-12)

Verified 2026-11-12: a failed open returns its error before the session replaces anything, so the old folder stays open and the shell's remembered path still matches it; the history showing its commits is right (pinned by `folder_open_refuses_a_folder_that_does_not_exist_or_is_a_file` in `crates/core/tests/it/session.rs`). Only a session left with no folder clears it, in the recovery. Original note: the shell keeps the previous folder's path when an open fails (`notes_root`, set in `app/src-tauri/src/watching.rs`
and cleared only by a recovery in `app/src-tauri/src/recovery.rs`), so the history could show the old folder's commits
until the next good open. Clear it on a failed open and check what the session and the Git
item show then.

## 37. Git history dates in the user's language (Git sync) (closed 2026-11-13: part of #82)

The time formats are written out in English, as in All pages; no locale is used.

Owner, 2026-11-13: checked in the code, month and weekday names are written out in English everywhere dates are shown (Git history
and its tooltip, journal day headings, All pages, Archive, the date picker, board cards), and the whole interface is
English. Closed as part of the bigger question, #82.


## 38. Comments in `config.toml` can move (Settings and themes) (closed as accepted, 2026-11-13)

After some Settings changes, a comment can move to another place in the file: blank lines between comment lines are
dropped, a removed item's comments move, a reordered list's first comment moves, a file may start with a blank line. No
comment is lost. Fixing it risks the writer that keeps the user's text; decide whether it is worth it.

Owner, 2026-11-13: closed as accepted. Editing and commenting the settings file by hand is done extremely rarely, so
keeping comments in place in every case is overengineered; no comment is ever lost. Shown with a scratch run on a file
with a title comment and a comment above each state: removing the first state collapses the blank lines between the
top comments and leaves "# the first state" above the next state; reordering the states moves the title comment down
between them and starts the file with a blank line. Reopen only if someone reports a comment in a wrong place.


## 39. Rare config and startup races (Settings and themes) (closed 2026-11-13: one fixed, two accepted)

Another program adding tasks of a state at the moment it is renamed misses the rename; a hand edit of `config.toml`
saved in place (not atomically) can give one false "cannot be read" notice. Accepted. Also (to check) a poisoned
startup lock in the shell is silent (`app/src-tauri/src/git.rs` handles a poisoned lock only at close).

Owner, 2026-11-13, decided one by one: (1) a task another program adds at the moment a state is renamed misses the
rename: accepted, it needs a write in a window of milliseconds. (2) A hand edit saved in place can give one false
"cannot be read" notice: fixed, a config file that cannot be read is read once more after a 150 ms pause
(`reload_config_after_a_pause` in `crates/core/src/session/settings.rs`; the test seam `before_config_retry` lets a test
finish the write during the pause). A really broken file costs one pause per change. (3) A poisoned startup lock is
silent: not true, the start-up open runs inside `with_session`, which recovers and tells the user (plan 6).


## 40. Task-state boxes can show typed text in the wrong row (Settings and themes) (won't fix, 2026-11-12)

Owner, 2026-11-12: closed. A file change already keeps each state's typing by keyword (`keepDrafts`); only `settleRows` (after Cancel or a rename answer) reads typing by row, and that differs only in the one render step before the boxes follow a reorder; nothing is lost or written. Original note: if a hand edit of `config.toml` reorders the states while a rename or Cancel is waiting, typed drafts are matched to
rows by position (never lost). Match them by keyword instead (`app/src/lib/settingsForm.ts`).

## 41. New dots can land on a cluster (Graph) (closed 2026-11-13: folded into #43, then #83)

A page with no saved neighbour can be placed on top of an existing group after reopening or a live change; "Re-arrange"
fixes it. Waits for profiling.

Owner, 2026-11-13: checked in `placeNodes` (`app/src/lib/graphLayout.ts`): a new page whose neighbours have no saved
position is placed from a hash of its key inside the area the known dots occupy, so it can sit on a cluster; "Re-arrange"
fixes it. Closed and folded into #43, then #83: the planned graph rework may replace the placement, so no change now.


## 42. Decide: show links that exist only through journal days? (Graph) (closed 2026-11-13: folded into #43, then #83)

With journal pages hidden (the default), two pages mentioned on the same day show no line. If the graph looks too
sparse, "lines between pages mentioned on the same day" is the candidate.

Owner, 2026-11-13: folded into #43, then #83 (the graph rework). Explained and checked against spec §7.11: with "Hide journal pages"
on (the default), pages mentioned on one journal day are loose dots; unticking the filter shows the days and connects
them. Lines between pages of the same day would add n(n-1)/2 weak lines per day (10 pages: 45), so it would need its own
switch and paler lines.


## 43. Graph ideas for later (Graph) (closed 2026-11-13: moved to #83)

A small "neighbours of this page" graph in the page view, dragging and pinning dots, several saved arrangements,
remembering filters, arrows and line weights, a global shortcut. The owner plans a graph rework later. Also for the
rework (from #41): where a new page with no saved neighbour starts, so it does not land on a cluster (today a hash of its
name inside the known area, `placeNodes` in `app/src/lib/graphLayout.ts`; "Re-arrange" fixes it). And from #42: lines
between pages mentioned on the same journal day while journal pages are hidden (as an off-by-default filter, paler lines;
a day with n pages adds n(n-1)/2 lines).

Owner, 2026-11-13: moved to #83 (re-implement the graph feature); the owner does not use the graph at the moment.


## 44. Checkbox tasks (Compatibility) (won't fix, 2026-11-13)

Obsidian writes `- [ ]` and `- [x]`; Breccia reads only state keywords, so checkbox tasks stay plain text. Open: which
states they map to; whether Breccia ever writes checkboxes (for example when such a task is dragged on a board) or
rewrites them as keywords (never without the user's consent).

Owner, 2026-11-13: closed as won't fix. Breccia stays keyword-only: Obsidian's `- [ ]` and `- [x]` stay plain text, are not
read as states and are never written.


## 45. Notes outside `pages/` and `journals/` (Compatibility) (won't fix, 2026-11-13)

An Obsidian vault keeps notes anywhere. Open: the page tree's root; where new pages go; how journals are found
elsewhere; whether this is a per-folder setting.

Owner, 2026-11-13: closed as won't fix. Breccia keeps its own layout (`journals/` and `pages/`): a top-level `.md` file or another folder is ignored, as the format reference says. An Obsidian vault can be copied into `pages/` by hand. Supporting any layout would change where every file operation puts things.


## 46. Attachments and local images (Compatibility) (won't fix, 2026-11-13: continued in #84)

Only web images show; a local image shows its alt text. Recommended place: `assets/`. Open: which paths resolve
(relative to the file, to the folder, Obsidian's `![[file.png]]`); whether pasted or dropped files are copied into
`assets/`; what a rename or delete does to them.

Owner, 2026-11-13: closed as won't fix for now; the topic continues in #84 (Assets), which the owner has not thought through yet. Checked in the code: the renderer shows an image only for an `http` or `https` address (`crates/core/src/render.rs`), and the window's security rule allows images only from the web, the app or `data:` (`app/src-tauri/tauri.conf.json`, `img-src`); a local image shows its description as plain text.


## 47. Headings and same-page heading links (Compatibility) (done 2026-11-24, no plan: the jump; same-page links not needed)

`[[Page#Heading]]` links to the page already. Open: showing or jumping to the heading, and `[[#Heading]]` (today a page
named `#Heading`).

Owner, 2026-11-24: build only the jump: `[[Page#Heading]]` opens the page scrolled to that heading (briefly
highlighted); a missing heading opens the page at the top. `[[#Heading]]` (same page) stays unsupported. Queued after
#21.

Done 2026-11-24: a click on `[[Page#Heading]]` (also in linked references) opens the page scrolled to the first block
that starts with that Markdown heading, highlighted; review item 146.

## 50. Release script rough edges (Release and build) (closed 2026-11-13: two fixed, one harmless)

The hand-restore hint `git checkout -- CHANGELOG.md` depends on the current folder (print `git -C <repo>` or the full
path); `just version` does not put back the one file whose own write failed (a partial write on a full disk); the
release workflow can leave `release-notes.tmp` on the runner (harmless).

Owner, 2026-11-13: decided one by one. (1) The undo's hand-restore hint now names the repository (`git -C "<folder>" checkout -- CHANGELOG.md`), so it works from any folder (`restoreFiles` in `app/scripts/release.mjs`). (2) `just version` now puts back the file whose own write failed as well, which a full disk can leave half written (`bumpVersion` in `app/scripts/version.mjs`, with a `write` parameter for the test). (3) A leftover `release-notes.tmp` on the CI runner: harmless, the runner is thrown away.


## 51. An MSI installer, only if someone asks (Release and build) (won't fix for now, 2026-11-13)

Only the per-user NSIS `.exe` installer ships. An MSI suits managed or company installs, but needs a second bundle
target and a second file per release (and numeric pre-release versions).

Owner, 2026-11-13: closed. Nobody has asked; an MSI would add a second bundle target and a second file to every release, and numeric-only versions. Re-open if an organisation wants managed installs (the per-user NSIS `.exe` stays the only installer).


## 52. Automatic updates (Release and build) (won't fix, 2026-11-13)

The installed app checks a small `latest.json` on start and from a "Check for updates" button, asks "Version X.Y.Z is
available: Install / Later", downloads, checks the signature against a key built into the app, installs and restarts. A
setting turns the check off (no network call the user did not want), and no update starts with unsaved text. Needs an
update-signing key (a repository secret), the release workflow attaching signed files and `latest.json`, and public
downloads: an installed app cannot download from a private repository, so this is blocked until the repository is
public. The first version with the updater is installed by hand.

Owner, 2026-11-13: closed. Updates stay manual: download the installer from the GitHub release page. The old blocker (a private repository) is gone, since the repository has been public since 1.0.0, so this can be re-opened as a plan: a signing key as a repository secret, signed update files and `latest.json` from the release workflow, the Tauri updater plugin, a setting to turn the check off, and no update with unsaved text.


## 53. Linux is not verified (Release and build) (won't fix for now, 2026-11-13)

The webview speed test passed only conditionally under WSLg (typing was marginal). Unix file permissions, fsync and
symlink saving never ran; folder names are matched ignoring case (so `projects` next to `Projects` is impossible on
Linux) and recent folders are compared ignoring case; the graph and the end-to-end test are Windows-only. Re-run on
native Linux before Linux is promised; that is real work, not just a check.

Owner, 2026-11-13: closed. Linux is neither shipped nor promised (the release builds only the Windows installer). Re-open as a plan if Linux is wanted: a pass on native Linux (build, tests, the webview speed check, Unix permissions, fsync, symlink saving, case-sensitive folder names), then the fixes it finds.


## 54. Large folders (Performance) (closed 2026-11-13: moved to #85)

At 5,000 pages typing takes about 13 ms of a 16 ms frame in the core; building the page tree, comparing a reloaded file
and merging watcher events grow faster than the folder size; the journal feed keeps every loaded day and searches them
one by one. Fine at today's sizes; measure with thousands of pages and days.

Owner, 2026-11-13: moved to #85 (performance with very large folders).


## 55. Faster first start and first indexing on large folders (Performance) (closed 2026-11-13: moved to #85)

At 5,000 pages: a search during the first index build waits about 3 s (answer from what is indexed so far, marked
incomplete); the folder opens before the window shows, so a slow first open is a blank window (open after the window
appears, with an "Opening..." state; Windows Defender adds about 8 ms per fresh file); the first background indexing
step takes 100 to 120 ms against a 16 ms budget (one typing pause); typing during the first build was never measured
with both threads running (`BRECCIA_TRACE=1`).

Owner, 2026-11-13: moved to #85 (performance with very large folders).


## 56. The graph at 5,000 pages (Performance) (closed 2026-11-13: moved to #83)

Dragging meets the 50-frames-per-second bar, wheel zoom does not (about 10 FPS, frames up to 670 ms; the one
performance line not met). Profile the graph library's wheel-zoom animation first (its per-frame picking pass, a full
re-process per step). The whole graph (about 2 MB) is resent on every outside change; the layout never settles and
stops at 10 s; the graph code is larger than estimated and carries an unused helper. A few hundred pages are far below
this.

Owner, 2026-11-13: moved to #83 (re-implement the graph feature); the owner does not use the graph at the moment.


## 57. Git work that can make typing wait (Performance) (closed 2026-11-13: moved to #85)

At 5,000 pages the notes lock is held about 577 ms (bar 500) when a pull brings changes and a save landed during the
fetch; the cost is Git's rebase, and a fix would rebase outside the lock (for example in a scratch worktree). Git hooks
(and Git LFS) also run while the notes are locked, and queued change messages to the Git thread are not merged.

Owner, 2026-11-13: moved to #85 (performance with very large folders).


## 58. Long lists are not virtualised (Performance) (closed 2026-11-13: moved to #85)

The Git history (after many "Show more") and the Archive view (thousands of tasks) may get slow; the All pages
virtualiser could be reused. The Git history also re-reads every shown row after each commit, and reads every
not-pushed hash on each load for a remote never pushed to.

Owner, 2026-11-13: moved to #85 (performance with very large folders).


## 59. The first automatic archive run on a large old folder (Performance) (closed 2026-11-13: moved to #85)

It changes many files in one command and is one slow answer, once.

Owner, 2026-11-13: moved to #85 (performance with very large folders).


## 60. Document two small behaviours (Docs) (done 2026-11-13)

Enter (split) trims spaces at the join, and "Keep mine" overwriting onto a non-UTF-8 file or a folder is not described
(`crates/core/src/edit.rs`, `crates/core/src/workspace/`). Code comments, not the format document.

Owner, 2026-11-13: the two behaviours are now written as doc comments, no behaviour change: `Document::split` (`crates/core/src/edit.rs`) drops the spaces and tabs at the join on purpose, and `Workspace::save_overwrite` (`crates/core/src/workspace/mod.rs`) replaces whatever is at the path, even a file that is no longer valid UTF-8, and fails with the system's error on a folder (checked with a scratch test).


## 61. Show the created time in the demo and screenshots (Docs) (demo done 2026-11-12; screenshots left) (demo done 2026-11-12; screenshots won't fix, 2026-11-13)

`docs/demo/` has no `created::` lines, so the README screenshots never show "after N days" on a done chip. Add some and
retake the screenshots (`just screenshots`).

Update 2026-11-12 (#61): the three finished tasks in `docs/demo/` now have `created::` lines and done times, so the
chip reads "after 7 days" and so on in the app. The README screenshots still do not show it: the journal image ends
above the one finished task (27 Oct), and board cards show only the done date. Retaking them would change nothing;
to show the chip, change what `app/e2e/screenshots.mjs` frames (scroll the journal to 27 Oct).

Owner, 2026-11-13: the screenshots stay as they are. The demo data has `created::` lines and done times, so the chip shows in the app; the README images do not show it (the journal image ends above the finished task on 27 Oct), and the README text explains the chip. To show it later, change what `app/e2e/screenshots.mjs` frames (scroll the journal to 27 Oct) and run `just screenshots`.


## 62. Long lines in the format reference (Docs) (closed 2026-11-13: one line fixed)

`docs/format.md` has a few lines over 120 characters in code examples and tables (to check: not re-counted).

Owner, 2026-11-13: only line 522 was rewrapped, the paragraph made long by the `<name@example.com>` sentence of 12 Nov. The other long lines stay: 8 older prose lines (16, 132, 431, 485, 552, 553, 573, 605 at the time) and the table rows, which cannot wrap.


## 63. A fixed vocabulary (Docs) (glossary done 2026-11-13; interface not changed)

One glossary (for example `docs/vocabulary.md`): each term, a one-line meaning, where it shows up (page, journal day,
block, task, state, card, board, column, folder, linked-only page, linked references, archive, sidebar, status bar,
view). Open: which word wins where several are used ("linked-only" vs "virtual"); whether UI text and docs are brought
in line; whether a test checks UI strings; whether CLAUDE.md points to it.

Owner, 2026-11-13: `docs/vocabulary.md` is written from how the app and the spec use the words today, with a pointer from `CLAUDE.md`. No interface text, code or test changed. Left out on purpose: bringing interface texts in line (for example the graph filter "Hide journal pages") and a test that checks interface strings; do those only for the words the owner confirms (review item 100).


## 64. A GitHub Pages site (Docs) (done 2026-11-09, plan 5)

After the repository is public (Pages needs a paid plan before that). A `site/` folder published by a workflow, plain
HTML and CSS on one page: one sentence on what Breccia is, the README screenshots, about five feature blocks, a
"Download for Windows" button (a version-less installer copy on each release makes a stable "latest" link), a note that
SmartScreen warns because the installer is unsigned, links to GitHub, the changelog and the format docs. Not the `docs/`
folder. Answered in plan 5 (`docs/plans/2026-11-09-05-github-pages-site.md`, rulings R1 and R2): the button opens the
newest release and shows no version number, and the screenshots are copied into `site/` when the site is built.
Open: a custom domain.

## 65. Core test gaps (Tests) (done 2026-11-13: 20 tests added)

Missing tests: an unknown keyword in the state cycle; setting the same state keeps the bytes; trailing blank lines in a
block; a whitespace-only new page name; reload errors (no file, not UTF-8, I/O); "Keep mine" onto a taken path or a
deleted file; a block id round-trip; paste edge cases (deeper last block, `\r` caret, a preamble then a blank line, a
wider random offset range); undo coalescing after a failed request; creating `a` while `A.MD` exists; `..` in folder
paths; reloads that reorder blocks; aliases (a real backslash in `[[x\|y]]`, the alias winner after a move, a case-only
rename re-indexing, a keystroke leaving the clash check idle, a CRLF hand-written list).

Owner, 2026-11-13: 20 tests added to the core's integration tests, each passing; they pin current behaviour, no code changed. Added: an unknown keyword and a foreign first word in the state cycle, setting the state a task already has keeps every byte, trailing blank lines are part of the block's text (the editor sends them back), a paste at every character boundary of text with multi-byte characters, a pasted outline with a deeper last block, a CRLF paste, a paste that starts with a preamble and a blank line, a block-id round trip, a reload that moves a block, reload errors (not UTF-8, gone, a folder, no file), Keep mine onto a deleted file and onto a taken path (a file at exactly the path is replaced, a folder never), blank page names, `..` in folder paths, creating `a` next to `A.MD` (the capital-extension file is untouched), a refused command between two edits, a CRLF alias list, a lone backslash in a link, the alias winner after a move, and a case-only rename in the search index. Already covered, so no new test: a keystroke leaving the clash check idle (`a_clash_is_warned_once`). Two findings: (1) a refused command between two typed edits ends the typing run, so Undo takes two steps instead of one, now #86; (2) the alias winner follows the path order, so moving a page into a folder can change which page `[[alias]]` resolves to, as docs/format.md section 4 says.


## 66. App test gaps (Tests) (partly done 2026-11-13: 9 tests added, the rest needs a harness)

Split followed by leaving the page sends the text at the cursor; page create, rename and delete flows beyond delete;
the sidebar opening ancestors and folding; Escape in the menus and the held page reload; typing into one Settings box
while another's change is refused (no component test harness); the rollback when one page of a multi-page board drop
refuses its edit (no case could be built).

Owner, 2026-11-13: 9 Vitest tests added, none changing code: the split followed by leaving the page sends the text typed at the cursor to the new block (`host.test.ts`), and the page flows beyond delete (`pageFlows.test.ts`): a new page in the folder of its row or at the top level, a new folder joined to its row's path, renaming a folder (the same name sends nothing) and a page (reach question first) and a tag, and a refused create and a refused rename as notices. Mutation-checked: breaking the folder of a new page, and the carry-over in `split.ts`, each turned a test red. Not feasible without a component or DOM harness, left as they were: Escape in the caret menus (a CodeMirror key handler in `menu.ts`, needs a DOM; the Node tests cannot press keys), the held page reload while editing (the wiring is in `App.svelte`; `WhenIdle` and `Refreshes` are tested in `external.test.ts`), the sidebar opening ancestors and folding (the logic is tested in `treeRows.test.ts`, the component is not), typing into one Settings box while another's change is refused (`StatesSection.svelte` has no harness), and the rollback when one page of a multi-page board drop refuses its edit (no case could be built). Reopen as part of a component test harness if one is ever added.


## 68. End-to-end test limits (Tests) (closed 2026-11-13: one fixed, one stale, two left as facts)

The end-to-end test runs only on Windows; the slash menu's date items use the real clock instead of the test clock, so
a run across midnight can still fail; the Ctrl + mouse wheel zoom step failed once in five runs (stayed at 110 %): wait
for the wheel to be handled before reading the status item; one step reuses another step's locator.

Owner, 2026-11-13: (1) The end-to-end test runs only on Windows: a fact, kept in `docs/STATUS.md` and the Linux note (#53 in this file). (2) The slash menu's date items and the real clock: already handled, step 129 accepts each pairing of the two days across a midnight and checks the one on disk; every other step uses the one date fixed at the start (`BRECCIA_TODAY`). (3) The Ctrl and mouse-wheel zoom step (84) failed once in five runs: fixed in steps 84 and 132 by releasing Ctrl only after the zoom has happened, so the page can never handle the wheel without it; one e2e run passes (206 PASS lines), the flake is rare and not proven gone by repeated runs. (4) One step reusing another step's locator: not identified, no action.


## 69. Missing end-to-end steps (Tests) (closed as accepted, 2026-11-13)

A full app restart (hidden columns read back at start); the Git history's "No commits yet", "not pushed" mark and "Show
more"; a folder switch clearing Back/Forward; a board renamed in its dialog being followed. All have unit tests or
by-hand checks only.

Owner, 2026-11-13: closed. The four situations (a full app restart reading the hidden columns back, the Git history's "No commits yet", "not pushed" and "Show more", a folder switch clearing Back and Forward, a board renamed in its dialog being followed) keep their unit tests and by-hand checks; the e2e run is already about 5 minutes. If one is added later, a folder switch and a board rename are the cheapest, a restart needs a harness that can close and start the app inside one run.


## 70. Test and code tidy-ups (Tests) (closed 2026-11-13: four done, two not actionable)

An unused field in the link test helper (`app/src/lib/links.test.ts`); "go to day" repeats "open page" in
`app/src/App.svelte`; `format_doc.rs` checks only two-word fence info strings for typos; the case check in
`app/scripts/docs.test.mjs` walks from the drive root; `PKG` and `PKG_LOCK` in `app/scripts/fixtures.mjs` sit under the
`CHANGELOG` comment; smaller review notes from the pages build were only kept in an old run log and not carried (to
check: whether any are wanted).

Owner, 2026-11-13: decided one by one. Done: (1) the unused `text` field and argument of the helper in `app/src/lib/links.test.ts` are gone; (2) `goToDay` in `app/src/App.svelte` reuses `openPage` (one e2e run, 206 PASS lines); (4) `existsExactly` in `app/scripts/docs.test.mjs` starts at the repository root instead of the drive root (a path outside it is still checked from the drive root, with a test); (5) the `CHANGELOG` comment in `app/scripts/fixtures.mjs` is now above `CHANGELOG`, not above `PKG` and `PKG_LOCK`. Not actionable: (3) `format_doc.rs` flags a misspelt two-word fence info string; a misspelling that leaves one word is an ordinary code fence the test cannot tell from an intended one; (6) the review notes of the pages build were in an old run log that is not in the repository, so they cannot be checked.


## 71. Dev runs share the installed app's settings and notes folder (Tests) (done 2026-11-06, no plan: `just dev` part)

Asked by the owner on 2026-11-06: can a test run clash with the installed Breccia used for real notes? Findings:

- `just e2e`, `just screenshots` and `just graph-scale` are already kept apart. Each run sets `BRECCIA_CONFIG_DIR`
  to a temp dir (settings, window state and the search index cache go there), its own WebView2 profile
  (`WEBVIEW2_USER_DATA_FOLDER`), a temp notes folder (`BRECCIA_FOLDER`) and its own Git identity, starts the window
  off-screen and unfocused, and ends the app by its process id only, never by name. While a run lasts, a second
  Breccia tray icon shows (e2e needs the tray: it tests the close-to-tray path); the window title is "Breccia" too.
- `just dev` and `just dev-debug` are not kept apart. They use the same identifier (`dev.breccia.app`), so they read
  and write the installed app's config dir (`settings.json`: the notes folder, recent folders, theme, hidden columns,
  window state), its search index cache and its WebView2 profile. A dev run therefore opens the real notes folder, can
  edit it and run Git sync on it, and can change the installed app's settings. With the installed app open,
  `just dev-debug` passes other WebView2 arguments for the same profile, which WebView2 can refuse.

Proposal: the dev recipes run with their own identity, for example `tauri dev --config` with the identifier
`dev.breccia.app.dev` and the title "Breccia (dev)", so their config dir, cache and WebView2 profile are their own,
and point them at a sample notes folder (a copy of `docs/demo/`) unless one is given. Optionally give test runs the
title "Breccia (test)" so a stray window is easy to tell apart. The installed app and its data stay as they are.

Owner decisions (2026-11-06): each dev run opens a fresh copy of `docs/demo/` in a temp folder, and starts with fresh
settings in a temp config dir, like e2e; nothing a dev run does is kept.

Done for `just dev` and `just dev-debug` (`app/scripts/dev.mjs`, identifier `dev.breccia.app.dev`, title
"Breccia (dev)"). Still open: the "Breccia (test)" title for e2e, screenshot and graph-scale runs.

Update 2026-11-12 (#71): the "Breccia (test)" title is done. `BRECCIA_WINDOW_TITLE` renames the windows
(`app/src-tauri/src/window.rs`); e2e, screenshots and graph-scale set it.

## 72. Custom page colors: a strength slider too (Page colors) (done 2026-11-09, plan 3)

Done as the Vividness slider: see `docs/plans/2026-11-09-03-custom-color-vividness.md`.

Owner, 2026-11-07: custom page colors start with a hue slider only (lightness and vividness come from the theme). If
that proves too limited, add a second slider for vividness. The app would still lower it per theme wherever text
readability needs that, so the slider can seem to stop at some point; the picker's preview line shows why.

## 73. Board card buttons need a visible background (Boards) (done 2026-11-09)

Owner, 2026-11-09: on the board, hovering a card shows two small buttons, the arrow (↗, opens the page or journal day
at the block) and the "…" card menu. Their background matches the card's background, so they hardly stand out. Give
them a different background color rather than a border (the owner prefers color because the buttons are small). It
has to work in all six themes and the System dark block, and in the hover and open states (`app/src/styles/app.css`,
`.card .jump`, `.card .card-menu`, `.card .tools button`; colors only in `app/src/styles/tokens.css`). Check the
contrast of the arrow and the dots against the new background.

## 74. A theme picker in the status bar (Themes) (done 2026-11-09)

Owner, 2026-11-09: in the status bar, next to the help ("?") button, add a button that opens a theme picker, so the
theme can be changed without opening Settings. It offers the same choices as Settings > Appearance (System and the six
themes) and behaves the same: the choice applies at once and is kept on this computer only. Implement it directly, as
a small change without a plan, right after backlog #73; then release a new version.

## 75. Faint lines between rows of a page color wash (Page colors) (done 2026-11-10, plan 7)

Owner, 2026-11-09, with a screenshot (dark theme, a journal day, a blue wash behind a DOING row and behind a DONE
row with sub-blocks): the washes are drawn as one band, but faint horizontal lines show between the rows inside it,
at the border of each block. The screenshot is the owner's own notes, so it is not in the repository; it was
`Pictures\Screenshots\Artifact.png` on the owner's PC.

Owner, 2026-11-09 (follow-up): the Windows display scale is 100 %. The lines show at a Breccia zoom of 125 % and of
110 %, and not at 100 %. That fits the fractional-pixel guess below, because the app's own zoom gives fractional row
heights. The owner wants it planned right after the 1.3.0 release.

Plan 7 measured it: at zoom 110 % and 125 % the gap shows the page background (not a darkened overlap), and opaque
named washes plus a 1 px reach under the next row fixed it. The first guess was: every block draws its own see-through wash background
(`.block.wash` in `app/src/styles/app.css`), so at a fractional pixel height (zoom, or a zoom such as 110 % or 125 %)
two neighbouring rows are anti-aliased at their shared edge and a thin seam of the page background shows. A custom
wash is opaque and a named wash is see-through, so check whether named and custom colors both show it, and at which
zoom levels and display scales.

Ways to fix, for the plan to weigh: draw the wash once per run of blocks (one element behind the group); or overlap
neighbouring rows by a pixel without doubling the see-through color; or snap the row heights to whole pixels. Needs an
e2e or screenshot check at a few zoom levels, in all themes.

## 76. Wheel over the theme button, and more themes (Themes) (done 2026-11-11, plan 8)

Owner, 2026-11-09: if possible, when the pointer is over the theme button in the status bar (backlog #74), the scroll
wheel cycles through the themes (System and the themes, in the menu's order; decide whether the list wraps, and keep
the choice on this computer only, like the menu does). At the same time add a few more themes, at least one dark,
reddish one. Take inspiration from other popular IDEs and editors (for example Monokai, Dracula, Nord, Solarized,
Gruvbox, One Dark, Tokyo Night, Ayu; check each theme's licence and use only the idea and the general palette, not
copied files). Each new theme needs all tokens in `app/src/styles/tokens.css`, the readability checks of the
existing themes (page colour washes, text and link contrast), a place in Settings > Appearance and the status bar
menu, and a look at the card buttons (#73) in it. Plan it as one plan; ask the owner which themes to add.

## 77. Slash menu: "Yesterday", and "Today" with a calendar icon (Editor) (done 2026-11-10, plan 7)

Owner, 2026-11-10: the slash menu gets an entry "Yesterday" that inserts yesterday's date, the same way "Today's
date" inserts today's (a link to that journal day). "Today's date" is renamed to "Today". Maybe a small calendar icon
next to both entries, the same one that is shown next to the "Journal" button. Planned with plan 7 (after the
safety net, with #75). To settle in the plan: whether the icon stays ("maybe"), whether "Date…" gets it too, the
order of the entries, and that typing "date" in the menu still finds both (`app/src/lib/slash.ts`).

## 78. A shortcut that deletes the whole block (Editor) (done 2026-11-10, plan 7)

Owner, 2026-11-10: there needs to be a keyboard shortcut that deletes a whole block. Today a block goes away with
`Backspace` only when it is empty, or after selecting it (`Shift ↑/↓`) and pressing delete (spec §7, editor keys). To
settle in the plan: the key (for example `Ctrl Shift K`, as in VS Code, or `Ctrl Shift Backspace`; it must not
collide with an existing shortcut), what happens to the block's children (deleted with it, or moved up one level),
where the caret goes afterwards, that `Ctrl Z` brings the block back, and a line in the F1 overlay and in Settings >
Keyboard. Planned with plan 7 (with #75 and #77).

## 79. The changelog inside the app (Settings) (done 2026-11-11, plan 10)

Owner, 2026-11-11: the About section of Settings should have a button that shows the changelog directly inside the
application. To settle in the plan: where the text comes from (the `CHANGELOG.md` that `just release` writes, built
into the app, so it works offline and needs no network request), how it is shown (a view or an overlay, rendered as
Markdown), whether it opens at the running version, how it is closed (`Esc`), and what it shows in a dev build before
the first release.

## 80. Out-of-range values in a hand-edited `config.toml` (Settings) (done 2026-11-11, plan 11)

Owner, 2026-11-11 (plan 9, Q1): Settings refuses a Git interval over 1,440 minutes and "archive after" outside 1 to
3,650 days, but a `breccia/config.toml` edited by hand with, say, `pull_interval_minutes = 100000` or
`archive_after_days = 0` loads without a word and is used as written. Plan 9 kept that behaviour; the rule now lives in
one place (`GitSettings::check` and `BoardSettings::check` in `crates/core/src/config/`), so it could apply to the file
too. To settle in the plan, with the wording: (a) the file loads, each out-of-range value is replaced by its default
for this run, and one notice names the key (the file is not rewritten); or (b) the file is refused like a file with a
bad state keyword: Breccia keeps the settings it had and shows "cannot be read". Cost: one call in `Config::validate`
and a notice text.

## 92. Weekday-only dailies (Dailies) (won't do, 2026-11-19)

From plan 13, owner decision 6. A daily that counts only on some days, for example a line `days:: mon-fri`, so a work
daily does not show as open on a weekend. Needs a decision on the property's spelling, and on what the status bar
counts on a day a daily does not apply.

Not needed (owner, 2026-11-19): every daily counts every day.

## 94. Groups of dailies (Dailies) (won't do, 2026-11-19)

From plan 13, owner decision 6. The list is flat. Groups such as Morning and Evening could split it, with their own
headings and counts. A new feature: decide how a group is written in `breccia/dailies.md` and how it is reordered.

Not needed (owner, 2026-11-19): the list stays flat.

## 9. A folder renamed outside Breccia while a page in it is unsaved gives a duplicate file (Pages and links)

Choosing "Keep mine" writes a second copy at the old place. Nothing is lost, but the user has to delete one copy.
Accepted so far.

Owner, 2026-11-24: won't fix. Very rare, and nothing is lost.

## 10. The sidebar can briefly show an older page tree (Pages and links) (done 2026-11-12, no plan; the watcher-order part is left)

Updates can arrive out of order, so an older tree can replace a newer one until the next change
(`app/src/App.svelte`, where the tree is assigned without a version check). Two quick folder opens can also start their
file watchers in the wrong order, and a refused sidebar drop does not fetch the tree again, so a stale tree stays.
Fix by ignoring older trees by version and refetching after a refused drop.

Closed 2026-11-24 (owner): done. The version check came 2026-11-12; the watcher keeps its folder generation since plan 12 (c5bd3a8, 2026-11-17), so an older folder open cannot replace a newer one; the sidebar never moves a row before the core confirms a drop, so a refused drop leaves nothing stale.

## 11. Two rare races when renaming a page (Pages and links)

A rename from the sidebar can skip the "both versions" notice for a block that is being edited and also changed on
disk; and the check that the new file name is free can race with another program. Accepted so far.

Owner, 2026-11-24: won't fix. Both need two events within a fraction of a second, and neither has been seen.

## 12. Saving to USB sticks and network drives is untested (Pages and links)

Saving was never tried on FAT/exFAT drives or network shares (SMB), where file attributes and atomic renames behave
differently. SMB applies on Windows too.

Owner, 2026-11-24: not needed. The notes live on the internal disk; reopen if someone keeps notes on a stick or a network share.

## 13. Heading-link edge cases (Pages and links) (done 2026-11-24, no plan)

A tag `#Page#x` counts as a link to `Page` in counts and the graph (clicks and renames are right). A heading link to a
blank page made by a click makes a second blank page `Page#H`. A page whose name contains `#` cannot be reached by a
heading link, and renaming a page to such a name breaks its heading links (Obsidian splits at the first `#` too).
Also confirm: with a page `Issue`, `[[Issue #42]]` counts as a link to `Issue` and a rename updates it; is that wanted?
(to check: whether the tag and link counting were ever split per form, `crates/core/src/index.rs`.)

Owner, 2026-11-24 (checked against the code first): fix A (a click on a heading link to a missing or empty page
makes `Page`, not `Page#H`), B (`#` is no longer allowed in a new page name or a rename, as in Obsidian; existing such
pages keep working for plain links) and C (a tag never counts as a link). Keep D: `[[Issue #42]]` counts as a link to
a page `Issue`, as in Obsidian.

Closed 2026-11-24: done (review item 140). A click on `[[Page#H]]` with no page `Page` (or a blank one) makes or opens
`Page`. "New page" and rename refuse `#` ("a page name cannot contain [, ], | or #"), and the `[[` menu and quick
search offer no new page with `#`; pages and aliases that have one keep it. The link index keeps the sources of keys
with a heading part per form, so a tag `#Page#x` goes to `Page#x` in counts, linked references, the Tags section and
the graph, while `[[Page#x]]` goes to `Page`. D stays: `[[Issue #42]]` counts as a link to a page `Issue`, and a click
on it without that page now makes `Issue`.

## 14. Aliases: stale lists and reader edge cases (Pages and links) (done 2026-11-24, no plan)

After another program adds or removes an alias, the `Ctrl K` list and the completion name list stay old until asked
again. Decide whether a journal day's aliases belong in completion and open that day. Renaming a page with a clashing
alias warns about the clash again. The aliases reader drops `['a'', b']`, accepts `aliases:x` as the key and accepts
mapping-like values as names.

Owner, 2026-11-24 (checked against the code first): fix 1 (the `Ctrl K` list and the `[[` completion names refresh
when an alias changes outside Breccia), 3 (an alias clash is warned once, not again after a rename) and 4 (the reader
understands `''` inside single quotes, needs a space after `aliases:`, and ignores mapping-like values, as YAML and
Obsidian do). Keep 2: journal days' aliases work as the spec says. Queued after #13.

Closed 2026-11-24: done (review item 141). An open `Ctrl K` and an open `[[` completion load the page names again
whenever a page changes outside Breccia, so an alias added or removed there shows at once. An alias clash is known by
its kind and alias, not by its paths: a rename does not warn again, a page that joins the clash is warned. The reader
reads `''` inside single quotes in a one-line list, needs a space after `aliases:`, and skips values YAML reads as a
mapping or a nested list (`a: b`, `a:`, `{…}`, `[…]`); a name with `: ` needs quotes. 2 stays as the spec says.

## 15. More ways to drag pages (Pages and links) (done 2026-11-24, no plan: the link drag; the other three not needed)

Drag a page from the All pages table onto a sidebar folder; drag a page from the sidebar into the outline to insert a
`[[link]]`; drag several selected rows at once (needs multi-select in the tree); a keyboard "pick up, move, drop" mode
(today the Move... menu item is the keyboard way).

Owner, 2026-11-24: build only "drag a page from the sidebar into the outline to insert a `[[link]]`"; the other three are
not needed. Queued after #14.

Done 2026-11-24: a page or journal day dragged from the sidebar into a page's or day's outline inserts a `[[link]]`
(spec §7.2): at the pointer in the edited block, as a new block after a rendered block, or as the first block of an
empty page. The page is not moved. e2e step 157; review item 142.

## 16. Back and Forward follow renames made outside Breccia (Pages and links)

A page file renamed in Explorer, a renamed or moved folder, and a board renamed in `config.toml` or by a pull are
skipped on Back instead of followed. Detecting such renames (same text, new name) would fix the first; the board case
needs boards to have an identity (see "Boards need a stable identity").

Owner, 2026-11-24: won't fix. Renames outside Breccia are rare, Back only skips one step, and nothing is lost.

## 17. Back and Forward restore more (Pages and links) (done 2026-11-24, no plan: the edited or selected block; the rest not needed)

Not restored today: the selected or edited block, the highlight after a card jump, a board's sideways scroll, the
graph's camera, the Settings section, the All pages and Archive filters, and a deep scroll in the Git history (only the
first 200 rows load again).

Owner, 2026-11-24: build only "Back and Forward restore the selected or edited block" (the caret or the selection comes
back in the block left from); the rest are not needed. Queued after #15.

Done: a step on a page or in the journal keeps the edited block with its caret, or the selected blocks, and Back or
Forward gives them back; a block that is gone or folded away is skipped. Review item 143, e2e step 158.

## 18. Closing a card does not wait for a pending delete (Boards)

The late answer is applied to the journal day instead. Nothing is lost. Accepted so far.

Owner, 2026-11-24: won't fix. Nothing is lost and nothing visible goes wrong.

## 19. A second way to add tasks would lose its new task (Boards)

The board's "+ Add" cleanup deletes an empty new task that arrives while the board is not shown. Any future feature that
also appends to the journal (for example quick capture) must be told apart first; the guard is a comment in
`app/src/lib/route.ts`.

Owner, 2026-11-24: closed. Not a bug today; the comment in app/src/lib/route.ts warns whoever adds a second way to append to the journal.

## 20. Board settings could mix up two boards if several change at once (Boards)

When one save deletes a board and adds another at the same position, the new one would inherit the deleted one's
comments and keys in `config.toml`. Cannot happen with today's dialog (one change per save); revisit if that changes.

Owner, 2026-11-24: closed. Not reachable with today's dialog (one change per save); a change that saves several board changes at once must handle it.

## 30. Search index repair messages (Search) (wording done 2026-11-13; the rest left open)

Owner, 2026-11-13: only the wording was fixed: a repair that cannot delete or reopen the file now names that failure. Left open: a second damage leaves the file until the next start, and the progress counts. Original note: when a damaged index cannot be deleted or reopened, the warning still names the original error; a second damage leaves
the file until the next start. Wording, code comments and progress counts only.

Owner, 2026-11-24: won't fix the rest. A second damage in one session is extremely unlikely and a restart fixes it; the counts are cosmetic.

## 48. Block links and embeds (Compatibility)

Obsidian's `[[x#^id]]` and `![[x]]`, Logseq's `((uuid))` and `{{embed [[x]]}}` are not read. Open: which syntax Breccia
would write; whether it adds block ids (`id::` or `^id`) to text the user wrote.

Owner, 2026-11-24: not wanted. Breccia stays page-level: links go to pages and headings; such syntax stays text.

## 49. Front-matter values (Compatibility)

Only `aliases` is read from front matter. Open: whether `tags:` counts as tags; whether `title:` (or a `title::` inside
front matter) names the page; whether Breccia ever writes front matter, keeping YAML comments and formatting.

Owner, 2026-11-24: not needed. Only aliases are read; Breccia never writes front matter.

## 67. Git and release test gaps (Tests) (done 2026-11-24)

Done 2026-11-13: the release undo's two error branches are tested ("Could not put back" and "could not be read",
`app/scripts/release.test.mjs`); the changelog's "Breaking changes" group is produced once with a temp repository and the
real git-cliff (`app/scripts/changelog.test.mjs`; it sits first, above Features); the "close gave up" tests were checked
by breaking the code (the `finish_close` tests go red; the first `gave_up` check in `begin_close` is redundant with the
second, so removing it changes nothing observable). All three were mutation-checked.

Was left: no test for the message when Git's own rebase abort fails (needs a fake `git`: `Git::with_program` takes one, so a
`.cmd` file on Windows and a script elsewhere, and a real conflict first); no test for a push that hangs (to check: only
the separate push URL has one; the same fake `git`).

Owner, 2026-11-24: add both tests; if a push turns out to have no timeout, fix that too.

Done 2026-11-24: both tests are in `crates/core/tests/it/git_sync.rs`, using a fake `git` (`.cmd` on Windows, a shell script
elsewhere) that passes everything to the real one except the call with `--abort` (fails) or `push` (hangs). Both were
mutation-checked. Every push already runs under the network limit (`Repo::push`), so no timeout was missing and no fix was
needed; the new test covers a plain (not SSH) remote that hangs: "Could not reach the remote: git push took too long".

## 82. Translate the interface (Docs)

Owner, 2026-11-13 (from #37): the interface is English only. Month and weekday names are fixed English lists in several
places (`app/src/lib/gitLog.ts`, `allPages.ts`, `archive.ts`, `calendar.ts`, `git.ts`, and the journal headings in the
core), and all texts (menus, buttons, notices, Settings) are English. Open: whether Breccia gets other languages at all
(and which, German first?); a translation system for the texts; dates shown through the system locale; typed dates in
search (`12 Mar`, `yesterday`) understanding the same language as the shown ones; what the notes format keeps unchanged
(state keywords, `created::` and `done::` lines, `[[YYYY-MM-DD]]` journal names never change with the language).

Owner, 2026-11-24: closed, English only. The notes format is language-free anyway; reopen if other users ask.

## 21. Undo on the board (Boards) (done 2026-11-24, no plan: with #91)

`Ctrl Z` while no block is edited should take back the last board change (a drop, a move). Today undo needs an editor
open on one of the changed pages; the undo request is sent only from the editor.

Owner, 2026-11-24: build together with #91: `Ctrl Z` and `Ctrl Shift Z` work while no block is edited; on a board they
take back the last card change, on a page the last change on that page. Queued after #17.

Done: with no block edited or selected, `Ctrl Z` and `Ctrl Shift Z` (or `Ctrl Y`) undo and redo on a page (its own
history), in the journal feed (the changes made there, newest first, each on its own day) and on a board (its drops,
archives and card changes, newest first; a drop is one step). Not in a dialog, menu, the search box or a text field.
Spec §7.2 and §7.6, review item 144, e2e steps 159 and 160.

## 91. Undo on the page with nothing selected (Editor) (done 2026-11-24, no plan: with #21)

From plan 12 triage (plan 7 follow-up 23). With nothing edited or selected, `Ctrl Z` does nothing; the undo history is
the page's, so a page-level `Ctrl Z` could take back the last change (a delete, a move, a state change) without first
clicking into a block. A new feature: decide the keys and what it should cover.

Done: with no block edited or selected, `Ctrl Z` and `Ctrl Shift Z` (or `Ctrl Y`) undo and redo on a page (its own
history), in the journal feed (the changes made there, newest first, each on its own day) and on a board (its drops,
archives and card changes, newest first; a drop is one step). Not in a dialog, menu, the search box or a text field.
Spec §7.2 and §7.6, review item 144, e2e steps 159 and 160.

## 86. A refused command splits the typing undo step (Editor) (done 2026-11-24, no plan)

Found 2026-11-13 while writing the tests of #65 (`a_refused_command_between_two_edits_ends_the_typing_run` in
`crates/core/tests/it/session.rs`, which pins today's behaviour). Typing in a block is one undo step while the edits come
within a short time. If a command is refused in between (for example `Ctrl Enter` with no state in the cycle, or a state
that does not exist) the next edit starts a new step: edits before and after it need two Undos, not one. Nothing is lost
or wrong; the question is whether a refused command, which changed nothing, should leave the typing run alone. Plan 6
already made read-only commands leave it alone. To settle: refused commands too (the fix would be where the session ends
the run, `crates/core/src/session/history.rs`), or leave it as it is.

Owner, 2026-11-24: fix it: a refused command changed nothing, so it leaves the typing run alone.

Done: a refused command (one that recorded no undo step) leaves the typing run alone, so typing before and after it is
one undo step. Test `a_refused_command_between_two_edits_leaves_the_typing_run_alone`, review item 145.

## 88. A custom domain for the website (Website) (closed 2026-11-25: keep the GitHub Pages address)

From plan 12 triage (plan 5 follow-up 10; left "Open" by the closed #64). The site is on the GitHub Pages address. A
custom domain needs a domain purchase and DNS settings, then the `CNAME` file, the HTTPS setting and the links in the
README and in the app. The owner's decision.

Owner, 2026-11-25: closed; the site keeps the GitHub Pages address.

## 97. Multi-line quotes break at an empty line (Editor) (closed 2026-11-25: for now)

From the owner, 2026-11-23, after 1.8.3 styled quotes. A quote (`> …`) ends at an empty line, as in standard Markdown,
so a text with `>` only on its first line shows as a quote up to its first empty line and as plain text after it.
Writing `>` on every line, and a lone `>` on empty lines, keeps it one quote, but that is tedious to type. Options
discussed: (1) `Shift Enter` on a quote line and a multi-line paste into one add `> ` to each new line; (2) a text whose
first line starts with `>` shows wholly as a quote (no typing, but other apps show it differently); (3) a Quote command
that adds or removes `>` on every line of the selection. Recommended: 1 with 3, which keeps the file standard Markdown.
The owner is thinking about it; decide before building.

Owner, 2026-11-25: closed for now; the owner wants more time with the app first.

## 96. A "nothing left to save" signal for the e2e test (Tests) (done 2026-11-25, no plan)
From plan 14 triage (plan 13 follow-up 15). `expectFile` and `expectFileLike` in `app/e2e/smoke.mjs` wait a fixed
second for the save pause. The window could expose when nothing is pending and the write queue is idle, so these waits
become waits for a state, not for time.

Done 2026-11-25: the client counts text in the typing pause plus commands queued, running or being applied (`busy()`, hook `onBusy`, `app/src/lib/api.ts`); the window mirrors it as `data-busy` on the root element. `expectFile` and `expectFileLike` call `settled()`, which waits for a frame and two idle readings 50 ms apart (so a keypress the editor has not yet turned into a pending save cannot slip through), bounded at 5 s, then check the bytes. The fixed `sleep(1000)` is gone.

## 98. Sort board columns by due date (Boards) (done 2026-11-25, no plan)

From plan 16, owner 2026-11-23: not in the first version of due dates. Options: a column setting, or due dates first
after `priority::` (soonest first, cards without a due date after them). Decide before building.

Owner, 2026-11-25: always, after priority. Within a priority, cards with a due date come first, soonest first; cards without one follow in today's order.

Done 2026-11-25: `sort_column` in `crates/core/src/session/board.rs` orders open columns by priority, then due day (only `due:: [[YYYY-MM-DD]]`, soonest first, none last), then the computed order. Finished columns keep their done-date order (the due day is not read there, as the priority is not). Spec, `docs/format.md` §10, core test and e2e step 162; review item 147.

## 100. A line swallowed by an unclosed code fence is re-indented when its block is written (Editor) (closed 2026-11-25: won't fix)

From plan 16, follow-up 5; the owner settled on 2026-11-24 that it goes to the backlog. When a block has an opening
code fence that is never closed, the lines after it belong to the fence. Setting or removing a due date or a priority
replaces a property line, and the replacement re-indents a neighbouring line that the fence swallowed. Typing in such a
block probably does the same (not checked). The words stay, but the spacing is not the user's. It was so before due dates. Decide whether
Breccia should leave the lines of an unclosed fence as they are.

Owner, 2026-11-25: closed, won't fix; a missing closing fence is a typo the user sees, since everything after it shows as code.

## 99. A keyboard path to a card's menu (Boards) (done 2026-11-25, no plan)

From plan 16. The button of a card's menu shows only on hover, so the card menu (with Archive and "Set due date…") cannot
be reached by keyboard. This was so before due dates. A task in a journal day or on a page has the key `Ctrl D` while
editing; a card has none. Options: show the button when the card has the focus, or a key on the focused card.

Owner, 2026-11-25: both.

Done 2026-11-25: a card's buttons show while the card or one of its buttons has a keyboard focus (they are now
transparent rather than `visibility: hidden` when not shown, so `Tab` from the card reaches them). On a focused card,
`Ctrl D` opens the due date calendar and `Shift F10` or the context-menu key opens the card menu on its first item;
`Esc` gives the focus back to the card (`focusedCardKey` in `app/src/lib/cardKeys.ts`, `BoardCard.svelte`). Spec §7.6,
the shortcut list, e2e step 163 and review item 148.

## 101. A very fast click on a block's text leaves the due date calendar open (Editor) (done 2026-11-25, no plan)

From plan 17, task 6. A click on a block's text that lasts under 10 ms leaves the due date calendar open: the
calendar's library closes it 10 ms after the press, and by then the editor has replaced the element that was pressed.
Slower clicks close it as they should. After such a fast click, a later pick or Esc no longer gives the focus back. Find a way to close the calendar that does not depend on the pressed element.

Owner, 2026-11-25: fix it.

Done 2026-11-25: the calendar now closes on any press outside it, decided when the press happens (a capture-phase
`pointerdown` listener on the document, `closeOnPressOutside` in `app/src/lib/pressOutside.ts`, used by
`DuePicker.svelte`), so it no longer depends on the pressed element still being in the page. A press outside with any
button closes it and leaves the focus where the press puts it; Esc and a pick still give the focus back. e2e step 164
and review item 149.

## 87. Run the end-to-end test in CI (Tests) (closed 2026-11-25: e2e stays local, before each release)

From plan 12 triage (plan 6 follow-up 21; audit M53). `just e2e` runs only on the owner's machine; CI runs `just test`
and `just lint`. Running it there needs a Windows runner with a display and about 5 minutes per run (WebView2 and the
release build), so it wants its own plan: when to run it (every push, or only on `main` and tags), and caching of the
release build.

Owner, 2026-11-25: closed; e2e stays local and runs before each release (docs/releasing.md step 1). No GitHub Actions run for it: the owner does not want long Actions runs. Tried first: an E2E workflow on windows-latest. WebView2 there ignores WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS, so the app now opens the DevTools port itself under BRECCIA_DEVTOOLS_PORT (kept). The run then reached step 96 and failed at step 97, which checks the dragged row's dimming once without waiting (a candidate for a wait-on-state fix). The workflow was removed.

## 81. Explain basic syntax in the help dialog (Docs) (done 2026-11-25, no plan)

Owner, 2026-11-12: the help dialog (`F1`) lists shortcuts but does not explain the basic syntax a user writes: `[[links]]`,
`#tags`, task keywords, `key:: value` properties, `**bold**`, `<https://…>` and `<name@example.com>` links, and so on.
Add a short section. To settle: which syntax belongs in it (Breccia's own, or Markdown basics too), whether it is a second
tab or a block below the shortcuts, and whether a test keeps it in line with `docs/format.md`.

Owner, 2026-11-24: a second tab "Writing" next to "Shortcuts", with one small example per syntax: Breccia's own
first (links, tags, tasks, properties, due dates), then the Markdown basics; a test keeps it in line with
`docs/format.md`. Queued.

Done 2026-11-25: the help (`F1`, the ? button, Settings > Keyboard) has a second tab "Writing" next to "Shortcuts".
It shows one example per syntax, as typed, with a few words: links, links with other text, heading links, journal
day links, tags, `#[[two words]]`, aliases (front matter), tasks (with the configured states, or the defaults),
properties, due dates and priority; then Markdown: bold, italic, strikethrough, inline code, headings, quotes, web
links with text, `<https://…>`, `<name@example.com>` and code fences. Lists and tables are left out (the outline is
the list). The rows are data in `app/src/lib/writing.ts`; each quotes the words of `docs/format.md` that describe its
syntax, and `writing.test.ts` checks the doc still holds them (`docs/format.md` §7 got a short "Markdown" paragraph for
the basics, so the check could pass). The one filter box narrows the shown tab and keeps its text when the tab
changes. No rendered preview: the rendering is done by the core, and a copy in the dialog could drift. e2e step 165
and review item 150.

## 102. Fast typing with Enter during the first indexing puts letters in the wrong row (Editor) (done 2026-12-08, plan 24)

Found 2026-11-25 by plan 18's `just perf-scale` (Task 2), on the 5,005-page test folder during the first index build:
a letter, then `Enter`, then the next letter, each 40 ms apart, put several letters into the last row in reverse order
("mkige" instead of e, g, i, k and m in their own rows). Nothing was lost, but text landed in the wrong place (spec
anti-goal §2). It looks like a reproducible case of closed #1 (misplaced text while typing fast, accepted as rare),
which said to reopen if it shows up. Steps are in `docs/perf/2026-11-25-baseline.md` and the plan 18 Task 2 notes; the
measuring script now waits for each new row before typing on. To do: reproduce in an e2e step, find the cause (likely
keys queued while a split is in flight), fix.

Done in plan 24 (2026-12-08): when a replayed `Enter` started a new split, the typing place went back to that
`Enter`'s place, so later letters landed before text of later rows. The split now records where the user types.
Pinned by `typeAhead.test.ts` and e2e step 178 (`BRECCIA_TEST_SPLIT_DELAY`). Leaving the block during a split is #106.

## 105. Set a task's state from its state chip (Tasks) (done 2026-12-08, plan 24)

Owner, 2026-11-26: a right-click on a task's state chip (the `TODO`, `DOING`, … keyword) opens a short list "Set to…"
with every other state, as in the slash menu, so a state can be set directly instead of stepping through the cycle
with `Ctrl Enter` or retyping the keyword. Today a right-click on a task in a journal day or on a page opens the task
menu ("Set due date…" and the like, spec §7); to settle in a plan: whether "Set to…" is its own menu on the chip or
entries in that task menu, whether board cards get it too, and which states are listed (all states from Settings >
Task states, finished ones included, the current one left out).

Done in plan 24 (2026-12-08): a right-click on the state chip opens a "Set to" list with every other state; owner
decisions Q1 to Q5 in the plan. e2e step 179, review item 176.

## 85. Performance with very large folders (Performance) (closed 2026-12-09: won't fix)

Owner, 2026-11-13: parked as one item (it was #54, #55, #57, #58 and #59). Owner, 2026-11-24: measured and fixed as plan
18 (`docs/plans/2026-11-25-18-performance-at-5000-pages.md`); numbers and decisions are in
`docs/perf/2026-11-25-baseline.md`. This item is partly closed: what is left is below. Measure with `just perf-scale`
and `cargo test --release -p breccia-core -- --ignored --nocapture scale::` (test folder of 5,000 pages).

**Closed by plan 18 (2026-11-26), within their bars at 5,000 pages (Task 7's runs,
`docs/perf/2026-11-25-plan-18-after.md`, unless named):** typing during the first index build (wait p95 10 to 12.6
ms, bar 16), the index step (about 7.5 to 10 ms for 10 pages, bar 16), `page.setColor` on a page linked from 1,000
(148 ms, Task 6), the first `archive.auto` run (610 ms, Task 6), `block.setText` (8 to 14 ms), the long Git history and
archive lists (drawn by rows on screen), the blank first window (the folder opens inside the window), queued change
messages to the Git thread (cost next to nothing: a step does Git work only when a commit or a pull is due). Plan 1
follow-ups 9 and 15 and old #59 are answered by these numbers.

**Still open:**
- **Not settled: needs a quiet-machine run.** Task 6 measured these within their bars once; Task 7's two runs did not:
  caret down at 5,000 rows (Task 6 12.9 ms; Task 7 19 to 27, median 20 to 21; bar 16; the outline is not virtualised,
  which would be the fix), `pages.table` (Task 6 96 ms; Task 7 122 and 203; bar 100), the window shows (Task 6 408 ms,
  one launch of three 715 on a cold WebView2; Task 7 476 to 525; bar 500). The machine was noisy in every run.
- **1c. The notes lock during a pull, under 100 ms.** About 350 to 360 ms after plan 18 task 6a, 376 to 406 ms in Task 7's
  runs (before: 424 to 1,267), with a save during the fetch, none, or just before the lock. The rest is Git programs run under the notes lock
  (rebase, status, hooks and Git LFS also run there). Fix: no Git program under the lock; apply the pulled change in
  memory or in a scratch worktree. Big.
- **2c. Fewer Git starts per history load.** `git.log` of 200 of 3,000 commits is 224 to 231 ms in Task 7's runs (bar
  100; 181 to 193 in Task 6b's), with a remote never pushed to 249 to 338 ms (186 to 224 in Task 6b's); the window opens the history in about 0.34 s (bar 200). Cause: five or six Git
  programs started in a row. Fix: keep the found repository and remote between loads (drop them when the folder, branch
  or remote changes), drop the separate HEAD check, run the "not pushed" check at the same time as the history read.
- **2d. After a commit, reload only the newest 200 history rows** and merge them with the kept ones (a full reload when
  they do not overlap, e.g. after a pull rewrote more than 200 commits). Today, after ten "Show more", each commit
  re-reads all 2,200 rows (about 0.3 s of Git work, off the notes lock, so typing never waits).
- **A search during the first build** waits for the whole index: see #103. **A counter or an early journal day while
  a folder opens:** see #104.
- **The longest index step** (about 130 to 155 ms, twice per build, at the same two steps each run): the cause is
  SQLite's full-text segment merge, not the step size, the first-step check or the disk (a WAL checkpoint was ruled
  out; with the merge turned off the worst step fell to about 80 ms, but ordinary steps got slower). The step is rare (2 of 500
  steps), so typing sees it as a single pause of about 0.15 s during the first build only. A fix would merge in small
  steps (`INSERT INTO blocks_fts(blocks_fts, rank) VALUES('merge', N)`) between index steps.
- **Large folders in general** (was #54): at 5,000 pages typing takes about 13 ms of a 16 ms frame in the core;
  building the page tree, comparing a reloaded file and merging watcher events grow faster than the folder size; the
  journal feed keeps every loaded day and searches them one by one. Fine at today's sizes.
- **`graph.get`** at 5,000 pages (about 120 ms, bar 100) belongs to #83.
- Per keystroke on a journal, `PageView::of` parses the links of every top-level block again and `index_page`
  allocates a key for every colored page (within noise: `block.setText` 7 ms).

Owner, 2026-12-09 (plan 26): won't fix; fine at today's sizes. Caret down, `pages.table` and the window's first show
missed their bars on a noisy machine only. 1c (the notes lock during a pull) and 2c (`git.log`) missed their bars on
every run; they are accepted misses. Reopen when a folder of the user's own feels slow, or a quiet-machine
`just perf-scale` misses a bar not named here.

## 89. Recovery after an internal error: edges left (Safety net) (closed 2026-12-09: won't fix)

From plan 12 triage (plan 6 follow-ups 4, 5, 9, 10). Owner, 2026-11-25: keep open; do it together with the controller
move (M39). This item is partly closed: what is left is the two Git edges below.

**Closed by plan 19 (2026-11-26, `docs/plans/2026-11-26-19-the-frontend-controller.md`, owner's Q1 b to Q5):** the
window's reload goes ahead when saving the typed text fails, and after 10 s when the save does not answer (the text is
shown to copy as "may not have been saved"); a reload that is refused or does not answer in 10 s asks for a restart;
after a restart has been asked for, refused actions say so instead of the raw "request is for generation" text; the
window is greyed out and takes no input while the notes reload, so no click is dropped; within a minute a second
notice with other words (a reopened session after a kept one, a closed folder) is shown, the same words stay quiet.
The empty "+ Add" card left by a reload is accepted (Q5 a): the bare keyword line stays in today's journal and is
deleted by hand, as deleting it after the reload could hit a line the user wrote (spec §2).

**Still open:**
- A Git step that fails mid-rebase leaves a rebase that the fresh Git engine treats as the user's, so sync stays stuck
  until the user resolves it.
- After a Git failure the fresh engine's pull is due at once; if it keeps failing, every save recovers and reloads the
  window (user-paced). Edits made before the failure are not scheduled for a commit until the next change or sync click
  (closing the app still commits them); no test records this.

Owner, 2026-12-09 (plan 26): won't fix; the two Git edges only follow an internal error, and none has been reported.
After a failure in the middle of a rebase, Git sync can stay stuck until the user resolves the rebase. Reopen when Git
sync stays stuck after an internal error for a user.

## 90. Log Git failures, and maybe window errors (Safety net) (closed 2026-12-09: won't fix)

From plan 12 triage (plan 6 follow-up 15). Only Git panics are logged (`git.rs`); a failing Git command and the window's
`console.error` are not. Window errors may hold note text, and the owner's rule is that the log never holds note text,
so this needs a decision on what may be logged (for example the error kind without its message).

Owner, 2026-11-25: keep open, decide later (recommended then: Git failures as command and error kind only, no
window errors).

Owner, 2026-12-09 (plan 26): won't fix; no Git failure has had to be found from the log, and the log must never hold
note text. Reopen when a Git failure has to be found from the log.

## 93. A history or streaks of dailies (Dailies) (done 2026-12-03, plan 20)

From plan 13, owner decision 6. Dailies keep only their last `checked::` time, so there is no record of the days a
daily was done. A log (a file or a view) could show history or streaks. A new feature: decide where the record lives and
how it stays plain text.

Not needed (owner, 2026-11-19): a daily keeps only its last tick.

Reopened (owner, 2026-12-02): taken by plan 20. The plan is `docs/plans/2026-12-02-20-dailies-streaks.md`.

## 95. Pressing a cut-off page-tree row can drag the wrong row (Pages and links) (closed 2026-12-09: not reproduced)

From plan 14 triage (plan 13 follow-up 2). Pressing a page-tree row that is cut off at the sidebar's edge can start a
drag on the wrong row. It was found while building Dailies and happens more in short windows, since the sidebar now has
the Dailies entry. The cause is not known (it may be WebView2's own drag handling). To do: find steps that show it,
then the cause.

Owner, 2026-11-25: keep open until it shows up again with steps.

Owner, 2026-12-09 (plan 26): not reproduced; in the real app a press on a half-hidden row did not scroll the page
tree, and the drag moved the pressed page. Reopen with steps that show it.

## 103. Search answers from the partial index during the first build (Search) (closed 2026-12-09: won't fix)

Plan 18 Q2 (b), owner 2026-11-25: a search typed while the first index build runs waits for the complete index (534 ms
after the query in the window at 5,000 pages; 4,064 ms from the start of the build in the core; a few seconds on a
slower machine). Idea: answer at once from the pages indexed so far, marked "Still indexing: N of M pages searched",
and update the answer when the build ends. The window needs the marked state and a second answer; the core needs a
query that does not flush the pending pages first (`search.query` does today). Not needed at today's numbers.

Owner, 2026-12-09 (plan 26): won't fix; the wait for a search during the first index build is about half a second at
5,000 pages. Reopen when folders much bigger than 5,000 pages or slow disks make the wait noticeable.

## 104. A counter or an early journal day while a folder opens (Window) (closed 2026-12-09: won't fix)

Plan 18 Q1 (a), owner 2026-11-25: later work. Today the window shows at about 408 to 525 ms (Task 6 and Task 7, `docs/perf/2026-11-25-plan-18-after.md`) and says "Opening..."; the journal is
usable at about 1.3 s (bar 2 s) at 5,000 pages, so neither is needed on this machine. For much bigger folders or slow
disks there are two options: a count in the status bar ("Opening: 1,200 of 5,000 files"), or today's journal day first,
typeable while the rest of the folder is read (this one needs the editor to accept edits before the folder is loaded,
which is the larger change).

Owner, 2026-12-09 (plan 26): won't fix; the window shows at about half a second at 5,000 pages and says "Opening...".
Reopen when folders much bigger than 5,000 pages or slow disks make the wait noticeable.

## 106. Leaving a block while its splits still save drops the queued Enters (Editor) (closed 2026-12-09: won't fix)

Plan 24's final review, 2026-12-08: when a block is left (`Esc` or a click elsewhere) while `Enter` splits typed
quickly are still saving, the splits still waiting are dropped. Typing `a Enter b Enter c` and pressing `Esc` before the
first split's answer ends as rows `a` and `bc` instead of `a`, `b`, `c`. No letter is lost, only an `Enter`. The same
happens to a queued `Enter` after a click into the old text. Older than plan 24 (`app/src/editor/split.ts`, the early
returns at lines 61-63 and 75: with no editor open the split stops before it replays the queue), but a user would
report it like #102. Possible fix: on leaving, run the queued splits against the stored text without an editor.

Plan 25, 2026-12-08: leaving the block is fixed (owner decision Q1 (a)): `Esc` or a click elsewhere keeps the waiting
`Enter`s, and the block is not reopened (e2e step 180). Still open (plan 25 ruling R3): a click back into the old text
that changes it during a save still drops the waiting `Enter`s. A key with no exact place (on blanks the core trims, or
left of an earlier `Enter` while the block stays open) ends the replay instead of guessing; no text changes.

Owner, 2026-12-09 (plan 26): won't fix; what is left is a split-second click back during a save, and no text is lost.
Reopen when someone reports a row break lost after a click back.

## 107. macOS: `Ctrl`+click on a state chip does not save the focus (Tasks) (closed 2026-12-09: won't fix)

From plan 24's follow-up 4 (plan 25 table). On macOS a `Ctrl`+click opens the "Set to" list without saving where the
focus was, so the focus does not go back to the edited block when the list closes. Possible fix: save the focus on
`contextmenu` with `Ctrl` held. Do it with the macOS port; there is no macOS build to test it on today.

Owner, 2026-12-09 (plan 26): won't fix; there is no macOS build to test it on today. Reopen with the macOS port.

## 108. Clear the Svelte deprecation warnings (Internals) (done 2026-12-23)

Svelte 5.63 reported 71 deprecated uses in the window's components; nothing was broken. All were replaced, with no
change in what the app does: `{@const …}` by `{const … = $derived(…)}`, `class:` directives by a `class` list, and
`use:` actions by `{@attach fromAction(…)}`, Svelte's own bridge, which keeps an action's behaviour. `svelte-check`
reports 0 warnings.

## 109. Check the Rust packages for known security problems (Dependencies) (done 2026-12-23)

Done: all Rust packages were updated and `cargo audit` was run. `Cargo.lock` has 0 known vulnerabilities; the one of
release 1.11.1 has 5 (RUSTSEC-2026-0592, -0594, -0649, -0650, -0659, in `url`, `cookie` and `serde_json`), so the next
release fixes them. Four "unmaintained" notices are left: `zbus_names`, `zvariant` and `zvariant_derive` are used on
Linux only, and `chrono` is #110.

Owner, 2026-12-23: `cargo audit` runs in `just release` and stops it on a known vulnerability; notices do not stop it.
Dependabot alerts stay off.

# Breccia: notes for Claude

Breccia is a local-first outliner desktop app: Markdown files in a notes folder, with a journal, pages, links and
boards. The remote is `git@github.com:EightBitBoy/breccia.git`. The repository will become public with the first
release, 1.0.0.

Read `docs/STATUS.md` first. It says what the app does, what is in progress, and what to do next.

## Where things are

- Spec (the binding authority): `docs/spec.md`.
- Plans, one per piece of work: `docs/plans/YYYY-MM-DD-NN-<name>.md`, numbered from 1. A finished plan gets a
  `-followups.md` file with the work it deferred; open follow-ups are taken by later plans or moved to the backlog.
- Progress logs of plan runs: `.superpowers/sdd/<plan>/progress.md` (see "Portability" below).
- Release pipeline: `.github/workflows/release.yml` (builds the installer and publishes a GitHub release for `vX.Y.Z`
  tags) and `docs/releasing.md` (how to cut a release).
- CI: `.github/workflows/ci.yml` runs the tests and lint on every push and pull request. Dependabot runs monthly
  (`.github/dependabot.yml`). `SECURITY.md` and `CONTRIBUTING.md` are at the repository root.
- README for people outside the project: `README.md` (screenshots in `docs/images/`, made by `just screenshots`).
- Website: `site/` (plain HTML, CSS and JS), published to GitHub Pages by `.github/workflows/pages.yml`.
- Notes format reference: `docs/format.md`, checked by `crates/core/tests/it/format_doc.rs`. Update it with any format
  change. `docs/compatibility.md` compares the format with Obsidian and Logseq, and `docs/demo/` is a sample notes
  folder.
- Changelog: `CHANGELOG.md`, written by `just release` from `cliff.toml` (git-cliff); the release workflow uses the
  tagged section as the release text.
- Open work and ideas not yet in a plan: `docs/backlog.md`. Items are numbered, and a number is never reused. A closed
  item (done, decided, not a bug, won't fix) moves with its notes to `docs/backlogged.md`, under the same heading and
  number; `backlog.md` keeps only open and partly closed items.
- Vocabulary: `docs/vocabulary.md`, one line per term (page, journal day, block, task, state, card, board, column, linked-only
  page, view, …). Use its words in the app's texts, the docs and commit messages.
- Owner review list: `docs/review.md`. Add a numbered item for every change a user can see and every open question
  for the owner, in the same commit or right after it lands. Numbers are never reused.
- Reviewed items: `docs/reviewed.md` (made when the first item is ticked). When the owner ticks items in `review.md`,
  move them there with their notes, under the same headings, keeping their numbers.
- Code: Cargo workspace with `crates/core` (`breccia-core`: files, outline, edits, links, boards) and `app/src-tauri`
  (`breccia`, the Tauri 2 shell). The frontend is in `app/`: Svelte 5, TypeScript, Vite, Vitest and CodeMirror 6.
  Editor logic is in `app/src/editor/`, and logic with unit tests is in `app/src/lib/`.
- The window's types for the core's commands, answers and events: `app/src/lib/generated.ts`, written from the core's
  wire types by `just types` (ts-rs, feature `wire-types`, developer builds only) and checked by `cargo test`
  (`crates/core/tests/it/wire_types.rs`). `app/src/lib/types.ts` re-exports it next to the shell's own types.

## Commands

- `just test`: frontend build, Vitest, then `cargo test --workspace`; it prints a hint when `target/` is over 15 GB.
  The core's integration tests are one program (`crates/core/tests/it/main.rs`, each file a module): run one file with
  `cargo test -p breccia-core <file>::`.
- `just types`: writes `app/src/lib/generated.ts` from the core after a change to a wire type; `cargo test` fails
  while the file is out of date.
- `just clean-stale [--dry-run]`: deletes build outputs in `target/` older than 7 days, keeping the newest of each
  (`app/scripts/clean-stale.mjs`).
- `just lint`: `cargo fmt --check`, clippy with `-D warnings`, and `svelte-check`. Run `cargo fmt --all` if it fails
  on formatting.
- `just e2e`: builds the release exe and drives it over the WebView2 DevTools port (`app/e2e/smoke.mjs`). It is
  Windows-only. Every step prints a `PASS` line, and the expected count is in `docs/STATUS.md`.
- `just graph-scale [--onscreen]`: measures the graph at 5,000 pages; the results go to `target/graph-scale/`.
- `just perf-scale [--onscreen] [--runs N]`: measures the window at 5,000 pages (local only); the results go to
  `target/perf-scale/`, the baselines to `docs/perf/`.
- `just bundle` builds the Windows installer (NSIS) into `target/release/bundle/nsis/`. `just version X.Y.Z` sets the
  app version everywhere, and `just check-version` checks that all version files agree.
- `just release [X.Y.Z] [--yes]`: cuts a release (`app/scripts/release.mjs`). It checks (on `main`, clean, in sync
  with origin, version newer than the latest tag, tag free, git-cliff present, no known security problem in the Rust
  packages by `cargo audit`), bumps the version, writes the `CHANGELOG.md` section, pauses for edits (Enter = commit `chore(release): X.Y.Z`, tag `vX.Y.Z`,
  `git push --atomic`; `n` = undo), then prints the Actions URL. With no tag yet the version must be given; the first
  release is `just release 1.0.0`. Never run it against the real origin without the owner asking; the owner cuts
  releases (`docs/releasing.md`).
- `just changelog`: previews the next `CHANGELOG.md` section and writes nothing.
- `just screenshots`: retakes the README images from `docs/demo/`.
- `just site`: previews the website at http://127.0.0.1:4173/breccia/ (`app/scripts/site.mjs`).
- `just site-check`: checks the website's links, alt texts, sizes and external requests (`app/scripts/site.mjs`).
- `just site-shots`: writes the website's views at 375, 768 and 1280 px, dark and light, to `target/site-shots/`.
- `just dev` runs the app in dev mode, kept apart from an installed Breccia (`app/scripts/dev.mjs`): each run opens a
  fresh copy of `docs/demo/` with fresh settings and its own WebView2 profile, titled "Breccia (dev)", and deletes them
  when the app exits. `just dev-debug` does the same with DevTools on port 9222.
- The justfile uses PowerShell. Use a POSIX shell only for one-off commands.
- Breccia's log is `breccia.log` in the app's log folder, `<BRECCIA_CONFIG_DIR>/logs` under that variable.
- Only one Breccia runs per user, except under `BRECCIA_CONFIG_DIR`.
- Environment variables:
  - `BRECCIA_CONFIG_DIR` replaces the app config dir. e2e always uses a temp dir, so it never touches the user's real
    settings.
  - `BRECCIA_TRACE=1` writes command and watcher timings to stderr and to the log file.
  - `BRECCIA_OFFSCREEN=1` starts the main window unfocused and off-screen. e2e sets it, so a run never takes the
    keyboard or comes to the front.
  - `BRECCIA_DEVTOOLS_PORT=<port>`: the window's WebView2 opens its DevTools port there (e2e, screenshots and
    graph-scale set it; WebView2 ignores `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` on GitHub's runners).
  - `BRECCIA_TEST_PANIC=<text>`: the next `search.query` with exactly this text panics (a test hook: e2e step 127
    uses it, and it can check recovery by hand; never set it in normal use).
  - `BRECCIA_TEST_AUDIT=<file>`: `just release` reads the `cargo audit` report from this file (only for the release
    script's tests; never set it in normal use).
  - `BRECCIA_TEST_OPEN_DELAY=<ms>`: the startup open waits this long before it opens the folder, so the window's
    "Opening ‹folder›…" stays (a test hook: e2e step 166 uses it; never set it in normal use).
  - `BRECCIA_TEST_SPLIT_DELAY=<ms>`: every `block.split` answers this much later, as during a slow first index build
    (a test hook: e2e step 178 uses it; never set it in normal use).
- Toolchain known to work: Windows 11, Rust 1.100, Node 24, just 1.58, git-cliff 2.14.2 (`just release` and
  `just test` need it), cargo-audit 0.23.0 (`just release` needs it).

## Git

- Commit directly on `main` and push after each commit without asking. Never force-push.
- Each clone needs the owner's identity: `git config user.name "Stefan Härtel"` and
  `git config user.email haertel.dev@gmail.com`. Set it repo-local, not global.
- Write conventional commit subjects, e.g. `feat(core): …`, `fix(app): …`, `docs: …`. Add no `Co-Authored-By` or
  other attribution lines to commits or pull requests (`.claude/settings.json` turns Claude Code's attribution off).
- `feat` and `fix` subjects describe the effect a user sees; they become `CHANGELOG.md` lines (git-cliff,
  `cliff.toml`). Internal work uses `chore`, `refactor`, `test`, `docs` or `ci`, which the changelog skips.
- Write every `feat` and `fix` subject so it can go into the published changelog unedited:
  - plain words a user of the app understands: what they can now do, or what no longer goes wrong;
  - no code names, file paths, function or variable names, review or finding IDs, plan or task numbers;
  - one change per commit, one line, at most about 90 characters, no trailing period;
  - name the area first when it helps (`Git sync: …`, `Search: …`, `Graph: …`);
  - changes only developers notice (release scripts, the workflow, tests, docs) are `chore`, `ci`, `test` or `docs`,
    never `fix`.
  - Good: `fix(core): Git sync: a refused pull is retried once before it turns red`. Not:
    `fix(core): retry a refused pull once (engine.rs)`, or `fix: all-or-nothing version bump` for a release-script
    change.
- All text files use LF line endings (`.gitattributes`). Breccia itself saves every notes file with LF (spec §4).

## How the work is done

Work comes in plans. Each plan goes through the same steps:

1. **Write the plan.** Before writing, read `docs/STATUS.md`, `docs/backlog.md`, the open follow-ups of earlier plans,
   the spec, and the code. Use the `superpowers:writing-plans` skill, and have an opus subagent write it.
2. **The owner reviews it.** The owner is the product owner. Present the tasks and every product decision in plain
   words, not code, and wait for approval. Ask open questions interactively (one question with options at a time, not
   a list in the chat). Change the plan where the owner decides differently.
3. **Execute it** with `superpowers:subagent-driven-development`, on `main`. That means a pre-flight scan, then one
   implementer and one reviewer per task, then a whole-plan final review on opus and one fix wave.
4. **Finish it.**
   - Run `just test`, `just lint` and `just e2e` yourself.
   - Write the plan's follow-ups doc.
   - Update `docs/STATUS.md`.
   - Report to the owner: what was built, the verification results, every ruling you made with what it costs if
     wrong, and the open items.

Small changes the owner asks for directly (a fix, a tweak) need no plan: a failing test first, the change, the
checks, a `docs/review.md` item, a commit.

Delegate to subagents to save tokens, and always name the model:
- opus: plan writing, the pre-flight scan, UI-integration tasks and their reviews, the final review and its fix wave;
- sonnet: most implementation tasks, task reviews and re-reviews;
- haiku: purely mechanical work.

Subagents write their reports to files and return short summaries.

## Portability (any session, any account)

- Everything needed to continue must be in this repo. Nothing may depend on one machine's Claude memory or on one
  session's context.
- The subagent-driven-development workspace is `.superpowers/sdd/<plan>/`. The committed `.superpowers/sdd/.gitignore`
  ignores everything there except each plan's `progress.md` (the ledger) and its `plan-path` marker. Briefs, reports
  and review diffs stay local.
  - Commit and push the ledger after each task completes, and at the end of the plan.
  - When a plan finishes, delete the workspace's scratch files but keep `progress.md` and `plan-path`. Do not
    `rm -rf` the whole folder.
  - A new session resumes a plan from its ledger plus `git log`.
- When the owner makes or changes a product decision, record it in the plan file (or in `docs/STATUS.md` if no plan
  is open), not only in chat.

## Lessons that keep coming back

- Spec anti-goal §2: never silently drop, reorder or reformat text the user wrote. This includes
  `breccia/config.toml`, which must keep its comments and unknown keys.
- Tauri event names are `noun:verb` on the wire (`page:changed`, not the spec's `page.changed`). Command names keep
  their dots (`block.setState`).
- Event payloads keep struct field order (serde_json `preserve_order`), because `lib/configChange.ts` compares a
  `ConfigView` from an answer with one from `config:changed` as JSON text.
- Unit tests under Node miss WebView-only failures, for example calling `setTimeout` as a method. Run `just e2e`
  whenever app wiring changes.
- The window's logic lives in `AppController` (`app/src/lib/app.svelte.ts`) and the state classes in `lib/`, tested
  with fake envs (`appEnv.testing.ts`); `App.svelte` only binds Tauri and the DOM. `*.svelte.test.ts` run in Vitest's
  `client` project, where `$effect` runs.
- Every test must be able to fail. Capture a failing (RED) run before implementing.
- e2e steps must assert the bytes on disk where a file changes. Fix flaky steps by waiting for the right state, never
  by adding sleeps.
- No colour literals or `color-mix` outside `app/src/styles/tokens.css` (a test checks it).

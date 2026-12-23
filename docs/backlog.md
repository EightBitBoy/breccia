# Backlog

Feature ideas and open work not yet in a plan; today it holds two feature ideas, #83 and #84, and dependency work, #109
and #110. Items are numbered; a number is never reused, so plans and commits can cite "backlog #N". When a plan picks an
item up, note the plan next to its heading.

This file holds open work only. When an item is closed (done, decided, not a bug, or won't fix), move it with its notes
and its heading to `docs/backlogged.md`, keeping its number, and say in the heading how and when it closed. An item
that is only partly closed stays here, with a note on what is left.

## 83. Re-implement the graph feature (Graph)

Owner, 2026-11-13: the owner does not use the graph at all at the moment, and plans to re-implement the feature later.
Everything graph-related is collected here (it was #43 and #56, and the notes of #41 and #42); until a plan exists, the
graph stays as it is. Spec: §7.11 (network view). To settle in the plan: which of these are wanted, and whether the
existing view (sigma.js and graphology, ForceAtlas2 in a worker) is kept or replaced.

**Ideas** (from #43, "Graph ideas for later"):
- a small "neighbours of this page" graph in the page view (spec §7.11 says "later");
- dragging and pinning dots;
- several saved arrangements;
- remembering the filters;
- arrows and line weights;
- a global shortcut.

**From #41 (closed, folded in):** where a new page with no saved neighbour starts. Today `placeNodes`
(`app/src/lib/graphLayout.ts`) puts it at a hash of its name inside the area the known dots occupy, so it can land on a
cluster; "Re-arrange" fixes it.

**From #42 (closed, folded in):** with "Hide journal pages" on (the default), pages mentioned on the same journal day are
loose dots. Lines between them would be an off-by-default filter with paler lines; a day with n pages adds n(n-1)/2
lines (10 pages: 45).

**Performance** (from #56, "The graph at 5,000 pages"): dragging meets the 50-frames-per-second bar, wheel zoom does not
(about 10 FPS, frames up to 670 ms; the one performance line not met). Profile the graph library's wheel-zoom animation
first (its per-frame picking pass, a full re-process per step). The whole graph (about 2 MB) is resent on every outside
change; the layout never settles and stops at 10 s; the graph code is larger than estimated and carries an unused
helper. A few hundred pages are far below this. `just graph-scale` measures it.

Measured again on 2026-12-23 with sigma 4.0.4 and 4.1.4, three runs each, alternating: no measurable difference between
the two versions. Wheel zoom ran at 3 to 9 FPS (pan and zoom together 13 to 25, bar 50), and opening took 1.2 to 2.7 s
(bar 1 s). The runs vary a lot, so compare several.

Owner, 2026-11-24: stays open for a later rebuild; the graph stays as it is until then.

## 84. Assets: images and attachments in notes (Compatibility)

Owner, 2026-11-13 (from #46): "something I never thought about yet". Not decided; this item holds the question and what
is known, to think about before any plan.

**Today:** only web images show (`![alt](https://…)`). A local file shows its description as plain text: the renderer
accepts only `http` and `https` addresses (`crates/core/src/render.rs`) and the window's security rule allows images only
from the web, the app itself and `data:` (`app/src-tauri/tauri.conf.json`, `img-src`).

**What the owner has to think about:**
- Whether notes should hold pictures and other files at all, and for what (screenshots, photos, PDFs).
- Where the files live: `assets/` in the notes folder is the recommended place.
- Which paths resolve: relative to the note's file, relative to the notes folder, Obsidian's `![[file.png]]`.
- Whether pasting or dropping a file copies it into `assets/` and writes the link, and how names are made unique.
- What a rename, move or delete of a note, an image, or the `assets/` folder does to the links and files.

**Costs to weigh:**
- Security: the window may then read files from the notes folder, which relaxes today's rule; paths must never leave the
  folder (no `..`, no links or junctions that escape it).
- Git: images are binary files that Git sync commits and pushes, so a screenshot habit makes the repository grow.
- Breccia's anti-goal §2: it must never delete or rewrite a file the user put there.
- Other files: PDFs and the like need a way to open them, not just show them.
- Work: core (paths, copying), security rule, editor (paste and drop), format reference, tests, an e2e step.

Owner, 2026-11-24: still thinking; stays open.

## 109. Check the Rust packages for known security problems (Dependencies) (partly done 2026-12-23)

Done: all Rust packages were updated and `cargo audit` was run. `Cargo.lock` has 0 known vulnerabilities; the one of
release 1.11.1 has 5 (RUSTSEC-2026-0592, -0594, -0649, -0650, -0659, in `url`, `cookie` and `serde_json`), so the next
release fixes them. Four "unmaintained" notices are left: `zbus_names`, `zvariant` and `zvariant_derive` are used on
Linux only, and `chrono` is #110.

Left for the owner to decide: whether `cargo audit` runs regularly (before each release, or in CI), and whether
Dependabot alerts are turned on for the repository.

## 110. Replace the date library chrono (Internals)

From #109. `chrono` is no longer maintained (RUSTSEC-2026-0543). It has no known vulnerability, so this is not urgent,
but a future one would not be fixed. The advisory suggests `jiff` or `time`. The core and the shell use `chrono` in 36
files (journal days, due dates, dailies), so this needs its own plan.

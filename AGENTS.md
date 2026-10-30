# Agent handoff: No More Beyond

Any agent (Claude, Codex, Cursor, a scheduled run) working in this repo reads this first.
Rules for the code itself are in CLAUDE.md. This file covers how to pick up and hand off work.

## Resume in 5 steps
1. `git pull --rebase origin main`. Other sessions push here too.
2. Read `## Current task` below, then `docs/code-review.md` "Plan and progress".
   Resume at the first unchecked item. If Current task names a half-finished step, finish or undo that first.
3. Read `CLAUDE.md` (rules) and `CODEMAP.md` (where things live). Open only the files the task needs.
4. Verify the starting point: `python3 tools/smoke.py` must pass before you change anything.
5. Work in small steps. After each step, follow the checklist below.

## After every step (no exceptions)
- `python3 tools/smoke.py`: must print SMOKE PASS.
- For refactors (code moved or restructured, behavior meant to stay the same):
  `python3 tools/equiv.py --ref <equivalence reference>` must print EQUIVALENT.
  The reference commit is recorded in Current task. The smoke test alone misses broken
  behavior; this happened once (see commit 253f6d9).
- For performance-sensitive changes: `python3 tools/bench.py bmr-4000`; compare simMs/drawMs
  to bench/README.md. Under 5% difference is noise.
- Update `## Current task` below and tick the item in docs/code-review.md.
- Commit with a clear message and push to main. Never leave work uncommitted at the end of a turn.

## If you stop mid-task
Before your context or usage runs out, commit what passes the checks. Write in
Current task what is half-done, what the next command would be, and anything you
learned that isn't in the code. Uncommitted work is lost.

## Lanes (parallel work)
Two agents work at once. Stay in your lane so pushes don't collide.

| Lane | Owner | Branch | Files |
|---|---|---|---|
| Consolidation, weapons, gameplay | Claude | `main` | `weapon-*.js`, `drafting.js`, `catalog.js`, the index.html inline script, all legacy gameplay files, `tools/` except `sync_cards.py` |
| Card faces (plan 2.9, 2.10) | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/2.9-2.10-card-faces.md` |
| Behavior coverage | GPT (Codex) | `gpt/coverage` → pull request | See `docs/tasks/coverage-scenarios.md` (new files only) |

- If your work needs a change in another lane's files, don't make it: write the need in your task
  brief or PR description.
- The card-faces lane never pushes to `main`. Claude reviews the PR, runs smoke + equiv, resolves
  conflicts and merges.
- Card sync (reading the Card Editor) can only be done by Claude.

## Tools (tools/)
| Tool | Use |
|---|---|
| smoke.py | Load, start a run, fire every weapon, check drafting rules |
| equiv.py | Seeded deterministic run; compares behavior against another commit |
| bench.py | Headless performance benchmark |
| layers.py | Find and delete dead wrapper layers |
| flatten.py | Turn a simple wrapper chain into named steps (refuses unsafe shapes) |
| chains.py / live_fn.py | Inspect wrapper chains and the live version of a function |
| deadcode.py | Remove unreferenced functions |
| codemap.py | Regenerate CODEMAP.md tables after moving code |
| sync_cards.py | Card Editor sync (see CLAUDE.md "Card sync") |

## Limits of this environment
- Pushing tags and editing GitHub releases is blocked; the user does those.
- Deploy = republish the Claude artifact listed in the project instructions; only a
  Claude session can do this.

## Current task
<!-- Overwrite this section at every handoff. -->
- Working on: 2.3–2.8, one owning file per weapon. All six weapons done (2.3–2.8); card faces (2.9/2.10, GPT) merged. Next: 2b remaining systems (draw pipeline, saves and progression, world/bosses/finale): run `python3 tools/layers.py report`, list live chains, use tools/staticchain.py / extract.py. For any chain the hand-merge helpers can't do simply, use tools/staticchain.py (each former layer becomes a named function; same behavior by construction). Helpers: tools/alias.py (collapse NAME=OTHER aliases), tools/merge_helpers.py (drop a chain's layers, take declarations) for hand merges. extract.py also removes dead core declarations (the core script runs last and would override moved functions).
- Equivalence reference: 948e786 (last commit with intended behavior changes). When you
  intentionally change behavior, commit it on its own and make that commit the new reference.
- Deadline: playable build republished by 16:00 CT on 2026-10-30.
- Decisions recorded 2026-10-30: SLC/SWP Generation use placeholder values (flagged in the
  design doc); Omniversal sits above Mythic with game-changing card effects; how it is earned
  and its offer weight stay open (O-29), so Omniversal cards are never offered yet.
- Next command: python3 tools/extract.py report <SLC function names> (candidate list: grep slice|Slice|dash|Dash|Shadow|Return in function names)

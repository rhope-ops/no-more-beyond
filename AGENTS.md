# Agent handoff: No More Beyond

Any agent (Claude, Codex, Cursor, a scheduled run) working in this repo reads this first.
Rules for the code itself are in CLAUDE.md. This file covers how to pick up and hand off work.

## Git safety (every agent, no exceptions)
A force-push rewrote `main`'s history on 2026-10-30. No code was lost, but other sessions' work can be erased this way. Rules:
- **Never force-push.** No `--force`, `-f` or `--force-with-lease`, and never delete and re-push a branch. If a push is rejected, run `git pull --rebase origin main` and push again. If that still fails, stop and write the problem in `## Current task` for the user.
- **Never rewrite pushed history.** No rebase, amend or reset of a commit that has been pushed.
- **GPT (Codex) never pushes to `main`.** Push to your own `gpt/<topic>` branch; Claude reviews and merges.
- **Add new files by default.** Do not edit a file outside your lane (see Lanes). If you need a change there, write the need in your task brief.
- Before any push: `git fetch origin`, confirm `origin/main` is an ancestor of what you push (`git merge-base --is-ancestor origin/main HEAD`).
- These rules are only instructions. The real lock is a GitHub branch-protection rule on `main` that blocks force pushes; only the user can set that.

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
| Behavior coverage | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/coverage-scenarios.md` |
| Conformance and performance audit | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/conformance-audit.md`; reports in `docs/audit/` |
| Card Editor rows from the game | GPT (Codex) | `gpt/card-rows` → pull request | See `docs/tasks/card-rows.md` (new files only) |
| Targeted legacy retirement check | GPT (Codex) | done, merged 2026-10-30 | User-assigned check of `card-copy.js`, `ring.js`, `design.js`; retain live code and record findings |
| Opening preview (GPT's visual take) | GPT (Codex) | `gpt/opening-preview` | `previews/opening-gpt.html` (new file only; no game code, no design doc) |
| Opening preview (Claude's visual take) | Claude | `main` | `previews/opening-claude.html` (new file only; no game code, no design doc) |

- If your work needs a change in another lane's files, don't make it: write the need in your task
  brief or PR description.
- No GPT lane pushes to `main`. Claude reviews the PR, runs smoke + equiv, resolves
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
- Art overhaul ("Tactical Neon"): brief `docs/tasks/art-overhaul.md`. Work lives on branch `art/tactical-neon` and a separate preview artifact (https://claude.ai/artifact/SSmM4Rs9k61XrTMRbcE82B); the live game artifact is untouched. Phase 0 (style guide `docs/art-style.md` + `previews/art-style.html`, on the branch) is waiting for the user's approval. Next: Phase 1 title, menus and cards.
- Published: v43 (game artifact version 8). v40 keyboard benchmark, v41-42 Shift+P/F4 perf snapshot with 2 s draw breakdown, v42 DRN orbit-damage buffer reuse (equivalent), v43 Shift+L/K developer +50 levels.
- Real device (user, 4K 144 Hz): benchmark scenarios fine; real late game (3:45-4:27, 7-10k enemies, 1,800 hostile shots) spends 15 ms/frame in draw. Waiting for a v42 Shift+P draw breakdown to pick the fix. Suspect: v39 hostile halo stroke and swarm draw.
- Card Editor: 14 cards written back from GPT's data/card-rows.json (versions: BMR_force 2 "Before sync" + 3 "Sync", others 2 "Sync"); synced to data/cards.json (1cbac6f). Open: Generation per-rank rows at fixed baseline often show no gain (e.g. BLK projectiles 1 -> 1 at ranks 6-10) because count gains accumulate fractionally; ask the user whether rows should show cumulative values.
- Level curve (v44): user target LVL 50 at 15:00, fast early, slowing past halfway. GAME.progression.levelCurve; design.md updated. Risk: simulated auto-play (weak build) stalls at LVL 25 from 6:00 as the swarm overruns it (45k enemies) because far fewer cards are drafted; weapon power may need rebalancing for ~50 cards per run. Needs user playtest.
- Card Editor Generation rows now show running counts (editor version 3 on 6 cards). Balance finding: Generation caps are reached before rank 10 (BLK cap 8 at rank 7 Planetary; NAM/CLR cap 12 by rank 6 at Intergalactic), so later ranks add nothing; design says the cap is the rank-10 maximum.
- Equivalence reference: 60dc0c4 (last commit with intended behavior changes). When you
  intentionally change behavior, commit it on its own and make that commit the new reference.
- Deadline: playable build republished by 16:00 CT on 2026-10-30. Done (v38).
- Decisions recorded 2026-10-30: SLC/SWP Generation use placeholder values (flagged in the
  design doc); Omniversal sits above Mythic with game-changing card effects; how it is earned
  and its offer weight stay open (O-29), so Omniversal cards are never offered yet.
- Opening previews (2026-10-30): Claude and GPT each build a separate visual preview of design.md §2 "Opening sequence" (`previews/opening-*.html`). Previews are not game code. The user compares them and picks; nothing is built into the game until they decide.
- Next command: gh api repos/Duxalian/no-more-beyond/pulls (look for gpt/card-rows)

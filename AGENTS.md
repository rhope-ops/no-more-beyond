# Agent handoff: No More Beyond

Any agent (Claude, Codex, Cursor, a scheduled run) working in this repo reads this first.
Rules for the code itself are in CLAUDE.md. This file covers how to pick up and hand off work.

## Git safety (every agent, no exceptions)
A force-push rewrote `main`'s history on 2026-10-30. No code was lost, but other sessions' work can be erased this way. Rules:
- **Never force-push.** No `--force`, `-f` or `--force-with-lease`, and never delete and re-push a branch. If a push is rejected, run `git pull --rebase origin main` and push again. If that still fails, stop and write the problem in the Current task section at the end of this file for the user.
- **Never rewrite pushed history.** No rebase, amend or reset of a commit that has been pushed.
- **GPT (Codex) never pushes to `main`.** Push to your own `gpt/<topic>` branch; Claude reviews and merges.
- **Add new files by default.** Do not edit a file outside your lane (see Lanes). If you need a change there, write the need in your task brief.
- Before any push: `git fetch origin`, confirm `origin/main` is an ancestor of what you push (`git merge-base --is-ancestor origin/main HEAD`).
- These rules are only instructions. The real lock is a GitHub branch-protection rule on `main` that blocks force pushes; only the user can set that.

## Resume in 5 steps
1. `git pull --rebase origin main`. Other sessions push here too.
2. Read the Current task section at the end, then `docs/code-review.md` "Plan and progress".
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
- Update the Current task section at the end and tick the item in docs/code-review.md.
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
| Art overhaul "Tactical Neon" | Claude | `art/tactical-neon` | `previews/art-style.html`, `docs/art-style.md`, `docs/tasks/art-overhaul.md`; preview artifact https://claude.ai/artifact/SSmM4Rs9k61XrTMRbcE82B. Style guide approved 2026-10-30; game integration not started (touches draw code: coordinate with 4.3 / 5.1). |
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
- **Art overhaul (branch `art/tactical-neon`):** v48 playtest published as a separate artifact https://claude.ai/artifact/9Lr5xDczuzxQi8Us1JRgDM (live game unchanged at v47). Done 2026-10-30: probe/spire scale, BMR rename, OVR check, synchronized artillery, canvas HUD (`hud-ring.js`), design.md + changelog. 2026-10-31: damage-direction arc and boss/Mega Spire critical alerts added; playtest republished (artifact version 2). New open item O-35 (surge/aggression alerts have no mechanic). Waiting on: user playtest, real-device Shift+P/Shift+B, then merge to main (main is an ancestor of the branch: fast-forward). **Art-branch equivalence baseline: 0697823** (artillery and HUD intentionally changed behaviour/draw; use this ref for equiv.py and every scenario on this branch). See `docs/tasks/art-overhaul.md`.
- State (2026-10-30 ~19:15 CT): game artifact published at **v47** (artifact version 12; v47 = enemy-shot halo limit + 4.3 folds). Done this session: 4.1 live tuning panel (`tuning.js`, Shift+T); 4.2 for weapons, drafting, combat, enemy attacks (see docs/code-review.md 4.2 for the remaining scope and findings); Chrono unified; level curve LVL 60 at 15:00.
- Equivalence reference: **7e05c74** (level curve 60) for `equiv.py` and all scenarios except `draw`; for the `draw` scenario use **386c2c1** (v47 shot halo) (it intentionally changes canvas call counts). Every later commit is behavior-identical to it (equiv + equiv_scenarios --fast passed at ef4b171).
- User answers (2026-10-30): Chrono is 0.1% while aiming, OVR has its own curve (code was right; design.md §3 fixed). Level baseline LVL 60 at 15:00; user cannot yet define a "fair build" margin, more balance work later. Do not retune card power until O-33 margins exist.
- 4.3 progress: NAM, CLR and combat chains folded (18 of 53). Remaining 35: system-world 11, system-saves 6, system-ui 5, system-bosses 5, index core 6, combat 2 (collectConvergencePowerup, playWeaponSound). Startup-assigned functions not started.
- 5.1 progress: shot halo done (−54% shot draw at 1,800 shots). Next 5.1 suspect: swarm draw (`drawSwarm`/`submitDenseSwarm`); still want the user's real-device Shift+P at ~10:00 on v47.
- Next, in order: finish 4.3, 4.4 legacy moves (also delete unused OVR state machine in dilation-model.mjs, keep its `arc`), 5.2/5.3, then 3 (adaptive resolution).
- Card Editor: Generation rows still stale after v45 cap removal. Rerun `python3 tools/card_rows.py --merge <file>`, write back per CLAUDE.md "Card sync" step 5, then sync.
- Bench baseline this machine (bmr-4000 headless): sim ≈5.0 ms, draw ≈1.6 ms (README numbers are from a different machine; always compare against a same-session worktree run).
- Dev keys: Shift+T tuning; Shift+P/F4 perf snapshot; Shift+L/K +50 levels; Shift+B/1-4 benchmark.
- Next command: python3 tools/smoke.py && python3 tools/equiv.py --ref 7e05c74

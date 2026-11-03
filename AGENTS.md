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
| Design, art, audio, cards, deploy | Claude | `main` | `docs/design.md`, `docs/art-style.md`, `previews/**`, `neon-art.js`, `siege-art.js`, `card-art.js`, `hud-ring.js` art, terrain bakes, `GAME.art`/`GAME.palette`/`GAME.music`/`GAME.sfx` in `catalog.js`, `system-music.js`, `system-sfx.js`, `audio/**`, `data/music/**`, `tools/music/**`, `data/cards.json`, `editor-copy.js`, `card-copy.js`, `tools/sync_cards.py`, `GAME.version` |
| Engineering backlog (code + cleanup) | GPT (Codex) | one `gpt/<block>` branch per block → pull request | Everything else, per `docs/tasks/gpt-engineering-backlog.md`. Touch Claude-lane files only as the brief allows (e.g. registering a new family id in `GAME.art.families` with an existing drawer). |

Finished lanes are listed in `docs/handoff-history.md`.

- If your work needs a change in another lane's files, don't make it: write the need in your task
  brief or PR description.
- No GPT lane pushes to `main`. Claude reviews the PR, runs smoke + equiv, resolves
  conflicts and merges.
- Card sync (reading the Card Editor) can only be done by Claude.

## GPT (Codex) environment (Windows, Tyler's machine)
- Bundled Python: `C:/Users/Duxalian/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe`. Set `PYTHONUTF8=1`, `PYTHONPATH=.venv/testdeps`, `PLAYWRIGHT_BROWSERS_PATH=.venv/browsers`.
- Smoke: `.venv/run_smoke.py` (Windows serves `.mjs` as text/plain; it registers text/javascript, then runs `tools/smoke.py` unchanged). Other tools that load `.mjs`: `.venv/run_tool.py <tool> <args>`.
- All browser launches headless and muted. Browser/process tests may need elevated execution access.
- No claude.ai access: GPT cannot read or write the Card Editor, Visual Tuner, Music Desk or game artifacts, and cannot publish. Ask Claude (via Tyler) for anything there.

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

## v52 deploy note (main)

**Update 2026-11-03 ~10:30 CT (Claude, v52):** Tuner v1 defaults ported to the game and published as v52: new family bodies for all probe ids (`GAME.art.enemies`, `neon-art.js`), live overlays (`drawEnemyStates` in system-world: Prime ring, Hierarch eye-halo by links, external NVN glow), CLR flash + charge ladder (`weapon-clr.js`), NAM field/burst (`weapon-nam.js`), Chrono look (`live-interface.js`, CSS filter on floor/swarm), volcanic terrain (`terrain.js`, chunk LOD, warm-up at load), minimal load bar (`NMBLoad`, top of index.html), new SFX + Perihelion. Checks: smoke PASS, equiv vs c201066 EQUIVALENT (1db105cf94086246), deploy file set loads with 0 errors/404s. Headless bench 2 pairs: sim swarm-1500 +9% / bmr-4000 +1%; draw +0.55 ms (+33%) / +0.78 ms (+35%). **Needs Tyler's Shift+B on the real device.** Not in game: sensor flare, rank size steps, NVN shield outline, Stalker/Monolith ids (GPT Block 4). Unused old bakes flagged for GPT 0.3a. **Deployed** to the game artifact as versions 16–18 (code+SFX, Perihelion audio, removed 112 unused old-track files + 4 manifests; 410→294 files). Next: Tyler playtests + Shift+B.

## Current task
Block 0 IN PROGRESS; `gpt/0-cleanup`; PR #13; main `71b79f0` (v52) merged; preserve its art/audio/version.
Implemented 0.1–0.4 and 0.3a: 97 dead node calls retired, 62 gains + utility tuning centralized, 40 unused canvases removed; copy handoff stays Claude-owned.
Latest checks: SMOKE PASS; `b02e42c` EQUIVALENT `1db105cf94086246`; 58 response checks + 4 scanner regressions PASS; zero dead engineering declarations/layers.
Next: run seven repeated scenarios with `--jobs 1`, then 3 alternating bmr-4000 benchmark pairs before declaring Block 0 done.
Incomplete acceptance: final bench not run; saves attempt with jobs=2 hit navigation timeouts in both trees (successful repeats match); no gameplay mismatch demonstrated.
Refs: simulation `b02e42c`, approved UI `0bb52b1`; no new questions/provisionals. Git push works; GitHub API metadata editing Forbidden. Resumed acceptance after merging origin/main.

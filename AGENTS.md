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
**Interim (Nov 5 to Monday Nov 9):** Claude is capped. GPT works on `gpt/interim`, may push there directly and take GPT-OK rows (including Claude-lane files those rows name); see `docs/tasks/master-plan.md` "Interim mode". Claude reviews `gpt/interim` into main on Monday.
Two agents work at once. Stay in your lane so pushes don't collide.

| Lane | Owner | Branch | Files |
|---|---|---|---|
| Design, art, audio, cards, deploy | Claude | `main` | `docs/design.md`, `docs/art-style.md`, `previews/**`, `neon-art.js`, `siege-art.js`, `card-art.js`, `hud-ring.js` art, terrain bakes, `GAME.art`/`GAME.palette`/`GAME.music`/`GAME.sfx` in `catalog.js`, `system-music.js`, `system-sfx.js`, `audio/**`, `data/music/**`, `tools/music/**`, `data/cards.json`, `editor-copy.js`, `card-copy.js`, `tools/sync_cards.py`, `GAME.version` |
| Validation runs, delegated code, card/visual sync and deploys when briefed (`docs/tasks/cc-*.md`) | Claude Code (cloud, env "NMB validation") | one `cc/<topic>` branch per brief → pull request | Only the files its brief allows; see `docs/tasks/claude-code-instructions.md`. Never `main`, never GPT branches. |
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
- No claude.ai access: GPT cannot read or write the Card Editor, Visual Tuner, Music Desk or game artifacts, and cannot publish. Ask Claude (via Tyler) for anything there; the Claude Code lane can do it from a brief.

## Claude Code (cloud) environment
- claude.ai/code environment "NMB validation": setup script `tools/cloud-setup.sh` (Playwright 1.63 + Chromium, ffmpeg, numpy/scipy/soundfile/numba), network Limited + Allow package managers (+ Playwright download hosts if the dialog takes domains, else Full). Role, rules and report format: `docs/tasks/claude-code-instructions.md`.
- The claude.ai session writes `docs/tasks/cc-<topic>.md` briefs and merges the resulting PRs; Claude Code never pushes to `main`.

## Tools (tools/)
| Tool | Use |
|---|---|
| smoke.py | Load, start a run, fire every weapon, check drafting rules |
| equiv.py | Seeded deterministic run; compares behavior against another commit |
| bench.py | Headless performance benchmark; `layers` pass or `--off` presentation exclusion |
| bench.py | Headless performance benchmark, including explicit SWP readiness/stress diagnostics (bench/README.md); `--nodes all` owns every permanent node (capstone/node-effect cost) |
| bench_pairs.py | Three serial alternating canonical reference/current pairs; all samples/fingerprints retained; means use valid matched pairs only; --report-only recomputes without browsers |
| balance_sim.py | Seeded early-curve/earned-run report via existing rebuild driver; 30 s family, HP/EXP and NVN ledgers; healing runs are diagnostic |
| echo_income.py | Echoes a run banks at chosen minutes (kill term, time term, victory) from a balance_sim curve report; candidate rates via flags (T26) |
| node_field.py | Builds `node-field.html` (in-game Node Field preview, opened from the Skills screen) from `previews/node-previewer.html`: root paths, SFX via samples.json, back button; `--check` fails if stale. Run before each deploy |
| simprof.py | Fixed-step mixed simulation CPU comparison with strict actor/resource/link state equality; separate from RAF/GPU |
| layers.py | Find and delete dead wrapper layers |
| flatten.py | Turn a simple wrapper chain into named steps (refuses unsafe shapes) |
| chains.py / live_fn.py | Inspect wrapper chains and the live version of a function |
| deadcode.py | Remove unreferenced functions |
| codemap.py | Regenerate CODEMAP.md tables after moving code |
| sync_cards.py | Card Editor sync (see CLAUDE.md "Card sync") |
| cloud-setup.sh | Setup script for the Claude Code cloud environment (paste into claude.ai/code) |
| equiv_scenarios.py | Seeded scenario comparison (saves, bosses, finale, cards, OVR, draw) against another commit |
| drawprof.py | Per-draw-function cost, sim/draw, population mix and terrain bakes; `--canonical --allocations --readbacks` samples the whole bench measurement without draw wrappers; `--view WxH@dpr`, `--root` for another checkout, `--cpu` for a sampling profile |
| screens.py | Screenshots of the start screen and every sub-screen (or a `previews/*.html` page with `--preview`) |
| music/mixlive.py | In-game music vs SFX loudness (dB RMS), idle and while BMR fires; target music about +2 dB over effects |
| music/mixcheck.py | Offline music-manifest loudness and spectrum per game state |

## Limits of this environment
- Pushing tags and editing GitHub releases is blocked; the user does those.
- Deploy = republish the Claude artifact listed in the project instructions; only a
  Claude session can do this.

## v52 deploy note (main)

**Update 2026-11-03 ~10:30 CT (Claude, v52):** Tuner v1 defaults ported to the game and published as v52: new family bodies for all probe ids (`GAME.art.enemies`, `neon-art.js`), live overlays (`drawEnemyStates` in system-world: Prime ring, Hierarch eye-halo by links, external NVN glow), CLR flash + charge ladder (`weapon-clr.js`), NAM field/burst (`weapon-nam.js`), Chrono look (`live-interface.js`, CSS filter on floor/swarm), volcanic terrain (`terrain.js`, chunk LOD, warm-up at load), minimal load bar (`NMBLoad`, top of index.html), new SFX + Perihelion. Checks: smoke PASS, equiv vs c201066 EQUIVALENT (1db105cf94086246), deploy file set loads with 0 errors/404s. Headless bench 2 pairs: sim swarm-1500 +9% / bmr-4000 +1%; draw +0.55 ms (+33%) / +0.78 ms (+35%). **Needs Tyler's Shift+B on the real device.** Not in game: sensor flare, rank size steps, NVN shield outline, Stalker/Monolith ids (GPT Block 4). Unused old bakes flagged for GPT 0.3a. **Deployed** to the game artifact as versions 16–18 (code+SFX, Perihelion audio, removed 112 unused old-track files + 4 manifests; 410→294 files). Next: Tyler playtests + Shift+B.

## Main handoff notes (Nov 3)

**Update 2026-11-03 ~17:30 CT (Claude Code, v53 deployed):** Env check PR #14 (smoke PASS, equiv vs b02e42c EQUIVALENT, baselines in `docs/audit/cc-env-check.md`). **v53 published** to the game artifact: version `1793725580-6424` → `1793747120-a0e7` (artifact v19), 294 → 299 files (+12: `menus.css`, start-screen theme manifest + 9 audio, new hover-glass; −7 unreferenced: 4 deleted `.mjs`, `music/local-assets.mjs`, `music/revisions.mjs`, old hover-glass). Mirror of the published set: 0 console errors, 0 404s, run starts, menu theme loads. Live claude.ai page can't be loaded headless from the cloud env (403 + frame domain blocked): **Tyler's first load = live check** (DevTools console should be empty). Report: `docs/audit/deploy-v53.md`. Open flags: mixlive +3.0 dB vs +2.0 ref; `bench.py` overwrites same-label results. **Tyler next:** playtest, Shift+B (5 scenarios), Shift+P during lag.

**Update 2026-11-03 ~15:40 CT (Claude, menus):** In-game menu pass in new `menus.css` (loaded last; all caps, cyan outline actions, clipped corners, ON/OFF switches, tick sliders, history active tab, white apex nodes, keycap controls legend replacing the stale automation text). Claude's independent redesign: `previews/menu-claude.html`, published as artifact https://claude.ai/artifact/38VVvxdsCx5UzDCKZLhmq5 (drop-site ring menu, restyled 96-node tree from Appendix A, records chart, grouped settings, held-clock pause, results per §2). Tyler compares; nothing from the preview is in the game yet. v53 not deployed.

**Update 2026-11-03 ~14:30 CT (Claude, v53 not deployed):** PR #13 (Block 0) **merged** (`cac3ac7`, smoke PASS, `b02e42c` EQUIVALENT). Its blockers were explained: skills diff = main's Acquisition label; cards crash = the reference contained the `ifp` bug; "+21% draw" = terrain warm-up racing the bench start (3/39 chunks baked; equal 1.32 vs 1.33 ms after warm-up). `d234560`: terrain floor keeps detailed chunks and fills only missing tiles from LOD1 (fixes Tyler's black flicker), seam overlap, look-ahead bake (`GAME.terrain.nearZoom/seam`); Hierarch halo + external NVN overlays baked to stamps (`neon-art.js`), cached `rgba()`; Chrono vignette cached; bench waits for warm-up (`NMBLoad.after`) and adds `mixed-4000` (Shift+5). Audio: start-screen theme published (`menuTrack: no-more-beyond`), hover-glass remade smooth (no 7 Hz beating, 14 ms attack, LP 3.2 kHz), SFX bus trim `GAME.sfx.trim=.35` (-9 dB): BMR fire -25.6 vs music -23.5 dB RMS. **GPT next:** `docs/tasks/draw-lag-followup.md` (frame spikes, arsenal draw attribution, mixed-4000 sim +36%), then Block 1. **Tyler next:** playtest, Shift+B (now 5 scenarios) and Shift+P during Hierarch/arsenal lag. Bump `GAME.version` to 53 at deploy.


## Current task
T36 DONE — `gpt/interim`; baseline `a4dc716`, behavior reference `a210a05`; validation `982bdbe`.
T12/T13/T14 merged in order; smoke, owner/regression/saves/arsenal and 1,500/4,000 stress PASS.
480 s curve: 0 errors, reconciled ledgers; Echoes 21 → 17 at 8 min (−19%), no retuning.
NMB Site v42 published successfully: https://no-more-beyond.saeraneth.chatgpt.site (public audience preserved).
Mixed benchmark has 0 fully valid pairs; native performance open. Next GPT task: T07; audit docs/audit/T36-integration.md.

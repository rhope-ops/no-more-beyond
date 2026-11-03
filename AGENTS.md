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

## Current task
<!-- Overwrite this section at every handoff. -->

**Update 2026-11-03 ~12:15 CT (Claude):** Card label migration (GPT Block 0.4 handoff) done on main: Card Editor 21 cards renamed Force/Generation/Recurrence → PWR/GEN/AUX and Accumulation → Acquisition (+ Distant Acquisition goal/text), each with a "Sync:" editor version; synced to `data/cards.json`/`editor-copy.js`; same strings in `card-art.js` titles, `card-copy.js`, `pyramid-data.js` `utilityCollectionReach`. No values changed; smoke PASS. Left for GPT's PR #13: `drafting.js:132` compound-draft family labels. Not migrated (not path names): Short Division row "EXTRA GENERATIONS". PR #13 still draft and self-declared incomplete (7 scenarios with --jobs 1 + 3 bench pairs pending): not reviewed/merged. Backlog: added 4.2a (atlas rank/tier hook for size steps + sensor flare). **Next:** Tyler's v52 playtest + Shift+B → Claude applies notes.

**Update 2026-11-03 ~10:30 CT (Claude, v52):** Tuner v1 defaults ported to the game and published as v52: new family bodies for all probe ids (`GAME.art.enemies`, `neon-art.js`), live overlays (`drawEnemyStates` in system-world: Prime ring, Hierarch eye-halo by links, external NVN glow), CLR flash + charge ladder (`weapon-clr.js`), NAM field/burst (`weapon-nam.js`), Chrono look (`live-interface.js`, CSS filter on floor/swarm), volcanic terrain (`terrain.js`, chunk LOD, warm-up at load), minimal load bar (`NMBLoad`, top of index.html), new SFX + Perihelion. Checks: smoke PASS, equiv vs c201066 EQUIVALENT (1db105cf94086246), deploy file set loads with 0 errors/404s. Headless bench 2 pairs: sim swarm-1500 +9% / bmr-4000 +1%; draw +0.55 ms (+33%) / +0.78 ms (+35%). **Needs Tyler's Shift+B on the real device.** Not in game: sensor flare, rank size steps, NVN shield outline, Stalker/Monolith ids (GPT Block 4). Unused old bakes flagged for GPT 0.3a. **Deployed** to the game artifact as versions 16–18 (code+SFX, Perihelion audio, removed 112 unused old-track files + 4 manifests; 410→294 files). Next: Tyler playtests + Shift+B.

**Update 2026-11-03 ~08:15 CT (Claude, visuals session 4):** Visual Tuner v4: Hierarch eye-halo (strength/size/pulse by links), Scythe flair (no sickles), thick W slab Rampart, CLR instant sector flash + ½/¾ charge ladder, angrier NAM, new Chrono effect item (proposal). Design §6/§11 updated.

**Update 2026-11-03 ~07:55 CT (Claude):** GPT engineering backlog written (`docs/tasks/gpt-engineering-backlog.md`, Blocks 0–7) with project instructions (`docs/tasks/gpt-project-instructions.md`) and a question log (`docs/tasks/gpt-questions.md`). AGENTS.md trimmed 237 → about 90 lines; older handoffs are in `docs/handoff-history.md`. **GPT next:** Block 0.1.

**Update 2026-11-03 ~07:40 CT (Claude, visuals session 3):** Visual Tuner v3 (same URL): slower Hierarch pulse; external NVN = NVN halo + hull fill + seam + motes; NVN shield = neon-blue silhouette outline (`shieldCol` #2f7bff); Stalker V body, Torrent uses old Stalker body, wider Monolith shield, Rampart W plate. Finding: shield blue vs violet rim is ΔE 15 under colour-blind simulation (FAIL), fine vs cyan (57). Tuner DB still empty. Next unchanged: Tyler tunes/approves -> 'sync visuals'.

**Update 2026-11-03 ~08:30 CT (Claude, visuals session 2):** Visual Tuner v2 published (same URL). Terrain rebuilt as a hybrid with no visible repetition: per-run landmarks baked lazily into 256-px LOD chunks (whole arena at 0.25 px/unit up front, 1 px/unit chunks near the camera, LRU 40), 6 normalised hex detail variants (3-colour grid: twins never touch, 12 orientations), a low-res region layer, and a world-space volcanic crust field. Load bake 365-530 ms per biome in headless; memory ≈ 12 MB + 0.5 MB per close chunk. Enemies: rank size steps (1/1.12/1.25/1.4), broken outline retired, outer rim + rotating ring from Innumeral up, Hierarch link glow, sensor flare per aggression tier, external NVN seam light/motes/dot and NVN shield shell (new 'Ranks & states' item). design §10/§11 updated. No game code changed; tuner DB still empty. **Next:** Tyler reviews the external-NVN proposal and tunes/approves presets -> 'sync visuals'.

**Update 2026-11-02 ~23:30 CT (Claude, audio session 4c):** All of Tyler's music notes are done and on the Music Desk (version 11, now with per-part buttons + scrub bar): Kaleidoscope r3 (combat, 150 BPM), Indivisible r3 (rebuilt: war-like call, one brass theme, 11 layers), Core Collapse/Redshift/Heliopause r2 (own palettes via `claude_song.PALETTES`), Null Grid r2 (140 BPM), menu r2 (darker). Tidal Lock r2 and Perihelion unchanged. SFX: SLC blast, SWP fire, DRN deploy, Needle wakes, Conclave link remade; elite spawn removed. data/music/index.json points at the new revisions; old manifests deleted (in history). Checks: originality PASS, mix -19.5..-20.2 dB at peak, 24 music tests, asset audit (1037), smoke PASS. **Next:** Tyler listens; still open: the hover sound pick (4 proposals), Perihelion/Tidal Lock approvals for the rotation, and whether new tracks join `inRunRotation`.

**Equivalence reference:** use the newest commit named in the updates above (currently `b02e42c`, audio session 4). A behaviour-changing PR must name its new reference.

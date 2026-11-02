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
| Art overhaul "Tactical Neon" | Claude | merged to `main` 2026-10-31 | `docs/tasks/art-overhaul.md` is the checklist; style rules in `docs/art-style.md`; visual reference `previews/art-style.html` |
| Design-doc review + art follow-ups (2026-10-31) | GPT (Codex) | `gpt/art-followups` → pull request | Review `docs/design.md`, then the "Next for the GPT session" list in `docs/tasks/art-overhaul.md`. May edit `hud-ring.js`, `neon-art.js`, `GAME.hud`/`GAME.art`/`GAME.spires` in `catalog.js`, and the spawn/crawl code named in that list. |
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

**Boss music checkpoint:** three compact Indivisible proposals added on `gpt/core-collapse-music`, PR #10. Brief: `docs/tasks/indivisible-proposals.md`. Existing six tracks unchanged; all three proposals are unapproved direction auditions. No gameplay code or release.


**Music branch checkpoint, November 1:** Great Red Silence r2 completely replaces its previous 192 BPM arrangement with a 104 BPM, 73.85-second despair cue. Current brief: `docs/tasks/soundtrack-handoff.md`. Other five songs unchanged. No gameplay edits or game release; push only `gpt/core-collapse-music`, PR #10.


**Six-track workshop extension, November 1, 2026 — `gpt/core-collapse-music`, PR #10.** Current handoff: `docs/tasks/soundtrack-handoff.md`. Added layered Jovian Mass, Great Red Silence and hopeful Celestial Ascendant; all are listening drafts. Existing Core/Kaleidoscope/Tidal entries and audio are preserved exactly; original Jovian reference MP3s included. All sources and local previews included. Validation: 20 music tests, 180 complete runtime FLAC checks, 37 exact regenerated PCM parts and six-song browser playback. No game hook, Card Editor or playable-game publication change.

**Complete soundtrack repository handoff, November 1, 2026 — `gpt/core-collapse-music`, PR #10.** Read `docs/tasks/soundtrack-handoff.md` first. All three current tracks, hashed section assets, local workshop, full-length downloads, portable synthesis and validation are included. New Core Collapse surge and current Kaleidoscope remain unapproved auditions; Tidal Dominion has Tyler's immediate listening approval and is preserved exactly. Historical Core fixtures are not current recommendations. No game hooks, release revision, Card Editor or playable-game publication changed. Next: Claude review/merge and editor/game integration per the handoff.

**Parallel music handoff, 2026-11-01:** `gpt/core-collapse-music`. Read [`docs/tasks/core-collapse-music.md`](docs/tasks/core-collapse-music.md) and [`docs/music/claude-handoff.md`](docs/music/claude-handoff.md). New modular music engine/configuration/tests and the Core Collapse aggression revision are prepared. Claude owns existing game hooks, the Music Editor artifact and publication. Explicit upload authorization received November 1; all 32 verified assets included on this branch. Music preflight passes 19 tests plus full decoding of 32 assets; unchanged game SMOKE PASS. Next: Claude integration/review, no merge or publication performed. The earlier task below remains pending and is preserved.
<!-- Overwrite this section at every handoff. -->

**GPT progress, 2026-10-31. Branch: `gpt/design-decisions-2026-10-31`. Documentation checkpoint; no game-code changes.**

- Recorded Tyler's approved decisions in `docs/design.md`: hold-to-fire BMR; thematic card paths; normal Spire doors (0.2 s split + 0.5 s retract, spawn only fully open); three notification channels; damaging OVR collapse; NAM siphoning; Conclave links; Bulwark/CLR counters; dynamic aggression/intelligence; adaptive artillery; run-average-intelligence final boss.
- New mechanics are APPROVED, not BUILT. O-06 and O-32 resolved. O-37–O-39 preserve tuning, resource accounting and exploratory ideas. No Card Editor sync or game implementation performed.
- Focused source audit: `docs/audit/design-review-2026-10-31.md`. End-to-end review is NOT complete; finish remaining sections before HUD/player and Spire code work.
- Local checkout and Git now work. Bundled Python: `C:/Users/Duxalian/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe`. Playwright/test browser installed under ignored `.venv/`. Set PYTHONPATH to `.venv/testdeps` and PLAYWRIGHT_BROWSERS_PATH to `.venv/browsers`. Windows serves `.mjs` as text/plain by default; `.venv/run_smoke.py` registers text/javascript before running unmodified smoke.py.
- Validation results are recorded in the review/PR. Keep equivalence reference `12651fe`; no refactor or behavior change in this checkpoint.
- Next: finish design/code comparison; then branch from this work for HUD clearance/player resolution and normal Spire arch spawning. Boss/Mega emergence needs an ominous proposal; do not invent final timings or card values. Claude alone syncs Card Editor and deploys the live artifact.

### Previous handoff context (retained for implementation references)

**Handoff to GPT (Codex), 2026-10-31 ~08:15 CT.** Claude is near its weekly usage cap; GPT works today and tomorrow. Claude reviews and merges GPT's pull requests when it is back.

- **State:** the Tactical Neon art overhaul is merged to `main` as **v48** (fast-forward from `art/tactical-neon`). The live game artifact is still **v47**: only Claude can republish it (deploy happens after Tyler's playtest). Playtest build: https://claude.ai/artifact/9Lr5xDczuzxQi8Us1JRgDM.
- **First step: review `docs/design.md`.** Read it end to end against the code on `main`. Report (do not silently fix) every place where the doc and the code disagree, every rule tagged [BUILT] that is not actually built, and anything unclear, as a list in your pull request description (or `docs/audit/design-review-2026-10-31.md`, a new file). Pay most attention to what changed in the last two days: §7 OVR, §10 Spires (new arch spawning rule), §11 synchronized artillery, §13 art direction and HUD, §16 register (O-34, O-35, O-36). `docs/changelog.md` lists exactly what changed and when.
- **Then:** the "Next for the GPT session" list in `docs/tasks/art-overhaul.md`: (1) HUD overlaps the player's `LVL` text at the opening zoom and the player model is blurry; (2) Spire arch spawning; (3) list candidate critical alerts for O-35. Raise [OPEN] items (O-35, O-36) to Tyler; do not decide them.
- **Updating your existing branches** (`gpt/card-rows`, `gpt/opening-preview`, or a new `gpt/art-followups`):
  1. `git fetch origin` then `git checkout gpt/<topic>`.
  2. `git merge origin/main` (merge, never rebase: that rewrites pushed history). New branch: `git checkout -b gpt/art-followups origin/main`.
  3. Expected conflict spots: `index.html` script tags (keep main's list, add your file), `catalog.js` (main merged the two `art:` blocks into one and added `GAME.hud`, `GAME.weaponLabels`, new `GAME.enemyCombat.artillery` keys), `tools/smoke.py` (now reads the HUD from `NMBHUD.model()`, not `#dps-value`/`#ability-dock`).
  4. `python3 tools/smoke.py` must print SMOKE PASS, then push your branch (never `main`, never `--force`).
- **What moved in v48 (so your code finds it):** the in-run HUD is `hud-ring.js` (`NMBHUD`, layout in `GAME.hud`); the SVG `live-hud.mjs` and the DOM readouts (`#stats`, `#dps-panel`, `#notice`, `#ability-dock`) still exist but are hidden and no longer updated for the player. Alerts: `NMBHUD.critical(text, sub, danger)`; notices `NMBHUD.notice(text, sub, kind)`. Enemy, spire and player art: `neon-art.js` (`NEON`). Artillery: `updateArtillery`/`fireArtilleryVolley`/`drawConvergenceArtillery` in `system-world.js`. OVR bubble radius comes from the HUD ring (`GAME.hud.bubbleRatio`). Player-facing BLK text is now BMR (Block Materiel Rifle); internal ids stay `BLK`.
- **Equivalence reference: `12651fe` (v48 on `main`; a fast-forward, so no merge commit)** for `equiv.py` and every scenario including `draw`. Older references (7e05c74, 386c2c1) are retired: v48 intentionally changed artillery, the HUD and drawing.
- **Conformance:** `python3 tests/conformance/run.py` shows 4 FAIL (`limits`, `force-limits-*`) that also fail before v48; they are not art regressions. Do not commit the regenerated `docs/audit/design-rules.*` unless that is your task.
- **Still open from before the art work (Claude's lane, untouched):** 4.3 wrapper folds (35 remaining), 4.4 legacy moves, 5.2/5.3, adaptive resolution (needs Tyler's real-device Shift+P/Shift+B), Card Editor Generation rows. See `docs/code-review.md`.
- **Dev keys:** Shift+T tuning; Shift+P/F4 perf snapshot; Shift+L/K +50 levels; Shift+B/1-4 benchmark.
- **Next command:** `python3 tools/smoke.py && python3 tools/equiv.py --ref 12651fe`

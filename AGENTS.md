# Agent handoff: No More Beyond

Any agent (Claude, Codex, a scheduled run) reads this first: how to pick up and hand off work. Rules for the code are in `CLAUDE.md`; where code lives is in `CODEMAP.md`.

## Git safety
On 2026-10-30 a force-push rewrote `main` after a bad merge. GitHub now blocks force-pushes to `main`. Other agents' work lives on shared branches, so:
- Never force-push `main` or another agent's branch, and never rebase, amend or reset commits that someone else may have pulled. Update a branch by merging. If a push is rejected, `git pull origin <branch>` (merge) and push again; if that fails, stop and write the problem in Current task.
- Only exception: your own `claude/*` or `cc/*` branch whose PR has been merged may be reset to `origin/main` and pushed with `--force-with-lease` before reuse.
- Before pushing to `main`, confirm `git merge-base --is-ancestor origin/main HEAD`.

## Who pushes where
- **Claude** (claude.ai or Claude Code) merges to `main` when Tyler asks: review, run the checks, merge with a merge commit. Otherwise Claude works on its own branch and opens a PR.
- **GPT (Codex)** never pushes to `main`. It works on `gpt/<topic>` branches; Claude reviews and merges.
- If you need a change in another lane's files, write the need in your brief or PR instead of making it.

| Lane | Owner | Files |
|---|---|---|
| Design, art, audio, cards, deploy | Claude | `docs/design.md`, `docs/art-style.md`, `previews/**`, `neon-art.js`, `siege-art.js`, `card-art.js`, `hud-ring.js` art, terrain bakes, `GAME.art`/`palette`/`music`/`sfx`/`version` in `catalog.js`, `system-music.js`, `system-sfx.js`, `audio/**`, `data/music/**`, `tools/music/**`, `data/cards.json`, `editor-copy.js`, `card-copy.js`, `tools/sync_cards.py` |
| Validation, delegated code, syncs, deploys from briefs | Claude Code (cloud, env "NMB validation") | What its brief allows; see `docs/tasks/claude-code-instructions.md` |
| Engineering backlog | GPT (Codex) | Everything else, per `docs/tasks/gpt-engineering-backlog.md`; environment in `docs/tasks/gpt-environment.md` |

Only Claude can touch claude.ai artifacts (Card Editor, Visual Tuner, Music Desk, game deploys). Finished lanes: `docs/handoff-history.md`.

## Resume
1. Pull the branch you will work on. Other sessions push too.
2. Read Current task below, then pick from `docs/tasks/master-plan.md` (its queue rules say how). Finish or undo any half-done step named in Current task first.
3. `python3 tools/smoke.py` must pass before you change anything, so you know any later failure is yours.

## Checks (pick by what changed)
- Any game code: `python3 tools/smoke.py` prints SMOKE PASS.
- Refactor (behavior meant to stay the same): also `python3 tools/equiv.py --ref <ref>` prints EQUIVALENT, plus `tools/equiv_scenarios.py --ref <ref>` for saves, bosses, finale, cards, OVR or drawing. Smoke alone once passed broken behavior (253f6d9).
- Per-frame or performance-sensitive code: `python3 tools/bench.py bmr-4000` vs `bench/README.md`; under 5% is noise.

## Handoff
Commit what passes before your context or usage runs out; uncommitted work is lost. Replace Current task (max 8 lines: what is done, what is half-done, the next command, blockers) and move the old text to `docs/handoff-history.md`. Never append a log here.

## Tools (tools/)
Check this before writing a script; extend a tool with a flag rather than copy it. Each tool's docstring has usage.

| Tool | Use |
|---|---|
| smoke.py | Load, start a run, fire every weapon, check drafting rules |
| equiv.py | Seeded deterministic run; compares behavior against another commit |
| equiv_scenarios.py | Seeded scenario comparison (saves, bosses, finale, cards, OVR, draw); owns `BROWSER_ARGS` |
| bench.py | Headless benchmark: `layers` pass, `--off` presentation exclusion, SWP diagnostics (bench/README.md), `--nodes all` |
| bench_pairs.py | Three alternating reference/current pairs; all samples and source fingerprint kept |
| drawprof.py | Per-draw-function cost, sim/draw, population mix, terrain bakes; `--canonical --allocations --readbacks`, `--view WxH@dpr`, `--root`, `--cpu` |
| simprof.py | Fixed-step simulation CPU comparison with strict state equality; separate from RAF/GPU |
| balance_sim.py | Seeded early-curve report: 30 s family, HP/EXP and NVN ledgers |
| echo_income.py | Echoes banked at chosen minutes from a balance_sim report; candidate rates via flags |
| node_field.py | Builds `node-field.html` from `previews/node-previewer.html`; `--check` fails if stale. Run before each deploy |
| screens.py | Screenshots of the start screen and sub-screens, or a preview with `--preview` |
| sync_cards.py | Card Editor sync (`.claude/skills/sync-cards/SKILL.md`) |
| codemap.py | Regenerate CODEMAP.md tables after moving code |
| layers.py / flatten.py / chains.py / live_fn.py / deadcode.py | Wrapper-layer cleanup: find/delete dead layers, flatten chains, inspect live functions, remove unreferenced code |
| cloud-setup.sh | Setup script for the Claude Code cloud environment |
| music/mixlive.py | In-game music vs SFX loudness, idle and while BMR fires; target music about +2 dB over effects |
| music/mixcheck.py | Offline music-manifest loudness and spectrum per game state |

## Environment limits
- Pushing tags and editing GitHub releases is blocked; Tyler does those.
- Deploy = republish the game artifact; only Claude can (`.claude/skills/deploy/SKILL.md`).

## Current task
**2026-11-05 (Claude Code, interim handoff):** v56 deployed (T25a–c node tree and NVN roots, T26 Echo income, Node Field preview). Claude is capped until Monday Nov 9; GPT works alone on `gpt/interim` with widened rights (`docs/tasks/master-plan.md` "Interim mode"; remove this line after Nov 9). First GPT rows: T36 (integrate T12–T14), then T30 node field build. Claude's first job back: T35, review `gpt/interim` into main and answer GPT's provisional decisions.
**2026-11-07 (Claude Code):** instruction files restructured (history → `docs/handoff-history.md`, sync/deploy/brief procedures → `.claude/skills/`). Open for Tyler: (1) CLAUDE.md said runs start with BLK + SLC, design.md §6 [APPROVED] says the first run has DSH, not SLC (T32), so the kit was dropped from CLAUDE.md; (2) "Interdict is boss-only" has no matching line in design.md; confirm and add it there; (3) T28 still to reconcile SWP aiming copy.

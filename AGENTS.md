# Agent handoff: No More Beyond

Any agent (Claude, Codex, a scheduled run) reads this first: how to pick up and hand off work. Rules for the code are in `CLAUDE.md`; where code lives is in `CODEMAP.md`.

## Git safety
On 2026-10-30 a force-push rewrote `main` after a bad merge. GitHub now blocks force-pushes to `main`. Other agents' work lives on shared branches, so:
- Never force-push `main` or another agent's branch, and never rebase, amend or reset commits that someone else may have pulled. Update a branch by merging. If a push is rejected, `git pull origin <branch>` (merge) and push again; if that fails, stop and write the problem in Current task.
- Only exception: your own `claude/*` or `cc/*` branch whose PR has been merged may be reset to `origin/main` and pushed with `--force-with-lease` before reuse.
- Before pushing to `main`, confirm `git merge-base --is-ancestor origin/main HEAD`.

## Who pushes where
- **Claude** (claude.ai or Claude Code) merges to `main` when Tyler asks: review, run the checks, merge with a merge commit. Otherwise Claude works on its own branch and opens a PR.
- **Sonnet workers** push only their own `cc/<topic>` branch; the orchestrator reviews and merges.
- **GPT (Codex)** never pushes to `main`. It works on `gpt/<topic>` branches; Claude reviews and merges.
- If you need a change in another lane's files, write the need in your brief or PR instead of making it.

| Lane | Owner | Files |
|---|---|---|
| Design, art, audio, cards, deploy | Claude | `docs/design.md`, `docs/art-style.md`, `previews/**`, `neon-art.js`, `siege-art.js`, `card-art.js`, `hud-ring.js` art, terrain bakes, `GAME.art`/`palette`/`music`/`sfx`/`version` in `catalog.js`, `system-music.js`, `system-sfx.js`, `audio/**`, `data/music/**`, `tools/music/**`, `data/cards.json`, `editor-copy.js`, `card-copy.js`, `tools/sync_cards.py` |
| Orchestrator: queue, review/merge, checks, syncs, deploys | Claude Code (cloud, env "NMB validation", Opus) | Everything not in the design lane; see `docs/tasks/claude-code-instructions.md` |
| Worker: one delegated code task | Sonnet subagent `.claude/agents/nmb-worker.md`, started by the orchestrator | Only what its brief allows, on its own `cc/<topic>` branch |
| Engineering backlog (paused from Nov 9) | GPT (Codex) | When active: per `docs/tasks/gpt-engineering-backlog.md`; environment in `docs/tasks/gpt-environment.md` |

### Delegation (Tyler, Nov 7)
The orchestrator may start `nmb-worker` subagents without asking, for `WORKER` rows in the master plan.
- Delegate a task only if it takes over ~30 min and has allowed files and measurable done criteria. Do smaller tasks yourself (a worker spends ~10–15k tokens reading rules before it starts).
- Keep for the orchestrator: merges and conflict choices, design/[OPEN] work, artifacts (Card Editor, Tuner, Music Studio, deploys), `GAME.version`, card data, perf/bench runs.
- Give the brief in the subagent prompt (write-brief format); a file under `docs/tasks/` only for multi-session tasks. Start each worker with `isolation: "worktree"`.
- One worker at a time by default. Two may run only when their allowed files do not overlap (`catalog.js` and `index.html` count as overlap). The workspace has 2 cores: browser checks run one at a time, and bench runs only when no worker is active.
- Review every worker branch with `.claude/skills/review-merge/SKILL.md` before merging; the worker does not grade its own work. Log per delegated task in the master plan: first-attempt check pass, review findings by severity.

Only Claude can touch claude.ai artifacts (Omniversal Tuner incl. the Card Editor, Music Studio, game deploys). Finished lanes: `docs/handoff-history.md`.

## Resume
1. Pull the branch you will work on. Other sessions push too.
2. Read Current task below, then pick from `docs/tasks/master-plan.md` (its queue rules say how). Finish or undo any half-done step named in Current task first.
3. `python3 tools/smoke.py` must pass before you change anything, so you know any later failure is yours. Cloud sessions without the NMB validation setup: `pip install playwright==1.63.0` and `export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers` (Chromium is preinstalled there).

## Checks (pick by what changed)
`python3 tools/check.py [--refactor] [--perf]` applies these rules to your diff and runs them one at a time (`--dry-run` shows the plan). GitHub Actions (`.github/workflows/check.yml`) runs it with `--no-perf` on every PR and on pushes to `gpt/interim`; equiv and bench stay local.
- Any game code: `python3 tools/smoke.py` prints SMOKE PASS.
- Refactor (behavior meant to stay the same): also `python3 tools/equiv.py --ref <ref>` prints EQUIVALENT, plus `tools/equiv_scenarios.py --ref <ref>` for saves, bosses, finale, cards, OVR or drawing. Smoke alone once passed broken behavior (253f6d9).
- Per-frame or performance-sensitive code: `python3 tools/bench.py bmr-4000` vs `bench/README.md`; under 5% is noise.

## Handoff
Evidence: commit a summary (tables, digests, commands) under `docs/audit/`; attach raw JSON/logs over 500 KB to the PR instead. `docs/audit/` is already 26 MB and every session clones it; `check.py` enforces the limit.
Commit what passes before your context or usage runs out; uncommitted work is lost. Replace Current task (max 8 lines: what is done, what is half-done, the next command, blockers) and move the old text to `docs/handoff-history.md`. Never append a log here.

## Tools (tools/)
Check this before writing a script; extend a tool with a flag rather than copy it. Each tool's docstring has usage. `python3 tools/check.py --lint` fails if a tool is missing here.

| Tool | Use |
|---|---|
| check.py | Runs the checks a diff needs (lint, smoke, `--refactor` equiv/scenarios, perf pairs); `--dry-run` shows the plan |
| smoke.py | Load, start a run, fire every weapon, check drafting rules and the CLAUDE.md invariants (start kit, red warnings, NAM, Interdict, all-caps HUD) |
| equiv.py | Seeded deterministic run; compares behavior against another commit |
| equiv_scenarios.py | Seeded scenario comparison (saves, bosses, finale, cards, OVR, draw); owns `BROWSER_ARGS` |
| bench.py | Headless benchmark: `layers` pass, `--off` presentation exclusion, SWP diagnostics (bench/README.md), `--nodes all` |
| bench_pairs.py | Three alternating reference/current pairs; all samples and source fingerprint kept; means use valid matched pairs only; `--report-only` recomputes without browsers |
| drawprof.py | Per-draw-function cost, sim/draw, population mix, terrain bakes; `--canonical --allocations --readbacks`, `--view WxH@dpr`, `--root`, `--cpu` |
| simprof.py | Fixed-step simulation CPU comparison with strict state equality; `--loose` for intended behavior changes, `--time fn,...` per-function ms/tick; separate from RAF/GPU |
| balance_sim.py | Seeded early-curve report: 30 s family, HP/EXP and NVN ledgers |
| echo_income.py | Echoes banked at chosen minutes from a balance_sim report; candidate rates via flags |
| node_field.py | Builds `node-field.html` from `previews/node-previewer.html`; `--check` fails if stale. Run before each deploy |
| sky_check.py | Node Previewer backdrop: red-hue band vs `GAME.palette.danger`, arena luminance/contrast, bake and per-frame ms, seed digest, screenshots (3 sizes + busy) |
| screens.py | Screenshots of the start screen and sub-screens, or a preview with `--preview` |
| build_tuner.py | Build the Omniversal Tuner page + publish folder (`.venv/omni`, live game copy); `--check` stale, `--test` drives it headless |
| game_docs.py | Map each GAME value to its catalog.js comment and the Tuner's hand-written description (`previews/tuner/game-docs/`); `--missing` lists undocumented values |
| sync_tuner.py | Write approved Tuner values (GAME, SFX_DEF, CSS, menu text) into the source; node read-back; `--dry-run`, `--writeback` |
| sync_cards.py | Card Editor sync (`.claude/skills/sync-cards/SKILL.md`); `--writeback` builds the ArtifactData version batch |
| audit_cards.py / card_rows.py | Audit editor records against real `takeOffer` transitions / measure active Card Editor rows |
| decisions.py | Which decision-ledger bullets (Q1–119 etc.) are written into design.md; `--approved --missing` |
| codemap.py | Regenerate `docs/load-order.md` (load order, wrapper chains) after adding/reordering files; `--check` |
| layers.py / flatten.py / chains.py / live_fn.py / deadcode.py | Wrapper-layer cleanup: find/delete dead layers, flatten chains, inspect live functions, remove unreferenced code |
| staticchain.py / extract.py / alias.py / htmlscripts.py | Consolidation: wrapper chain → named functions, move a live definition to its owner, collapse aliases, locate inline scripts |
| jsedit.py / merge_helpers.py | Helper modules for editing minified legacy files and hand-merging chains (imported, not run) |
| cloud-setup.sh | Setup script for the Claude Code cloud environment |
| music/mixlive.py | In-game music vs SFX loudness, idle and while BMR fires; target music about +2 dB over effects |
| music/mixcheck.py | Offline music-manifest loudness and spectrum per game state |
| music/claude_tracks.py / claude_runs.py / claude_song.py / claude_fusion.py / claude_synth.py / claude_sfx.py | Claude's offline music and SFX synthesis (tracks, run tracks + start theme, shared layers, Nov 8 drum-and-bass x synthwave batch, toolkit, SFX samples) |
| music/compress_assets.py / audit_assets.py / preflight.py | FLAC → Opus + manifests; verify the runtime pack; one-command music handoff check |
| music/build_desk.py / serve.py / originality.py | Build the Music Studio previewer (formerly Music Desk); local server with ES-module MIME types; melody originality check |

## Environment limits
- Pushing tags and editing GitHub releases is blocked; Tyler does those.
- Deploy = republish the game artifact; only Claude can (`.claude/skills/deploy/SKILL.md`).

## Current task
**2026-11-08 (Claude Code, `claude/zealous-bohr-2vlaj3`):** Visual Tuner replaced by the **NMB Omniversal Tuner** https://claude.ai/artifact/5cRQcoBWpbrGfjos73ZVCn (new URL; the old db was empty; Desk SFX notes copied into `notes`): Visuals + Sound effects + Game values (every GAME branch) + Menus & screens (live game copy, inspector, theme vars, menu text); snapshots with A/B and a diff table; per-item notes. Music stays on the Music Desk (Tyler). Build `tools/build_tuner.py` (`--test`), export `tools/sync_tuner.py`, skill `sync-tuner` (replaces sync-visuals).
Tuner v2 (published): Card Editor merged in (Cards section; db copied 61 cards + 103 versions; old Card Editor URL retired, do not edit there), play bar, collapsible groups and headings, Game values in categories, alphabetical, 1428/1429 described (`previews/tuner/game-docs/`, 77 marked unclear), game copy on v63. Tuner source now includes the weapon pick modules from `claude/proposal-book` (live Tuner was built from it; only `previews/tuner/*` + `docs/proposals/tuner-modules.md` taken). When proposal-book merges: keep this branch's `previews/tuner/*`, drop its `build.sh` and `visual-tuner.html`.
**2026-11-08 (claude.ai):** v62 = main menu redesign (Tactical Neon, approved on the Design canvas "NMB Menus — Tactical Neon Redesign", board Main menu; spec design.md §13 "Main menu redesign"). New loop `assets/menu-fractal.mp4` (renderer `tools/fractal/jdz.c`), golden-ratio sigil (the Node Previewer arena uses the same spec), Innate diamond as the period, names NEW MEMORY / SCHEMAS / OLD MEMORIES / CONFIGURATIONS, `meta.lifetimeKills`, keys ENTER/S/H/O. Deployed to the game artifact.
**2026-11-08 (claude.ai):** v63 = The Long Fall is the start-screen theme (also on the run-end screen); No More Beyond retired from the deploy. Deployed to the game artifact (version 1794173362-7292, 302 files). The artifact publisher refuses `.opus` names, so the published manifest points at `.ogg` copies (deploy skill step 3).
Waiting on Tyler: playtest of the v62 menu; review of the other 9 boards on the canvas (Schemas field, History, Settings, Loading, Draft, Pause, Results, Armory); those screens keep their old names until then.
Still open from before: v59 playtest (T33/T38), D43 node feedback (blocks T30), T07 merge, WORKER rows T40–T45.
Music (claude.ai, Nov 8, round 3): drafts on the Music Desk, none in a rotation; one version each (Roche Limit r3, Penumbra r3, Quasar r3, Core Collapse r3, Kaleidoscope r4, Tidal Lock r3, Null Grid r3, Magnetar/Parallax/Barycenter r2, Syzygy/Ergosphere r1) The Long Fall is the start-screen theme (published Nov 8; also on the run-end screen). Music Studio (renamed Desk) redone in Tactical Neon, SFX tab removed (SFX stay in audio/sfx/ for the Omniversal Tuner). Composition guides: docs/music/claude-tracks.md (Why Syzygy works, Why Perihelion works, What Tyler muted). Waiting on his Studio notes.
**2026-11-08 (Claude Code, branch `claude/epic-euler-ikjral`): Westerlund 1 backdrop for the Node Previewer, built; waiting on Tyler's visual review and playtest. Do not deploy before that.**
Done: worker `cc/wd1-sky` (964e466) merged in; Claude review fixed the black core under the arena (`SKY.coreCap` 0 → .010) and removed a `navigator.webdriver` branch (tools pass `?tier=high`). `node-field.html` rebuilt.
Checks: `tools/sky_check.py` SKY CHECK PASS (red px 0 at 1280/1920/2560, backdrop p99 under arena .033 ≤ .040, SEED SAME, drawSky ms ≤ old sky at every size); `check.py --no-perf` smoke ok, lint ok.
Node Previewer artifact v18 (1794146813-e180) carries the sky; previews/node-previewer.html = that page (it includes the claude.ai lane's 13:55 combat changes from `claude/sleepy-carson-ghgno4`; merge that branch with care). Review artifact deleted. Next: Tyler's review of the screenshots and Shift+B on the 144 Hz machine; then deploy per `.claude/skills/deploy/SKILL.md` (node-field.html changes; no game code). Open: arena chrome lines push the floor p99 to .05 (info only).
Previous Current task (v59–v61, T07 next, D43 wait) is in `docs/handoff-history.md`.
**2026-11-08 (Claude Code, branch `claude/proposal-book`, not merged, not deployed):** Proposal book v3 published: https://claude.ai/artifact/4bsJvhTc4F12sGBtD4ss6K (`previews/proposal-book/`; REPEAT tier toggles, folded specs, SLC silhouette formulas, Postcognition single shadow). Visual Tuner v11 published (https://claude.ai/artifact/W4qK4BGnFxVDbQLPajvQaj): module registry `previews/tuner/c2-modules.js` + 8 weapon-pick modules `w-*.js` in group "Weapon effects · picks" (spec `docs/proposals/tuner-modules.md`); old fx items labelled "current game". HUD level notice `LVL XXX` only (hud-ring.js, smoke PASS).
Next: Tyler tunes/approves picks in the tuner; then sync-visuals ports approvedParams into weapon drawers (FPS profile first). Waiting on Tyler: SLC formula, OVR perimeter, final-weapon pick, O-55/O-57, terrain names, boss review.
Earlier queue (v59 playtest T33/T38, D43, T07, WORKER rows T40–T45): `docs/handoff-history.md`.

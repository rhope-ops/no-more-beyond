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
| bench_pairs.py | Three serial alternating canonical reference/current pairs; all samples and source fingerprint retained |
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
**Update 2026-11-05 (Claude Code, interim handoff):** T26 Echo income and T25c NVN roots merged to main and deployed as v55; Node Previewer revised and republished. Claude is capped until Monday: GPT works on `gpt/interim` (from main) per the regenerated `docs/tasks/master-plan.md` (old queue archived as `master-plan-archive-2026-11-05.md`). First GPT rows: integrate T12–T14 (conflicts with T25b in nevenite.js/bench.js/tools/bench.py), then T30 node field build.

**Update 2026-11-04 (Claude Code, T25b REVIEW):** PR #50 (stacked on #49 T25a): node effects for 71/72 weapon branch nodes, 6 capstones, Reserve, Second Wind; NVN roots wait for D24 (O-41), interpretations D25. Smoke PASS, equiv_scenarios vs T25a STABLE (only the new `secondWindUsed` field), bench within noise; audit `docs/audit/t25b.md`. Merge order: #49 then #50. Next: Tyler answers D21–D25; T26 Echo economy (CLAUDE-ONLY).

**Update 2026-11-04 (Claude Code, T25a REVIEW):** Node tree build part 1 on `claude/confident-euler-ojxsy4`: 107-node tree data, tabbed pyramid Skills screen, v33→34 full refund, OVR card gated by the Overdrive root. Pending effects (roots, capstones, Reserve, Second Wind, 16 branch nodes) = T25b. Smoke PASS; equiv_scenarios STABLE, diffs vs main explained in `docs/audit/t25a.md`. Ship T25a+T25b+T26 together.

**Update 2026-11-04 (Claude Code, T24 DONE):** Tyler decided D13–D20; tree recorded in design.md §9 "T24 tree overhaul" + Appendix A, preview `previews/node-tree-t24.html`. Next: T25 (build) and T26 (Echo economy), CLAUDE-ONLY.

**Update 2026-11-04 (Claude Code, merge 3):** Merged #44 (T16 SWP missile port, `50c4e57`): smoke PASS, SWP contracts 27/27. Falling SWP missiles are now exempt from the OVR bubble (D12). Next per `docs/tasks/master-plan.md`: GPT T12, DESIGN T18 (also T21, T28), CLAUDE-ONLY T24, TYLER T01/T06; no CC task ready (T20 waits on T12–T14).

**Update 2026-11-04 (Claude Code, merges 2):** Merged #36 (T08e evidence) and #37 (T27 SWP missile artillery, with review fixes: neutral overlays, smoke SWP retry). Open for Tyler: D11 in `docs/tasks/master-plan.md` (confirm GPT-recorded T27/O-41–44 approvals); then T28 updates design.md and the stale CLAUDE.md SWP hard constraint.

**Update 2026-11-04 (Claude Code, merges):** Merged #35 (T17), #27 → #20 (T03a/T03, design decisions Q1–119 now on main), #26 (T04), #30 (T05), #33 (T09); smoke PASS, equiv EQUIVALENT `345df92156a212f6` on each code PR. Response contracts updated for D5 door timing (58/58 PASS). Open: #32 (T07 draft), #36 (T08 evidence), #37 (T27). Next per `docs/tasks/master-plan.md`.

**T03a (GPT):** REVIEW [PR #27](https://github.com/Duxalian/no-more-beyond/pull/27), targeting PR #20's branch; merge this correction there before T03 review. PR #20 removal reconciliation on `gpt/T03a-removal-map`; current main `d56daa6` merged normally and revalidated (smoke/static PASS), all 41 review rows mapped in `docs/audit/pr20-removal-map.md`. Restores unsuperseded Nov 2 rules; Q1–119 remain in `docs/tasks/design-decisions-nov3.md`. No runtime changes.
**T05 (GPT):** REVIEW [PR #30](https://github.com/Duxalian/no-more-beyond/pull/30), `gpt/T05-layer-ab`, from main `9951349`, updated through `412285d`; T04 PR #26 merged as a dependency (merge #26 first). Six bench-only CSS flags + baseline layers pass, Shift+B chooser, CLI --off. Seven VALID browser rows; final smoke and basic/draw equivalence PASS vs `412285d`. Serial BMR sim 7.76→7.89 ms, draw 7.18→7.90 ms; no device speed claim. No design values chosen; candidates/limits and raw evidence in `docs/audit/T05-layer-flags.md`. Next ready GPT T07; queue in `docs/tasks/master-plan.md`.

**T04 (GPT):** REVIEW [PR #26](https://github.com/Duxalian/no-more-beyond/pull/26). Benchmark validity implemented on `gpt/T04-bench-validity` from `eca6a6f`; evidence and commands in `docs/audit/T04-bench-validity.md`. Benchmark spikes now use browser rAF intervals (normal Shift+P keeps accepted game frames); invalid attempts retry once and remain in results evidence. No gameplay/design/art changes or version bump. Queue status and next task: `docs/tasks/master-plan.md`.
**T09 (GPT):** REVIEW [PR #33](https://github.com/Duxalian/no-more-beyond/pull/33), `gpt/t09-pickup-fly-in`, from main `d56daa6`. Pickup flight uses elapsed time through Chrono/OVR; shared acceleration and speed floor, surplus NVN at its drop site. Baseline/final smoke and 58 response contracts PASS; 23 pickup contracts repeat-stable. Evidence: `docs/audit/T09-pickup-flight.md`. Queue reconciles existing T03a #27, T04 #26, T05 #30, T07 #32 review PRs; T07 native GPU gate remains open. No design/economy/card/art/version changes.
**T08e (GPT, evidence only):** REVIEW [PR #36](https://github.com/Duxalian/no-more-beyond/pull/36), `gpt/t08-evidence`. Tyler authorized measurements/candidates without design.md edits or balance selection. Frozen runtime d56daa6; main16d74be merged normally (T15/T27 preserved). Fifteen preliminary runs retained with factory-stage family/HP fields withdrawn; four corrected 3-minute runs +90 s repeat reconcile per-family live/death counts, fuel and source fingerprints.46 grouped gaps/17 conflicts in `docs/audit/T08-evidence.md` / `T08-vagueness.md`; final curves `T08-curves.md`. Legacy diagnostic compatible; serial smoke PASS,16d74be EQUIVALENT044828a6cb938da1. T03a still REVIEW #27; next GPT T27, CC implementation none (T17 WAIT-TYLER #35), TYLER T01; T08 DESIGN still waits T03. No game code authored.
**T27 (GPT):** REVIEW https://github.com/Duxalian/no-more-beyond/pull/37 on `gpt/t27-swp-missiles`, based on main16d74be. Conventional free missile artillery implemented; enhanced activation pending T24, incompatible orbital offers held, saved IDs preserved. O-41–45 approvals and Q72 matching hemisphere in `docs/tasks/t27-swp-missiles.md`. Checks: smoke PASS; 27 SWP contracts stable twice (`d0c09d1d62d5a834`); 58 response PASS; unaffected weapons/save-node oracle matches16d74be exactly (`f944cf7152496fe7`, twice each). Three BMR pairs: sim+5.36% unresolved, draw+2.59%; all samples retained. Forced SWP stress:44 salvos/624 peak, drawer1.075 ms/frame, no errors/bakes; diagnostic only. OVR cooldown keeps existing real-time recovery while flight follows simulation. No deploy/version bump. Next GPT/Design blocked on T08/T03; CC T16 needs T27 DONE; review #27 into #20 first to unblock T03.

**Update 2026-11-04 (Claude Code, plan):** Tyler's Nov 4 request set is queued in `docs/tasks/master-plan.md` (T01–T23, lanes GPT / CC / DESIGN / TYLER). **Every agent: pick your next task there** using its queue rules, and end each task with the next paste-ready prompts. v54 device bench analysis: `docs/audit/bench-v54-device.md` (CPU is not the limit; ~9.9 ms/frame unmeasured compositor/GPU work, 72/144 Hz bimodal; two rows invalid; spike counter inconsistent). Branch cleanup list: `docs/audit/branch-cleanup-2026-11-04.md` (Tyler runs the delete).

**Update 2026-11-04 (Claude Code, v54):** Merged #18 (artillery hex cells on WebGL2 canvas `#artillery`; ring cap removed per Tyler; cell budget 640->4096; canvas warmed at run start), #17 (GPT Block 7, reviewed: smoke PASS, equiv EQUIVALENT 044828a6 vs main, response/hardening PASS; GPT's canonical mixed sim +8.6% unresolved), #14, #15. Cache-busters bumped for bench/performance/system-response. v54 deployed to the game artifact. **Tyler next:** Shift+B and Shift+P during a barrage. Open: early Torrent spawn-rate tuning for a safe first barrage (design.md O-34 superseded); one-off 2-8 ms CPU per full-size volley if spikes remain. Block 7 notes below are history.

Block 7 follow-up implemented/checked; `gpt/7-frame-spikes`; main `6dd608c` merged normally; review candidate, no deploy/version bump.
Done: bounded preceding-frame spikes; six minus-one arsenal scenes + optional GPU queries; cache/shared SFX options/deferred linked movement; restricted files untouched.
Checks: smoke PASS; `b02e42c` EQUIVALENT `1db105cf94086246`; 58 response contracts, strict graph/cache oracle, spike/GPU tests PASS; twelve final canonical observations/jobs 1 valid.
Numbers: isolated identical-state mixed CPU -21.2%; canonical mixed sim +8.6% (unresolved), draw -26.6%; BMR sim -16.9%, draw +7.6%. No full-frame/device speedup claimed.
Evidence/review: `docs/audit/frame-spikes.md`, `frame-spikes-performance.md`, `frame-spikes-final-bench.json`; every unfavorable/prototype sample retained. Review PR publication next; Block 1 is active on dependent gpt/1-controls.
Main zoom/settling/COPY preserved; post-merge smoke and single BMR harness check PASS. Old matrix predates upstream zoom change. Renderer/HUD/readback needs in audit. Reusable tools promoted/registered; no terrain.js/neon-art.js/live-interface.js or GAME.art/terrain/sfx edits.

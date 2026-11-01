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
<!-- Overwrite this section at every handoff. -->

**Active GPT design review, November 1, 2026. Branch `gpt/design-review-nov1` (based on PR #8).**
Documentation only; no gameplay, Card Editor, publication or version changes. Tyler now prefers future repo tweaks online/cloud: use GitHub tools or a cloud execution environment, not local edits/tests. This online checkpoint leaves the local checkout behind the remote branch; fetch/merge safely only if subsequently authorized. Do not force-push. Progress/backlog: `docs/tasks/design-review-2026-11-01.md`. §1 survival/Wall and §2 mission records approved. Latest: ~20-second opening, sensor guidance/triangulation, Shard-only first wave, sensor submergence; rename Spires to Needles and narrow base. New-player DSH replaces SLC until first permanent NVN node; each weapon retains a base form and gets its NVN effects from its tree’s first node, important versus elites. OVR acquired by in-run card, hidden beforehand. First-run NVN hidden until final wave kill drops fuel; approved paused alert/reveal precedes collection. Overall drop rate must decrease; no values chosen. Latest: activation nodes cost Echoes; first mission affords SLC at minimum. DSH tap/movement-direction/facing fallback, no Chrono/cost/damage, brief invulnerability, replaced by SLC. First discovery starts at zero fuel, only final swarm kill drops NVN; camera cues pickup while simulation/clock/spawns paused through bar reveal. Ring appears with first hostile. Only space scene skippable, Space release rearms mobility; ground introductory sequence retries if death precedes discovery, subsequent discovered runs omit sensor/authored wave and emerge needle after impact. O-41/O-42 retain exact reward guarantee, collision and discovery checkpoint/camera/spawn timing. Latest: DSH traverses ordinary enemies, respects terrain/boundary, ignores Interdict; vulnerable at dash end. SLC explosion/displacement must make dash arrival safe. Stationary/single aim, BMR suspended; left-confirm/right-cancel direction approved, exact mappings O-43. Visible world motion while aiming required; proposed 99% slowdown and pressure scaling not numerically approved. CLR full charge cancellable. DRN NVN on/off is exploratory O-44. First NVN collection completes discovery/enables normal spawns; that deployment qualifies for SLC-affording Echo minimum at results. Latest approved §3: 99% slowdown (1% speed) provisional baseline; reduced slowdown is a difficulty option only, no aggression scaling. SLC uses Space hold/release, RMB cancel; DSH immediate/uncancellable. NAM Q aim/LMB confirm/RMB cancel; SWP idle RMB triggers, any active aim RMB only cancels. CLR stays double-click; exact confirmation/controller details O-43. BMR resumes only if LMB held, no mandatory repress. Latest §4/§6: node-only starting reserves/passive recovery (full-start endpoint provisional), regular judicious casting, NAM base weak recoup→node-improved most-cost recovery, ideal Conclave full/small surplus. DRN approved ranged-threat sniper plus toggled NVN-draining linked barrier; empty-fuel latch. SWP approved backpack missiles: highest-health passive, centre/radius area cast, random small full-overlap impacts, density-based 8-multiple polygon. Separate DRN/SWP Automation explicitly deprecated; historical descriptions retained, runtime/cards untouched pending migration. O-44/O-45 hold geometry/fuel/path/specialization questions. Latest: SWP payload count and cost fixed while resizing, upgrades change count; maximum footprint always octagon, shrinking adds sides. No density fill/pips or landing-site preview; random area impacts, footprint only. Side progression (earlier multiples8 versus alternatives) remains undecided. Optional passive barrage interception randomly reduces incoming impact sites, absent at initial unlock. DRN/SWP passives free. DRN full linked perimeter interpreted from yes answer, destroys incoming projectiles and harms/slows crossing enemies; potency upgrades. Latest: side stages 8/12/16/24/32/48… approved for visual prototype, thresholds provisional. SWP random impact centres inside polygon, edge splash allowed; minimal interior missile icon/formation and/or descending silhouette lines to explore, no exact impact preview/density fill. Intercepted sites stay cancelled, hexes become blue/green safe; upward player interceptors, offscreen interception with no explosion/animation, surviving sites unchanged. DRN slight rotation/adjustment permitted, no per-interception NVN cost. Latest §5: PWR/GEN/AUX rename everywhere player-facing, framework retained. Base forms keep counters/path gains; NVN generally adds damage/counter edge. SWP PWR blast/damage, GEN missiles, AUX readiness/passive cadence, ordinary range/min-max size fixed; DRN PWR potency, GEN network, AUX efficiency/sniper cadence. No time gates: orphaned Legendaries unavailable until Tyler/Claude assign paths, assigned rank10 makes eligible. Two Mythics per weapon each require two same-weapon Legendaries; Omniversal requires Mythics from 2+ weapons. O-09/O-10 superseded, O-46 tracks pairs/ranks/coexistence/recipes. Latest: each weapon's two Mythics require specific pairs, mutually exclusive per weapon/run, transformative power, retain Legendaries/investment. Maxing prerequisites likely but not blanket hard gate; card-specific ranks editor-authored. Mythic/Omniversal must be drafted. Omniversal distinct tier/type with specific chosen Mythics from 2+ weapons. Repeatable Common–Legendary spectrum, path floors from editor; third path upgrade minimum Uncommon, higher rolls possible. Offset/display mapping O-47 unresolved. Latest: roll only at/above editor min with relative weights; extra offset above min never beyond Legendary/Supercluster. Editor minimum authoritative, no generic rank-floor formula. Universal stat families repeatable; each weapon path at10 returns as one-stat repeatables across Common–Legendary, rank remains10. Transformative cards fixed authored ranks/power. Planetary–Cosmic display names retained; Common/Legendary/Mythic internal shorthand. Latest BMR: conventional useful base; NVN adds damage/small armor pierce, firing never consumes fuel. Range/pierce/spread/count/speed upgrades; tight fan extra rounds share/overlap space, widening is editor milestone. Shared path semantics corrected globally: PWR direct damage, GEN time-between-activations reduction, AUX special enhancements; previous per-weapon roles superseded. User questions cards in design doc; retain references pending boundary decision, explain duplication vs system rules next, then SLC. Armor discrepancy: user says intended enemy armor not built; unmerged responseArmorDamage already provisional percentage reduction/counter bypass. Report rather than silently add another layer. Card-doc ownership boundary now approved/applied: remove named draft-card definitions/universal catalog/weapon milestone tables; keep base behaviors/shared contracts/system limits and generic deprecated Automation reference. Permanent-node appendix waits §9 review; historical audits/card data untouched. GEN now generative functionality (output/projectile count and/or activation frequency), superseding GEN-speed-only definition. Latest SLC: base1, additional in-run charge and possible node charge; sequential recharge (O-28 resolved). No DSH after SLC unlock. Can translate across rocks/needles to valid endpoint; shimmer/blocking prevents immovable/immune endpoint overlap. Interdict truncates at first boundary intersection and still costs charge/NVN. Reported explosion-hit cooldown/NVN-refund Mythic requires editor/code verification: source confirms recharge adjustment/manual payment but owner has no verified NVN refund. No card values invented. Next: SWP remaining base/NVN/aim boundaries, then NAM; offset amounts and post-cap stat gains remain O-47/editor work; recipes remain Tyler/Claude editor work; O-43 CLR/controller details remain open. Exact initial fictional year remains open. Ask larger related question batches and wait. PRs #7/#8/#9 were open/unmerged; #9 report read from its remote branch. Claude cinematic prototype exists but is not integrated with playable runs/persistent records. Engineering packages remain complete in their existing scope; this new design requires future implementation. Historical handoff follows.

**GPT rebuild-readiness handoff, October 31, 2026. Branch `gpt/combat-systems`, PR #8 targeting `gpt/art-followups`.**

- Both requested engineering blocks completed through passing changes and explicit evidence-based deferrals. Main documentation `5d6156f` merged without rewriting history. No main push. Structural baseline `a47036f`; renderer/performance reference `433a81d` (after the confirmed walking-route fix).
- Checkpoints: `997f2a1` saves; `c6cc5ee` UI/world/legacy ownership; `433a81d` artillery walking-route defect. Final checkpoint adds shared artillery drawing geometry, reproducible current-art/earned-run harnesses and exact readiness evidence. See `docs/audit/rebuild-readiness-2026-10-31.md` and `docs/audit/rebuild/`.
- Saves retain six snapshots, refund/migration order and intermediate writes; twelve exact trace fixtures and repeated investment/refund checks match the original baseline. UI/world chains consolidated; save writing, offer rendering, Spire updates and critical/manual-aim formulas moved to owners. Two unreferenced renderers removed. Remaining clock/cache/fallback/skill/card bindings are explicitly retained with reasons, not counted as implemented cleanup.
- Fixed confirmed blocked walking escape: middle-route rocks were missed outside the starting grid bucket. Reproduced fail-before/pass-after. Shared artillery fill/rim geometry removes one Path2D and duplicate full-size hex construction per active artillery draw. Six warning/impact pixel phases match the reference exactly. No gameplay/card values changed.
- Final validation: SMOKE PASS; 55 focused checks PASS; basic digest `57434db69b158a82` EQUIVALENT to `433a81d`; seven broad scenarios repeat-stable in both trees and equivalent to `a47036f`; twelve save traces and six exact artillery pixel comparisons pass. Executable conformance 76 PASS / four explicitly MANUAL Force-policy reviews / zero FAIL, no page errors. Broader source-rule manual claims remain manual (59 PASS / 201 MANUAL built/hard claims).
- Profiled reproducible 600-enemy mixed combat and separate 4,000-enemy diagnostic with current art, drawing and allocation sampling. All repeat outcomes/casts/damage match. No causal CPU speedup or device FPS claim: samples are noisy, including unchanged-reference outliers. Contemporary alternating bmr-4000: reference sim 4.03/4.81 ms, draw .65/.80; current sim 3.92/3.93, draw .65/.67. Earlier slow samples retained. Pooling, nested-query scratch, dirty-grid/collision rewrites and adaptive-resolution tuning have concrete cost/contract/manual-data deferrals in the audit. Rejected coordinate caching is absent from final code.
- Normal-start, earned-only scripted run died at 84.9 simulated seconds, level 3, 164 kills, peak 544 enemies; no boss. Exact NVN ledger error zero, no page errors. No invulnerability/resource refill/granted cards; landing animation skipped. This is not human balance acceptance. Early fractal playback precedes DOMContentLoaded under delayed gameplay loading; pause/resume/reduced-motion/menu-hide pass.
- Playtest verified HTTP 200: http://127.0.0.1:61778/index.html. Existing background server remains. All browser launches headless and muted. On this Windows environment use bundled Python with PYTHONUTF8=1, PYTHONPATH=.venv/testdeps, PLAYWRIGHT_BROWSERS_PATH=.venv/browsers and `.venv/run_tool.py` for tools needing .mjs MIME registration; browser/process tests require elevated execution access here.
- Next: Claude review/merge, exact Card Editor migration (`docs/tasks/combat-card-migration.md`), balance decisions and human/foreground-device acceptance, then Claude-only publication. Four Force policies and NAM/Tidal Lock/Delta P specializations remain decisions, not restored retired limits. No GPT release publication, Card Editor source/generated-copy edits, invented per-rank values, enemy cap or version bump. Rejected sprite-capacity conclusions remain withdrawn. No required GPT implementation step is left half-done; deferred proposals are enumerated in the audit.

### Previous consolidation checkpoint (historical)

**GPT consolidation round 2, October 31, 2026. Branch `gpt/combat-systems`, PR #8.**

- User assigned another consolidation round; Claude handles card migration later. Before work, estimated structural cleanup about 75% complete (70–80%), with 6–10 focused engineering/test hours across 3–5 rounds remaining, excluding migration/balance/features. This is a weighted backlog estimate, not line coverage. Initial helper count 45 was an incorrect broad-search count and was explicitly corrected: 26 precise legacy-named helper declarations before this round, 20 after, scoped to weapon/system owners.
- Moved `levelCost` from installer assignment to a declared function in `drafting.js`. Folded finale entry, powerup collection, weapon sound and run recording into their owning functions, removing six helper declarations. Preserved entry guards, loot/cleanup order, audio cache-before-gate order, both save writes and idempotency. No gameplay/card values changed.
- Validation: baseline/final SMOKE PASS; 48 focused checks PASS; all seven broad scenarios repeat-stable in both trees and equivalent to `a8393b7`; basic digest `57434db69b158a82` EQUIVALENT. Conformance 76 PASS / four MANUAL Force reviews / zero FAIL. CODEMAP/cache keys updated. Browser output forcibly muted.
- Evidence: `docs/audit/consolidation-round2-2026-10-31.md` and JSON. Prior cleanup/fractal evidence remains in `docs/audit/cleanup-readiness-2026-10-31.md`.
- Next: save-loading compatibility chain, remaining UI/world static chains and startup-assigned functions; preserve save snapshot/refund order. Then allocation/pooling work on representative combat. Do not retire live card-copy paths without verified replacements. Card migration remains Claude's task; no publishing by GPT.
- Rejected sprite-capacity findings remain withdrawn. No enemy cap should be inferred from them. No release version bump.

### Previous benchmark handoff (historical; conclusions withdrawn)


**GPT maximum-upgrade sprite capacity bench, October 31, 2026. Branch `gpt/combat-systems`, PR #8.**

- User requested max enemy sprites with all weapon upgrades firing at maximum cadence plus automatic triggers, then doubled emission counts. Added an isolated benchmark under `bench/capacity.html` and `bench/capacity/`; no production gameplay/art/card changes.
- Hardware: native Edge/D3D11, RTX 3080, 2560x1263 CSS at DPR 1.5 (near 3840x1895 rendered), quality 100%, zoom .55. Browser launches MUST use `--mute-audio`; game sound and music/effects volumes are also zero. Tyler explicitly objected to audible new Edge windows. Reuse a single muted window for each suite.
- All 18 paths rank 10 at Cosmic (Omniversal is zero-power display-only), eight legendary types maxed, six weapon mythics, both automations, 96 permanent nodes. All six manual triggers overlap intentionally; doubled emitted counts/budgets exercise ~3200 projectiles and 32 NAM cores. Raw density culling disabled; record actual submitted sprites separately from live population.
- Corrected doubled-workload sweep: 100 enemies 62 FPS, 250 ~60, 500 43, 1000 30, 2000 16. Hard-floor confirmation: 100 = 64.6 FPS; 250 = 58.7; 32000 retained/submitted enemies = .775 FPS. Boundary p95 20.9/27.8 ms; no locked-60 guarantee. Main cost is simulation; do not infer GPU-only capacity from drawing CPU time or adopt a production cap silently. Roughly 100 is a provisional planning budget for this deliberately extreme scene/device, pending optimization.
- Important fixture lessons: 1e100 HP suppresses health-change-dependent on-hit effects through floating-point precision. Replenished 1e12 HP preserves those effects but the first 32000 setup still lost an enemy and aborted. A positive health floor makes the confirmation actually invulnerable. 100/250 had zero floor events; 32000 had 53616 floor events and only nine samples, so its precise throughput is diagnostic, with accessor overhead and possible suppressed later same-tick hits.
- Evidence and all limitations: `docs/audit/sprite-capacity-2026-10-31.md`; raw primary sweep and completed confirmation in `bench/results/capacity-rtx3080-*.json`. Primary file retains its aborted last-stage error honestly. Confirmation workload validation passes. Normal-game smoke passed before/after benchmark work.
- Next: profile weapon collision/siphon/repeat work under this reproducible load, optimize evidenced costs, repeat longer hardware samples and representative layouts before designing a large enemy cap. No Card Editor sync or live publish by GPT.

### Previous integration handoff (historical)


**GPT integration follow-up, October 31, 2026. Branch `gpt/combat-systems`, PR #8 still targets `gpt/art-followups`.**

- Fixed cross-brain recruitment bypassing stripped defenders' recovery. Artillery escape candidates now check charge/NVN, Interdict, arrival terrain, walking distance, contraction and existing elite telegraphs. High-intelligence warnings provisionally floor at 1.2 s; walking reaction allowance .3 s. Probe overlap removed at the safe pocket; unavailable distant routes may leave a stationary pocket. Threatened stationary fallback withholds the field, retaining committed probes.
- Baseline and post-change SMOKE PASS. Final targeted suite: 39 PASS. Repeated broad saves/skills/finale stable; bosses attempt failed during incomplete script loads (`GAME is not defined`), not a gameplay assertion. Remaining repeated suite stopped after renderer/server instability; do not claim full repeated stability.
- Three synthetic natural runs died at 84.4/89.7/68.5 simulated seconds, with peak tiers 1/5/6. No natural boss arrival. Forced boss diagnostics at average .1/.5/.9 yielded no completion in 210 s / defeat of boss at 163.4 s / defeat of boss at 2.1 s. Granted all-path ranks 0/3/9 are not representative earned builds.
- Busy stress budgets pass, but noisy profiled p95 reached 49.1 ms sim / 53 ms draw. Screenshot shows severe clutter; readability and device performance are NOT accepted. Allocation samples included lazy initialization; harness now preinitializes records before sampling. No optimization speedup claimed.
- `docs/audit/combat-response/integration-review.md` records findings and limitations. Exact Claude-only Card Editor migration checklist: `docs/tasks/combat-card-migration.md`. Cards and generated copy untouched.
- Added `tests/response/integration.py`, `boss_diagnostics.py`, and draw/heap sampling to stress. Harnesses now wait for art readiness; subsequent exact-ledger rerun still hit incomplete script load (`radiantFrames` absent). Historical completed diagnostic evidence retained. Next: resolve local server/browser script-load instability, finish exact NVN ledgers + broad stability, run controlled CPU/draw profiles and representative earned-build encounters, then human warning/door readability acceptance. Do not tune boss health from artificial rank-9 results.
- Local playtest started at http://127.0.0.1:61778/index.html. Only Claude publishes/syncs; no main push or history rewrite.

### Previous implementation handoff (historical)


**GPT combat implementation, October 31, 2026. Branch `gpt/combat-systems`, stacked on `gpt/art-followups` (PR #7).**

- Tyler explicitly expanded the task to implement the approved systems, allowing marked provisional base-system tuning where discussion/balance is unfinished. This authorizes the gameplay owner changes on this branch beyond the old art-only lane. Never push main or sync Card Editor.
- Implemented: performance-relative aggression + additional Spire spawning; randomized distributed swarm events; tier/progress HUD and alert routing; intelligence tactics and elite telegraphs; Conclave recruitment/takeovers/linked defenses/recovery; finite internal/external NVN; non-capturing NAM siphon/pull/explosion; Bulwark coverage/regen/CLR bypass; arena-wide adaptive Batteries; run-average final boss with high-tier contraction/damage/deadline; damaging OVR collapse; normal and provisional boss/Mega Spire doors/base emergence.
- Owner module: `system-response.js` with explicit calls from existing owners, no install-time wrappers. Values in `GAME.response`; doors in `GAME.spires.doors`. All new numeric defaults are provisional. Full implementation notes, budgets, card migrations and validation: `docs/tasks/combat-response.md`.
- NAM uses finite per-unit extractable reserves. Depleted survivors can be relinked without minting NVN. Siphoning blocks regeneration through the active core lifetime, even on slow frames. Boss health uses run-average intelligence and the time baseline, not instantaneous end DPS. Existing shield-break vulnerability and Interdict remain.
- Validation: 37 targeted checks PASS; SMOKE PASS; all seven broad scenarios pass in a single-observation run; bounded high-intelligence stress passes (81 links, 24 telegraphs, 547 cells, four NAM cores). Same five stale conformance limit failures. Paired CPU evidence and screenshots are in `docs/tasks/combat-response.md` and `docs/audit/combat-response/`.
- Test: `tests/response/run.py`; stress: `tests/response/stress.py`. Use the bundled Python and `.venv/testdeps`/`.venv/browsers` environment from retained setup. Required smoke and broader scenario checks also run. Gameplay intentionally differs from `12651fe`; do not claim old-reference equivalence for this redesign. Keep that reference for unrelated refactors until Claude establishes a new baseline after merge.
- Existing conformance still reports the same five retired count/force-limit checks; do not clamp gameplay to obsolete test limits or overwrite committed design-rules reports. Boss and NVN fixtures now test the approved behavior.
- Card Editor source/generated copy are untouched. Claude must migrate capture/mass wording, NAM stat rows, repeat/projectile specialization text and CLR/Delta P interactions before release. O-39's aggression-exclusive resource is still exploratory and was not implemented.
- Next after review: playtest and tune exposed values, especially high-tier warning windows, boss grace/damage, link limits and ominous door variants; then Claude reviews/merges and publishes a separate artifact. No live deployment by GPT.

### Previous art/setup handoff (historical)


**GPT art follow-up, October 31, 2026. Branch `gpt/art-followups`; main base `6a20dc5`.**

- PR #6 is merged. Completed the section-by-section source/check review in `docs/audit/design-review-2026-10-31.md`; visual/audio/balance/real-device acceptance remains explicitly separate. Report includes stale conformance limits, resource/Convergence/audio/HUD/budget differences; no gameplay limits silently changed.
- Implemented opening-view LVL clearance in `hud-ring.js` with `GAME.hud.ring.levelTextGap`; placement stays fixed through camera zoom. Player bake now follows projected canvas resolution in `neon-art.js`, with a 24-entry cache and upward half-scale bands. OVR radius and gameplay unchanged. Captured 18 before/after states (2 zooms × 3 DPRs × healthy/low/shielded) under ignored `.venv/`.
- Validation and performance evidence: see the audit and PR. Smoke and main equivalence passed. Test tooling remains in ignored `.venv/`; use bundled Python and the existing MIME-fixing launcher described in the retained setup context below.
- Next implementation: normal Spire doors/base emergence (0.2 s seam split, 0.5 s retraction; no spawn until fully open). IMPORTANT: the handoff's `index.html: crawlPose` is overwritten at startup; `system-world.js: drawCrawlers` directly calls live `relicCrawlPose` in `relic.js`. Replace the live path in the owner, coordinating any legacy-file change rather than editing only the dead core declaration. Boss/Mega emergence still needs an ominous proposal and O-36 tuning.
- Do not change NAM/Conclave/aggression/card values as part of this art fix. Their approved redesign is documented, not built. Claude alone syncs Card Editor and deploys.
- Equivalence reference stays `12651fe`; no release/version bump or live deployment in this branch.

### Retained setup and design handoff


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
